import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
import {paintGeometryFrom,createSurfacePainter} from '../packages/view3d/surface-paint.js';
import {makePiece,surfaceProjection} from '../packages/model/index.js';

test('paint atlas gives actual surface triangles separate directional islands without changing base UVs',()=>{
 const library=createPieceLibrary();
 try{
  for(const shape of ['block','slab','cylinder','sphere','wedge','cone','dome','pyramid']){
   const mesh=library.meshFor({...makePiece(shape),position:[0,1,0]}),base=mesh.geometry,oldUV=base.attributes.uv.array.slice();
   const atlas=paintGeometryFrom(base),positions=atlas.attributes.position,uv=atlas.attributes.uv;
   const faces=new Set();
   for(let i=0;i<positions.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(positions,i+j));
    const cross=b.clone().sub(a).cross(c.clone().sub(a));if(cross.lengthSq()<1e-16)continue;
    const n=cross.normalize().toArray();
    for(let j=0;j<3;j++){
     const q=surfaceProjection([a,b,c][j].toArray(),n),col=q.face%3,row=Math.floor(q.face/3);faces.add(q.face);
     const expectedU=(col*128+3+q.u/1024*122)/384;
     const expectedV=(row*128+3+q.v/1024*122)/256;
     assert.ok(Math.abs(uv.getX(i+j)-expectedU)<1e-6&&Math.abs(uv.getY(i+j)-expectedV)<1e-6,shape+' paint UV matches hit projection');
    }
   }
   assert.ok(faces.size>=4);
   assert.deepEqual(base.attributes.uv.array,oldUV,'base material UV untouched');
   atlas.dispose();
  }
 }finally{library.dispose()}
});

test('identical painting shares an immutable atlas, editing one copy isolates it',()=>{
 const old=globalThis.document,calls=[];
 const noop=()=>{};
 const ctx={clearRect:noop,save:noop,beginPath:noop,rect:noop,clip:noop,moveTo:noop,lineTo:noop,stroke:noop,arc:noop,fill:noop,restore:noop};
 globalThis.document={createElement(name){assert.equal(name,'canvas');calls.push(name);return {getContext:()=>ctx}}};
 const painter=createSurfacePainter(),geometry=new THREE.BoxGeometry(1,1,1),base=new THREE.MeshBasicMaterial();
 const a=new THREE.Mesh(geometry,base),b=new THREE.Mesh(geometry,base),c=new THREE.Mesh(geometry,base);
 const art=[{face:5,color:'#abcdef',width:44,points:[[200,200],[800,800]]}];
 try{
  painter.update(a,art);painter.update(b,structuredClone(art));painter.update(c,art);
  assert.equal(calls.length,1);assert.equal(a.children[0].material,b.children[0].material);
  const shared=a.children[0].material,texture=shared.map,atlasGeometry=a.children[0].geometry;let disposed=0,geoDisposed=0;texture.addEventListener('dispose',()=>disposed++);atlasGeometry.addEventListener('dispose',()=>geoDisposed++);
  assert.equal(b.children[0].geometry,atlasGeometry);assert.equal(c.children[0].geometry,atlasGeometry);
  painter.update(a,[{...art[0],color:'#123456'}]);assert.equal(calls.length,2);assert.notEqual(a.children[0].material,shared);assert.equal(b.children[0].material,shared);assert.equal(disposed,0);
  painter.remove(b);assert.equal(disposed,0);assert.equal(geoDisposed,0);painter.remove(c);assert.equal(disposed,1);assert.equal(geoDisposed,0);
  painter.update(a,art);assert.equal(calls.length,3);assert.notEqual(a.children[0].material,shared);painter.remove(a);assert.equal(geoDisposed,1);
 }finally{painter.dispose();geometry.dispose();base.dispose();if(old===undefined)delete globalThis.document;else globalThis.document=old}
});

test('one painted island submits only that face, with unchanged UV mapping',()=>{
 const base=new THREE.BoxGeometry(1,1,1),all=paintGeometryFrom(base),one=paintGeometryFrom(base,1<<5);assert.equal(all.attributes.position.count/3,12);assert.equal(one.attributes.position.count/3,2);
 for(let i=0;i<one.attributes.position.count;i++)assert.ok(Math.abs(one.attributes.position.getZ(i)-.5)<1e-7);
 all.dispose();one.dispose();base.dispose()
});
