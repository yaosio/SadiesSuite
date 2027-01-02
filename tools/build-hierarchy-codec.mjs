// Optional experiment: encode opaque records from existing hierarchy packages.
// Original packets and manifest remain intact. Reconstruct the byte layout
// expected by the existing streaming renderer, retaining exact oriented
// triangle/position/normal/color multisets despite reordering.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {resolve,dirname} from 'node:path';import {gzipSync,gunzipSync} from 'node:zlib';import {MeshoptEncoder as E,MeshoptDecoder as D} from 'meshoptimizer';import assert from 'node:assert/strict';
import {packFile,publishPack} from './immutable-pack.mjs';
await Promise.all([E.ready,D.ready]);
const path=resolve(process.argv[2]??'content/storybook-assets/tableware-hierarchy/tableware-hierarchy.json'),base=dirname(path),m=JSON.parse(await readFile(path,'utf8')),output=path.replace(/-hierarchy\.json$/,'-codec.json');
const records=new Map();for(const d of [...m.nodes.map(n=>n.geometry),...m.fine.filter(Boolean),...Object.values(m.leafExact??{})]){if(d.pack===0)continue;if(!records.has(d.pack))records.set(d.pack,[]);records.get(d.pack).push(d)}
const result={format:'meshopt-hierarchy-v1',sourceHash:m.sourceHash,packs:{}};
const check=process.argv.includes('--check');
let oldBytes=0,newBytes=0,recordsCount=0,cacheHits=0;
// Only the full-suite runner supplies a fresh, private, per-run directory.
// The identity includes every compressed source byte and every ordered
// record descriptor. Each unique input still performs the complete proof.
const cacheDir=check&&process.env.SADIES_CODEC_RUN_CACHE;
async function encodeOnce(orig,ds){
 const path=cacheDir&&resolve(cacheDir,createHash('sha256').update(String(orig.length)+':').update(orig).update(JSON.stringify(ds)).digest('hex')+'.json');
 if(path){try{const saved=JSON.parse(await readFile(path,'utf8'));cacheHits++;return {...saved,gz:Buffer.from(saved.gz,'base64')}}catch(e){if(e.code!=='ENOENT')throw e}}
 const encoded=encodePack(orig,ds);
 if(path){const tmp=path+'.'+process.pid;await writeFile(tmp,JSON.stringify({...encoded,gz:encoded.gz.toString('base64')}));await rename(tmp,path)}
 return encoded;
}
function canonical(v,ix){
 // Exactly the same oriented triangle multiset; one key per distinct input
 // vertex instead of formatting the same 12 bytes once per triangle corner.
 const keys=Array.from({length:v.length/12},(_,i)=>Buffer.from(v.buffer,v.byteOffset+i*12,12).toString('hex')),x=new Array(ix.length/3);
 for(let i=0;i<ix.length;i+=3){const a=keys[ix[i]],b=keys[ix[i+1]],c=keys[ix[i+2]];if(a===undefined||b===undefined||c===undefined)throw Error('invalid triangle index');
  const first=a+':'+b+':'+c,second=b+':'+c+':'+a,third=c+':'+a+':'+b;x[i/3]=first<second?(first<third?first:third):(second<third?second:third);
 }return x.sort();
}
function encodePack(orig,ds){const b=gunzipSync(orig),parts=[],descs=[];let cursor=0;
 for(const d of ds){const v=new Uint8Array(d.vertices*12),ix=new Uint32Array(d.indices),I=d.index32?Uint32Array:Uint16Array;
  for(let i=0;i<d.vertices;i++){v.set(b.subarray(d.offsets[0]+i*6,d.offsets[0]+i*6+6),i*12);v.set(b.subarray(d.offsets[1]+i*3,d.offsets[1]+i*3+3),i*12+6);v.set(b.subarray(d.offsets[2]+i*3,d.offsets[2]+i*3+3),i*12+9)}
  for(let i=0;i<d.indices;i++)ix[i]=d.index32?b.readUInt32LE(d.offsets[3]+4*i):b.readUInt16LE(d.offsets[3]+2*i);
  const next=new Uint32Array(ix),[remap,used]=E.reorderMesh(next,true,false),a=new Uint8Array(used*12);
  for(let i=0;i<remap.length;i++)if(remap[i]<used)a.set(v.subarray(i*12,i*12+12),remap[i]*12);
  const vb=E.encodeVertexBuffer(a,used,12),ib=E.encodeIndexBuffer(new Uint8Array(I.from(next).buffer),next.length,I.BYTES_PER_ELEMENT),dv=new Uint8Array(a.length),di=new Uint8Array(next.length*I.BYTES_PER_ELEMENT);
  D.decodeVertexBuffer(dv,used,12,vb);D.decodeIndexBuffer(di,next.length,I.BYTES_PER_ELEMENT,ib);assert.deepEqual(dv,a);assert.deepEqual(canonical(v,ix),canonical(dv,new I(di.buffer)));
  descs.push([d.offsets,used,d.indices,I.BYTES_PER_ELEMENT,cursor,vb.length,ib.length]);parts.push(vb,ib);cursor+=vb.length+ib.length;
 }
 return {gz:gzipSync(Buffer.concat(parts),{level:9}),decodedBytes:b.length,encodedBytes:cursor,descs};
}
for(const [id,ds] of records){const orig=await readFile(resolve(base,m.packs[id].file.split('?')[0])),{gz,decodedBytes,encodedBytes,descs}=await encodeOnce(orig,ds);recordsCount+=ds.length;if(gz.length>=orig.length)continue;
 const file=packFile(gz,'.meshopt.gz');
 result.packs[id]={file,decodedBytes,encodedBytes,packedBytes:gz.length,records:descs};oldBytes+=orig.length;newBytes+=gz.length;
 if(check)assert.deepEqual(gz,await readFile(resolve(base,file)));else await publishPack(resolve(base,file),gz,b=>b.equals(gz));
}
const content=JSON.stringify(result)+'\n';if(check)assert.equal(content,await readFile(output,'utf8'));else await writeFile(output,content);
console.log(JSON.stringify({packs:Object.keys(result.packs).length,records:recordsCount,oldBytes,newBytes,metadataBytes:Buffer.byteLength(content),saved:oldBytes-newBytes,cacheHits}));
