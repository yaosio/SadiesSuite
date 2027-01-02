import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDirectPlan,createDirectEditor,loadDirectPlan,directDoor} from '../packages/model/index.js';
import {dist} from '../packages/model/continuous-space.js';
function pull(plan){return createDirectEditor(plan,{ribbonPath:true,pathPull:true,clayMesh:true})}
test('one path span is an elastic preview, not a pointer trail',()=>{
 const e=pull(emptyDirectPlan(4));e.begin('path',[0,0]);e.extend([12,0]);assert.ok(e.snapshot().roads.length>4);assert.equal(e.committedSnapshot().roads.length,0);
 const length=roads=>roads.reduce((sum,r)=>sum+dist(r.a,r.b),0);const before=length(e.snapshot().roads);e.extend([3,3]);assert.ok(length(e.snapshot().roads)<before*.6);assert.ok(dist(e.pathPullPreview().tip,[3,3])<.01);
 const preview=e.snapshot();assert.deepEqual(loadDirectPlan(e.end()),preview);
 const e2=pull(emptyDirectPlan(4));e2.begin('path',[0,0]);e2.extend([1,0]);e2.extend([3,3]);assert.deepEqual(e2.end(),preview,'same first tangent and destination, same authored path')
});
test('release or cancel owns the transaction; extension anchors to prior path end',()=>{
 const e=pull(emptyDirectPlan(4));e.begin('path',[0,0]);e.extend([3,0]);const first=e.end();const a=first.roads.at(-1).b;
 e.begin('path',a);e.extend([6,3]);assert.deepEqual(e.committedSnapshot(),first);assert.deepEqual(e.snapshot().roads.slice(0,first.roads.length),first.roads);assert.deepEqual(e.snapshot().roads[first.roads.length].a,a);assert.deepEqual(e.cancel(),first);
 e.begin('path',a);e.extend([6,3]);e.extend([2,0]);assert.deepEqual(e.end(),first,'pull behind the endpoint retracts preview, never scribbles')
});
test('path preview stops at a checked obstacle without teleporting',()=>{
 const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]};const base=loadDirectPlan({...emptyDirectPlan(9),nextPlace:1,places:[house]});
 const e=pull(base);e.begin('path',[-6,0]);e.extend([6,0]);assert.ok(e.pathPullPreview().blocked);assert.ok(e.snapshot().roads.every(r=>r.b[0]<-1.5));assert.deepEqual(e.committedSnapshot(),base);
 const plan=e.end();assert.ok(plan.roads.length);assert.deepEqual(loadDirectPlan(plan),plan);
});
import {roadLoopFacts} from '../packages/model/index.js';
test('a few pulled spans form a smoothly closed loop, with no loose grip at joined endpoints',()=>{
 const e=pull(emptyDirectPlan(5));
 const points=[[0,0],[8,0],[8,4],[0,4],[0,0]];
 for(let i=1;i<points.length;i++){e.begin('path',points[i-1]);e.extend(points[i]);e.end()}
 const p=e.snapshot();assert.equal(roadLoopFacts(p.roads).cycleCount,1);assert.equal(e.pathEndPoints([4,2],20).length,0);assert.deepEqual(loadDirectPlan(p),p);
});
test('additive pull releases only new checked suffix near capacity, preserving old owners and exact full-loader parity',()=>{
 const n=3950,roads=Array.from({length:n},(_,i)=>{const x=-240+i%100*4.8,z=-240+Math.floor(i/100)*4;return {id:'r'+i,a:[x,z],b:[x+1.8,z]}});
 const places=Array.from({length:30},(_,i)=>i<20?{id:'p'+i,kind:'house',anchor:[-230+i*9,60],yaw:0,style:'cottage',color:'cream',variant:i%6,cells:[[0,0]]}:{id:'p'+i,kind:'garden',anchor:[-230+i*9,60],yaw:0,asset:'flower-pot',scale:1});
 const e=pull(loadDirectPlan({...emptyDirectPlan(41),roads,places,nextRoad:n,nextPlace:places.length})),before=e.snapshot(),queries=e.statistics().queries;assert.equal(before.roads.length+before.places.length,3980);
 e.begin('path',[0,0]);e.extend([18,0]);const preview=e.snapshot(),after=e.end();assert.ok(after.roads.length>n);
 assert.deepEqual(after,loadDirectPlan(preview));assert.deepEqual(after,loadDirectPlan(after));assert.strictEqual(after.places,before.places);assert.ok(before.roads.every((r,i)=>after.roads[i]===r));assert.ok(after.roads.length+after.places.length<=4000);
 const delta=e.statistics().queries-queries;assert.ok(delta>=0&&delta<500,'existing certified records should not be scanned/rebuilt by local append: '+delta);
 const tip=after.roads.at(-1).b;e.begin('path',tip);e.extend([64,0]);const capped=e.end();assert.ok(capped.roads.length+places.length<=4000);assert.deepEqual(capped,loadDirectPlan(capped));assert.ok(after.roads.every((r,i)=>capped.roads[i]===r));
 const prior=e.snapshot();e.begin('path',[0,10]);e.extend([10,10]);e.cancel();assert.strictEqual(e.snapshot(),prior);assert.deepEqual(e.snapshot(),loadDirectPlan(e.snapshot()))
});
