// Opt-in topology provider: authoritative bounded faces per tile, shared by
// all road/nature targets. Tile ownership is by polygon centroid, not target.
// The 40m halo covers every <=80m perimeter face (diameter <= perimeter/2).
import {spatial,pad,roadBox,dist} from './continuous-space.js?v=0.17.38';
import {roadPlanarRegions} from './road-planar-regions.js?v=0.17.38';
const SIZE=64,HALO=41,coord=v=>Math.floor((v+SIZE/2)/SIZE),key=(x,z)=>x+':'+z,keyAt=p=>key(coord(p[0]),coord(p[1])),tileBox=k=>{const [x,z]=k.split(':').map(Number);return [(x-.5)*SIZE,(x+.5)*SIZE,(z-.5)*SIZE,(z+.5)*SIZE]};
const overlap=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
export function createDiscoveryRegions(){
 const index=spatial(6),byId=new Map(),tiles=new Map(),dirty=new Set(),regions=new Map(),regionIndex=spatial(16),byRoad=new Map();let serial=0,builds=0;
 function invalidate(box){const b=pad(box,HALO);for(let x=coord(b[0]);x<=coord(b[1]);x++)for(let z=coord(b[2]);z<=coord(b[3]);z++)dirty.add(key(x,z))}
 function insert(r){if(r.autoFor)return;const box=roadBox(r,0);byId.set(r.id,index.add(r,box));invalidate(box)}
 function remove(id){const h=byId.get(id);if(!h)return;invalidate(h.box);index.remove(h);byId.delete(id)}
 function removeRegion(r){regionIndex.remove(r.handle);regions.delete(r.id);for(const id of r.roadIds){const set=byRoad.get(id);set?.delete(r.id);if(!set?.size)byRoad.delete(id)}}
 function addRegion(r){r.handle=regionIndex.add(r,r.bounds);regions.set(r.id,r);for(const id of r.roadIds){let set=byRoad.get(id);if(!set)byRoad.set(id,set=new Set());set.add(r.id)}}
 function refresh(){
  const old=[],next=[],bounds=[],splitCache=new WeakMap();builds=0;
  for(const k of [...dirty].sort()){
   const box=tileBox(k),prior=tiles.get(k);if(prior){for(const r of prior.regions)if(regions.get(r.id)===r){old.push(r);removeRegion(r)}tiles.delete(k)}
   if(!index.query(box).length)continue;
   const graph=roadPlanarRegions(index.query(pad(box,HALO)),splitCache);builds++;
   const candidates=[...graph.cycles,...graph.open].filter(r=>keyAt(r.center)===k),tile={graph,regions:[]};tiles.set(k,tile);for(const r of candidates)next.push({...r,tile:k});
  }
  dirty.clear();
  // Stable lineage through a changed polygon/deleted/rejoined segment.
  // Score overlaps only in nearby prior candidates, not town-wide matches.
  const priorIndex=old.length?spatial(16):null;for(const r of old)priorIndex.add(r,r.bounds);const used=new Set();
  next.sort((a,b)=>Number(b.closed)-Number(a.closed)||a.id.localeCompare(b.id));
  for(const r of next){const ids=priorIndex?new Set(r.roadIds):null;let best=null,score=.45;for(const p of priorIndex?.query(pad(r.bounds,4))??[]){if(used.has(p.id))continue;const common=p.roadIds.reduce((n,id)=>n+Number(ids.has(id)),0),similar=common/(ids.size+p.roadIds.length-common);if(similar>score||similar===score&&p.id<(best?.id??'~')){score=similar;best=p}}
   const unchanged=best&&!best.ghost&&best.geometryId===r.id&&best.raceAccess===r.raceAccess;const value={...r,geometryId:r.id,id:best?.id??'region'+serial++,previous:best?.previous??null,lineageRoadIds:best?.lineageRoadIds??null};if(best)used.add(best.id);addRegion(value);tiles.get(r.tile).regions.push(value);if(!unchanged){if(best)bounds.push(best.bounds);bounds.push(value.bounds)}
  }
  // A broken circuit keeps existing style on its surviving source roads
  // through edits until the author actually removes most of it. No ghost
  // emits any activity. Region remains local and can rejoin later.
  for(const p of old)if(!used.has(p.id)){
   bounds.push(p.bounds);const ids=p.roadIds.filter(id=>byId.has(id));if(ids.length>=Math.ceil((p.lineageRoadIds??p.roadIds).length*.6)&&ids.length>=3&&p.previous?.surface==='raceway'&&p.previous.raceVisible!==false){
    const r={...p,roadIds:ids,lineageRoadIds:p.lineageRoadIds??p.roadIds,closed:false,ghost:true};addRegion(r);let tile=tiles.get(p.tile);if(!tile){tile={graph:null,regions:[]};tiles.set(p.tile,tile)}tile.regions.push(r);bounds.push(r.bounds)
   }
  }
  return bounds
 }
 const compareRegion=(a,b)=>a.area-b.area||a.id.localeCompare(b.id);
 const compareRoad=(a,b)=>Number(b.closed)-Number(a.closed)||Number(b.previous?.surface==='raceway'&&b.previous.raceVisible!==false)-Number(a.previous?.surface==='raceway'&&a.previous.raceVisible!==false)||compareRegion(a,b);
 function region(p){let best=null;for(const r of regionIndex.query([p[0],p[0],p[1],p[1]]))if(r.closed&&r.contains(p)&&(!best||compareRegion(r,best)<0))best=r;return best}
 function forRoad(id){const owners=byRoad.get(id);if(!owners)return null;let best=null;for(const key of owners){const r=regions.get(key);if(!best||compareRoad(r,best)<0)best=r}return best}
 return {insert,remove,refresh,region,forRoad,near:b=>regionIndex.query(b),junctionNear:p=>{for(let x=coord(p[0]-1.6);x<=coord(p[0]+1.6);x++)for(let z=coord(p[1]-1.6);z<=coord(p[1]+1.6);z++)if(tiles.get(key(x,z))?.graph?.junctionNear(p))return true;return false},stats:()=>({regionTiles:tiles.size,regionBuilds:builds,regions:regions.size}),get:id=>regions.get(id)}
}
