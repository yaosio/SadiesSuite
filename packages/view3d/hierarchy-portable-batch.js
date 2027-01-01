import * as T from '../../vendor/three.module.min.js';

// Extension-free indexed instancing; reserve uint16 0xffff for primitive restart. A logical index contains a virtual page
// (32 vertices) and a local offset. The small page table identifies a source
// vertex range and a part pose. Source positions/normals are stored once.
// Owners needing the same part set share an ordinary instanced indexed draw.
const PAGE=32;
function dims(count,max){const width=Math.min(max,1024,Math.max(count,1)),height=Math.max(1,Math.ceil(count/width));if(height>max)throw Error('portable atlas exceeds texture limit');return {width,height}}
function tex(array,w,h,format,type,internal){const t=new T.DataTexture(array,w,h,format,type);t.internalFormat=internal;t.unpackAlignment=1;t.needsUpdate=true;return t}
function localIndex(data,index){return data.geo.index.array[index]-(data.portableBase??0)}
export function packPortableAtlas(data,max){
 const count=data.reduce((s,d)=>s+d.geo.attributes.position.count,0),{width,height}=dims(count,max);
 if(data.length>max)throw Error('portable source metadata exceeds texture limit');
 const position=new Uint16Array(width*height*4),normal=new Int8Array(width*height),bounds=new Float32Array(data.length*12),records=new Map();let v=0;
 data.forEach((d,id)=>{const g=d.geo,p=g.attributes.position.array,n=g.attributes.normal.array,vertices=g.attributes.position.count;
  if(d.portableAtlas){position.set(p,v*4);normal.set(n,v)}else for(let i=0;i<vertices;i++){const out=(v+i)*4,k=i*3;position[out]=p[k];position[out+1]=p[k+1];position[out+2]=p[k+2];position[out+3]=(n[k]&255)|((n[k+1]&255)<<8);normal[v+i]=n[k+2]}const lo=d.bounds.slice(0,3),span=lo.map((x,k)=>d.bounds[k+3]-x);
  bounds.set([...lo,0,...span,0,...d.color,0],id*12);records.set(d,{id,v,vertices});v+=vertices;
 });
 return {position,normal,bounds,records,width,height,count}
}
// Stable page directory: allocate logical vertices by part ID independent of
// which owners can see it. A changed owner list does not change vertex IDs,
// source textures, or page table. Only group index ranges/owner lists change.
function pageDirectory(parts,atlas,max,previous){
 const ids=[...parts].sort((a,b)=>a.id-b.id);if(previous&&previous.atlas===atlas&&ids.length===previous.ids.length&&ids.every((p,i)=>p.id===previous.ids[i].id&&p.data===previous.ids[i].data))return previous;
 // Choose the largest page size fitting one 16-bit slab when possible.
 // Smaller pages remove padding at a cost of a slightly larger table.
 const size=[32,16,8].find(size=>ids.reduce((n,p)=>n+Math.ceil(atlas.records.get(p.data).vertices/size),0)<=65536/size-1)??PAGE,shift=Math.log2(size),maxPages=65536/size-1;
 let pageCount=0,slab=0,slabOffset=0,slabPages=0;const map=new Map();
 for(const p of ids){const r=atlas.records.get(p.data),pages=Math.ceil(r.vertices/size);if(pages>maxPages)throw Error('portable source too large for page index');
  if(slabPages+pages>maxPages){slab++;slabOffset=pageCount;slabPages=0}
  map.set(p.id,{source:r,base:slabPages*size,pages,slab,offset:slabOffset,page:pageCount});pageCount+=pages;slabPages+=pages
 }
 if(pageCount>65535)throw Error('portable page table exceeds 16-bit offset');
 const {width,height}=dims(pageCount,max),pageTable=new Uint32Array(width*height);
 // The existing pose atlas has two unused channels in its last texel.
 // Store source metadata row and global vertex base there; a page is only
 // a uint16 part ID and uint16 local vertex base. No additional shader fetch.
 for(const p of ids){const r=map.get(p.id);for(let i=0;i<r.pages;i++)pageTable[r.page+i]=((p.id<<16)|(i*size))>>>0}
 return {atlas,ids,map,pageCount,width,height,pageTable,size,shift}
}
export function planPortableBatches(records,atlas,max,{allParts=null,previous=null}={}){
 const parts=new Map();let input=0;for(const g of records)for(const s of g.spans)for(const id of s.parts){
  if(!Number.isInteger(id)||id<0||id>65535||!Number.isInteger(s.owner)||s.owner<0||s.owner>65535)throw Error('portable ID outside uint16');
  let p=parts.get(id);if(!p){p={id,data:g.data,owners:[]};parts.set(id,p)}if(p.data!==g.data)throw Error('part has two source meshes');p.owners.push(s.owner);input++;
 }
 const directory=pageDirectory(allParts??parts.values(),atlas,max,previous?.directory),same=directory===previous?.directory,signatures=new Map();
 for(const p of parts.values()){p.owners.sort((a,b)=>a-b);if(p.owners.some((x,i)=>i&&x===p.owners[i-1]))throw Error('duplicate portable part owner');const r=directory.map.get(p.id);if(!r||atlas.records.get(p.data)!==r.source)throw Error('missing portable page');const key=r.slab+':'+p.owners.join(',');let g=signatures.get(key);if(!g){g={owners:p.owners,parts:[],indices:0,offset:r.offset,slab:r.slab};signatures.set(key,g)}g.parts.push({...p,...r,start:0});g.indices+=p.data.geo.index.count}
 const plans=[],reps=new Map(),slices=new Map(),oldGroups=new Map(same?previous.plans.map(b=>[b.key,b]):[]);let triangleInstances=0,expandedIndices=0,reusedRanges=0,reusedGroups=0;
 for(const b of signatures.values()){
  b.parts.sort((a,b)=>a.id-b.id);b.key=b.slab+':'+b.parts.map(p=>p.id).join(',');const old=oldGroups.get(b.key);b.index=old?old.index:new Uint16Array(b.indices);if(old)reusedGroups++;
  let start=0;for(const p of b.parts){const count=p.data.geo.index.count;p.start=start;
   if(!old){const prior=same?previous.slices.get(p.id):null;if(prior){b.index.set(prior,start);reusedRanges++}
    else for(let i=0;i<count;i++){const j=localIndex(p.data,i);if(j<0||j>=p.source.vertices)throw Error('portable index outside source');b.index[start+i]=p.base+j}}
   const slice=b.index.subarray(start,start+count);slices.set(p.id,slice);if(!reps.has(p.data))reps.set(p.data,{array:slice,base:p.base});start+=count;
  }
  b.instances=new Uint16Array(b.owners.length*2);for(let i=0;i<b.owners.length;i++){b.instances[2*i]=b.owners[i];b.instances[2*i+1]=b.offset}
  plans.push(b);expandedIndices+=b.indices;triangleInstances+=b.indices/3*b.owners.length;
 }
 return {plans,pageTable:directory.pageTable,width:directory.width,height:directory.height,reps,slices,directory,input,triangleInstances,expandedIndices,pageCount:directory.pageCount,reusedRanges,reusedGroups}
}
function ownIndex(d){if(d.portableBase===undefined)return;const g=d.geo,C=g.attributes.position.count<=65535?Uint16Array:Uint32Array;g.setIndex(new T.BufferAttribute(C.from(g.index.array,i=>i-d.portableBase),1));delete d.portableBase}
function detach(d){if(!d.portableAtlas&&d.portableBase===undefined)return;const g=d.geo;
 if(d.portableAtlas){const pp=g.attributes.position.array,nn=g.attributes.normal.array,count=g.attributes.position.count,p=new Uint16Array(count*3),n=new Int8Array(count*3);for(let i=0;i<count;i++){p.set(pp.subarray(i*4,i*4+3),i*3);const xy=pp[4*i+3];n[i*3]=xy&255;n[i*3+1]=xy>>>8;n[i*3+2]=nn[i]}g.setAttribute('position',new T.BufferAttribute(p,3,true));g.setAttribute('normal',new T.BufferAttribute(n,3,true));delete d.portableAtlas}
 ownIndex(d)
}
function adoptAtlas(atlas){for(const [d,{v,vertices}] of atlas.records){d.geo.setAttribute('position',new T.BufferAttribute(atlas.position.subarray(v*4,(v+vertices)*4),4,false));d.geo.setAttribute('normal',new T.BufferAttribute(atlas.normal.subarray(v,v+vertices),1,false));d.portableAtlas=true}}
function material(palette,tables,depth=false){
 const m=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 m.onBeforeCompile=s=>{
  s.uniforms.hPage=tables.page;s.uniforms.hPageShift=tables.shift;s.uniforms.hPosition=tables.position;s.uniforms.hNormal=tables.normal;s.uniforms.hBounds=tables.bounds;s.uniforms.hPoseTable=palette.poses;s.uniforms.hOwnerTable=palette.owners;
  s.vertexShader=`uniform highp usampler2D hPage;
uniform int hPageShift;
uniform highp usampler2D hPosition;
uniform highp isampler2D hNormal;
uniform highp sampler2D hBounds;
uniform highp sampler2D hPoseTable;
uniform highp sampler2D hOwnerTable;
attribute vec2 hInstance;
vec3 hRotate(vec4 q,vec3 v){vec3 t=2.0*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
ivec2 hAddr(uint index,int width){return ivec2(int(index%uint(width)),int(index/uint(width)));}
// Position XYZ and the signed-byte normal XY share one RGBA16UI texel.
// Normal Z occupies one R8I texel. The source payload stays exactly 9 bytes/vertex.
int hSigned(uint x){return int(x)-((x&128u)!=0u?256:0);}
`+s.vertexShader;
  const init=`void main() {
 uint hV=uint(gl_VertexID);
 uint hShift=uint(hPageShift);
 uint hRef=texelFetch(hPage,hAddr((hV>>hShift)+uint(hInstance.y+.5),textureSize(hPage,0).x),0).r;
 int hPartI=int(hRef>>16u);
 vec4 hExtra=texelFetch(hPoseTable,ivec2(2,hPartI),0);
 int hD=int(hExtra.z);
 uint hSource=uint(hExtra.w)+(hRef&65535u)+(hV&((1u<<hShift)-1u));
 ivec2 hAt=hAddr(hSource,textureSize(hPosition,0).x);
 uvec4 hPN=texelFetch(hPosition,hAt,0);
 vec3 hLocal=vec3(hPN.xyz)/65535.0;
 vec3 hLo=texelFetch(hBounds,ivec2(0,hD),0).xyz;
 vec3 hSpan=texelFetch(hBounds,ivec2(1,hD),0).xyz;
 vec4 hQ=texelFetch(hPoseTable,ivec2(0,hPartI),0);
 vec4 hTS=texelFetch(hPoseTable,ivec2(1,hPartI),0);
 vec3 hScale=vec3(hTS.w,hExtra.xy);
 vec3 hWorld=texelFetch(hOwnerTable,ivec2(0,int(hInstance.x+.5)),0).xyz;
 `;
  if(!s.vertexShader.includes('void main() {'))throw Error('unexpected portable shader entry');
  s.vertexShader=s.vertexShader.replace('void main() {',init).replace('#include <begin_vertex>','vec3 transformed=hRotate(hQ,(hLo+hLocal*hSpan)*hScale)+hTS.xyz+hWorld;');
  if(!depth)s.vertexShader=s.vertexShader.replace('#include <color_vertex>','vColor=texelFetch(hBounds,ivec2(2,hD),0).xyz;').replace('#include <beginnormal_vertex>','vec3 hN=max(vec3(hSigned(hPN.w&255u),hSigned(hPN.w>>8u),texelFetch(hNormal,hAt,0).x)/127.0,vec3(-1.0));vec3 objectNormal=hRotate(hQ,hN/max(hScale,vec3(1e-8)));');
 };
 m.customProgramCacheKey=()=> 'hierarchy-portable-paged-'+Number(depth);return m
}
export function createPortableBatch(scene,palette,renderer,{castShadow=false}={}){
 let atlas=null,data=[],meshes=new Map(),previous=null,geometryBytes=0,tableBytes=0,poolBuilds=0,updates=0,pages=0,logical=0,groupsCount=0,reusedRanges=0,reusedGroups=0;
 const tables={page:{value:null},shift:{value:5},position:{value:null},normal:{value:null},bounds:{value:null}},m=material(palette,tables),depth=material(palette,tables,true);
 const disposeTexture=name=>{tables[name].value?.dispose();tables[name].value=null};
 const remove=x=>{scene.remove(x);x.geometry.dispose()};
 function clear(known){for(const d of known)if(d.fine)detach(d);for(const x of meshes.values())remove(x);meshes.clear();for(const k of ['page','position','normal','bounds'])disposeTexture(k);atlas=null;data=[];previous=null;geometryBytes=tableBytes=pages=logical=groupsCount=0}
 function sync(groups,known,partMap=null){
  const list=[...known],records=[...groups.entries()].filter(([,g])=>g.data.fine).sort(([a],[b])=>String(a).localeCompare(String(b))).map(([,g])=>g),active=records.map(g=>g.data);
  if(!active.length){clear(list);return}
  // When most of the loaded catalogue is active, keep its source atlas
  // stable through small visibility changes; shrink on substantial zoom-out.
  // Bounded by the already loaded source set, never fetch hidden parts.
  const loaded=list.filter(d=>d.fine).sort((a,b)=>(a.sourceId??0)-(b.sourceId??0)),loadedBytes=loaded.reduce((s,d)=>s+d.geo.attributes.position.count*9,0);
  const next=partMap&&loadedBytes<=2000000&&loaded.length<=active.length*2.5?loaded:active;
  const rebuild=!atlas||next.length!==data.length||next.some((d,i)=>d!==data[i]),a=rebuild?packPortableAtlas(next,renderer.capabilities.maxTextureSize):atlas,bySource=partMap?new Map(next.map(d=>[d.sourceId,d])):null;
  const allParts=bySource?[...partMap.ids].flatMap((id,i)=>bySource.has(id)?[{id:i,data:bySource.get(id)}]:[]):null;
  const plan=planPortableBatches(records,a,renderer.capabilities.maxTextureSize,{allParts,previous}),keep=new Set(next);
  for(const d of list)if(d.fine&&!keep.has(d))detach(d);
  if(rebuild){
   for(const k of ['position','normal','bounds'])disposeTexture(k);adoptAtlas(a);atlas=a;data=next;poolBuilds++;
   tables.position.value=tex(a.position,a.width,a.height,T.RGBAIntegerFormat,T.UnsignedShortType,'RGBA16UI');tables.normal.value=tex(a.normal,a.width,a.height,T.RedIntegerFormat,T.ByteType,'R8I');tables.bounds.value=tex(a.bounds,3,data.length,T.RGBAFormat,T.FloatType,'RGBA32F');
  }
  if(previous?.directory!==plan.directory){
   disposeTexture('page');tables.page.value=tex(plan.pageTable,plan.width,plan.height,T.RedIntegerFormat,T.UnsignedIntType,'R32UI');tables.shift.value=plan.directory.shift;
   const pose=palette.poses.value?.image.data;if(pose){for(const part of plan.directory.ids){const r=plan.directory.map.get(part.id).source;if(part.id*12+11>=pose.length||r.v>=2**24)throw Error('portable pose atlas capacity exceeded');pose[part.id*12+10]=r.id;pose[part.id*12+11]=r.v}palette.poses.value.needsUpdate=true}
  }
  for(const d of next){const r=plan.reps.get(d);if(r){d.geo.setIndex(new T.BufferAttribute(r.array,1));d.portableBase=r.base}else ownIndex(d)}
  const represented=new Set([...plan.reps.values()].map(r=>r.array.buffer)),nextMeshes=new Map();let unaliased=0,instBytes=0;
  for(const b of plan.plans){
   let x=meshes.get(b.key);if(x&&x.geometry.index.array===b.index&&x.geometry.attributes.hInstance.array.length===b.instances.length){x.geometry.attributes.hInstance.array.set(b.instances);x.geometry.attributes.hInstance.needsUpdate=true;b.instances=x.geometry.attributes.hInstance.array;meshes.delete(b.key)}
   else{if(x){remove(x);meshes.delete(b.key)}const g=new T.InstancedBufferGeometry();g.setIndex(new T.BufferAttribute(b.index,1));g.setAttribute('hInstance',new T.InstancedBufferAttribute(b.instances,2));g.instanceCount=b.owners.length;x=new T.Mesh(g,m);x.frustumCulled=false;x.castShadow=castShadow;x.receiveShadow=true;x.customDepthMaterial=depth;scene.add(x)}
   nextMeshes.set(b.key,x);instBytes+=b.instances.byteLength;if(!represented.has(b.index.buffer))unaliased+=b.index.byteLength
  }
  for(const x of meshes.values())remove(x);meshes=nextMeshes;previous=plan;
  geometryBytes=a.position.byteLength+a.normal.byteLength+plan.expandedIndices*2;tableBytes=a.bounds.byteLength+plan.pageTable.byteLength+instBytes+unaliased;pages=plan.pageCount;logical=records.length;groupsCount=plan.plans.length;reusedRanges+=plan.reusedRanges;reusedGroups+=plan.reusedGroups;updates++;
 }
 return {sync,clear,keepSource:d=>!!atlas?.records.has(d),set visible(v){for(const x of meshes.values())x.visible=v},stats:()=>({sharedGeometryBytes:geometryBytes,sharedTableBytes:tableBytes,logicalFineDraws:logical,sharedPoolBuilds:poolBuilds,sharedTableUpdates:updates,portablePages:pages,portablePageSize:previous?.directory.size??0,portableBatches:groupsCount,portableReusedRanges:reusedRanges,portableReusedGroups:reusedGroups})}
}
