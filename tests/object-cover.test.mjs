import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import * as T from '../vendor/three.module.min.js';
const base=new URL('../content/object-cover-study/orchard-pond/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',base))),assetsBase=new URL('../content/storybook-assets/masters/',import.meta.url);
test('independent object cover contains every original catalog master; exact oriented vertices and colors match source',async()=>{
 const packs=await Promise.all(manifest.packs.map(async q=>{const packed=await readFile(new URL(q.file,base)),raw=gunzipSync(packed);assert.equal(packed.length,q.packedBytes);assert.equal(raw.length,q.bytes);return raw}));
 assert.equal(manifest.assets.length,92);assert.equal(manifest.placements.length,145);assert.equal(new Set(manifest.placements.map(x=>x.asset)).size,92);
 for(const a of manifest.assets){
  for(const d of a.lod){assert.ok(d.triangles>0);assert.equal(d.indices,d.triangles*3);assert.deepEqual(d.bounds,a.bounds);const r=packs[d.pack],lens=[d.vertices*6,d.vertices*3,d.vertices*3,d.indices*(d.index32?4:2)];for(let j=0;j<4;j++)assert.ok(d.offsets[j]%4===0&&d.offsets[j]+lens[j]<=r.length,a.id);const read=i=>d.index32?r.readUInt32LE(d.offsets[3]+i*4):r.readUInt16LE(d.offsets[3]+i*2);let area=false;const pos=i=>[0,1,2].map(k=>r.readUInt16LE(d.offsets[0]+(i*3+k)*2));for(let i=0;i<d.indices;i+=3){const ids=[0,1,2].map(j=>read(i+j));assert.ok(ids.every(x=>x<d.vertices));if(!area){const [x,y,z]=ids.map(pos),u=y.map((v,k)=>v-x[k]),v=z.map((v,k)=>v-x[k]);area=u[1]*v[2]!==u[2]*v[1]||u[2]*v[0]!==u[0]*v[2]||u[0]*v[1]!==u[1]*v[0]}}assert.ok(area,a.id+' degenerate LOD')}
  const d=a.lod[2],r=packs[d.pack],b=await readFile(new URL(a.id+'.glb',assetsBase)),len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len)),bin=28+len,v=new T.Vector3(),n=new T.Vector3();
  const acc=i=>{const a=g.accessors[i],view=g.bufferViews[a.bufferView];return {a,off:bin+(view.byteOffset??0)+(a.byteOffset??0)}},idx=(x,i)=>x.a.componentType===5123?b.readUInt16LE(x.off+i*2):b.readUInt32LE(x.off+i*4),vec=(x,i,o)=>o.set(b.readFloatLE(x.off+i*12),b.readFloatLE(x.off+i*12+4),b.readFloatLE(x.off+i*12+8)),q=(x,k)=>Math.round(65535*Math.max(0,Math.min(1,(Math.fround(x)-d.bounds[k])/Math.max(1e-9,d.bounds[k+3]-d.bounds[k]))));
  let offset=0;
  for(const node of g.nodes){
   const p=g.meshes[node.mesh].primitives[0],pos=acc(p.attributes.POSITION),normal=acc(p.attributes.NORMAL),color=p.attributes.COLOR_0===undefined?null:acc(p.attributes.COLOR_0),ix=acc(p.indices),finish=g.materials[p.material].pbrMetallicRoughness.baseColorFactor,m=new T.Matrix4().compose(new T.Vector3().fromArray(node.translation??[0,0,0]),new T.Quaternion().fromArray(node.rotation??[0,0,0,1]),new T.Vector3().fromArray(node.scale??[1,1,1])),nm=new T.Matrix3().getNormalMatrix(m);
   // Independently transform each source vertex once per node. Every
   // oriented triangle corner is still compared, including duplicates.
   const pp=new Uint16Array(pos.a.count*3),nn=new Int8Array(pp.length),cc=new Uint8Array(pp.length);
   for(let source=0;source<pos.a.count;source++){
    vec(pos,source,v).applyMatrix4(m);vec(normal,source,n).applyMatrix3(nm).normalize();for(let k=0;k<3;k++){const i=source*3+k;pp[i]=q(v.getComponent(k),k);nn[i]=Math.round(127*Math.max(-1,Math.min(1,Math.fround(n.getComponent(k)))));cc[i]=Math.round(255*Math.fround(finish[k]*(color?b.readUInt8(color.off+i)/255:1)))}
   }
   for(let i=0;i<ix.a.count;i++){
    const source=idx(ix,i),j=d.index32?r.readUInt32LE(d.offsets[3]+(offset+i)*4):r.readUInt16LE(d.offsets[3]+(offset+i)*2);assert.ok(source<pos.a.count&&j<d.vertices,a.id+' index');
    for(let k=0;k<3;k++){const v=source*3+k;assert.equal(r.readUInt16LE(d.offsets[0]+(j*3+k)*2),pp[v],a.id+' position');assert.equal(r.readInt8(d.offsets[1]+j*3+k),nn[v],a.id+' normal');assert.equal(r.readUInt8(d.offsets[2]+j*3+k),cc[v],a.id+' color')}
   }offset+=ix.a.count
  }assert.equal(offset,d.indices,a.id+' original exact triangle count')
 }
});
