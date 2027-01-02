// Offline cluster hierarchy compiler. Source GLB contains rigid TRS nodes and
// single primitive static meshes; transparent parts remain independent.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MeshoptSimplifier as S} from 'meshoptimizer';
import * as T from '../vendor/three.module.min.js';
import {encodePosePalette} from '../packages/view3d/hierarchy-compact.js';
import {packFile,publishPack} from './immutable-pack.mjs';
await S.ready;
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..'),roomArg=process.argv.find(a=>a==='--room'||a.startsWith('--room=')),room=Boolean(roomArg),mixed=room||process.argv.includes('--mixed'),storyBase=resolve(repo,'content/storybook-assets');
const roomKey=roomArg?.split('=')[1]??'room',roomSpec=room?JSON.parse(await readFile(resolve(storyBase,'review-scenes.json'),'utf8'))[roomKey]:null;
if(room&&!roomSpec)throw Error('Unknown review scene '+roomKey);
const base=room?resolve(storyBase,dirname(roomSpec.hierarchy)):resolve(repo,mixed?'content/hero-assets/hierarchy':'content/hierarchy-study'),prefix=room?roomSpec.hierarchy.split('/').at(-1).replace('-hierarchy.json',''):'greenhouse';
let sources;
if(room){const layouts=roomSpec.benchmarkLayouts??[{layout:roomSpec.layout}];sources=(await Promise.all(layouts.map(async q=>JSON.parse(await readFile(resolve(storyBase,q.layout),'utf8')).map(p=>q.offset?{...p,at:p.at.map((x,i)=>x+q.offset[i])}:p)))).flat();
 if(sources.length!==roomSpec.objects||new Set(sources.map(x=>x.path)).size!==roomSpec.types)throw Error('Review fixture counts differ from registry')
}else sources=mixed?JSON.parse(await readFile(resolve(repo,'content/hero-assets/district.json'),'utf8')):[{path:'content/sculta-study/greenhouse.glb',at:[0,0,0]}];
const meshes=[],nodes=[],opaque=[],glass=[],sourceGroups=[],sharedMeshes=new Map(),sourceDigest=createHash('sha256'),v=new T.Vector3(),normal=new T.Vector3();
function bbox(p){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++) {const k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i])}return [...lo.map(v=>Math.floor(v*1e5)/1e5),...hi.map(v=>Math.ceil(v*1e5)/1e5)]}
function union(ids){const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];for(const id of ids){const a=nodes[id].b;for(let k=0;k<3;k++){b[k]=Math.min(b[k],a[k]);b[k+3]=Math.max(b[k+3],a[k+3])}}return b}
const center=b=>b.slice(0,3).map((x,k)=>(x+b[k+3])/2),diam=b=>Math.hypot(...b.slice(0,3).map((x,k)=>b[k+3]-x));
for(const sourceEntry of sources){
 const source=await readFile(resolve(repo,sourceEntry.path));sourceDigest.update(source);if(mixed)sourceDigest.update(JSON.stringify(sourceEntry));
 const len=source.readUInt32LE(12),g=JSON.parse(source.subarray(20,20+len)),bin=28+len,clone=x=>new x.constructor(x),read=i=>{const a=g.accessors[i],b=g.bufferViews[a.bufferView],p=source.byteOffset+bin+(b.byteOffset??0)+(a.byteOffset??0),n=a.count*(a.type==='VEC3'?3:1);return clone(a.componentType===5126?new Float32Array(source.buffer,p,n):new Uint16Array(source.buffer,p,n))};
 const remap=g.meshes.map(m=>{const p=m.primitives[0],c=g.materials[p.material].pbrMetallicRoughness.baseColorFactor,a={p:read(p.attributes.POSITION),n:read(p.attributes.NORMAL),i:read(p.indices),c};
  // Approved botanical meshes have tightly packed normalized RGB bytes.
  // Preserve their exact vertex colors through both reusable and merged paths.
  if(p.attributes.COLOR_0!==undefined){const q=g.accessors[p.attributes.COLOR_0],bv=g.bufferViews[q.bufferView],off=source.byteOffset+bin+(bv.byteOffset??0)+(q.byteOffset??0);if(q.type!=='VEC3'||q.componentType!==5121||!q.normalized||q.count*3!==a.p.length||bv.byteStride!==undefined)throw Error('unsupported vertex color layout');const raw=new Uint8Array(source.buffer,off,q.count*3);a.vc=Float32Array.from(raw,(v,i)=>v/255*c[i%3]);}
  if(!mixed){meshes.push(a);return meshes.length-1}
  const hash=createHash('sha256');for(const arr of [a.p,a.n,a.i])hash.update(Buffer.from(arr.buffer));hash.update(JSON.stringify(c));if(a.vc)hash.update(Buffer.from(a.vc.buffer));const key=hash.digest('hex');if(sharedMeshes.has(key))return sharedMeshes.get(key);const id=meshes.length;meshes.push(a);sharedMeshes.set(key,id);return id
 });
 const group=[];sourceGroups.push(group);
 const placement=new T.Matrix4().makeRotationY(sourceEntry.yaw??0);placement.setPosition(...sourceEntry.at);
 for(const entry of g.nodes){const mesh=remap[entry.mesh],a=meshes[mesh],mat=new T.Matrix4().compose(new T.Vector3().fromArray(entry.translation??[0,0,0]),new T.Quaternion().fromArray(entry.rotation??[0,0,0,1]),new T.Vector3().fromArray(entry.scale??[1,1,1])),nm=new T.Matrix3(),p=new Float32Array(a.p.length),n=new Float32Array(a.n.length);
 if(mixed)mat.premultiply(placement);nm.getNormalMatrix(mat);
 for(let j=0;j<p.length;j+=3){v.fromArray(a.p,j).applyMatrix4(mat).toArray(p,j);normal.fromArray(a.n,j).applyMatrix3(nm).normalize().toArray(n,j)}
 const b=bbox(p),id=nodes.length;nodes.push({p,n,i:a.i,c:a.c,vc:a.vc,b,d:diam(b),mid:center(b),mesh,matrix:mat.toArray(),name:entry.name});(a.c[3]<1?glass:opaque).push(id);if(a.c[3]>=1)group.push(id)
 }
}
// Proxy packs by hierarchy depth. All packed coordinates are local to their
// own conservative AABB; position quantization error is added to the score.
const packs=[],hier=[],preserveObjectProxies=!!roomSpec?.preserveObjectProxies,partObject=[];
if(preserveObjectProxies)sourceGroups.forEach((parts,object)=>parts.forEach(id=>partObject[id]=object));
const RESCUE_TRIANGLES=24;
function pack(depth,p,n,c,idx,b){const v=p.length/3,pos=new Uint16Array(p.length),nor=new Int8Array(n.length),col=new Uint8Array(c.length);
 for(let i=0;i<p.length;i++){const k=i%3;pos[i]=Math.round(Math.max(0,Math.min(1,(p[i]-b[k])/Math.max(b[k+3]-b[k],1e-9)))*65535);nor[i]=Math.round(Math.max(-1,Math.min(1,n[i]))*127);col[i]=Math.round(Math.max(0,Math.min(1,c[i]))*255)}
 const ix=v<65536?new Uint16Array(idx):new Uint32Array(idx),arrs=[pos,nor,col,ix];packs[depth]??={bytes:0,chunks:[]};const q=packs[depth],offsets=[];for(const a of arrs){const pad=(4-q.bytes%4)%4;if(pad){q.chunks.push(Buffer.alloc(pad));q.bytes+=pad}offsets.push(q.bytes);const data=Buffer.from(a.buffer,a.byteOffset,a.byteLength);q.chunks.push(data);q.bytes+=data.length}
 return {pack:depth,offsets,vertices:v,indices:ix.length,index32:ix instanceof Uint32Array,bounds:b}
}
function flattened(ids,tol,trackObjects=false){let vp=[],nn=[],cc=[],ii=[],removed=0;const objectAt=trackObjects?[]:null;let kept=ids.filter(i=>nodes[i].d>tol*.64);if(!kept.length)kept=[...ids].sort((a,b)=>nodes[b].d-nodes[a].d).slice(0,1);const keep=new Set(kept);
 for(const id of ids){const x=nodes[id];if(!keep.has(id)){removed=Math.max(removed,x.d);continue}const offset=vp.length/3;if(objectAt)for(let j=0;j<x.p.length/3;j++)objectAt.push(partObject[id]);for(const v of x.p)vp.push(v);for(const v of x.n)nn.push(v);if(x.vc){for(const v of x.vc)cc.push(v)}else for(let j=0;j<x.p.length;j+=3)cc.push(...x.c.slice(0,3));for(const i of x.i)ii.push(offset+i)}
 return {p:new Float32Array(vp),n:new Float32Array(nn),c:new Float32Array(cc),i:new Uint32Array(ii),removed,objectAt}
}
// A retained triangle must have visible area after the same quantization
// used by pack(). In particular, an isolated degenerate vertex is not an
// object's representation. The flag keeps the older experiments byte exact.
function quantizedTriangleArea(p,a,b,c,box){
 const q=(i,k)=>Math.round(Math.max(0,Math.min(1,(p[i*3+k]-box[k])/Math.max(box[k+3]-box[k],1e-9)))*65535);
 const x=q(b,0)-q(a,0),y=q(b,1)-q(a,1),z=q(b,2)-q(a,2),X=q(c,0)-q(a,0),Y=q(c,1)-q(a,1),Z=q(c,2)-q(a,2);
 return (y*Z-z*Y)**2+(z*X-x*Z)**2+(x*Y-y*X)**2
}
function proxyVertexKey(a,i,bounds){
 let key='';for(let k=0;k<3;k++){const j=i*3+k;
  key+=Math.round(Math.max(0,Math.min(1,(a.p[j]-bounds[k])/Math.max(bounds[k+3]-bounds[k],1e-9)))*65535)+','+Math.round(Math.max(-1,Math.min(1,a.n[j]))*127)+','+Math.round(Math.max(0,Math.min(1,a.c[j]))*255)+';';
 }return key
}
const proxyTriangleKey=(a,x,y,z,b)=>[proxyVertexKey(a,x,b),proxyVertexKey(a,y,b),proxyVertexKey(a,z,b)].sort().join('|');
function rescueProxyParts(ids,bounds,errorBudget){
 const a=flattened(ids,0),limit=Math.min(RESCUE_TRIANGLES,a.i.length/3),target=limit*3;
 const [reduced,error]=S.simplifySloppy(a.i,a.p,3,null,target,.55);
 function candidates(ix){const seen=new Set(),out=[];for(let j=0;j<ix.length;j+=3){
  const tri=[ix[j],ix[j+1],ix[j+2]],key=[...tri].sort((a,b)=>a-b).join(','),area=quantizedTriangleArea(a.p,...tri,bounds);
  if(area&&!seen.has(key)){seen.add(key);out.push({tri,area})}
 }return out}
 let kept=candidates(reduced),absoluteError=error*S.getScale(a.p,3);
 // Sloppy simplification can collapse thin source parts or miss its target.
 // In that case choose actual nondegenerate source faces, never a floating
 // invented box, or a new error beyond the existing proxy score.
 if(kept.length<Math.min(4,limit)||kept.length>limit||!Number.isFinite(absoluteError)||absoluteError>errorBudget){
  kept=candidates(a.i).sort((a,b)=>b.area-a.area).slice(0,limit);
  // These faces are an exact source subset, not a new approximating
  // surface. Adding them cannot worsen the existing proxy distance.
  absoluteError=0;
 }
 if(!kept.length)throw Error('No quantized source triangle can represent retained object');
 return {a,indices:kept.flatMap(t=>t.tri),error:absoluteError}
}
function retainProxyObjects(ids,bounds,a,indices,p,n,c,ii,errorBudget){
 const byObject=new Map(),covered=new Set();for(const id of ids){const owner=partObject[id];let g=byObject.get(owner);if(!g)byObject.set(owner,g=[]);g.push(id)}
 for(let i=0;i<indices.length;i+=3){const x=indices[i],y=indices[i+1],z=indices[i+2],owner=a.objectAt[x];if(owner===a.objectAt[y]&&owner===a.objectAt[z]&&quantizedTriangleArea(a.p,x,y,z,bounds))covered.add(owner)}
 let rescuedObjects=0,rescuedTriangles=0,rescueError=0,existingTriangles=null;
 for(const [owner,parts] of byObject){if(covered.has(owner))continue;
  const r=rescueProxyParts(parts,bounds,errorBudget),map=new Map();
  // Only objects missing from the existing proxy receive rescue faces.
  // All vertices, colors and normals are drawn from their own source
  // parts inside this exact logical node; no cross-node duplicates.
  if(!existingTriangles){existingTriangles=new Set();for(let j=0;j<indices.length;j+=3)existingTriangles.add(proxyTriangleKey(a,indices[j],indices[j+1],indices[j+2],bounds))}
  for(let j=0;j<r.indices.length;j+=3){const tri=r.indices.slice(j,j+3),key=proxyTriangleKey(r.a,...tri,bounds);if(existingTriangles.has(key))continue;existingTriangles.add(key);
   for(const x of tri){let k=map.get(x);if(k===undefined){k=p.length/3;map.set(x,k);p.push(...r.a.p.subarray(x*3,x*3+3));n.push(...r.a.n.subarray(x*3,x*3+3));c.push(...r.a.c.subarray(x*3,x*3+3))}ii.push(k)}rescuedTriangles++;
  }
  rescuedObjects++;rescueError=Math.max(rescueError,r.error);
 }
 return {objectCount:byObject.size,rescuedObjects,rescuedTriangles,rescueError}
}
function proxy(ids,depth,b){const step=diam(b)*(.042+Math.max(0,2-depth)*.0085),a=flattened(ids,step,preserveObjectProxies),attrs=new Float32Array(a.p.length*2);for(let i=0;i<a.p.length/3;i++){attrs.set(a.n.subarray(i*3,i*3+3),i*6);attrs.set(a.c.subarray(i*3,i*3+3),i*6+3)}
 const target=Math.max(12,Math.floor(a.i.length*(depth===0?.12:depth<=2?.20:.30)/3)*3);
 const [indices,error]=S.simplifyWithAttributes(a.i,a.p,3,attrs,6,[.35,.35,.35,.9,.9,.9],null,target,step,['ErrorAbsolute','Permissive']);
 // A simplifier may drop disconnected details with a low quadrics score.
 // Use a fraction of the requested tolerance as a conservative score floor.
 const unique=new Map(),p=[],n=[],c=[],ii=[];
 for(const x of indices){let k=unique.get(x);if(k===undefined){k=unique.size;unique.set(x,k);p.push(...a.p.subarray(3*x,3*x+3));n.push(...a.n.subarray(3*x,3*x+3));c.push(...a.c.subarray(3*x,3*x+3))}ii.push(k)}
 const errorBudget=Math.max(step*.32,a.removed,error),retained=preserveObjectProxies?retainProxyObjects(ids,b,a,indices,p,n,c,ii,errorBudget):null;
 return {geometry:pack(depth,p,n,c,ii,b),triangles:ii.length/3,error:Math.ceil((Math.max(step*.32,a.removed,error,retained?.rescueError??0)+diam(b)/65535)*1e6)/1e6,rawTriangles:ids.reduce((s,i)=>s+nodes[i].i.length/3,0),...(retained?{objectCount:retained.objectCount,rescuedObjects:retained.rescuedObjects,rescuedTriangles:retained.rescuedTriangles}:{})}
}
function build(ids,depth=0){const b=union(ids),id=hier.length;hier.push(null);const data=proxy(ids,depth,b);let children=[],parts=null;
 if(ids.length>24&&depth<(mixed?7:5)){const d=b.slice(0,3).map((x,k)=>b[k+3]-x),axis=d.indexOf(Math.max(...d)),sorted=[...ids].sort((i,j)=>nodes[i].mid[axis]-nodes[j].mid[axis]||i-j),m=sorted.length>>1;children=[build(sorted.slice(0,m),depth+1),build(sorted.slice(m),depth+1)]}else parts=ids;
 delete data.geometry.bounds;hier[id]={id,bounds:b,children,parts,fineMeshes:parts?[...new Set(parts.map(i=>nodes[i].mesh))].sort((a,b)=>a-b):null,...data};return id;
}
const detailRoot=build(opaque);let root=detailRoot;
// At map scales a whole district remains a single draw, but expensive
// fine-root triangles are disproportionate to tiny objects. Simplify
// each individual placed asset, never the disconnected district jointly,
// so every toy survives as a recognizable colored silhouette.
if(roomSpec?.farProxy){
 const p=[],n=[],c=[],ii=[],individual=[];let maxError=0;
 for(const ids of sourceGroups){
  if(!ids.length)continue;
  const b=union(ids),a=flattened(ids,0),target=diam(b)<.55?36:72;
  const [indices,error]=S.simplifySloppy(a.i,a.p,3,null,Math.min(target,a.i.length),.55);
  // Thin rugs and other nearly planar disconnected shapes can collapse
  // completely under sparse vertex clustering. Retain a colored bound
  // for such an object instead of silently making it disappear.
  if(indices.length<12){const [x,y,z,X,Y,Z]=b,major=ids.map(i=>nodes[i]).sort((a,b)=>b.d-a.d)[0],g=new T.BoxGeometry(Math.max(.001,X-x),Math.max(.001,Y-y),Math.max(.001,Z-z)),a=g.attributes.position,nn=g.attributes.normal,off=p.length/3;for(let i=0;i<a.count;i++){p.push(a.getX(i)+(x+X)/2,a.getY(i)+(y+Y)/2,a.getZ(i)+(z+Z)/2);n.push(nn.getX(i),nn.getY(i),nn.getZ(i));c.push(...(major.vc?major.vc.subarray(0,3):major.c.slice(0,3)))}for(const i of g.index.array)ii.push(i+off);g.dispose();maxError=Math.max(maxError,diam(b)*.25);individual.push(12);continue}
  maxError=Math.max(maxError,error*S.getScale(a.p,3));
  const unique=new Map();for(const i of indices){let j=unique.get(i);if(j===undefined){j=p.length/3;unique.set(i,j);p.push(...a.p.subarray(i*3,i*3+3));n.push(...a.n.subarray(i*3,i*3+3));c.push(...a.c.subarray(i*3,i*3+3))}ii.push(j)}
  individual.push(indices.length/3);
 }
 const b=hier[detailRoot].bounds;root=hier.length;const geometry=pack(0,p,n,c,ii,b);delete geometry.bounds;
 hier.push({id:root,bounds:b,children:[detailRoot],parts:null,fineMeshes:null,geometry,triangles:ii.length/3,error:Math.ceil(Math.max(.78,maxError+diam(b)/65535)*1e6)/1e6,rawTriangles:hier[detailRoot].rawTriangles,objectTriangles:individual});
 sourceDigest.update('far-object-proxy-v1');
}
// Same-color glass is order-independent under alpha blending when it has
// identical tint. Keep alpha variants separate; batch far panes per asset.
const glassByAlpha=new Map();for(const id of glass){const a=nodes[id];let ids=glassByAlpha.get(a.c[3]);if(!ids)glassByAlpha.set(a.c[3],ids=[]);ids.push(id)}
const glassMeshes=[...glassByAlpha.entries()].map(([alpha,ids])=>{const a=flattened(ids,0),b=union(ids);return {...pack(0,a.p,a.n,a.c,a.i,b),alpha,triangles:a.i.length/3}});
// Full detail is virtualized too. A compact independent transform table and
// small packs of unique source meshes replace fetching the whole GLB for one leaf.
let finePack=packs.length;
const fine=meshes.map(m=>{if(m.c[3]<1)return null;if((packs[finePack]?.bytes??0)>(mixed?48000:22000))finePack++;const c=m.vc??[];if(!m.vc)for(let i=0;i<m.p.length;i+=3)c.push(...m.c.slice(0,3));return {...pack(finePack,m.p,m.n,c,m.i,bbox(m.p)),triangles:m.i.length/3,...(m.vc?{vertexColors:true}:{})}});
const mapIndex=packs.length,matrices=new Float32Array(nodes.length*16),meshrefs=new Uint16Array(nodes.length);
for(let i=0;i<nodes.length;i++){matrices.set(nodes[i].matrix,i*16);meshrefs[i]=nodes[i].mesh}
const matrixBytes=Buffer.from(mixed?encodePosePalette(matrices).buffer:matrices.buffer),idBytes=Buffer.from(meshrefs.buffer);packs[mapIndex]={bytes:matrixBytes.length+idBytes.length,chunks:[matrixBytes,idBytes]};
// Optional exact leaf batches preserve every source triangle; bake local
// poses offline so close views submit one colored mesh per spatial leaf,
// not one draw per piece. The source representation remains selectable.
let leafExact=null;
if(roomSpec?.exactLeaves){
 sourceDigest.update('exact-leaf-v1');const pageBytes=roomSpec.leafPageBytes??0;
 if(pageBytes){if(!Number.isInteger(pageBytes)||pageBytes<65536||pageBytes>524288)throw Error('invalid leaf page size');sourceDigest.update('leaf-page-v1:'+pageBytes)}
 leafExact={};let page=packs.length;
 // The hierarchy is a depth-first postorder; neighboring consecutive leaves
 // are spatial siblings. Equal source records, fewer small HTTP requests.
 for(const node of hier)if(node.parts){const a=flattened(node.parts,0);if(a.i.length!==node.rawTriangles*3)throw Error('non-exact leaf');
  const predicted=a.p.length*4+a.i.length*(a.p.length/3<65536?2:4)+12;
  if(!pageBytes||(packs[page]?.bytes??0)+predicted>pageBytes&&packs[page])page=packs.length;
  leafExact[node.id]={...pack(page,a.p,a.n,a.c,a.i,node.bounds),triangles:node.rawTriangles}
 }
}
if(preserveObjectProxies)sourceDigest.update('preserve-object-proxies-v1');
const sourceHash=sourceDigest.digest('hex'),check=process.argv.includes('--check'),manifestPath=resolve(base,prefix+'-hierarchy.json');
const old=check?JSON.parse(await readFile(manifestPath,'utf8')):null;
if(check&&old.packs.length!==packs.length)throw Error('stale hierarchy pack count');
await mkdir(base,{recursive:true});
const packetMeta=[];
for(let i=0;i<packs.length;i++){
 const p=packs[i],raw=Buffer.concat(p.chunks),file=room?packFile(raw,'.bin.gz'):prefix+'-level-'+i+'.bin.gz',path=resolve(base,file);
 // The historical check compared decompressed content and actual compressed
 // length, not regenerated gzip encoding (zlib versions may differ). Skip
 // the expensive recompression entirely without weakening that invariant.
 let packed;
 if(check){packed=await readFile(path);if(old.packs[i].packedBytes!==packed.length||!gunzipSync(packed).equals(raw))throw Error('stale hierarchy pack '+i);}
 else {packed=gzipSync(raw,{level:9});if(room)packed=await publishPack(path,packed,b=>gunzipSync(b).equals(raw));else await writeFile(path,packed);}
 packetMeta.push({file,bytes:p.bytes,packedBytes:packed.length});
}
const meta={type:'geometry-hierarchy-v2',sourceHash,root,nodes:hier,partCount:nodes.length,opaqueParts:opaque,fine,sourceMapPack:mapIndex,glass:glassMeshes,sourceTriangles:nodes.reduce((s,n)=>s+n.i.length/3,0),opaqueTriangles:opaque.reduce((s,id)=>s+nodes[id].i.length/3,0),packs:packetMeta};
if(mixed)Object.assign(meta,{spacing:room?roomSpec.spacing:[23,25],defaultSide:room?roomSpec.side:5,poseFormat:'trs12',objectsPerPlacement:sources.length,assetTypes:new Set(sources.map(x=>x.path)).size});if(room)meta.focusY=roomSpec.focusY;if(root!==detailRoot)meta.detailRoot=detailRoot;if(leafExact)meta.leafExact=leafExact;
if(check){if(JSON.stringify(old)!==JSON.stringify(meta))throw Error('stale hierarchy manifest')}
else await writeFile(manifestPath,JSON.stringify(meta)+'\n');
const summary={fixture:room?roomKey:mixed?'mixed':'greenhouse',parts:nodes.length,nodes:hier.length,full:meta.sourceTriangles,root:hier[root].triangles,rootError:hier[root].error,packs:packetMeta.length,rawBytes:packetMeta.reduce((n,p)=>n+p.bytes,0),packedBytes:packetMeta.reduce((n,p)=>n+p.packedBytes,0),sourceHash,allProxyTris:hier.reduce((s,n)=>s+n.triangles,0)};
console.log(JSON.stringify(process.argv.includes('--verbose')?{...summary,levels:packetMeta,depthCounts:packs.map((_,i)=>hier.filter(n=>n.geometry.pack===i).length)}:summary));
