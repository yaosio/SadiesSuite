import test from 'node:test';
import assert from 'node:assert/strict';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
import {makePiece,SHAPES,PALETTE} from '../packages/model/index.js';
test('all primitive geometries have normalized centered extents and bounded triangle counts',()=>{
 const library=createPieceLibrary();
 try{
  for(const shape of Object.keys(SHAPES)){
   const descriptor={...makePiece(shape),position:[0,0,0],size:[1,1,1]};
   const mesh=library.meshFor(descriptor);mesh.geometry.computeBoundingBox();const {min,max}=mesh.geometry.boundingBox;
   for(const axis of ['x','y','z']){assert.ok(Math.abs(min[axis]+.5)<.002,shape+' min');assert.ok(Math.abs(max[axis]-.5)<.002,shape+' max')}
   const tri=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;assert.ok(tri<1500,shape+' too many triangles');
  }
 }finally{library.dispose()}
});
test('placed instances share resources instead of creating bespoke geometry',()=>{
 const lib=createPieceLibrary();
 try{
  const b={...makePiece('block'),position:[0,0,0]};const first=lib.meshFor(b),second=lib.meshFor({...b,position:[2,1,1],size:[2,1,1],rotation:1});
  assert.equal(first.geometry,second.geometry);assert.equal(first.material,second.material);assert.deepEqual(second.position.toArray(),[2,1,1]);assert.equal(second.rotation.y,Math.PI/2);
  let colors=new Set();for(const key of PALETTE){lib.setColor(first,key);colors.add(first.material)}assert.equal(colors.size,PALETTE.length);
  assert.notEqual(first.material,second.material);
 }finally{lib.dispose()}
});

test('independent custom tints preserve material and share cached combinations',()=>{
 const lib=createPieceLibrary();
 try{
  const data={...makePiece('slab','azure','timber','#4078c0'),position:[0,0,0]},a=lib.meshFor(data),b=lib.meshFor(data);
  assert.equal(a.material,b.material);assert.equal(a.material.color.getHexString(),'4078c0');
  lib.setColor(a,'azure','stone','#4078c0');assert.equal(a.material.color.getHexString(),'4078c0');assert.notEqual(a.material,b.material);
  lib.setColor(a,'azure','timber','#4078c0');assert.equal(a.material,b.material);
 }finally{lib.dispose()}
});

test('textureless Node piece materials are not certified for pigment batching',()=>{
 const lib=createPieceLibrary();
 try{const mesh=lib.meshFor({...makePiece('block'),position:[0,0,0]});assert.equal(mesh.material.map,null);assert.equal(lib.tintBatchKey(mesh.material),undefined);assert.equal(lib.tintBatchKey(mesh.material.clone()),undefined)}finally{lib.dispose()}
});
