import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {loadDirectPlan,createDirectEditor,buildDirectAssetDetails,directWorld,directLocal,directDoor,directRoomRect,jointClosureExact,pullFlex,directClayAxis} from '../packages/model/index.js';
import {straightJoints,loopJoints,jointPoint,jointField,jointHeading,jointInverse,jointBounds,jointSample,fitClosure,jointPoseJacobian,jointPose,posePoint} from '../packages/model/direct-joints.js';
import {bendGeometry,updateBentGeometry} from '../packages/view3d/direct-warp.js';
const house=(n,axis=0)=>({id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells:Array.from({length:n},(_,i)=>axis?[0,i]:[i,0])});
const doc=p=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextRoad:0,nextPlace:1,roads:[],places:[p]});
test('articulated field round trips both axes, bounds samples, preserves seams and normal transforms',()=>{
 for(const axis of [0,1]){
  const p=house(16,axis),j=straightJoints(p,axis,0,.2);j.turns=j.turns.map(([i,t])=>[i,t+.05*Math.sin(i)]);const f=jointField(j);
  for(const c of p.cells)for(const u of [-1,-.25,0,.25,1])for(const v of [-1.1,0,1.1]){
   const x=c[0]*2.5+(axis?v:u),z=c[1]*2.5+(axis?u:v),q=jointPoint(j,x,z),r=jointInverse(j,...q);assert.ok(Math.hypot(x-r[0],z-r[1])<1e-6);
   const b=jointBounds(j,x-.1,x+.1,z-.1,z+.1);assert.ok(q[0]>=b[0]-1e-7&&q[0]<=b[1]+1e-7&&q[1]>=b[2]-1e-7&&q[1]<=b[3]+1e-7);
   const out=jointSample(f,x,z,new Float64Array(6));assert.ok(out[2]*out[5]-out[3]*out[4]>.35); 
  }
  const source=new THREE.BoxGeometry(2.5,2,2.5),next={...j,turns:j.turns.map(([i,t])=>[i,-t])};for(const shift of [0,2.5,10,15]){const matrix=new THREE.Matrix4().makeTranslation(axis?0:shift,1,axis?shift:0),g=bendGeometry(source,matrix,0,{joints:j});assert.ok(updateBentGeometry(g,source,matrix,0,{joints:next}));const fresh=bendGeometry(source,matrix,0,{joints:next,scalarJoint:true});assert.deepEqual(g.attributes.position.array,fresh.attributes.position.array);assert.deepEqual(g.attributes.normal.array,fresh.attributes.normal.array)}
 }
});
test('a true ring joins exact supported room faces, clears the passage and preserves world positions after erase',()=>{
 const p=house(16);p.joints=loopJoints(p,0);const checked=doc(p).places[0],shell=buildDirectAssetDetails(checked,{exterior:true}),detail=buildDirectAssetDetails(checked,{furnished:true});
 assert.ok(jointClosureExact(checked.joints));for(const z of [-1.25,0,1.25]){const a=directWorld(checked,-1.25,z),b=directWorld(checked,38.75,z);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)}
 assert.deepEqual(shell.cells.find(c=>c.x===0).joined,{'0:-1':[15,0]});assert.deepEqual(detail.cells.find(c=>c.x===15).joined,{'0:1':[0,0]});
 for(const d of [shell,detail])assert.ok(!Object.values(d.owners).some(v=>v.x===0&&v.face?.axis===0&&v.face?.sign===-1||v.x===15&&v.face?.axis===0&&v.face?.sign===1));
 assert.ok(directDoor(checked));assert.throws(()=>doc({...p,joints:{...p.joints,turns:p.joints.turns.map(([i,t])=>[i,t*.95])}}),/Invalid or overlapping/);
 const editor=createDirectEditor(doc(p)),c=p.cells[7],at=directWorld(p,c[0]*2.5,0);editor.begin('erase',at,{houseId:p.id,cell:c});const opened=editor.end({tap:true});assert.equal(opened.places.length,1);assert.equal(opened.places[0].cells.length,15);assert.ok(!opened.places[0].joints.closed);
 const original=p.cells.filter(v=>v[0]!==7).map(c=>directWorld(p,c[0]*2.5,0));for(const c of opened.places[0].cells){const at=directWorld(opened.places[0],c[0]*2.5,0);assert.ok(original.some(v=>Math.hypot(v[0]-at[0],v[1]-at[1])<.001))}
});
test('held terminal arc can complete a ring without extra rooms, then deliberate tangent pulls extend a separate bend',()=>{
 const p=house(16),e=createDirectEditor(doc(p)),ref=[38.75,0];e.begin('shape',ref,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[15,0]}});
 for(let i=1;i<=65;i++){const q=jointPoint(straightJoints(p,0,0,2*Math.PI/16*i/65),...ref),v=e.extend(q,{clay:true});assert.equal(v.places[0].cells.length,16)}
 const ring=e.end();assert.ok(ring.places[0].joints.closed);assert.deepEqual(doc(ring.places[0]),ring);
 const b=house(8),ed=createDirectEditor(doc(b)),tip=[18.75,0];ed.begin('shape',tip,{houseId:b.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[7,0]}});
 for(let i=1;i<=15;i++)assert.equal(ed.extend(jointPoint(straightJoints(b,0,0,.15*i/15),...tip),{clay:true}).places[0].cells.length,8);
 const cur=ed.snapshot().places[0],at=directWorld(cur,...tip),yaw=cur.yaw+jointHeading(cur.joints,tip);
 for(let i=1;i<=18;i++)ed.extend([at[0]+Math.cos(yaw)*i*.25,at[1]-Math.sin(yaw)*i*.25],{clay:true});
 const grown=ed.end();assert.equal(grown.places[0].cells.length,9);assert.equal(grown.places[0].joints.turns.length,9);assert.deepEqual(doc(grown.places[0]),grown);
});

