// Offline experiment: existing quantized hierarchy packets, no new assets.
// Cache model is a proxy, not measured GPU time.
import {readFile} from 'node:fs/promises';import {resolve,dirname} from 'node:path';import {gzipSync,gunzipSync} from 'node:zlib';import {MeshoptEncoder as E,MeshoptDecoder as D} from 'meshoptimizer';import assert from 'node:assert/strict';
await Promise.all([E.ready,D.ready]);
const base=resolve('content/storybook-assets'),review=JSON.parse(await readFile(resolve(base,'review-scenes.json'),'utf8'));
function cacheMiss(ix,n){let hits=0,c=[];for(const j of ix){const k=c.indexOf(j);if(k>=0){hits++;c.splice(k,1)}c.unshift(j);if(c.length>n)c.pop()}return ix.length-hits}
function triangles(v,ix){const keys=[];for(let t=0;t<ix.length;t+=3){const a=[0,1,2].map(i=>Buffer.from(v.subarray(ix[t+i]*12,(ix[t+i]+1)*12)).toString('hex'));keys.push([a.join(':'),[a[1],a[2],a[0]].join(':'),[a[2],a[0],a[1]].join(':')].sort()[0])}return keys.sort()}
const results=[];
for(const key of Object.keys(review).filter(k=>review[k].hierarchy)){
 const path=resolve(base,review[key].hierarchy),m=JSON.parse(await readFile(path,'utf8')),files=await Promise.all(m.packs.map(x=>readFile(resolve(dirname(path),x.file.split('?')[0])))),packs=files.map(gunzipSync);
 for(const [kind,desc] of [['proxy',m.nodes.map(n=>n.geometry)],['parts',m.fine.filter(Boolean)],['exact',Object.values(m.leafExact??{})]]){
  if(!desc.length)continue;let verts=0,tris=0,miss16=0,miss32=0,new16=0,new32=0,sourceBytes=0,encodedBytes=0,decodeMs=0,encodeMs=0;const original=new Map(),reordered=new Map(),encoded=new Map();
  for(const d of desc){const b=packs[d.pack],v=new Uint8Array(d.vertices*12),ix=new Uint32Array(d.indices),n=d.vertices*3;for(let i=0;i<d.vertices;i++){v.set(b.subarray(d.offsets[0]+i*6,d.offsets[0]+i*6+6),i*12);v.set(b.subarray(d.offsets[1]+i*3,d.offsets[1]+i*3+3),i*12+6);v.set(b.subarray(d.offsets[2]+i*3,d.offsets[2]+i*3+3),i*12+9)}
   for(let i=0;i<d.indices;i++)ix[i]=d.index32?b.readUInt32LE(d.offsets[3]+i*4):b.readUInt16LE(d.offsets[3]+i*2);
   const I=d.index32?Uint32Array:Uint16Array;const input=Buffer.from(I.from(ix).buffer);const t=performance.now(),next=new Uint32Array(ix),[remap,used]=E.reorderMesh(next,true,false),a=new Uint8Array(used*12);for(let i=0;i<remap.length;i++)if(remap[i]<used)a.set(v.subarray(i*12,i*12+12),remap[i]*12);assert.deepEqual(triangles(a,next),triangles(v,ix));
   const out=Buffer.from(I.from(next).buffer),vc=E.encodeVertexBuffer(a,used,12),ic=E.encodeIndexBuffer(out,next.length,I.BYTES_PER_ELEMENT),header=Buffer.alloc(8);header.writeUInt32LE(vc.byteLength);header.writeUInt32LE(ic.byteLength,4);encodeMs+=performance.now()-t;
   const dv=new Uint8Array(a.byteLength),di=new Uint8Array(out.byteLength),u=performance.now();D.decodeVertexBuffer(dv,used,12,vc);D.decodeIndexBuffer(di,next.length,I.BYTES_PER_ELEMENT,ic);decodeMs+=performance.now()-u;assert.deepEqual(dv,a);assert.deepEqual(triangles(dv,new I(di.buffer)),triangles(a,next));
   const append=(map,arr)=>{if(!map.has(d.pack))map.set(d.pack,[]);map.get(d.pack).push(...arr)};append(original,[v,input]);append(reordered,[a,out]);append(encoded,[header,vc,ic]);
   verts+=d.vertices;tris+=ix.length/3;miss16+=cacheMiss(ix,16);miss32+=cacheMiss(ix,32);new16+=cacheMiss(next,16);new32+=cacheMiss(next,32);sourceBytes+=v.byteLength+input.byteLength;encodedBytes+=vc.byteLength+ic.byteLength+8;
  }
  const zipped=map=>[...map.values()].reduce((n,a)=>n+gzipSync(Buffer.concat(a),{level:9}).length,0);
  results.push({scene:key,kind,meshes:desc.length,verts,tris,miss16,new16,miss32,new32,sourceBytes,encodedBytes,originalInterleavedGzip:zipped(original),reorderedInterleavedGzip:zipped(reordered),meshoptGzip:zipped(encoded),actualPackGzip:[...original.keys()].reduce((n,i)=>n+files[i].length,0),decodeMs:+decodeMs.toFixed(2),encodeAndProofMs:+encodeMs.toFixed(2)});
 }
}
console.log(JSON.stringify(results,null,2));
