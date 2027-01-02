// Reusable master sources for live Nature assets. Same immutable per-object
// packets as the tested object-cover lab, not a baked district or new
// geometric/model record. The caller retains sources until all templates
// and their chunk instance buffers have been replaced.
import * as T from '../../vendor/three.module.min.js';
import {GROWTH_GARDEN_HALF} from '../model/index.js?v=0.17.39';
import {compactGeometry} from './hierarchy-compact.js?v=0.17.39';
const URL_ROOT=new URL('../../content/object-cover-study/orchard-pond/manifest.json?revision=1',import.meta.url);
const CAP=3*1024*1024,INACTIVE=512*1024,JOBS=3;
const key=(id,level)=>id+':'+level;
const size=d=>d.bytes+d.vertices*6; // decode positions to Float32 for ordinary ray/bounds/capture
const unzip=async b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export function natureMasterFits(id,b){
 const h=GROWTH_GARDEN_HALF[id];return !!h&&b.length===6&&b.every(Number.isFinite)&&b[0]>=-h[0]-1e-5&&b[3]<=h[0]+1e-5&&b[2]>=-h[1]-1e-5&&b[5]<=h[1]+1e-5&&Math.abs(b[1])<1e-4&&b[4]<=2+1e-5;
}
// Approved botanical masters are cosmetic possibilities within an existing
// checked, derived Nature patch; never change an explicitly placed asset.
const VARIANTS=Object.freeze({
 'wildflower-clump':['daisy-meadow','creeping-thyme'],
 'nature-fern':['woodland-fern'],
 'nature-shrubs':['hydrangea-shrub','clipped-hedge'],
 'flower-border':['cosmos-border','lavender-bunch','rose-hedge','garden-trellis'],
 'blossom-tree':['orchard-apple'],
 'pine-tree':['garden-cypress'],
 'garden-lantern':['garden-birdhouse'],
 'stone-seat':['garden-stone-wall','garden-stepping-stones'],
 'garden-fountain':['lily-pond']
});
// Original approved race.json local offsets relative to the stand master.
export const NATURE_COMPANIONS=Object.freeze({'spectator-stand':Object.freeze({id:'race-spectator',positions:Object.freeze([[-.38,.504,.4],[.38,.504,.4],[0,.744,0]].map(Object.freeze))})});
const variantsById=new Map(Object.entries(VARIANTS).flatMap(([base,ids])=>ids.map(id=>[id,base])));
export function natureMasterChoice(p){
 const variants=p.natureSource==='patch'&&VARIANTS[p.asset];
 if(!variants)return p.asset;let h=2166136261;for(const c of p.id+':'+p.asset)h=Math.imul(h^c.charCodeAt(0),16777619);
 return [p.asset,...variants][(h>>>0)%(variants.length+1)]
}
export function natureMasterScale(id,b){
 if(natureMasterFits(id,b))return 1;
 // Approved original race layout seats three independent spectators.
 if(id==='race-spectator'&&b.length===6&&b.every(Number.isFinite)&&Math.abs(b[1])<1e-4&&b[0]>=-.405&&b[3]<=.405&&b[2]>=-.21&&b[5]<=.21&&b[4]<=1.256)return 1;const base=variantsById.get(id),h=GROWTH_GARDEN_HALF[base];
 if(!h||b.length!==6||!b.every(Number.isFinite)||Math.abs(b[1])>1e-4)return null;
 // Uniformly scale the complete approved geometry into the old semantic
 // reservation. A rose border cannot poke through an adjoining path.
 return Math.min(1,(h[0]-.005)/Math.max(-b[0],b[3]),(h[1]-.005)/Math.max(-b[2],b[5]),1.995/b[4])
}
// Stable projected-error choice shared by repeated asset placements.
// Higher detail enters only above the upper threshold; it leaves only
// under the lower threshold. No scene-wide visibility or triangle quota
// can switch an unrelated object.
export function natureMasterLevel(asset,px,previous=0,tolerance=2){
 // At inspection density, preserve the approved master rather than
 // treating very small ornamental error as permission to simplify.
 if(px>=(previous===2?165:200))return 2;
 let level=0;while(level<2&&asset.lod[level].error*px>tolerance*(previous>level?.8:1.2))level++;return level
}
function geometry(d,buffer){
 const g=compactGeometry(d,buffer),raw=g.attributes.position.array,b=d.bounds,p=new Float32Array(raw.length);
 for(let i=0;i<p.length;i++){const k=i%3;p[i]=b[k]+raw[i]/65535*(b[k+3]-b[k])}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
const geometryBytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.index.array.byteLength;
export function createNatureMasterStore({invalidate=()=>{},fetcher=fetch,allAssets=false}={}){
 const retired=new Set();let primed=false,primePromise=null,permanentBytes=0,manifestAtLastSync=null,manifest=null,manifestLoading=false,manifestFailed=false,disposed=false,cover=null,retained=0,streamed=0,active=0,serial=0,revision=0,desired=new Map(),selected=new Map(),needs=new Map(),idle=null,cleanup=null;
 const known=new Map(),jobs=new Map(),targets=new Map(),channels=new Map(),failures=new Set(),blocked=new Set(),abort=new AbortController();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 const total=()=>retained+(cover?.byteLength??0);
 const get=async(url,signal)=>{const r=await fetcher(url,{signal});if(!r.ok)throw Error('Nature master unavailable');return r.arrayBuffer()};
 function parseManifest(b){
  streamed+=b.byteLength;const m=JSON.parse(new TextDecoder().decode(b));if(m.type!=='object-cover-v1')throw Error('invalid Nature master manifest');
  return {...m,assets:new Map(m.assets.flatMap(a=>{const renderScale=natureMasterScale(a.id,a.bounds)??(allAssets?1:null);return renderScale!==null?[[a.id,{...a,renderScale}]]:[]}))};
 }
 // Decode the small catalog-wide authored cover before the first frame.
 // Each type gets one immutable source. Once decoded, the raw page is
 // unnecessary; fine sources still stream only for current demand.
 function prime(){
  if(primePromise)return primePromise;
  manifestLoading=true;const deadline=setTimeout(()=>abort.abort(),10000);
  primePromise=(async()=>{try{
   manifest=parseManifest(await get(URL_ROOT,abort.signal));if(disposed)return false;
   const p=manifest.packs[0],packed=await get(new URL(p.file+'?source='+manifest.sourceHash,URL_ROOT),abort.signal);if(disposed)return false;streamed+=packed.byteLength;
   const raw=await unzip(packed);if(disposed)return false;if(raw.byteLength!==p.bytes)throw Error('invalid Nature packet length');
   primed=true;for(const [id] of manifest.assets)if(!decode(key(id,0),id,0,raw))throw Error('catalog cover exceeds source budget');
   permanentBytes=retained;revision++;return true;
  }catch{
   if(!disposed){for(const [k,v] of known)drop(k,v);primed=false;manifest=null;manifestFailed=true;blocked.clear()}
   return false;
  }finally{clearTimeout(deadline);manifestLoading=false;if(!disposed)invalidate()}})();
  return primePromise;
 }
 function loadManifest(){if(manifest||manifestLoading||manifestFailed)return;manifestLoading=true;void get(URL_ROOT,abort.signal).then(b=>{if(disposed)return;manifest=parseManifest(b);revision++;invalidate()
 }).catch(()=>{manifestFailed=true;invalidate()}).finally(()=>manifestLoading=false)}
 function pinned(k,v){return primed&&v.level===0||retired.has(v)||v.refs>0||desired.has(k)||selected.get(v.id)===v}
 function drop(k,v){known.delete(k);retained-=v.bytes;v.geometry.dispose()}
 function trim(extra=0,keepWarm=true){
  const candidates=[...known].filter(([k,v])=>!pinned(k,v)).sort((a,b)=>a[1].last-b[1].last);let inactive=candidates.reduce((s,[,v])=>s+v.bytes,0);
  for(const [k,v] of candidates){if(total()+extra<=CAP&&keepWarm&&inactive<=INACTIVE)break;drop(k,v);inactive-=v.bytes}
 }
 function decode(k,id,level,buffer){
  if(known.has(k))return true;const d=manifest.assets.get(id)?.lod[level];if(!d)return false;
  trim(size(d));if(total()+size(d)>CAP){blocked.add(k);return false}
  const g=geometry(d,buffer),n=geometryBytes(g);known.set(k,{id,level,key:k,geometry:g,material,bytes:n,refs:0,last:serial,triangles:d.triangles,renderScale:manifest.assets.get(id).renderScale});retained+=n;revision++;return true;
 }
 function resolve(){
  const next=new Map();
  for(const [id,level] of needs){
   const old=selected.get(id),target=known.get(key(id,level));let show=target;
   if(!show&&old&&known.get(old.key)===old)show=old;
   if(!show)for(let l=level;l>=0;l--){show=known.get(key(id,l));if(show)break}
   if(show){show.last=serial;next.set(id,show)}
  }if(next.size!==selected.size||[...next].some(([id,v])=>selected.get(id)!==v))revision++;selected=next;
 }
 function schedule(){
  if(disposed||!manifest)return;
  if(cover)for(const [k,v] of desired)if(v.level===0&&!known.has(k)&&!blocked.has(k))decode(k,v.id,0,cover);
  resolve();
  const wanted=new Map();
  for(const [k,d] of desired)if(!known.has(k)&&!failures.has(k)&&!blocked.has(k)){
   if(d.level===0&&cover)continue;const ids=wanted.get(d.pack)??[];ids.push(k);wanted.set(d.pack,ids)
  }
  for(const [id,j] of jobs)if(!wanted.has(id)){jobs.delete(id);j.abort.abort()}
  // Persistent coarse cover first, then the current projected-error order.
  for(const [page,ids] of [...wanted].sort(([a],[b])=>Number(b===0)-Number(a===0))){
   if(active>=JOBS)break;if(jobs.has(page))continue;const j={abort:new AbortController()};jobs.set(page,j);active++;
   void(async()=>{try{
    const p=manifest.packs[page],packed=await get(new URL(p.file+'?source='+manifest.sourceHash,URL_ROOT),j.abort.signal);if(disposed||jobs.get(page)!==j)return;streamed+=packed.byteLength;const raw=await unzip(packed);if(disposed||jobs.get(page)!==j)return;if(raw.byteLength!==p.bytes)throw Error('invalid Nature packet length');
    if(page===0){trim(raw.byteLength);if(total()+raw.byteLength>CAP){for(const k of ids)blocked.add(k);return}cover=raw}
    for(const [k,d] of desired)if(d.pack===page&&!known.has(k))decode(k,d.id,d.level,raw);
    resolve()
   }catch{if(!disposed&&jobs.get(page)===j)for(const k of ids)failures.add(k)}finally{active--;if(jobs.get(page)===j)jobs.delete(page);if(!disposed){invalidate();schedule()}}})()
  }
 }
 function sync(input,channel='nature'){
  if(disposed)return;const prior=channels.get(channel);if(manifestAtLastSync===manifest&&prior&&prior.size===input.size&&[...input].every(([id,px])=>prior.get(id)===px))return;manifestAtLastSync=manifest;serial++;channels.set(channel,input);const visible=new Map();for(const wanted of channels.values())for(const [id,px] of wanted)visible.set(id,Math.max(visible.get(id)??0,px));
  if(visible.size&&!manifest)loadManifest();
  const next=new Map(),demand=new Map();if(manifest){
   const ranked=[...visible].filter(([id])=>manifest.assets.has(id)).map(([id,px])=>({id,px,asset:manifest.assets.get(id)})).sort((a,b)=>b.px*b.asset.diam-a.px*a.asset.diam||a.id.localeCompare(b.id));
   // Admit at least a complete low representation per visible type; cap
   // includes the immutable low packet and the proposed fine sources.
   let planned=primed?permanentBytes:manifest.packs[0].bytes+ranked.reduce((s,v)=>s+size(v.asset.lod[0]),0);
   for(const {id,px,asset} of ranked){
    let l=natureMasterLevel(asset,px*asset.renderScale,targets.get(id)??0,asset.renderScale<1?1:2);if(asset.renderScale<1&&px>=120)l=2;else if(asset.renderScale<1&&px>=60)l=Math.max(l,1);targets.set(id,l);while(l>0&&planned+size(asset.lod[l])>CAP)l--;if(l)planned+=size(asset.lod[l]);
    next.set(id,l);for(const level of l?[0,l]:[0]){const d=asset.lod[level];demand.set(key(id,level),{id,level,pack:d.pack})}
   }
  }
  needs=next;desired=demand;
  for(const k of failures)if(!desired.has(k))failures.delete(k);
  // Blocked requests can retry after prior templates actually released;
  // don't spin a rejected packet on every idle animation frame.
  for(const k of blocked)if(!desired.has(k))blocked.delete(k);
  for(const [id] of targets)if(!visible.has(id))targets.delete(id);
  resolve();schedule();
  if(!visible.size&&!idle&&(known.size||cover)){idle=setTimeout(()=>{idle=null;if(!needs.size){trim(0,false);if(![...known.values()].some(v=>v.refs)){cover=null;blocked.clear()}}},12000)}else if(visible.size&&idle){clearTimeout(idle);idle=null}
 }
 function release(v){if(--v.refs<0)throw Error('Nature master retain/release imbalance');if(v.refs===0){retired.add(v);blocked.clear();if(!cleanup)cleanup=setTimeout(()=>{cleanup=null;retired.clear();trim();if(!disposed)schedule()},0)}}
 // Caller invokes after old chunk buffers have been disposed. Async
 // sources are never destroyed while any template has a reference.
 const sweep=()=>{if(retired.size){retired.clear();trim()}};
 return {prime,sync,choice:natureMasterChoice,companion:id=>NATURE_COMPANIONS[id],spec:id=>manifest?.assets.get(id),bytesFor:ids=>[...known.values()].filter(v=>ids.has(v.id)).reduce((n,v)=>n+v.bytes,0),geometriesFor:ids=>[...known.values()].filter(v=>ids.has(v.id)).map(v=>v.geometry),revision:()=>revision,selection:id=>selected.get(id)??(primed?known.get(key(id,0)):undefined),retain:v=>{v.refs++},release,sweep,geometries:()=>[...known.values()].map(v=>v.geometry),coverBuffer:()=>cover,
  stats:()=>({natureMasterAssets:known.size,natureMasterPermanentBytes:permanentBytes,natureMasterSourceBytes:retained,natureMasterCoverBytes:cover?.byteLength??0,natureMasterStreamedBytes:streamed,natureMasterPending:active+Number(manifestLoading),natureMasterFailures:failures.size+blocked.size+Number(manifestFailed),natureMasterLevels:[0,1,2].map(l=>[...selected.values()].filter(v=>v.level===l).length)}),
  dispose(){disposed=true;abort.abort();clearTimeout(idle);clearTimeout(cleanup);for(const j of jobs.values())j.abort.abort();for(const v of known.values())v.geometry.dispose();known.clear();cover=null;material.dispose()}
 };
}
