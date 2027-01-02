import test from 'node:test';
import assert from 'node:assert/strict';
import {createTownWalkers} from '../packages/model/direct-walkers.js';
import {roadGraph,roadLoopFacts} from '../packages/model/road-loop-facts.js';
import {closest} from '../packages/model/continuous-space.js';
const road=(id,a,b,extra={})=>({id,a,b,...extra});
const fixture=[road('r0',[0,0],[3,0]),road('r1',[3,0],[6,0]),road('r2',[6,0],[9,0]),road('r3',[9,0],[12,0]),road('r4',[12,0],[15,0]),road('r5',[6,-3],[6,0]),road('r6',[6,0],[6,3]),road('r7',[6,3],[9,3]),road('r8',[9,3],[9,0])];
test('shared path graph subdivides true intersections and still finds loops',()=>{
 const cross=[road('r0',[-2,0],[2,0]),road('r1',[0,-2],[0,2])];const g=roadGraph(cross);
 assert.equal(g.vertices.length,5);assert.equal(g.edges.size,4);assert.ok(g.graph.some(list=>list.length===4));
 assert.equal(roadLoopFacts(fixture).cycleCount,1);
});
test('residents follow checked paths, choose branches, never edit their save',()=>{
 const before=JSON.stringify(fixture),w=createTownWalkers();assert.ok(w.setRoads(fixture,7));let seen=new Set();
 const first=w.tick(0);assert.ok(first.some(a=>a.kind==='cat')&&first.some(a=>a.kind==='person'));
 for(let t=100;t<30000;t+=100){for(const a of w.tick(t)){seen.add(a.edge);assert.ok(fixture.some(r=>closest([a.x,a.z],r.a,r.b).distance<.20));assert.ok(Number.isFinite(a.travel))}}
 assert.ok(seen.size>=5);assert.equal(JSON.stringify(fixture),before);assert.equal(w.stats().walkNetworkBuilds,1);
 assert.equal(w.setRoads(fixture.map(r=>({...r})),7),false,'recipe-only clones do not rebuild the walk graph');
 const previous=w.tick(30000).map(a=>[a.x,a.z]);w.tick(31000,false);assert.deepEqual(w.tick(32000).map(a=>[a.x,a.z]),previous)
});
test('exclude race surfaces and house-owned connection stubs, bound agent count',()=>{
 const w=createTownWalkers({limit:8});w.setRoads([road('r0',[0,0],[3,0],{activityId:'race:a'}),road('r1',[3,0],[6,0],{autoFor:['p0']})]);assert.equal(w.tick(0).length,0);
 const long=Array.from({length:4000},(_,i)=>road('r'+i,[i%100*3,Math.floor(i/100)*3],[(i%100+1)*3,Math.floor(i/100)*3]));
 const start=performance.now();w.setRoads(long);const build=performance.now()-start;
 assert.equal(w.tick(0).length,8);for(let i=1;i<200;i++)w.tick(i*33);assert.equal(w.stats().walkNetworkBuilds,2);console.log('4000-segment graph',build.toFixed(2),'ms; 8 resident cap');
});

import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CHARACTER_SPRITE_ATLAS} from '../packages/view3d/character-sprite-atlas.js';
import {spriteDirection} from '../packages/view3d/direct-sprites.js';
test('authored atlas digest, dimensions, frame coverage and directional hysteresis',async()=>{
 const base=new URL('../content/character-sprites/',import.meta.url);
 const m=JSON.parse(await readFile(new URL('town-character-atlas.json',base),'utf8'));
 const sha=x=>createHash('sha256').update(x).digest('hex');
 assert.equal(sha(await readFile(new URL('town-character-atlas.webp',base))),m.atlasSha256);
 assert.equal(sha(await readFile(new URL('town-character-master.webp',base))),m.masterSha256);
 const frames=Object.values(m.characters).flatMap(v=>Object.values(v).flat());assert.deepEqual(frames,[...Array(36)].map((_,i)=>i));
 assert.equal(CHARACTER_SPRITE_ATLAS.cell,192);assert.equal(CHARACTER_SPRITE_ATLAS.cols,6);assert.equal(CHARACTER_SPRITE_ATLAS.rows,6);
 const camera=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 assert.equal(spriteDirection(0,1,camera).dir,'front');assert.equal(spriteDirection(0,-1,camera).dir,'back');assert.equal(spriteDirection(-1,0,camera).flip,1);
 assert.equal(spriteDirection(Math.sin(.43),Math.cos(.43),camera,0).sector,0,'stay in old sector near boundary');
 assert.equal(spriteDirection(Math.sin(.65),Math.cos(.65),camera,0).sector,1);
});
test('a deferred route stays valid only while its supporting road survives',()=>{
 const w=createTownWalkers(),base=fixture.map(r=>({...r}));w.setRoads(base,3);
 const actors=w.tick(0),roadMap=new Map(base.map(r=>[r.id,r]));
 assert.ok(actors.every(a=>w.supports(a,id=>roadMap.get(id))));
 const chosen=actors[0],own=[...chosen.edge.roads];for(const id of own)roadMap.delete(id);
 assert.equal(w.supports(chosen,id=>roadMap.get(id)),false);
 const count=w.stats().walkNetworkBuilds;w.tick(100);assert.equal(w.stats().walkNetworkBuilds,count,'no route rebuild during edit');
});
