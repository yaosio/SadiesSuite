import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
import {paintGeometryFrom} from '../packages/view3d/surface-paint.js';
import {makePiece,surfaceProjection} from '../packages/model/index.js';

test('paint atlas gives actual surface triangles separate directional islands without changing base UVs',()=>{
 const library=createPieceLibrary();
 try{
  for(const shape of ['block','slab','cylinder','sphere','wedge']){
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
