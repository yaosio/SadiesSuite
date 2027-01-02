import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDirectPlan,createDirectEditor,loadDirectPlan,directDoor} from '../packages/model/index.js';
import {pathPersonality,scenicPathPreview} from '../packages/model/scenic-path.js';
import {dist,closest,roadRectDistance,rect} from '../packages/model/continuous-space.js';
const editor=p=>createDirectEditor(p,{pathCurious:true,pathPull:true,ribbonPath:true,natureMode:true});
const pathLength=a=>a.reduce((sum,r)=>sum+dist(r.a,r.b),0);
test('seeded path personalities choose distinct scenic routes between same endpoints and remain stable under exact repeated input',()=>{
 const outcomes=[];
 for(const seed of [1,2,3,4]){
  const e=editor(emptyDirectPlan(seed));e.begin('path',[0,0]);e.extend([14,0]);
  const preview=e.snapshot();assert.equal(e.committedSnapshot().roads.length,0);assert.ok(pathLength(preview.roads)>14.02);assert.ok(dist(e.pathPullPreview().tip,[14,0])<.01);
  e.extend([14,0]);assert.deepEqual(e.snapshot(),preview);outcomes.push(preview.roads.map(r=>r.b));
 }
 assert.ok(new Set(outcomes.map(JSON.stringify)).size>=3);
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
