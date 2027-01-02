// Experimental interior representation: same checked household placements,
// independent portable masters. Keep primitive fallback until a complete
// object is resident; never replace model/physics or save state.
import * as T from '../../vendor/three.module.min.js';
import {directStorybookPlacements,directFurnitureSupports} from '../model/index.js?v=0.17.20';
import {cageFurniturePose} from './direct-warp.js?v=0.17.20';
import {compactGeometry} from './hierarchy-compact.js?v=0.17.20';
const MANIFEST=new URL('../../content/object-cover-study/orchard-pond/manifest.json?revision=1',import.meta.url);
const CAP=3*1024*1024,MAX_JOBS=3;
const gzip=async b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.index.array.byteLength;
const near=(a,b)=>Math.abs(a-b)<1e-6;
function placedBounds(origin,turn,bounds,scale=1){
 const [x,y,z]=origin,cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn],box=[Infinity,y+bounds[1]*scale,Infinity,-Infinity,y+bounds[4]*scale,-Infinity];
 for(const a of [bounds[0],bounds[3]])for(const b of [bounds[2],bounds[5]]){const u=x+scale*(a*cos+b*sin),v=z+scale*(-a*sin+b*cos);box[0]=Math.min(box[0],u);box[2]=Math.min(box[2],v);box[3]=Math.max(box[3],u);box[5]=Math.max(box[5],v)}
 return box;
}
const fits=(box,bounds)=>box.every((v,i)=>near(v,bounds[i])||(i<3?v>=bounds[i]:v<=bounds[i]));
export function storybookBoundsFit(placement,bounds){return fits(placedBounds(placement.origin,placement.turn,bounds),placement.bounds)}
// A master without child attachment surfaces may be uniformly reduced
// and shifted horizontally by the smallest amount to fit its OLD checked
// aggregate envelope. Do not distort authored shapes, alter floor/support
// height, or move any declared cup/book/cushion support spots.
export function storybookFit(placement,bounds){
 if(storybookBoundsFit(placement,bounds))return {origin:placement.origin,scale:1};
 if(placement.hasSpots!==false)return null;
 const b=placement.bounds,at=placement.origin,q=placedBounds([0,0,0],placement.turn,bounds),scale=Math.min(1,(b[3]-b[0])/(q[3]-q[0]),(b[5]-b[2])/(q[5]-q[2]),(b[4]-at[1])/Math.max(1e-8,q[4]));
 if(!Number.isFinite(scale)||scale<.85||Math.abs(q[1])>1e-4)return null;
 const x=Math.max(b[0]-q[0]*scale,Math.min(b[3]-q[3]*scale,at[0])),z=Math.max(b[2]-q[2]*scale,Math.min(b[5]-q[5]*scale,at[2])),origin=[x,at[1],z];
 return fits(placedBounds(origin,placement.turn,bounds,scale),b)?{origin,scale}:null;
}
function expandedGeometry(desc,buffer){
 const g=compactGeometry(desc,buffer),raw=g.attributes.position.array,p=new Float32Array(raw.length),b=desc.bounds;
 for(let i=0;i<p.length;i++){const k=i%3;p[i]=b[k]+raw[i]/65535*(b[k+3]-b[k])}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function createStorybookFurniture({invalidate=()=>{},onChange=()=>{}}={}){
 let manifest=null,loading=false,failed=false,disposed=false,clock=0,streamed=0,retained=0,active=0,idleTimer=null,desired=new Set(),instances=0,replaced=0,eligible=0;
 const cache=new Map(),jobs=new Map(),failures=new Set(),states=new Map(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68}),abort=new AbortController();
 const get=async(url,signal)=>{const r=await fetch(url,{signal});if(!r.ok)throw Error('storybook furniture unavailable');return r.arrayBuffer()};
 function loadManifest(){if(loading||failed||manifest)return;loading=true;void get(MANIFEST,abort.signal).then(b=>{if(disposed)return;streamed+=b.byteLength;const m=JSON.parse(new TextDecoder().decode(b));if(m.type!=='object-cover-v1')throw Error('bad furniture manifest');manifest={...m,byId:new Map(m.assets.map(a=>[a.id,a]))};invalidate()}).catch(()=>{failed=true;invalidate()}).finally(()=>loading=false)}
 function evict(){if(retained<=CAP)return;for(const [id,v] of [...cache].sort((a,b)=>a[1].last-b[1].last)){if(retained<=CAP)break;if(desired.has(id)||v.refs)continue;cache.delete(id);v.g.dispose();retained-=v.bytes}}
 function schedule(){if(!manifest||disposed)return;
  const wanted=new Map();for(const id of desired){const d=manifest.byId.get(id)?.lod[2];if(!d||cache.has(id)||failures.has(id))continue;let ids=wanted.get(d.pack);if(!ids){ids=[];wanted.set(d.pack,ids)}ids.push(id)}
  for(const [page,job] of jobs)if(!wanted.has(page)){job.abort.abort();jobs.delete(page)}
  for(const [page,ids] of wanted){if(active>=MAX_JOBS)break;if(jobs.has(page))continue;const job={abort:new AbortController()};jobs.set(page,job);active++;void(async()=>{try{
   const pack=manifest.packs[page],b=await get(new URL(pack.file+'?source='+manifest.sourceHash,MANIFEST),job.abort.signal);if(jobs.get(page)!==job||disposed)return;streamed+=b.byteLength;const buffer=await gzip(b);if(buffer.byteLength!==pack.bytes)throw Error('bad furniture packet length');if(jobs.get(page)!==job||disposed)return;
   for(const id of desired){if(cache.has(id))continue;const d=manifest.byId.get(id)?.lod[2];if(!d||d.pack!==page)continue;
    const estimated=d.bytes+d.vertices*6;if(retained+estimated>CAP){for(const [k,v] of cache){if(desired.has(k)||v.refs)continue;cache.delete(k);v.g.dispose();retained-=v.bytes;if(retained+estimated<=CAP)break}}
    if(retained+estimated>CAP){failures.add(id);continue}const g=expandedGeometry(d,buffer),n=bytes(g);cache.set(id,{g,bytes:n,last:clock,refs:0});retained+=n;
   }
  }catch{if(jobs.get(page)===job&&!disposed)for(const id of ids)failures.add(id)}finally{active--;if(jobs.get(page)===job)jobs.delete(page);if(!disposed){invalidate();schedule()}}})()}
 }
 function restore(item){for(const source of item.sources){delete source.mesh.userData.storybookHidden;source.mesh.visible=source.visible;source.mesh.castShadow=source.cast}}
 function removeItem(state,key,item){restore(item);state.group.remove(item.mesh);item.mesh.material.dispose();item.data.refs--;state.items.delete(key);onChange()}
 function clear(f){const state=states.get(f);if(!state)return;for(const [key,item] of state.items)removeItem(state,key,item);f.group.remove(state.group);states.delete(f)}
 function sync(focuses,shapeOwner){
  if(disposed)return;clock++;desired=new Set();instances=0;replaced=0;eligible=0;
  const fs=[...focuses].filter(f=>!f.deferred&&!f.pending&&!f.large&&!f.progressive&&f.alpha>.03&&f.o.id!==shapeOwner&&(!f.o.record.bend&&!f.o.record.flexNodes&&!f.o.record.joints||f.o.record.cage));
  const alive=new Set(fs);for(const f of states.keys())if(!alive.has(f))clear(f);
  if(fs.some(f=>directStorybookPlacements(f.details).length)&&!manifest&&!failed)loadManifest();
  for(const f of fs){
   const p=f.o.record,poses=directStorybookPlacements(f.details);if(!poses.length)continue;
   let state=states.get(f);if(!state){state={group:new T.Group(),items:new Map(),details:f.details,poses:new Map(),record:null,source:new Map(f.meshes.filter(v=>!v.removed&&v.mesh.userData.directPieceId).map(v=>[v.mesh.userData.directPieceId,v.mesh]))};f.group.add(state.group);states.set(f,state)}
   if(state.record!==p){state.poses.clear();state.record=p}
   const supports=p.cage?directFurnitureSupports(f.details):null,field=p.cage?f.storybookCageField:null;
   // The ordinary focus mask is authoritative. It has already been
   // applied to primitive materials; follow its exact opacity/level.
   const wantedKeys=new Set();
   for(const q of poses){const key=q.ids[0],sourceMeshes=q.ids.map(id=>state.source.get(id));if(sourceMeshes.some(v=>!v))continue;const first=sourceMeshes[0],owner=first.userData.directPieceOwner;
    if(!owner||Math.abs(owner.y-f.level)>1.01||p.cage&&(!field||!supports.has(q.ids[0])))continue;
    const spec=manifest?.byId.get(q.kind),fit=spec?storybookFit(q,spec.bounds):null;if(manifest&&(!spec||!fit))continue;eligible++;desired.add(q.kind);wantedKeys.add(key);
    const data=cache.get(q.kind);if(!data)continue;data.last=clock;let item=state.items.get(key);
    if(!item){const mesh=new T.Mesh(data.g,material.clone());mesh.receiveShadow=true;state.group.add(mesh);data.refs++;item={mesh,data,sources:sourceMeshes.map(mesh=>({mesh,visible:mesh.visible,cast:mesh.castShadow})),record:null};state.items.set(key,item);onChange()}
    const mesh=item.mesh,alpha=first.material.opacity;mesh.material.opacity=alpha;if(mesh.material.transparent!==first.material.transparent){mesh.material.transparent=first.material.transparent;mesh.material.needsUpdate=true}mesh.material.depthWrite=first.material.depthWrite;
    const visible=alpha>.012,cast=visible&&alpha>.25;if(mesh.castShadow!==cast)onChange();mesh.visible=visible;mesh.castShadow=cast;
    if(item.record!==p){mesh.position.fromArray(fit.origin);mesh.rotation.y=q.turn*Math.PI/2;mesh.scale.setScalar(fit.scale);
     if(field){const support=supports.get(q.ids[0]);if(!support)continue;let pose=state.poses.get(support);if(!pose){pose=cageFurniturePose(field,support);state.poses.set(support,pose)}const [x,y,z]=fit.origin,dx=x-pose.x,dz=z-pose.z;
      mesh.position.set(pose.a+pose.scale*(dx*pose.c-dz*pose.s),pose.y+(y-pose.y)*pose.scale,pose.b+pose.scale*(dx*pose.s+dz*pose.c));mesh.rotation.y=q.turn*Math.PI/2-Math.atan2(pose.s,pose.c);mesh.scale.setScalar(pose.scale*fit.scale)}
     item.record=p;mesh.updateMatrix();onChange()}
    // On a frame where focus opacity was not recalculated, remember the
    // original flags from the previous frame rather than the hidden values.
    for(const source of item.sources){source.visible=source.mesh.material.opacity>.012;source.cast=source.visible&&source.mesh.material.opacity>.25;source.mesh.userData.storybookHidden=true;source.mesh.visible=false;source.mesh.castShadow=false}
    instances++;replaced+=sourceMeshes.length;
   }
   for(const [key,item] of state.items)if(!wantedKeys.has(key))removeItem(state,key,item)
  }
  for(const id of failures)if(!desired.has(id))failures.delete(id);
  if(!desired.size&&cache.size&&!idleTimer){idleTimer=setTimeout(()=>{idleTimer=null;if(!desired.size){for(const [id,data] of cache)if(!data.refs){data.g.dispose();retained-=data.bytes;cache.delete(id)}}},12000)}else if(desired.size&&idleTimer){clearTimeout(idleTimer);idleTimer=null}
  evict();schedule()
 }
 return {sync,clear,stats:()=>({storybookObjects:instances,storybookReplacedParts:replaced,storybookEligible:eligible,storybookSourceBytes:retained,storybookStreamedBytes:streamed,storybookPending:active+Number(loading),storybookFailures:failures.size+Number(failed)}),geometries:()=>[...cache.values()].map(v=>v.g),dispose(){disposed=true;clearTimeout(idleTimer);abort.abort();for(const j of jobs.values())j.abort.abort();for(const f of states.keys())clear(f);for(const d of cache.values())d.g.dispose();cache.clear();material.dispose()}}
}
