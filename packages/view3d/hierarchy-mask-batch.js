import * as T from '../../vendor/three.module.min.js';

// Fast, conventional WebGL2 alternative: exact leaves whose visible owner
// lists match share a single indexed instanced draw. Preserve their original
// quantized positions and colors; a tiny leaf ID chooses the decode bounds.
export function planMaskBatches(records,maxTextureSize,previous=null){
 const count=records.reduce((s,g)=>s+g.data.geo.attributes.position.count,0),Id=records.length<=256?Uint8Array:Uint16Array,I=count<=65535?Uint16Array:Uint32Array;
 if(records.length>maxTextureSize||count>=2**32-1)throw Error('mask atlas capacity exceeded');
 const ids=records.map(g=>g.data),same=previous&&ids.length===previous.ids.length&&ids.every((d,i)=>d===previous.ids[i]);
 const position=same?previous.position:new Uint16Array(count*3),normal=same?previous.normal:new Int8Array(count*3),color=same?previous.color:new Uint8Array(count*3),leaf=same?previous.leaf:new Id(count),bounds=same?previous.bounds:new Float32Array(records.length*8),groups=new Map(),sourceRecords=[],old=same?new Map(previous.groups.map(b=>[b.key,b])):new Map();
 let offset=0,totalIndices=0,triangleInstances=0;
 for(const [id,g] of records.entries()){const d=g.data,geo=d.geo,n=geo.attributes.position.count,lo=d.bounds.slice(0,3),span=lo.map((x,k)=>d.bounds[k+3]-x);
  if(!same){position.set(geo.attributes.position.array,offset*3);normal.set(geo.attributes.normal.array,offset*3);color.set(geo.attributes.color.array,offset*3);leaf.fill(id,offset,offset+n);bounds.set([...lo,0,...span,0],id*8)}
  const ordered=[...g.spans].sort((a,b)=>a.owner-b.owner),owners=ordered.map(s=>s.owner);if(owners.length!==g.count||owners.some((v,i)=>!Number.isInteger(v)||v<0||v>65535||i&&owners[i-1]===v))throw Error('invalid leaf visibility');
  const key=owners.join(',');let b=groups.get(key);if(!b){b={owners,offsets:ordered.flatMap(s=>[s.x,s.y,s.z]),records:[],size:0};groups.set(key,b)}
  const r={data:d,id,offset,n,start:b.size,count:geo.index.count};b.records.push(r);sourceRecords.push(r);b.size+=r.count;totalIndices+=r.count;triangleInstances+=r.count/3*owners.length;offset+=n;
 }
 let reused=0;for(const b of groups.values()){b.key=b.records.map(r=>r.id).join(',');const prev=old.get(b.key);b.index=prev?prev.index:new I(b.size);if(prev)reused++;b.instances=new Float32Array(b.offsets);for(const r of b.records){if(!prev){const a=r.data.geo.index.array,base=r.data.maskBase??0;if(same&&base===r.offset)b.index.set(a,r.start);else for(let i=0;i<a.length;i++){const j=a[i]-base;if(j<0||j>=r.n)throw Error('mask source index outside leaf');b.index[r.start+i]=j+r.offset}}r.index=b.index}}
 return {position,normal,color,leaf,bounds,groups:[...groups.values()],sourceRecords,totalIndices,triangleInstances,ids,same:!!same,reused}
}
function detach(d){if(d.maskBase===undefined)return;const g=d.geo,n=g.attributes.position.count;g.setAttribute('position',new T.BufferAttribute(new Uint16Array(g.attributes.position.array),3,true));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(g.attributes.normal.array),3,true));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(g.attributes.color.array),3,true));g.setIndex(new T.BufferAttribute((n<=65535?Uint16Array:Uint32Array).from(g.index.array,i=>i-d.maskBase),1));delete d.maskBase}
function mat(palette,tables,depth=false){
 const m=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 m.onBeforeCompile=s=>{
  s.uniforms.hMaskBounds=tables.bounds;
  s.vertexShader=`attribute float hLeaf;
attribute vec3 hOffset;
uniform highp sampler2D hMaskBounds;
`+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 int hD=int(hLeaf+.5);
 transformed=texelFetch(hMaskBounds,ivec2(0,hD),0).xyz+transformed*texelFetch(hMaskBounds,ivec2(1,hD),0).xyz+hOffset;`)
 };
 m.customProgramCacheKey=()=> 'hierarchy-mask-instanced-'+Number(depth);return m
}
export function createMaskBatch(scene,palette,renderer,{castShadow=false}={}){
 let meshes=[],previous=null,geometryBytes=0,tableBytes=0,logical=0,updates=0,reused=0;
 const tables={bounds:{value:null}},material=mat(palette,tables),depth=mat(palette,tables,true);
 const remove=()=>{for(const m of meshes){scene.remove(m);m.geometry.dispose()}meshes=[];tables.bounds.value?.dispose();tables.bounds.value=null};
 function clear(known){for(const d of known)if(d.exact)detach(d);remove();previous=null;geometryBytes=tableBytes=logical=0}
 function sync(groups,known){
  const records=[...groups.entries()].filter(([,g])=>g.data.exact).sort(([a],[b])=>String(a).localeCompare(String(b))).map(([,g])=>g);
  if(!records.length){clear(known);return}
  const p=planMaskBatches(records,renderer.capabilities.maxTextureSize,previous),keep=new Set(records.map(g=>g.data));for(const d of known)if(d.exact&&!keep.has(d))detach(d);
  // If only owner lists changed, retain GPU geometry. Otherwise rebuild
  // group geometries together (they share attributes, so dispose together).
  const prior=new Map(previous?.groups.map((b,i)=>[b.key,{b,m:meshes[i]}])??[]);
  const canReuse=p.same&&p.groups.length===meshes.length&&p.groups.every(b=>{const x=prior.get(b.key);return x&&x.b.index===b.index&&x.b.instances.length===b.instances.length});
  if(canReuse){meshes=p.groups.map(b=>{const m=prior.get(b.key).m;m.geometry.attributes.hOffset.array.set(b.instances);m.geometry.attributes.hOffset.needsUpdate=true;b.instances=m.geometry.attributes.hOffset.array;return m});previous=p;reused+=p.reused;updates++;return}
  remove();const pos=new T.BufferAttribute(p.position,3,true),nor=new T.BufferAttribute(p.normal,3,true),col=new T.BufferAttribute(p.color,3,true),leaf=new T.BufferAttribute(p.leaf,1);
  for(const r of p.sourceRecords){const g=r.data.geo,start=r.offset*3,end=(r.offset+r.n)*3;g.setAttribute('position',new T.BufferAttribute(p.position.subarray(start,end),3,true));g.setAttribute('normal',new T.BufferAttribute(p.normal.subarray(start,end),3,true));g.setAttribute('color',new T.BufferAttribute(p.color.subarray(start,end),3,true));g.setIndex(new T.BufferAttribute(r.index.subarray(r.start,r.start+r.count),1));r.data.maskBase=r.offset}
  const t=new T.DataTexture(p.bounds,2,records.length,T.RGBAFormat,T.FloatType);t.needsUpdate=true;tables.bounds.value=t;
  let indexBytes=0,inst=0;for(const b of p.groups){const g=new T.InstancedBufferGeometry();g.setAttribute('position',pos);g.setAttribute('normal',nor);g.setAttribute('color',col);g.setAttribute('hLeaf',leaf);g.setAttribute('hOffset',new T.InstancedBufferAttribute(b.instances,3));g.setIndex(new T.BufferAttribute(b.index,1));g.instanceCount=b.owners.length;
   const m=new T.Mesh(g,material);m.frustumCulled=false;m.castShadow=castShadow;m.receiveShadow=true;m.customDepthMaterial=depth;scene.add(m);meshes.push(m);indexBytes+=b.index.byteLength;inst+=b.instances.byteLength
  }
  // Source attributes/index buffers are aliases and counted through known;
  // leaf IDs, bounds and instance owner lists are the only extra allocations.
  geometryBytes=p.position.byteLength+p.normal.byteLength+p.color.byteLength+indexBytes;tableBytes=p.leaf.byteLength+p.bounds.byteLength+inst;logical=records.length;previous=p;reused+=p.reused;updates++;
 }
 return {sync,clear,set visible(v){for(const m of meshes)m.visible=v},stats:()=>({sharedGeometryBytes:geometryBytes,sharedTableBytes:tableBytes,logicalFineDraws:logical,sharedTableUpdates:updates,maskBatches:meshes.length,maskReusedGroups:reused})}
}
