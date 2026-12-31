import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectEditor,loadDirectPlan,directWorld,DIRECT_LIMITS} from '../packages/model/index.js';
import {elasticPoint} from '../packages/view3d/direct-warp.js';
const h={id:'p0',kind:'house',anchor:[0,0],yaw:.2,style:'cottage',color:'cream',variant:0,cells:[[0,0],[1,0],[2,0]]};
const plan=loadDirectPlan({type:'direct-town',version:3,seed:7,nextRoad:0,nextPlace:1,roads:[],places:[h]});
test('roof clay pull adds only the held supported column and reverses in the same gesture',()=>{
 const e=createDirectEditor(plan),start=directWorld(h,2*2.5,0);
 assert.ok(e.begin('shape',start,{houseId:'p0',shapeMode:'roof',cell:[2,0]}));
 e.extend(start,{heightDelta:.8});assert.equal(e.snapshot().places[0].upper,undefined);assert.equal(e.visualPreview().axis,2);assert.equal(e.visualPreview().residual,.8);
 e.extend(start,{heightDelta:3.7});assert.deepEqual(e.snapshot().places[0].upper,[[2,0,1],[2,0,2]]);
 e.extend(start,{heightDelta:2.4});assert.deepEqual(e.snapshot().places[0].upper,[[2,0,1]]);
 const saved=e.end();assert.deepEqual(saved.places[0].cells,h.cells);assert.deepEqual(loadDirectPlan(saved),saved);
 const f=createDirectEditor(saved);assert.ok(f.begin('shape',start,{houseId:'p0',shapeMode:'roof',cell:[2,0]}));
 f.extend(start,{heightDelta:-1.8});assert.equal(f.end().places[0].upper,undefined);
});
test('roof pull stops at the actual supported storey limit and never removes ground',()=>{
 const e=createDirectEditor(plan),start=directWorld(h,0,0);e.begin('shape',start,{houseId:'p0',shapeMode:'roof',cell:[0,0]});e.extend(start,{heightDelta:99});assert.equal(e.snapshot().places[0].upper.length,DIRECT_LIMITS.maxFloors-1);assert.equal(e.visualPreview().residual,0);e.extend(start,{heightDelta:-99});assert.equal(e.snapshot().places[0].upper,undefined);assert.deepEqual(e.end(),plan)
});
test('vertical elastic map keeps lower floors and adjacent columns stable, with continuous side weight',()=>{
 const v={axis:2,end:4,residual:1.2,xmin:-1.25,xmax:1.25,zmin:-1.25,zmax:1.25,xlo:false,xhi:false,zlo:false,zhi:false};
 assert.deepEqual(elasticPoint([0,1,0],[0,1,0],v).position,[0,1,0]);
 assert.deepEqual(elasticPoint([0,4,0],[0,1,0],v).position,[0,5.2,0]);
 assert.deepEqual(elasticPoint([1.25,4,0],[0,1,0],v).position,[1.25,4,0]);
 assert.ok(elasticPoint([1.249,4,0],[0,1,0],v).position[1]-4<.001);
 for(const x of [-1.2,0,1.2]){const a=elasticPoint([x,3,0],[1,0,0],{...v,residual:-1.36}),b=elasticPoint([x,3.001,0],[1,0,0],{...v,residual:-1.36});assert.ok(b.position[1]>a.position[1]);assert.ok(a.normal.every(Number.isFinite))}
});
