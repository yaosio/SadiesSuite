import * as T from '../../vendor/three.module.min.js';

// Opt-in experiment. The pinned Three renderer has a WEBGL_multi_draw
// instanced dispatch. The shader uses only the extension's draw/instance IDs,
// not Three's matrix atlas. No per-copy vertex data, no draft base-instance API.
export function packSharedSources(data){
 const count=data.reduce((s,d)=>s+d.geo.attributes.position.count,0),indices=data.reduce((s,d)=>s+d.geo.index.count,0);
 const p=new Uint16Array(count*3),n=new Int8Array(count*3),ix=count<=65536?new Uint16Array(indices):new Uint32Array(indices),records=[];
 let v=0,i=0;
 for(const d of data){
  const g=d.geo,a=g.attributes.position.array,b=g.attributes.normal.array,c=g.index.array,base=d.poolBase??0;
  p.set(a,v*3);n.set(b,v*3);
  for(let k=0;k<c.length;k++){const j=c[k]-base;if(j<0||j>=a.length/3)throw Error('source index outside mesh');ix[i+k]=v+j}
  records.push({data:d,v,i,count:c.length,vertices:a.length/3});v+=a.length/3;i+=c.length;
 }
 return {p,n,ix,records};
}
function ownSource(d){
 if(d.poolBase===undefined)return;
 const g=d.geo,p=g.attributes.position.array,n=g.attributes.normal.array,ix=g.index.array,base=d.poolBase,C=p.length/3<=65536?Uint16Array:Uint32Array;
 g.setAttribute('position',new T.BufferAttribute(new Uint16Array(p),3,true));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(n),3,true));g.setIndex(new T.BufferAttribute(C.from(ix,x=>x-base),1));delete d.poolBase;
}
function adoptSource({p,n,ix,records}){
 for(const {data:d,v,i,count,vertices} of records){const g=d.geo;g.setAttribute('position',new T.BufferAttribute(p.subarray(v*3,(v+vertices)*3),3,true));g.setAttribute('normal',new T.BufferAttribute(n.subarray(v*3,(v+vertices)*3),3,true));g.setIndex(new T.BufferAttribute(ix.subarray(i,i+count),1));d.poolBase=v}
}
export function sharedDrawTables(records,groups,maxTextureSize){
 const draws=records.length,total=records.reduce((s,r)=>s+groups.get(r.data).count,0);
 const width=Math.min(maxTextureSize,Math.max(1,total)),height=Math.max(1,Math.ceil(total/width));
 if(draws>maxTextureSize||height>maxTextureSize||total>=2**24)throw Error('shared draw table capacity exceeded');
 const poses=new Uint16Array(width*height*2),bounds=new Float32Array(draws*12),counts=new Int32Array(draws),starts=new Int32Array(draws),instances=new Int32Array(draws);
 let j=0;
 for(let d=0;d<draws;d++){const r=records[d],g=groups.get(r.data),lo=r.data.bounds.slice(0,3),span=lo.map((v,k)=>r.data.bounds[k+3]-v);bounds.set([...lo,j,...span,0,...r.data.color,0],d*12);counts[d]=r.count;starts[d]=r.i;instances[d]=g.count;
  for(const s of g.spans)for(const id of s.parts){if(id<0||id>65535||s.owner<0||s.owner>65535)throw Error('shared draw ID outside uint16');poses[j*2]=id;poses[j*2+1]=s.owner;j++}
 }
 if(j!==total)throw Error('shared draw instance count mismatch');return {poses,bounds,counts,starts,instances,width,height,total};
}
function sharedMaterial(palette,tables,depth=false){
 const m=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 m.onBeforeCompile=s=>{
  s.uniforms.hDraw=tables.draw;s.uniforms.hInstance=tables.instance;s.uniforms.hPoseTable=palette.poses;s.uniforms.hOwnerTable=palette.owners;
  s.vertexShader=`#undef USE_BATCHING
uniform highp sampler2D hDraw;
uniform highp usampler2D hInstance;
uniform highp sampler2D hPoseTable;
uniform highp sampler2D hOwnerTable;
vec3 hRotate(vec4 q,vec3 v){vec3 t=2.0*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
`+s.vertexShader;
  const init=`void main() {
 int hD=gl_DrawID;
 vec4 hLo=texelFetch(hDraw,ivec2(0,hD),0);
 vec3 hSpan=texelFetch(hDraw,ivec2(1,hD),0).xyz;
 int hIndex=int(hLo.w)+gl_InstanceID;
 int hWidth=textureSize(hInstance,0).x;
 uvec2 hIDs=texelFetch(hInstance,ivec2(hIndex%hWidth,hIndex/hWidth),0).xy;
 int hPartI=int(hIDs.x);
 vec4 hQ=texelFetch(hPoseTable,ivec2(0,hPartI),0);
 vec4 hTS=texelFetch(hPoseTable,ivec2(1,hPartI),0);
 vec3 hScale=vec3(hTS.w,texelFetch(hPoseTable,ivec2(2,hPartI),0).xy);
 vec3 hWorld=texelFetch(hOwnerTable,ivec2(0,int(hIDs.y)),0).xyz;
 `;
  if(!s.vertexShader.includes('void main() {'))throw Error('unexpected shared shader entry');
  s.vertexShader=s.vertexShader.replace('void main() {',init)
   .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed=hRotate(hQ,(hLo.xyz+transformed*hSpan)*hScale)+hTS.xyz+hWorld;');
  if(!depth)s.vertexShader=s.vertexShader.replace('#include <color_vertex>','vColor=texelFetch(hDraw,ivec2(2,hD),0).xyz;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal=hRotate(hQ,objectNormal/max(hScale,vec3(1e-8)));');
 };
 m.customProgramCacheKey=()=> 'hierarchy-shared-draw-'+Number(depth);return m;
}
function texture(a,w,h,format,type,internalFormat){
 const t=new T.DataTexture(a,w,h,format,type);t.internalFormat=internalFormat;t.needsUpdate=true;return t;
}
export function createSharedDraw(scene,palette,renderer,{castShadow=false}={}){
 let packed=null,mesh=null,drawData=[],tableBytes=0,geometryBytes=0,logicalDraws=0,updates=0,poolBuilds=0;
 const tables={draw:{value:null},instance:{value:null}},material=sharedMaterial(palette,tables),depth=sharedMaterial(palette,tables,true);
 function clearTextures(){for(const t of Object.values(tables)){t.value?.dispose();t.value=null}tableBytes=0}
 function clearMesh(){if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null}clearTextures()}
 function clear(known){for(const d of known)if(d.fine)ownSource(d);clearMesh();packed=null;drawData=[];geometryBytes=logicalDraws=0}
 function sync(groups,known){
  const records=[...groups.entries()].filter(([,g])=>g.data.fine).sort(([a],[b])=>String(a).localeCompare(String(b))).map(([,g])=>g),data=records.map(g=>g.data);if(!data.length){clear(known);return}
  if(data.length!==drawData.length||data.some((d,i)=>d!==drawData[i])){
   const next=packSharedSources(data),keep=new Set(data);for(const d of known)if(d.fine&&!keep.has(d))ownSource(d);
   clearMesh();adoptSource(next);packed=next;drawData=data;poolBuilds++;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(packed.p,3,true));g.setAttribute('normal',new T.BufferAttribute(packed.n,3,true));g.setIndex(new T.BufferAttribute(packed.ix,1));
   // Renderer dispatch is version-pinned. Explicitly disable built-in batching
   // transform chunks in our shader; only the indexed instanced dispatch is reused.
   mesh=new T.Mesh(g,material);mesh.isBatchedMesh=true;mesh.colorTexture=null;mesh._colorsTexture=null;mesh.frustumCulled=false;mesh.castShadow=castShadow;mesh.receiveShadow=true;mesh.customDepthMaterial=depth;scene.add(mesh);
   geometryBytes=packed.p.byteLength+packed.n.byteLength+packed.ix.byteLength;
  }
  const map=new Map(records.map(r=>[r.data,r])),d=sharedDrawTables(packed.records,map,renderer.capabilities.maxTextureSize);
  clearTextures();tables.draw.value=texture(d.bounds,3,packed.records.length,T.RGBAFormat,T.FloatType,'RGBA32F');tables.instance.value=texture(d.poses,d.width,d.height,T.RGIntegerFormat,T.UnsignedShortType,'RG16UI');
  mesh._multiDrawStarts=Int32Array.from(d.starts,i=>i*packed.ix.BYTES_PER_ELEMENT);mesh._multiDrawCounts=d.counts;mesh._multiDrawInstances=d.instances;mesh._multiDrawCount=d.counts.length;
  tableBytes=d.bounds.byteLength+d.poses.byteLength+mesh._multiDrawStarts.byteLength+d.counts.byteLength+d.instances.byteLength;logicalDraws=d.counts.length;updates++;
 }
 return {sync,clear,set visible(v){if(mesh)mesh.visible=v},stats:()=>({sharedGeometryBytes:geometryBytes,sharedTableBytes:tableBytes,logicalFineDraws:logicalDraws,sharedPoolBuilds:poolBuilds,sharedTableUpdates:updates})};
}
