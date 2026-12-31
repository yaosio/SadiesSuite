import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {visibleToyIds} from '../packages/view3d/visible-set.js';
import {makePiece,pieceHull,localAxes,buildToyTown} from '../packages/model/index.js';
import {initialView,viewCommand,cameraFrame} from '../packages/camera/index.js';

test('every actually onscreen convex vertex is selected across isometric turns and zooms',()=>{
 const shapes=['block','slab','cylinder','sphere','wedge','cone','dome','pyramid'];
 const pieces=Array.from({length:60},(_,i)=>({...makePiece(shapes[i%5]),id:'p'+(i+1),position:[(i%10)-5,.5+(i%4)*.8,Math.floor(i/10)-3],size:[1,.7,1.2],rotation:i%4,tilt:Math.floor(i/4)%4}));
 for(let turn=0;turn<4;turn++)for(const zoom of [.15,.5,1.65,8]){
  const state=viewCommand(viewCommand(initialView(),{type:'turn',steps:turn}),{type:'focus',x:1,z:-1,height:1.4,zoom,range:'toy'}),frame=cameraFrame(state,.5);
  const w=frame.verticalSpan*frame.aspect/2,h=frame.verticalSpan/2,cam=new THREE.OrthographicCamera(-w,w,h,-h,.1,1000);
  cam.position.set(...frame.position);cam.lookAt(...frame.target);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  const selected=new Set(visibleToyIds({pieces},state,frame,{padding:0}));
  for(const q of pieces){
   const axes=localAxes(q);
   const onscreen=pieceHull(q).vertices.some(vertex=>{
    const pos=[...q.position];for(let i=0;i<3;i++)for(let j=0;j<3;j++)pos[j]+=axes[i][j]*vertex[i]*q.size[i];
    const v=new THREE.Vector3(...pos).project(cam);return Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)<=1;
   });
   if(onscreen)assert.ok(selected.has(q.id),`missed ${q.id}, turn ${turn}, zoom ${zoom}`);
  }
 }
});
test('offscreen caster retained if its projected ground shadow is visible; hidden and forced are explicit',()=>{
 const state=viewCommand(initialView(),{type:'focus',x:0,z:0,height:0,zoom:8,range:'toy'}),f=cameraFrame(state,1);
 const caster={...makePiece('sphere'),id:'caster',position:[-2,4,18/7],size:[.25,.25,.25]};
 const far={...makePiece('block'),id:'far',position:[30,.5,30]};
 assert.deepEqual(visibleToyIds({pieces:[caster,far]},state,f,{padding:0}),['caster']);
 assert.deepEqual(visibleToyIds({pieces:[caster,far]},state,f,{padding:0,hidden:['caster'],force:['far']}),['far']);
});
test('near view selects substantially fewer meshes without changing the large logical model',()=>{
 const cells=Array.from({length:128},(_,i)=>({x:i%12-5,z:Math.floor(i/12)-5,y:0,color:'cream',seed:i*17731,kit:2,house:'h'+i,kind:['room','garden','fence','path'][i%4]})),model=buildToyTown(cells).model;
 const near=viewCommand(initialView(),{type:'focus',x:0,z:0,height:.5,zoom:8,range:'toy'}),far=viewCommand(near,{type:'zoom',factor:.001,range:'toy'}),aspect=390/844;
 const nearIds=visibleToyIds(model,near,cameraFrame(near,aspect)),farIds=visibleToyIds(model,far,cameraFrame(far,aspect));
 assert.ok(nearIds.length<model.pieces.length*.35);assert.equal(farIds.length,model.pieces.length);assert.equal(model.pieces.length,1043);
});
