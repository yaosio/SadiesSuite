import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
import {makePiece,primitiveHull,pieceContains,pieceSupport,emptyDocument,applyCommand,snapPlacement} from '../packages/model/index.js';
const descriptor=(shape,size=[1,1,1],position=[0,0,0],rotation=0,tilt=0)=>({...makePiece(shape),size,position,rotation,tilt});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

test('canonical hulls equal the actual rendered convex surfaces, not their selection boxes',()=>{
 const library=createPieceLibrary();
 try{
  for(const shape of ['block','slab','panel','sphere','cylinder','wedge','cone','dome','pyramid']){
   const canonical=primitiveHull(shape),geo=library.meshFor(descriptor(shape)).geometry;
   const pos=geo.attributes.position,ids=geo.index;
   const verts=Array.from({length:pos.count},(_,i)=>[pos.getX(i),pos.getY(i),pos.getZ(i)]);
   for(const v of verts)for(const plane of canonical.planes)
    assert.ok(dot(v,plane)<=plane[3]+2e-6,shape+' renderer vertex outside canonical hull');
   // Every hull corner exists in the real triangle mesh.
   for(const v of canonical.vertices)assert.ok(verts.some(p=>Math.hypot(p[0]-v[0],p[1]-v[1],p[2]-v[2])<2e-6),shape+' canonical vertex missing from render mesh');
   // Every rendered triangle is a supporting plane for all canonical vertices.
   // Together with vertex equality this excludes dents, loose approximations,
   // and stale model boundaries if a future primitive geometry changes.
   for(let i=0;i<(ids?.count??pos.count);i+=3){
    const points=[0,1,2].map(j=>new THREE.Vector3(...verts[ids?ids.getX(i+j):i+j]));
    const [a,b,c]=points,n=b.clone().sub(a).cross(c.clone().sub(a));
    if(n.length()<1e-10)continue;
    n.normalize();const d=n.dot(a);
    assert.ok(d>=-2e-7,shape+' inverted face');
    for(const p of canonical.vertices)assert.ok(n.x*p[0]+n.y*p[1]+n.z*p[2]<=d+2e-6,shape+' rendered face not convex');
   }
  }
 }finally{library.dispose()}
});
test('visible protrusions in rounded, cylindrical, spherical and wedge corners are legal',()=>{
 for(const shape of ['sphere','cylinder','wedge','block','cone','dome','pyramid']){
  const outer=descriptor(shape,[4,4,4]);
  const center=descriptor('sphere',[.2,.2,.2]);
  assert.ok(pieceContains(outer,center),shape+' true interior');
  const corner=descriptor('block',[.125,.125,.125],[1.92,1.92,1.92]);
  // All these corners fit the axis-aligned selection box but are outside
  // the actual visible primitive (even the block has beveled corners).
  assert.equal(pieceContains(outer,corner),false,shape+' protruding corner');
 }
 let doc=applyCommand(emptyDocument(),{type:'add',...descriptor('sphere',[4,4,4],[0,2,0])});
 doc=applyCommand(doc,{type:'add',...descriptor('block',[.25,.25,.25],[1.8,3.8,1.8])});
 assert.equal(doc.pieces.length,2);
 assert.throws(()=>applyCommand(doc,{type:'move',id:'p2',position:[0,2,0]}),/enclose/);
});
test('containment follows quarter-turn transforms and independent scale',()=>{
 for(let yaw=0;yaw<4;yaw++)for(let tilt=0;tilt<4;tilt++){
  const outer=descriptor('cylinder',[4,2,6],[1,2,3],yaw,tilt);
  assert.ok(pieceContains(outer,descriptor('block',[.5,.5,.5],[1,2,3],3,1)));
  assert.equal(pieceContains(outer,descriptor('block',[5,5,5],[1,2,3])),false);
 }
 const wedge=descriptor('wedge',[4,4,4],[0,0,0],1,0);
 assert.equal(pieceContains(wedge,descriptor('block',[.25,.25,.25],[0,1.7,1.7])),false);
 assert.ok(pieceContains(wedge,descriptor('block',[.25,.25,.25],[0,-1.2,1.2])));
});
test('surface contact is based on directional support of the visible geometry',()=>{
 const library=createPieceLibrary();
 try{
  for(const shape of ['block','panel','sphere','cylinder','wedge','cone','dome','pyramid']){
   const piece=descriptor(shape,[3,1.5,2],[0,0,0],1,1),mesh=library.meshFor(piece);
   mesh.updateMatrixWorld(true);const pos=mesh.geometry.attributes.position;
   const direction=new THREE.Vector3(.6,.7,-.3).normalize(),opposite=direction.clone().negate();
   let max=-Infinity;
   for(let i=0;i<pos.count;i++)max=Math.max(max,new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).dot(opposite));
   assert.ok(Math.abs(pieceSupport(piece,opposite.toArray())-max)<2e-6);
   const point=[0,5,0],result=snapPlacement(piece,{point,normal:direction.toArray()},false);
   assert.ok(Math.abs(dot(result.map((v,i)=>v-point[i]),direction.toArray())-max)<2e-6);
  }
 }finally{library.dispose()}
});
