import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {compactBatch,setCompactBatch} from '../packages/view3d/hierarchy-compact.js';
import {compactHierarchyReport,expandHierarchyReport} from '../apps/workshop/hierarchy-report.js';
const data=fine=>({geo:new T.BufferGeometry(),material:new T.MeshBasicMaterial(),fine});
test('compact offset updates only upload changed components and preserve pending edits',()=>{
 const b=compactBatch(data(false),4),p=[{x:.123456,y:0,z:1},{x:2,y:0,z:0},{x:3,y:0,z:0}];
 assert.equal(setCompactBatch(b,p,3).bytes,36);
 b.offset.clearUpdateRanges();const v=b.offset.version;
 assert.deepEqual(setCompactBatch(b,p,3),{bytes:0,ranges:0});assert.equal(b.offset.version,v);
 p[1]={...p[1],z:3};assert.equal(setCompactBatch(b,p,3).bytes,12);
 assert.deepEqual(b.offset.updateRanges,[{start:3,count:3}]);
 p[2]={...p[2],x:4};assert.equal(setCompactBatch(b,p,3).bytes,24);
 assert.deepEqual(b.offset.updateRanges,[{start:3,count:6}]);
 b.offset.clearUpdateRanges();assert.equal(setCompactBatch(b,p.slice(0,1),1).bytes,0);assert.equal(b.mesh.geometry.instanceCount,1);
});
test('pose and owner palettes update independently',()=>{
 const b=compactBatch(data(true),4),p=[{parts:[1,2],owner:3},{parts:[1,2],owner:4}];
 assert.equal(setCompactBatch(b,p,4).bytes,16);b.pose.clearUpdateRanges();b.owner.clearUpdateRanges();
 const version=b.pose.version;p[1]={...p[1],owner:5};assert.deepEqual(setCompactBatch(b,p,4),{bytes:4,ranges:1});
 assert.equal(b.pose.version,version);assert.deepEqual(b.owner.updateRanges,[{start:2,count:2}]);
});
test('compact phone profile preserves all measurements and cuts',()=>{
 const frontier=Array.from({length:64},(_,id)=>({id,kind:id%2?'full':'proxy',depth:id%3}));
 const report={format:'Little Town geometry hierarchy benchmark v3',stages:Array.from({length:12},(_,i)=>({span:i,frontier,triangles:i*200,cpuMedian:i/2}))};
 const smaller=compactHierarchyReport(report);assert.equal(smaller.frontiers.length,1);assert.deepEqual(expandHierarchyReport(smaller),report);
 assert.ok(JSON.stringify(smaller).length<JSON.stringify(report,null,2).length/10);
});
