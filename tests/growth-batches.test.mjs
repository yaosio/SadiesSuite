import test from 'node:test';import assert from 'node:assert/strict';
import {growthBatchCoverage} from '../packages/view3d/growth-batches.js';
import {initialView,fitGrowthPoints,cameraFrame,viewCommand} from '../packages/camera/index.js';
test('broad live batches qualify at whole-town fit but a focused close or off-town view does not',()=>{
 const bounds=[-49,49,-38,38,5],pts=[];
 for(const x of bounds.slice(0,2))for(const z of bounds.slice(2,4))for(const y of [0,bounds[4]])pts.push([x,y,z]);
 for(const aspect of [390/844,1.5])for(let turn=0;turn<4;turn++){
  const v=fitGrowthPoints(viewCommand(initialView(),{type:'turn',steps:turn}),pts,aspect);
  assert.ok(growthBatchCoverage(bounds,v,cameraFrame(v,aspect))>.99);
  const near=viewCommand(v,{type:'zoom',factor:25,range:'growth'});assert.ok(growthBatchCoverage(bounds,near,cameraFrame(near,aspect))<.1);
  const away=viewCommand(near,{type:'focus',x:60,z:60,height:0,zoom:near.zoom,range:'growth'});assert.ok(growthBatchCoverage(bounds,away,cameraFrame(away,aspect))<.01);
 }
 assert.equal(growthBatchCoverage(null,initialView(),cameraFrame(initialView(),1)),0);
});
