import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {bendGeometry,cloneBentGeometry,updateBentGeometry} from '../packages/view3d/direct-warp.js';
const joints={axis:0,center:0,turns:Array.from({length:12},(_,i)=>[i,.04])};
const patch={joints,axis:0,sign:1,end:27.5,crossMin:-1.25,crossMax:1.25,openMin:true,openMax:true,residual:.3};
test('elastic end pull leaves distant articulated sections on the original exact one-axis tessellation',()=>{
 const source=new THREE.BoxGeometry(2.5,2,2.5),matrix=new THREE.Matrix4().makeTranslation(5,1,0);
 const original=bendGeometry(source,matrix,0,{joints}),live=bendGeometry(source,matrix,0,patch),version=live.attributes.position.version;
 assert.deepEqual(live.index.array,original.index.array);
 assert.deepEqual(live.attributes.position.array,original.attributes.position.array);
 assert.deepEqual(live.attributes.normal.array,original.attributes.normal.array);
 assert.ok(updateBentGeometry(live,source,matrix,0,{...patch,residual:1.2}));
 assert.equal(live.attributes.position.version,version);
 const next={...joints,turns:joints.turns.map(([i,t])=>[i,i>=9?t+.02:t])};
 assert.ok(updateBentGeometry(live,source,matrix,0,{...patch,joints:next,residual:.9}));
 assert.equal(live.attributes.position.version,version);
 const close=new THREE.Matrix4().makeTranslation(27.5,1,0),active=bendGeometry(source,close,0,patch);
 assert.ok(updateBentGeometry(active,source,close,0,{...patch,residual:1.2}));
 const fresh=bendGeometry(source,close,0,{...patch,residual:1.2});
 assert.deepEqual(active.attributes.position.array,fresh.attributes.position.array);
 assert.deepEqual(active.attributes.normal.array,fresh.attributes.normal.array);
 for(const g of [source,original,live,active,fresh])g.dispose()
});
test('cutaway clone owns its deformable buffers but retains the exact section basis',()=>{
 const source=new THREE.BoxGeometry(2.5,2,2.5),matrix=new THREE.Matrix4().makeTranslation(7.5,1,0),a=bendGeometry(source,matrix,0,{joints}),copy=cloneBentGeometry(a),before=a.attributes.position.array.slice();
 assert.notEqual(copy.attributes.position.array,a.attributes.position.array);
 assert.deepEqual(copy.attributes.position.array,before);
 const next={...joints,turns:joints.turns.map(([i,t])=>[i,t+.1])};
 assert.ok(updateBentGeometry(copy,source,matrix,0,{joints:next}));
 const fresh=bendGeometry(source,matrix,0,{joints:next});
 assert.deepEqual(copy.attributes.position.array,fresh.attributes.position.array);
 assert.deepEqual(copy.attributes.normal.array,fresh.attributes.normal.array);
 assert.deepEqual(a.attributes.position.array,before);
 for(const g of [source,a,copy,fresh])g.dispose()
});

test('full-width terminal deformation and ordinary joint share a section, with scalar-equivalent geometry',()=>{
 for(const axis of [0,1]){
  const j={...joints,axis},v={...patch,joints:j,axis},source=new THREE.BoxGeometry(2.5,2,2.5),matrix=new THREE.Matrix4().makeTranslation(axis?0:27.5,1,axis?27.5:0),a=bendGeometry(source,matrix,0,{joints:j}),index=a.index;
  assert.ok(updateBentGeometry(a,source,matrix,0,v));assert.equal(a.index,index);
  for(const residual of [.3,.9,-.7,0]){
   const next={...v,residual};assert.ok(updateBentGeometry(a,source,matrix,0,next));const scalar=bendGeometry(source,matrix,0,{...next,scalarJoint:true});
   for(const name of ['position','normal'])assert.ok(a.attributes[name].array.every((x,i)=>Math.abs(x-scalar.attributes[name].array[i])<1e-5));
   assert.deepEqual(a.index.array,scalar.index.array);scalar.dispose()
  }
  a.dispose();source.dispose()
 }
});

test('a ray hit recovers its authored triangle even when nearby curved sections have other inverse branches',async()=>{
 const {flatWarpHit}=await import('../packages/view3d/direct-warp.js'),source=new THREE.BoxGeometry(2.5,2,2.5),matrix=new THREE.Matrix4().makeTranslation(15,1,0),curved=bendGeometry(source,matrix,0,{joints}),straight=bendGeometry(source,matrix,0,{joints:{...joints,turns:joints.turns.map(([i])=>[i,0])}});
 assert.deepEqual(curved.index.array,straight.index.array);
 for(let k=0;k<curved.index.count;k+=Math.max(3,3*Math.floor(curved.index.count/75))){
  const [a,b,c]=curved.index.array.slice(k,k+3),weights=[.2,.3,.5],face={a,b,c},hit=new THREE.Vector3(),expected=new THREE.Vector3();
  for(const [i,index] of [a,b,c].entries()){hit.addScaledVector(new THREE.Vector3().fromBufferAttribute(curved.attributes.position,index),weights[i]);expected.addScaledVector(new THREE.Vector3().fromBufferAttribute(straight.attributes.position,index),weights[i])}
  const flat=flatWarpHit(curved,face,hit);assert.ok(flat&&Math.abs(flat[0]-expected.x)<1e-5&&Math.abs(flat[1]-expected.z)<1e-5,JSON.stringify({flat,expected}))
 }
 for(const g of [curved,straight,source])g.dispose()
});
