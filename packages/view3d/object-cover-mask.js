// A persistent low cover, assembled from the separately simplified assets.
// Vertex IDs keep original placement identity. The per-district mask hides
// exactly those objects replaced by a ready medium/exact mesh or culled.
import * as T from '../../vendor/three.module.min.js';
const Red=T.RedFormat;
export function createObjectCoverMask(scene,meta,pose,low){
 const placementCount=pose.length,shards=new Map(),partShard=new Map(),table=new Float32Array(placementCount*12),Id=placementCount<=256?Uint8Array:Uint16Array;
 // Modest spatial shards bound geometric overdraw at the viewport edge.
 // Geometry remains immutable across camera/LOD changes.
 for(const [id,p] of pose.entries()){
  const a=meta.assets[p.asset],d=low(p.asset),b=a.bounds,yaw=p.yaw??0;
  table.set([...b.slice(0,3),Math.cos(yaw),...b.slice(0,3).map((x,k)=>b[k+3]-x),Math.sin(yaw),...p.at,0],id*12);
  const cx=(p.bounds[0]+p.bounds[3])/2,cz=(p.bounds[2]+p.bounds[5])/2,key=Math.floor(cx/3.5)+','+Math.floor(cz/4.5);let s=shards.get(key);if(!s)shards.set(key,s={items:[],verts:0,indices:0});s.items.push({id,d});s.verts+=d.geo.attributes.position.count;s.indices+=d.geo.index.count;partShard.set(id,s)
 }
 const poseTexture=new T.DataTexture(table,3,placementCount,T.RGBAFormat,T.FloatType);poseTexture.needsUpdate=true;
 let mask=null,maskTexture=null,sideNow=0,maskChanges=0;const maskUniform={value:null};
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 mat.onBeforeCompile=s=>{
  s.uniforms.ocPoses={value:poseTexture};s.uniforms.ocMask=maskUniform;
  s.vertexShader=`attribute float ocPart;
attribute float ocOwner;
attribute vec3 ocOffset;
uniform highp sampler2D ocPoses;
uniform highp sampler2D ocMask;
`+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('void main() {',`void main() {
 int ocId=int(ocPart+.5);vec4 ocA=texelFetch(ocPoses,ivec2(0,ocId),0),ocB=texelFetch(ocPoses,ivec2(1,ocId),0);vec3 ocC=texelFetch(ocPoses,ivec2(2,ocId),0).xyz;`)
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 objectNormal=vec3(ocA.w*objectNormal.x+ocB.w*objectNormal.z,objectNormal.y,-ocB.w*objectNormal.x+ocA.w*objectNormal.z);`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
 vec3 ocLocal=ocA.xyz+transformed*ocB.xyz;transformed=vec3(ocA.w*ocLocal.x+ocB.w*ocLocal.z,ocLocal.y,-ocB.w*ocLocal.x+ocA.w*ocLocal.z)+ocC+ocOffset;`)
   .replace('#include <project_vertex>',`#include <project_vertex>
 if(texelFetch(ocMask,ivec2(ocId,int(ocOwner+.5)),0).r<.5)gl_Position=vec4(2.0,2.0,2.0,1.0);`);
 };
 mat.customProgramCacheKey=()=> 'object-cover-mask-v1';
 let geometryBytes=table.byteLength;
 for(const s of shards.values()){
  const pos=new Uint16Array(s.verts*3),normal=new Int8Array(s.verts*3),color=new Uint8Array(s.verts*3),parts=new Id(s.verts),ix=new (s.verts<=65535?Uint16Array:Uint32Array)(s.indices);let offset=0,start=0;
  for(const {id,d} of s.items){const g=d.geo,n=g.attributes.position.count;pos.set(g.attributes.position.array,offset*3);normal.set(g.attributes.normal.array,offset*3);color.set(g.attributes.color.array,offset*3);parts.fill(id,offset,offset+n);for(let i=0;i<g.index.count;i++)ix[start+i]=g.index.array[i]+offset;offset+=n;start+=g.index.count}
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3,true));g.setAttribute('normal',new T.BufferAttribute(normal,3,true));g.setAttribute('color',new T.BufferAttribute(color,3,true));g.setAttribute('ocPart',new T.BufferAttribute(parts,1));g.setIndex(new T.BufferAttribute(ix,1));geometryBytes+=pos.byteLength+normal.byteLength+color.byteLength+parts.byteLength+ix.byteLength;const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.receiveShadow=true;s.mesh=mesh;s.cap=0;s.active=false;s.key='';s.triangles=ix.length/3;s.items=null
 }
 function sync(groups,side){
  let uploadBytes=0,uploadRanges=0,newBatches=0,reactivated=0;
  if(sideNow!==side){maskTexture?.dispose();sideNow=side;for(const s of shards.values())s.key='';mask=new Uint8Array(side*side*placementCount);maskTexture=new T.DataTexture(mask,placementCount,side*side,Red,T.UnsignedByteType);maskTexture.unpackAlignment=1;maskTexture.needsUpdate=true;maskUniform.value=maskTexture;uploadBytes+=mask.byteLength;uploadRanges++}
  const next=new Uint8Array(mask.length),plans=new Map();let logical=0,instances=0;
  for(const [key,group] of groups)if(key.endsWith(':0'))for(const item of group.items){
   const owner=Math.floor(item.id/placementCount),id=item.id%placementCount,s=partShard.get(id);next[owner*placementCount+id]=255;
   let p=plans.get(s);if(!p)plans.set(s,p=new Map());p.set(owner,{owner,x:item.x,z:item.z});logical+=group.data.d.triangles;instances++
  }
  let changed=false;for(let i=0;i<mask.length;i++)if(mask[i]!==next[i]){changed=true;break}if(changed){mask.set(next);maskTexture.needsUpdate=true;maskChanges++;uploadBytes+=mask.byteLength;uploadRanges++}
  let submitted=0,draws=0,instanceBytes=mask.byteLength;
  for(const s of shards.values()){
   const p=plans.get(s),n=p?.size??0,g=s.mesh.geometry;
   if(!n){if(s.active){scene.remove(s.mesh);s.active=false}instanceBytes+=s.cap*16;continue}
   const data=[...p.values()].sort((a,b)=>a.owner-b.owner),key=data.map(x=>x.owner).join(',');
   if(s.cap<n){s.cap=side*side;g.setAttribute('ocOffset',new T.InstancedBufferAttribute(new Float32Array(s.cap*3),3).setUsage(T.DynamicDrawUsage));g.setAttribute('ocOwner',new T.InstancedBufferAttribute(new Float32Array(s.cap),1).setUsage(T.DynamicDrawUsage));s.key='';newBatches++}
   if(s.key!==key){const x=g.getAttribute('ocOffset'),o=g.getAttribute('ocOwner');for(let i=0;i<n;i++){x.array.set([data[i].x,0,data[i].z],3*i);o.array[i]=data[i].owner}x.needsUpdate=o.needsUpdate=true;s.key=key;uploadBytes+=x.array.byteLength+o.array.byteLength;uploadRanges+=2}
   g.instanceCount=n;if(!s.active){scene.add(s.mesh);s.active=true;reactivated++}draws++;submitted+=n*s.triangles;instanceBytes+=s.cap*16
  }
  return {logical,instances,submitted,draws,instanceBytes,geometryBytes,maskChanges,shards:shards.size,uploadBytes,uploadRanges,newBatches,reactivated}
 }
 return {sync,geometryBytes,shards:shards.size}
}