test('articulation of an existing locally sculpted strip keeps its original fixed end and local shape',()=>{
 const p=house(8);p.flexNodes=pullFlex(undefined,[0,0],[.3,.7],5.5);const original=doc(p),ed=createDirectEditor(original),fixed=[-1.25,0],start=directWorld(p,18.75,0),before=directWorld(p,...fixed);
 ed.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[7,0]}});const q=ed.extend([start[0],start[1]-.25],{clay:true}).places[0];assert.ok(q.joints);assert.deepEqual(q.flexNodes,original.places[0].flexNodes);const after=directWorld(q,...fixed);assert.ok(Math.hypot(before[0]-after[0],before[1]-after[1])<.0001);
 const b=directWorld(p,0,0),a=directWorld(q,0,0);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.12);assert.deepEqual(doc(ed.end().places[0]),ed.snapshot());
});

test('section preparation and clay intent share the same long-strip decision',()=>{const a=house(8),b=house(8,1);assert.equal(directClayAxis(a,[18.5,0]),0);assert.equal(directClayAxis(b,[0,18.5]),1);assert.equal(directClayAxis(a,[8,0]),0);assert.equal(directClayAxis(a),0);assert.equal(directClayAxis(house(3)),null)});

test('analytic joint pose derivative agrees with finite differences on both axes',()=>{
 for(const axis of [0,1]){const p=house(16,axis),j=straightJoints(p,axis,0,.08);j.turns=j.turns.map(([i,t])=>[i,t+.05*Math.sin(i)]);for(const [grip,pivot] of [[[27.3,.4],[5.2,-.7]],[[.7,-.4],[37.8,1.1]],[[40.3,.4],[-2.6,.2]]]){
  const a=axis?[grip[1],grip[0]]:grip,b=axis?[pivot[1],pivot[0]]:pivot,point=[7,-2],heading=.27,analytic=jointPoseJacobian(j,a,b,point,heading);
  for(let i=0;i<j.turns.length;i++){const h=1e-6,change=d=>({...j,turns:j.turns.map(([k,t],n)=>[k,t+(n===i?d:0)])}),lo=change(-h),hi=change(h),q=posePoint(lo,jointPose(lo,b,point,heading),a),r=posePoint(hi,jointPose(hi,b,point,heading),a);for(let c=0;c<2;c++)assert.ok(Math.abs((r[c]-q[c])/(2*h)-analytic[i][c])<1e-4)}
 }}
});

test('a long held strip can coil beyond two complete turns without crossing or snapping closed',()=>{
 const n=60,p={...house(n),cells:Array.from({length:n},(_,i)=>[i-30,0])},goal=straightJoints(p,0,0,0),pitch=6/(2*Math.PI);let theta=0;
 for(const t of goal.turns){const r=5.5+pitch*theta,step=2.5/Math.hypot(r,pitch),mid=r+pitch*step/2;t[1]=(mid*mid+2*pitch*pitch)/(mid*mid+pitch*pitch)**1.5*2.5;theta+=step}
 const known=doc({...p,joints:goal});assert.ok(known.places[0].joints.turns.reduce((s,v)=>s+v[1],0)>4*Math.PI);
 const e=createDirectEditor(doc(p)),tip=[(p.cells.at(-1)[0]+.5)*2.5,0];e.begin('shape',tip,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:p.cells.at(-1)}});let previous=0,blocked=0;
 for(let i=1;i<=140;i++){const j={...goal,turns:goal.turns.map(([k,t])=>[k,t*i/140])},target=jointPoint(j,...tip),q=e.extend(target,{clay:true}).places[0],total=q.joints?.turns.reduce((s,v)=>s+v[1],0)??0;assert.ok(!q.joints?.closed);assert.ok(total>=previous-.25);assert.equal(q.cells.length,n);previous=total;if(e.shapeFeedback().status==='blocked')blocked++;if(i%10===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
 const result=e.end();assert.ok(result.places[0].joints.turns.reduce((s,v)=>s+v[1],0)>4*Math.PI);assert.ok(blocked<6);assert.deepEqual(doc(result.places[0]),result);
});
