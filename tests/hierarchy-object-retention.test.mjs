import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import * as T from '../vendor/three.module.min.js';

const base=new URL('../content/storybook-assets/',import.meta.url),registry=JSON.parse(await readFile(new URL('review-scenes.json',base),'utf8'));
// Independent geometry oracle: read original GLB bytes rather than trusting
// compiler object labels. The renderer's fixed quantized attribute layout
// lets each displayed proxy triangle be traced back to its placed asset.
async function sourceParts(spec){
 const layouts=spec.benchmarkLayouts??[{layout:spec.layout}],groups=await Promise.all(layouts.map(async q=>{const rows=JSON.parse(await readFile(new URL(q.layout,base),'utf8'));return rows.map(p=>({...p,at:p.at.map((x,i)=>x+(q.offset?.[i]??0))}))})),placements=groups.flat();
 const parts=[],cache=new Map();
 for(const [owner,placement] of placements.entries()){
  const path=placement.path.replace(/^content\/storybook-assets\//,'');let file=cache.get(path);
  if(!file){const b=await readFile(new URL(path,base)),n=b.readUInt32LE(12);file={b,g:JSON.parse(b.subarray(20,20+n)),bin:28+n};cache.set(path,file)}
  const {b,g,bin}=file,outer=new T.Matrix4().makeRotationY(placement.yaw??0);outer.setPosition(...placement.at);
  const acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,offset:bin+(v.byteOffset??0)+(a.byteOffset??0)}};
  for(const o of g.nodes){
   const pr=g.meshes[o.mesh].primitives[0],color=g.materials[pr.material].pbrMetallicRoughness.baseColorFactor,pp=acc(pr.attributes.POSITION),nn=acc(pr.attributes.NORMAL),cl=pr.attributes.COLOR_0===undefined?null:acc(pr.attributes.COLOR_0),matrix=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])).premultiply(outer),normal=new T.Matrix3().getNormalMatrix(matrix),p=new Float32Array(pp.a.count*3),n=new Float32Array(p.length),c=new Float32Array(p.length),v=new T.Vector3();
   for(let j=0;j<pp.a.count;j++){const k=j*3;v.set(b.readFloatLE(pp.offset+j*12),b.readFloatLE(pp.offset+j*12+4),b.readFloatLE(pp.offset+j*12+8)).applyMatrix4(matrix).toArray(p,k);v.set(b.readFloatLE(nn.offset+j*12),b.readFloatLE(nn.offset+j*12+4),b.readFloatLE(nn.offset+j*12+8)).applyMatrix3(normal).normalize().toArray(n,k);for(let t=0;t<3;t++)c[k+t]=color[t]*(cl?b.readUInt8(cl.offset+k+t)/255:1)}
   parts.push({owner,p,n,c,opaque:color[3]>=1});
  }
 }
 return {parts,placements}
}
// Each key is an exact integer (at most 48 bits). Reject unmatched
// positions before quantizing normal/color; no hash or tolerance collision.
const positionKey=(x,y,z)=>x+65536*y+4294967296*z;
const attributeKey=(nx,ny,nz,r,g,b)=>(nx+128)+256*(ny+128)+65536*(nz+128)+16777216*r+4294967296*g+1099511627776*b;
const q=(v,lo,hi)=>Math.round(65535*Math.max(0,Math.min(1,(v-lo)/Math.max(1e-9,hi-lo))));
const normalByte=v=>Math.round(127*Math.max(-1,Math.min(1,v)));
const colorByte=v=>Math.round(255*Math.max(0,Math.min(1,v)));
function nondegenerate(p,a,b,c){const x=p[b*3]-p[a*3],y=p[b*3+1]-p[a*3+1],z=p[b*3+2]-p[a*3+2],X=p[c*3]-p[a*3],Y=p[c*3+1]-p[a*3+1],Z=p[c*3+2]-p[a*3+2];return y*Z-z*Y!==0||z*X-x*Z!==0||x*Y-y*X!==0}

