import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {visibleToyIds} from '../packages/view3d/visible-set.js';
import {makePiece,pieceHull,localAxes,halfExtents,buildToyTown} from '../packages/model/index.js';
import {initialView,viewCommand,cameraFrame} from '../packages/camera/index.js';

test('every actually onscreen convex vertex is selected across isometric turns and zooms',()=>{
 const shapes=['block','slab','cylinder','sphere','wedge','cone','dome','pyramid'];
 const pieces=Array.from({length:60},(_,i)=>({...makePiece(shapes[i%shapes.length]),id:'p'+(i+1),position:[(i%10)-5,.5+(i%4)*.8,Math.floor(i/10)-3],size:[1,.7,1.2],rotation:i%4,tilt:Math.floor(i/4)%4}));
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

function visibleOracle(snapshot,state,frame,{padding=2.5,hidden=[],force=[]}={}){
 const omitted=new Set(hidden),forced=new Set(force);
 if(frame.projection!=='orthographic')return snapshot.pieces.filter(p=>!omitted.has(p.id)||forced.has(p.id)).map(p=>p.id);
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
 const right=[cx,0,-sx],up=[-sx*sp,cp,-cx*sp],limits=[frame.verticalSpan*frame.aspect/2+padding,frame.verticalSpan/2+padding];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const project=(pos,h,axis)=>{const c=dot(pos,axis)-dot(frame.target,axis),r=Math.abs(axis[0])*h[0]+Math.abs(axis[1])*h[1]+Math.abs(axis[2])*h[2];return [c-r,c+r]};
 return snapshot.pieces.filter(p=>{
  if(forced.has(p.id))return true;if(omitted.has(p.id))return false;
  const h=halfExtents(p),v=p.position,shadow=[v[0]+.5*v[1],0,v[2]-9*v[1]/14],sh=[h[0]+.5*h[1],0,h[2]+9*h[1]/14];
  return [right,up].every((axis,i)=>{const a=project(v,h,axis),b=project(shadow,sh,axis);return Math.max(a[1],b[1])>=-limits[i]&&Math.min(a[0],b[0])<=limits[i]});
 }).map(p=>p.id);
}
test('angle cache exactly matches independent projection oracle over pans, zooms, turns, hidden, forced and mutable inputs',()=>{
 const plan=Array.from({length:25},(_,i)=>({x:i%5-2,z:Math.floor(i/5)-2,y:0,color:'cream',seed:i*17731,kit:2,house:'h'+i,kind:['room','garden','fence','path'][i%4]})),snapshot=buildToyTown(plan).model;
 for(let turn=0;turn<4;turn++)for(let i=0;i<30;i++){
  const state=viewCommand(viewCommand(initialView(),{type:'turn',steps:turn}),{type:'focus',x:Math.sin(i)*15,z:Math.cos(i)*18,height:i%4,zoom:.4+(i%17)/3,range:'toy'}),frame=cameraFrame(state,.45+(i%7)/7),options={padding:i%3,hidden:i%3?[]:['p1','p25'],force:i%4?[]:['p2','p50']};
  assert.deepEqual(visibleToyIds(snapshot,state,frame,options),visibleOracle(snapshot,state,frame,options));
 }
 const state=viewCommand(initialView(),{type:'focus',x:0,z:0,height:0,zoom:8,range:'toy'}),frame=cameraFrame(state,1),mutable={...makePiece('block'),id:'mutable',position:[0,.5,0]},source={pieces:Object.freeze([mutable])};
 assert.deepEqual(visibleToyIds(source,state,frame,{padding:0}),['mutable']);
 mutable.position[0]=50;assert.deepEqual(visibleToyIds(source,state,frame,{padding:0}),[]);
});
