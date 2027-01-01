// Standalone object-level LOD experiment. Compile each authored master once;
// no cross-object triangle simplification or placement duplication.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {MeshoptSimplifier as S} from 'meshoptimizer';
import * as T from '../vendor/three.module.min.js';
await S.ready;
const registry=JSON.parse(await readFile('content/storybook-assets/review-scenes.json','utf8')),scene=process.argv.find(s=>s.startsWith('--scene='))?.slice(8)??'orchard-pond',spec=registry[scene];if(!spec)throw Error('Unknown fixture');
const out=resolve('content/object-cover-study',scene),base='content/storybook-assets/',layouts=spec.benchmarkLayouts??[{layout:spec.layout}],placements=(await Promise.all(layouts.map(async l=>JSON.parse(await readFile(base+l.layout)).map(p=>({...p,at:p.at.map((x,i)=>x+(l.offset?.[i]??0))}))))).flat(),paths=[...new Set(placements.map(p=>p.path))];
const check=process.argv.includes('--check');if(!check)await mkdir(out,{recursive:true});const manifest={type:'object-cover-v1',scene,spacing:spec.spacing,side:spec.side,focusY:spec.focusY,assets:[],placements:placements.map(p=>({asset:paths.indexOf(p.path),at:p.at,yaw:p.yaw??0})),packs:[]};
const digest=createHash('sha256').update('object-cover-v1');const pages=[{chunks:[],bytes:0}];let finePage=1;
function pack(page,p,n,c,indices,b){
 let q=pages[page]??(pages[page]={chunks:[],bytes:0});const verts=p.length/3,position=new Uint16Array(p.length),normal=new Int8Array(p.length),color=new Uint8Array(c.length);for(let j=0;j<p.length;j++){const k=j%3;position[j]=Math.round(65535*Math.max(0,Math.min(1,(p[j]-b[k])/Math.max(1e-9,b[k+3]-b[k]))));normal[j]=Math.round(127*Math.max(-1,Math.min(1,n[j])));color[j]=Math.round(255*Math.max(0,Math.min(1,c[j])))}
 const ix=verts<65536?Uint16Array.from(indices):Uint32Array.from(indices),offsets=[];for(const a of [position,normal,color,ix]){const pad=(4-q.bytes%4)%4;if(pad)q.chunks.push(Buffer.alloc(pad));q.bytes+=pad;offsets.push(q.bytes);const d=Buffer.from(a.buffer,a.byteOffset,a.byteLength);q.bytes+=d.length;q.chunks.push(d)}
 return {pack:page,offsets,bounds:b,vertices:verts,indices:ix.length,index32:ix instanceof Uint32Array,triangles:ix.length/3,bytes:position.byteLength+normal.byteLength+color.byteLength+ix.byteLength}
}
function compact(p,n,c,ix){const map=new Map(),P=[],N=[],C=[],I=[];for(const x of ix){let i=map.get(x);if(i===undefined){i=map.size;map.set(x,i);P.push(...p.subarray(3*x,3*x+3));N.push(...n.subarray(3*x,3*x+3));C.push(...c.subarray(3*x,3*x+3))}I.push(i)}return [P,N,C,I]}
for(const path of paths){
 const raw=await readFile(path);digest.update(raw);const len=raw.readUInt32LE(12),g=JSON.parse(raw.subarray(20,20+len)),bin=28+len,read=i=>{const a=g.accessors[i],bv=g.bufferViews[a.bufferView],off=raw.byteOffset+bin+(bv.byteOffset??0)+(a.byteOffset??0),count=a.count*(a.type==='VEC3'?3:1);return a.componentType===5126?new Float32Array(raw.buffer,off,count):a.componentType===5121?new Uint8Array(raw.buffer,off,count):a.componentType===5125?new Uint32Array(raw.buffer,off,count):new Uint16Array(raw.buffer,off,count)};
 const pp=[],nn=[],cc=[],ii=[],b=new T.Box3(),v=new T.Vector3(),normal=new T.Vector3();
 for(const o of g.nodes){const pr=g.meshes[o.mesh].primitives[0],baseColor=g.materials[pr.material].pbrMetallicRoughness.baseColorFactor;if(baseColor[3]!==1)throw Error('Study only supports opaque masters');
  const p=read(pr.attributes.POSITION),n=read(pr.attributes.NORMAL),c=pr.attributes.COLOR_0!==undefined?read(pr.attributes.COLOR_0):null,ix=read(pr.indices),mat=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),nm=new T.Matrix3().getNormalMatrix(mat),offset=pp.length/3;
  for(let j=0;j<p.length;j+=3){v.fromArray(p,j).applyMatrix4(mat);b.expandByPoint(v);pp.push(...v.toArray());normal.fromArray(n,j).applyMatrix3(nm).normalize();nn.push(...normal.toArray());for(let k=0;k<3;k++)cc.push(baseColor[k]*(c?c[j+k]/255:1))}
  for(const x of ix)ii.push(offset+x)
 }
 const bounds=[...b.min.toArray(),...b.max.toArray()],diam=b.getSize(new T.Vector3()).length(),p=Float32Array.from(pp),n=Float32Array.from(nn),c=Float32Array.from(cc),ix=Uint32Array.from(ii),attrs=new Float32Array(p.length*2);
 for(let j=0;j<p.length/3;j++){attrs.set(n.subarray(3*j,3*j+3),6*j);attrs.set(c.subarray(3*j,3*j+3),6*j+3)}
 // One object is one independent simplification domain. Even a tiny
 // cup is a real coarse mesh, never a single rescue triangle in a town.
 const lod=[];
 for(const [level,ratio,tol] of [[0,.10,.07],[1,.30,.025],[2,1,0]]){
  const [indices,error]=level===2?[ix,0]:S.simplifyWithAttributes(ix,p,3,attrs,6,[.35,.35,.35,.8,.8,.8],null,Math.min(ix.length,Math.max(36,Math.floor(ix.length*ratio/3)*3)),diam*tol,['ErrorAbsolute','Permissive']);
  if(indices.length<3)throw Error('Lost object '+path);
  const data=compact(p,n,c,indices);if(level&&pages[finePage]?.bytes>192*1024)finePage++;
  const d=pack(level?finePage:0,...data,bounds);d.error=Math.max(error,diam*tol*.4,diam/65535);lod.push(d)
 }
 manifest.assets.push({id:path.split('/').at(-1).replace('.glb',''),bounds,diam,lod});
}
digest.update(JSON.stringify(manifest.placements));manifest.sourceHash=digest.digest('hex');
for(let i=0;i<pages.length;i++){const p=pages[i],buf=gzipSync(Buffer.concat(p.chunks),{level:9}),file='page-'+i+'.bin.gz';if(check){const actual=await readFile(resolve(out,file));if(!actual.equals(buf))throw Error('stale object page '+file)}else await writeFile(resolve(out,file),buf);manifest.packs.push({file,bytes:p.bytes,packedBytes:buf.length})}
const text=JSON.stringify(manifest)+'\n';if(check){if(await readFile(resolve(out,'manifest.json'),'utf8')!==text)throw Error('stale object manifest')}else await writeFile(resolve(out,'manifest.json'),text);
const rows=[0,1,2].map(k=>({level:k,triangles:manifest.assets.reduce((s,a)=>s+a.lod[k].triangles,0),bytes:manifest.assets.reduce((s,a)=>s+a.lod[k].bytes,0)}));console.log(JSON.stringify({scene,assets:manifest.assets.length,placements:manifest.placements.length,rows,pages:manifest.packs.length,cover:manifest.packs[0],sourceHash:manifest.sourceHash}));