test('every actual packed proxy represents every intersecting object, with bounded unique rescue faces',async()=>{
 const fixtures=Object.entries(registry).filter(([,s])=>s.preserveObjectProxies);assert.ok(fixtures.some(([key])=>key==='flowerbeds'));
 for(const [key,spec] of fixtures){
  const {parts,placements}=await sourceParts(spec),url=new URL(spec.hierarchy,base),meta=JSON.parse(await readFile(url)),packs=new Map(),all=id=>meta.nodes[id].parts??meta.nodes[id].children.flatMap(all);
  assert.equal(placements.length,spec.objects);assert.equal(parts.length,meta.partCount);
  assert.deepEqual(parts.flatMap((p,i)=>p.opaque?[i]:[]),meta.opaqueParts);
  const visit=async id=>{
   const n=meta.nodes[id],source=all(id).map(i=>parts[i]),expected=new Set(source.map(p=>p.owner)),d=n.geometry,[po,no,co,io]=d.offsets,box=n.bounds;
   assert.equal(n.objectCount,expected.size,key+' node '+id);assert.ok(n.rescuedObjects<=expected.size);assert.ok(n.rescuedTriangles<=24*n.rescuedObjects);
   if(!packs.has(d.pack))packs.set(d.pack,gunzipSync(await readFile(new URL(meta.packs[d.pack].file,url))));
   const raw=packs.get(d.pack),pos=new Uint16Array(d.vertices*3),keys=[],byPosition=new Map(),ownersByVertex=[];let nextKey=0;
   for(let i=0;i<d.vertices;i++){
    const j=i*3,x=raw.readUInt16LE(po+j*2),y=raw.readUInt16LE(po+j*2+2),z=raw.readUInt16LE(po+j*2+4);pos[j]=x;pos[j+1]=y;pos[j+2]=z;
    const pk=positionKey(x,y,z),ak=attributeKey(raw.readInt8(no+j),raw.readInt8(no+j+1),raw.readInt8(no+j+2),raw.readUInt8(co+j),raw.readUInt8(co+j+1),raw.readUInt8(co+j+2));
    let attrs=byPosition.get(pk);if(!attrs)byPosition.set(pk,attrs=new Map());let entry=attrs.get(ak);if(!entry)attrs.set(ak,entry={id:nextKey++,owners:new Set()});keys.push(entry.id);ownersByVertex.push(entry.owners);
   }
   for(const part of source){const {p,n,c}=part;for(let j=0;j<p.length;j+=3){
    const attrs=byPosition.get(positionKey(q(p[j],box[0],box[3]),q(p[j+1],box[1],box[4]),q(p[j+2],box[2],box[5])));if(!attrs)continue;
    attrs.get(attributeKey(normalByte(n[j]),normalByte(n[j+1]),normalByte(n[j+2]),colorByte(c[j]),colorByte(c[j+1]),colorByte(c[j+2])))?.owners.add(part.owner);
   }}
   // All proxy vertices derive from the source parts belonging to this
   // exact node, including vertex-colored stepping stones.
   assert.ok(ownersByVertex.every(o=>o.size),key+' node '+id+' contains a non-source vertex');
   const represented=new Set(),seen=new Set(),read=i=>d.index32?raw.readUInt32LE(io+i*4):raw.readUInt16LE(io+i*2);
   assert.equal(d.indices,n.triangles*3);
   for(let i=0;i<d.indices;i+=3){const a=read(i),b=read(i+1),c=read(i+2);assert.ok(Math.max(a,b,c)<d.vertices);
    const x=keys[a],y=keys[b],z=keys[c],lo=Math.min(x,y,z),hi=Math.max(x,y,z),unique=lo+'|'+(x+y+z-lo-hi)+'|'+hi,area=nondegenerate(pos,a,b,c);if(i/3>=n.triangles-n.rescuedTriangles){assert.ok(area,key+' degenerate rescue '+id);assert.ok(!seen.has(unique),key+' duplicate rescue '+id)}seen.add(unique);
    if(area)for(const owner of ownersByVertex[a])if(ownersByVertex[b].has(owner)&&ownersByVertex[c].has(owner))represented.add(owner);
   }
   assert.deepEqual([...expected].filter(owner=>!represented.has(owner)).map(i=>placements[i].path),[],key+' missing objects in node '+id);
   for(const child of n.children)await visit(child);
  };
  await visit(meta.detailRoot??meta.root);
  assert.equal(meta.nodes[meta.root].objectTriangles.length,spec.objects,'far representation remains complete');
  assert.equal(Object.values(meta.leafExact).reduce((s,d)=>s+d.triangles,0),meta.opaqueTriangles,'exact detail remains complete');
 }
});

// Spatial exact pages share HTTP overhead without changing the per-leaf
// byte contract or requiring a full-scene download for one detail record.
test('grouped exact pages cover each leaf once, with bounded and aligned non-overlapping arrays',async()=>{
 const registry=JSON.parse(await readFile(new URL('../content/storybook-assets/review-scenes.json',import.meta.url)));
 for(const [name,spec] of Object.entries(registry))if(spec.leafPageBytes){
  const m=JSON.parse(await readFile(new URL('../content/storybook-assets/'+spec.hierarchy,import.meta.url))),leaves=m.nodes.filter(n=>n.parts),groups=new Map();
  assert.equal(Object.keys(m.leafExact).length,leaves.length,name);
  for(const n of leaves){const d=m.leafExact[n.id];assert.ok(d,name+' '+n.id);assert.equal(d.triangles,n.rawTriangles);assert.equal(d.indices,d.triangles*3);if(!groups.has(d.pack))groups.set(d.pack,[]);groups.get(d.pack).push(d)}
  assert.ok(groups.size<=Math.ceil(leaves.length/3),name+' too many requests');
  let last=-1;
  for(const [id,ds] of groups){assert.ok(id>last,name+' noncontiguous traversal');last=id;const p=m.packs[id];assert.ok(p.bytes<=spec.leafPageBytes||ds.length===1,name+' oversized page');let end=0;
   for(const d of ds){const lengths=[d.vertices*6,d.vertices*3,d.vertices*3,d.indices*(d.index32?4:2)];for(let i=0;i<4;i++){assert.equal(d.offsets[i]%4,0);assert.ok(d.offsets[i]>=end&&d.offsets[i]-end<4);end=d.offsets[i]+lengths[i]} }
   assert.equal(end,p.bytes);
  }
 }
});
