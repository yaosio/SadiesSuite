import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDirectPlan,createDirectEditor,loadDirectPlan,directDoor,packDirectSave,unpackDirectSave} from '../packages/model/index.js';
import {pathPersonality,scenicPathPreview} from '../packages/model/scenic-path.js';
import {dist,closest,roadRectDistance,rect} from '../packages/model/continuous-space.js';
const editor=p=>createDirectEditor(p,{pathCurious:true,pathPull:true,ribbonPath:true,natureMode:true});
const pathLength=a=>a.reduce((sum,r)=>sum+dist(r.a,r.b),0);
test('straight intent remains straight; a loose guide bends naturally without painting its exact trail',()=>{
 const straight=editor(emptyDirectPlan(12));straight.begin('path',[0,0]);for(const p of [[3,0],[7,0],[14,0]])straight.extend(p);
 assert.ok(Math.abs(pathLength(straight.snapshot().roads)-14)<.01);assert.ok(straight.snapshot().roads.every(r=>Math.abs(r.b[1])<.01));
 const e=editor(emptyDirectPlan(12));e.begin('path',[0,0]);for(const p of [[3,3],[6,5],[10,2],[14,0]])e.extend(p);
 const preview=e.snapshot();assert.equal(e.committedSnapshot().roads.length,0);assert.ok(pathLength(preview.roads)>15&&pathLength(preview.roads)<20);assert.ok(Math.max(...preview.roads.map(r=>r.b[1]))>2.5);assert.ok(dist(e.pathPullPreview().tip,[14,0])<.01);
 e.extend([14,0]);assert.strictEqual(e.snapshot(),preview);
});
test('scenic route finds checked route around a house without moving or erasing the existing structure',()=>{
 const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]};
 const base=loadDirectPlan({...emptyDirectPlan(4),places:[house],nextPlace:1});const e=editor(base);
 e.begin('path',[-7,0]);e.extend([7,0]);assert.ok(!e.pathPullPreview().blocked);assert.ok(dist(e.pathPullPreview().tip,[7,0])<.01);assert.ok(e.pathPullPreview().routeProbes<=256);
 assert.deepEqual(e.committedSnapshot(),base);const p=e.end();assert.deepEqual(loadDirectPlan(p),p);assert.equal(p.places[0].id,house.id);assert.deepEqual(p.places[0].anchor,house.anchor);assert.ok(p.places[0].cells.length===1);
});
test('curious path grows sparse additive checkable gifts only on release, including a real linked house origin for some seeds',()=>{
 const e=editor(emptyDirectPlan(12));e.begin('path',[0,0]);e.extend([14,0]);assert.equal(e.snapshot().places.length,0);
 const p=e.end();const h=p.places.find(x=>x.kind==='house');assert.ok(h&&h.link);assert.ok(p.roads.some(r=>r.id===h.link));assert.ok(p.places.some(x=>x.kind==='garden'));assert.ok(p.places.length<=2);assert.deepEqual(loadDirectPlan(p),p);
});
test('bounded candidate evaluation and actual capsule validity around multiple obstacles',()=>{
 const boxes=[[3,5,-2,1],[7,9,-1,2]],rects=boxes.map(([x0,x1,z0,z1])=>rect([(x0+x1)/2,(z0+z1)/2],[1,0],[0,1],[(x1-x0)/2,(z1-z0)/2]));
 const memory={},api={nearest:()=>null,snap:()=>null,canRoad:(a,b)=>rects.every(r=>roadRectDistance({a,b},r)>.53),maxRecords:64,memory,profile:pathPersonality(4,1),landscape:{obstacles:boxes,opportunities:[]}};
 const path=scenicPathPreview([0,0],[12,0],null,api);assert.ok(path.probes<=256);assert.ok(path.roads.every(r=>api.canRoad(r.a,r.b)));assert.ok(path.roads.length);
});
test('length cap cannot recursively snap past its own endpoint; failed probes are bounded',()=>{
 const memory={},profile=pathPersonality(4,2);let checks=0;
 const r=scenicPathPreview([0,0],[70,0],null,{profile,memory,nearest:()=>null,snap:()=>({point:[64.2,0]}),canRoad:()=>{checks++;return false},maxRecords:64});
 assert.ok(r.blocked);assert.equal(r.roads.length,0);assert.ok(checks<=256);
});
test('continuing an endpoint keeps family; a branch starts a different path and save roundtrip preserves both',()=>{
 const e=editor(emptyDirectPlan(12));
 e.begin('path',[0,0]);e.extend([6,0]);const a=e.end(),main=a.roads.filter(r=>!r.autoFor),family=main[0].family,tip=main.at(-1).b;
 assert.ok(main.every(r=>r.family===family));
 e.begin('path',tip);e.extend([10,0]);const b=e.end();assert.ok(b.roads.slice(a.roads.length).filter(r=>!r.autoFor).every(r=>r.family===family));
 e.begin('path',[3,0]);e.extend([3,4]);const c=e.end(),branch=c.roads.slice(b.roads.length).filter(r=>!r.autoFor);assert.ok(branch.length&&branch[0].family!==family);assert.ok(branch.every(r=>r.family===branch[0].family));
 assert.deepEqual(loadDirectPlan(unpackDirectSave(packDirectSave(c))),c)
});
