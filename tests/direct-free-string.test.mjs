import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectEditor,loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
import {stepFreeString} from '../packages/model/direct-string.js';
import {straightJoints,posePoint,loopJoints} from '../packages/model/direct-joints.js';
const house=(n=16)=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:n},(_,i)=>[i,0])});
const plan=(places,roads=[])=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:places.length,nextRoad:roads.length,places,roads});
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('free string: alternating end grabs move the opposite end without committing a phantom anchor',()=>{
 const h=house(),initial=plan([h]),e=createDirectEditor(initial,{freeString:true,measure:()=>performance.now()}),ends=[[-1.25,0],[38.75,0]];
 const pull=(i,delta)=>{const p=e.snapshot().places[0],at=directWorld(p,...ends[i]),far=directWorld(p,...ends[1-i]);assert.ok(e.begin('shape',at,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:i?1:-1,cell:[i?15:0,0]}}));
  for(let k=1;k<=20;k++){const q=e.extend([at[0]+delta[0]*k/20,at[1]+delta[1]*k/20],{clay:true});assert.ok(e.shapeProfile().attempts<=4);if(k%4===0)assert.deepEqual(loadDirectPlan(q),q)}
  const p2=e.end().places[0];assert.equal(p2.cells.length,p.cells.length);assert.ok(d(directWorld(p2,...ends[i]),[at[0]+delta[0],at[1]+delta[1]])<.1);assert.ok(d(directWorld(p2,...ends[1-i]),far)>.3);return p2};
 pull(1,[0,7]);pull(0,[-3,-5]);pull(1,[2,-4]);assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());assert.deepEqual(e.replace(initial),initial)
});
test('free string: a sustained pull against a real obstruction has bounded candidate work and a quiet held limit',()=>{
 const h=house(8),other={...house(1),id:'p1',anchor:[18,5.9]},initial=plan([h,other]),e=createDirectEditor(initial,{freeString:true,measure:()=>performance.now()}),start=[18.75,0];
 assert.ok(e.begin('shape',start,{houseId:h.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[7,0]}}));
 let blocked=0,quiet=0;for(let i=1;i<=40;i++){e.extend([start[0],start[1]+i*.15],{clay:true});const m=e.shapeProfile();assert.ok(m.attempts<=4);if(e.shapeFeedback()?.status==='blocked'){blocked++;if(m.attempts===0)quiet++}assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
 assert.ok(blocked>0&&quiet>0,JSON.stringify({blocked,quiet}));const at=e.snapshot().places[0];e.extend([start[0]-3,start[1]+6],{clay:true});assert.ok(e.shapeProfile().attempts>0);assert.deepEqual(loadDirectPlan(e.end()),e.snapshot());assert.ok(e.snapshot().places[1]===initial.places[1]);assert.ok(at)
});
test('free string local step retains joint lengths, permits a ring to translate, and uses no external pose anchor',()=>{
 const h=house(),j=straightJoints(h,0,0,0),pose={offset:[0,0],yaw:0},tip=[38.75,0],q=stepFreeString(j,pose,tip,[38.75,1]);assert.equal(q.j.turns.length,j.turns.length);assert.ok(d(posePoint(q.j,q.pose,tip),[38.75,1])<1e-8);assert.ok(d(posePoint(q.j,q.pose,[-1.25,0]),[-1.25,0])>.001);
 const ring=loopJoints(h,0),at=posePoint(ring,pose,[20,0]),moved=stepFreeString(ring,pose,[20,0],[at[0]+1,at[1]+1]);assert.equal(moved.j,ring);assert.ok(d(posePoint(moved.j,moved.pose,[0,0]),posePoint(ring,pose,[0,0]).map(v=>v+1))<1e-8)
});

test('unchanged upstream joint geometry is not rewritten while the free end moves',async()=>{
 const THREE=await import('../vendor/three.module.min.js'),{bendGeometry,updateBentGeometry}=await import('../packages/view3d/direct-warp.js');
 const h=house(16),j=straightJoints(h,0,0,.05),next={...j,turns:j.turns.map(([i,t])=>[i,i>=12?t+.1:t])},src=new THREE.BoxGeometry(2.5,2,2.5),upstream=new THREE.Matrix4().makeTranslation(5,1,0),far=new THREE.Matrix4().makeTranslation(35,1,0);
 const a=bendGeometry(src,upstream,0,{joints:j}),b=bendGeometry(src,far,0,{joints:j}),va=a.attributes.position.version,vb=b.attributes.position.version;
 assert.ok(updateBentGeometry(a,src,upstream,0,{joints:next}));assert.ok(updateBentGeometry(b,src,far,0,{joints:next}));
 assert.equal(a.attributes.position.version,va);assert.ok(b.attributes.position.version>vb);
 for(const [mesh,matrix] of [[a,upstream],[b,far]]){const ref=bendGeometry(src,matrix,0,{joints:next});assert.deepEqual(mesh.attributes.position.array,ref.attributes.position.array);assert.deepEqual(mesh.attributes.normal.array,ref.attributes.normal.array)}
});

test('a genuinely free end can follow a circular fingertip gesture into two open turns with a sliding far tail',()=>{
 const h={...house(60),cells:Array.from({length:60},(_,i)=>[i-30,0])},initial=plan([h]),e=createDirectEditor(initial,{freeString:true,measure:()=>performance.now()}),tip=[73.75,0],tail=[-76.25,0];assert.ok(e.begin('shape',tip,{houseId:h.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[29,0]}}));let blocked=0;
 for(let i=1;i<=100;i++){const t=i/100*4.3*Math.PI,r=8+t*.35,target=[tip[0]-8+r*Math.cos(t),-r*Math.sin(t)],q=e.extend(target,{clay:true}).places[0];assert.equal(q.cells.length,60);assert.ok(!q.link&&!q.joints?.closed);if(e.shapeFeedback()?.status==='blocked')blocked++;assert.ok(e.shapeProfile().attempts<=4);if(i%10===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
 const result=e.end(),p=result.places[0];assert.ok(p.joints.turns.reduce((n,v)=>n+v[1],0)>4*Math.PI);assert.ok(d(directWorld(p,...tail),tail)>20);assert.ok(blocked<3);assert.deepEqual(loadDirectPlan(result),result)
});
