// Incremental local fact provider and reversible display projection.
// Authored Nature patches reserve the largest possible physical envelope;
// recipes only choose checked, contained variants. No rule edits the save.
import {directRoomRect,directDoor,directPlacement,directTop} from './direct-plan.js?v=0.17.39';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.39';
import {GROWTH_GARDEN_HALF} from './growth-plan.js?v=0.17.39';
import {spatial,roadBox,pad,closest,roadRectDistance,dist,dot,sub} from './continuous-space.js?v=0.17.39';
import {compileRecipes} from './recipe-matcher.js?v=0.17.39';
import {NATURE_RECIPES,NATURE_ROAD_STYLES,NATURE_GROUND_COLORS,BOTANICAL_PATCH_GROWTH} from './nature-recipes.js?v=0.17.39';
import {roadLoopFacts} from './road-loop-facts.js?v=0.17.39';
import {createDiscoveryRegions} from './discovery-regions.js?v=0.17.39';
import {DISCOVERY_RECIPES,DECORATION_THEMES,DECORATION_THEME_RADIUS} from './discovery-recipes.js?v=0.17.39';
import {roadPlanarRegions} from './road-planar-regions.js?v=0.17.39';
import {packDirectSave} from './direct-save.js?v=0.17.39';
import {pathPersonality} from './scenic-path.js?v=0.17.39';
const LOCAL=12,GREEN=3.7,HOME=4.5,MIN=20,REGION_DECOR_REACH=Math.max(4,DECORATION_THEME_RADIUS);
// Conservative axis separation is a lower bound on exact rectangle/
// segment distance. A distant room cannot change the nearest-house or
// local-count facts; the 1e-6 guard protects threshold rounding.
const separated=(a,b,limit)=>a[0]-b[1]>limit+1e-6||b[0]-a[1]>limit+1e-6||a[2]-b[3]>limit+1e-6||b[2]-a[3]>limit+1e-6;
const pointBox=([x,z])=>[x,x,z,z],centerOf=r=>r.a?[(r.a[0]+r.b[0])/2,(r.a[1]+r.b[1])/2]:r.anchor;
const typeOf=r=>r.a?'road':r.kind==='house'?'house':'nature';
const isTarget=r=>r.a||r.kind==='garden'&&r.asset==='nature-patch';
const same=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const footprintSame=(a,b)=>a===b||a?.kind==='house'&&b?.kind==='house'&&same(a.anchor,b.anchor)&&a.yaw===b.yaw&&a.cells===b.cells&&a.upper===b.upper&&a.cage===b.cage&&a.joints===b.joints&&a.flexNodes===b.flexNodes&&a.bend===b.bend&&((!a.entry&&!b.entry)||a.entry?.face===b.entry?.face&&same(a.entry?.cell,b.entry?.cell));
const stableHash=(s,id)=>{let h=s>>>0;for(const c of id){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0}h^=h>>>16;return h>>>0};
const orderCorners=r=>r.polygon?r.corners:[r.corners[0],r.corners[2],r.corners[3],r.corners[1]];
function pointRectDistance(point,r){
 if(!r.polygon){const x=point[0]-r.center[0],z=point[1]-r.center[1];return Math.hypot(Math.max(0,Math.abs(x*r.right[0]+z*r.right[1])-r.half[0]),Math.max(0,Math.abs(x*r.front[0]+z*r.front[1])-r.half[1]))}
 const c=orderCorners(r);let inside=true,sign=0,min=Infinity;for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length],v=(b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]);if(Math.abs(v)>1e-8){if(sign&&sign!==Math.sign(v))inside=false;sign=Math.sign(v)}min=Math.min(min,closest(point,a,b).distance)}return inside?0:min;
}
// Render a single shared capsule join at connected endpoints. Straight
// continuations need no end cap; the same centerline still drives collision.
function endpointJoin(r,end,roads){
 const p=r[end],other=r[end==='a'?'b':'a'],vx=other[0]-p[0],vz=other[1]-p[1],length=Math.hypot(vx,vz),minLength=DIRECT_LIMITS.roadHalf+.06;
 let count=0,firstX=0,firstZ=0,firstId=r.id,interior=false;
 for(const q of roads){if(q.id===r.id)continue;let found=false;
  for(const k of ['a','b'])if(dist(q[k],p)<.085){
   found=true;
   // A distinct nearby vertex cannot share a cap. This is an immediate
   // invariant result, independent of the remaining neighbors.
   if(q[k][0]!==p[0]||q[k][1]!==p[1])return 1;
   const v=q[k==='a'?'b':'a'];if(!count){firstX=v[0]-p[0];firstZ=v[1]-p[1]}count++;if(q.id<firstId)firstId=q.id;break
  }
  if(!found&&!interior&&closest(p,q.a,q.b).distance<.085)interior=true;
 }
 if(!count)return 1;
 if(count===1&&!interior){const n=Math.hypot(firstX,firstZ);if(length>=minLength&&n>=minLength&&vx*firstX+vz*firstZ<0&&Math.abs(vx*firstZ-vz*firstX)<=1e-10*length*n)return 0}
 return firstId===r.id?2:0;
}
// Exact authored transport plus a versioned, bounded fingerprint. The
// checkpoint remains cosmetic; the checked town loader is authoritative.
const planFingerprints=new WeakMap();
const planFingerprint=p=>{const prior=planFingerprints.get(p);if(prior)return prior;const t=JSON.stringify(packDirectSave(p));let a=2166136261,b=0x9e3779b9;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}const key=[t.length,a>>>0,b>>>0].join(':');planFingerprints.set(p,key);return key};
const winnerIds=state=>[...(state?.winners??[])].map(([slot,w])=>[slot,w.id]);
const validWinners=w=>Array.isArray(w)&&w.length<=16&&w.every(q=>Array.isArray(q)&&q.length===2&&q.every(v=>typeof v==='string'&&v.length<=100));
const priorWinners=w=>validWinners(w)?{facts:{},gates:new Map(),scores:new Map(),winners:new Map(w.map(([slot,id])=>[slot,{id}]))}:null;
export function createNatureContext({recipes=NATURE_RECIPES,discovery=false,measure=null,restore=null}={}){
 const activeThemes=new Set(),themeFor=decision=>decision&&DECORATION_THEMES.find(t=>t.surface===decision.surface&&(!t.visible||decision[t.visible]!==false));
 const regions=discovery?createDiscoveryRegions():null,matcher=compileRecipes(discovery?DISCOVERY_RECIPES:recipes),world=spatial(6),placeWorld=regions?spatial(6):null,targets=spatial(6),records=new Map(),states=new Map(),heldTargets=new Set(),current=new Map(),pending=new Map(),loopCache=new Map(),loopFeatureCache=new Map(),activityByRoad=new Map();
 let revision=0,unpresentedChange=false,checkpointCache=null,restoring=null,syncFeatures=null,endpointMemo=null,changedBoxes=[],raw=null,display=null,placePos=new Map(),roadPos=new Map(),lastApply=-Infinity,stats={queries:0,dirty:0,evaluated:0,candidates:0,loopBuilds:0};
 function decodeDecision(d){
  if(!d||!Object.hasOwn(NATURE_ROAD_STYLES,d.surface)||!['walk','race','park','courtyard'].includes(d.kind)||![false,null,'race','park','courtyard'].includes(d.activity)||typeof d.raceVisible!=='boolean'||typeof d.establishedRace!=='boolean'||d.ornament!==undefined&&(typeof d.ornament!=='string'||d.ornament.length>100)||!d.facts||Object.keys(d.facts).length>32||Object.values(d.facts).some(v=>typeof v!=='string'&&typeof v!=='boolean'&&!Number.isFinite(v))||!validWinners(d.winners))return null;
  const {facts,winners,...decision}=d;return {...decision,state:matcher.choose('region',facts,priorWinners(winners))}
 }
 const roadVisual=r=>[r.surface??'trail',r.activityId??null];
 const natureVisual=r=>[r.asset,r.yaw,r.scale,r.natureGround??null];
 function visualRow(r){return r.a?roadVisual(r):natureVisual(r)}
 function decodeVisual(r,row,desired){
  if(!Array.isArray(row))return null;
  if(r.a){if(row.length!==2||!Object.hasOwn(NATURE_ROAD_STYLES,row[0])||row[1]!==null&&(typeof row[1]!=='string'||! /^(race|park|courtyard):region[0-9]{1,8}$/.test(row[1])))return null;return Object.freeze({...r,surface:row[0],joinA:desired.joinA,joinB:desired.joinB,...(row[1]?{activityId:row[1]}:{})})}
  const [asset,yaw,scale,ground]=row,half=GROWTH_GARDEN_HALF[asset];if(row.length!==4||typeof asset!=='string'||!Object.hasOwn(GROWTH_GARDEN_HALF,asset)||!Number.isFinite(yaw)||Math.abs(yaw)>Math.PI*2||!Number.isFinite(scale)||scale<=0||scale>2||ground!==null&&!Object.hasOwn(NATURE_GROUND_COLORS,ground))return null;
  const angle=yaw-r.yaw,co=Math.abs(Math.cos(angle)),si=Math.abs(Math.sin(angle)),reserved=GROWTH_GARDEN_HALF[r.asset];if(scale*(half[0]*co+half[1]*si)>r.scale*reserved[0]+1e-6||scale*(half[0]*si+half[1]*co)>r.scale*reserved[1]+1e-6)return null;
  return asset===r.asset&&ground===null? r:Object.freeze({...r,asset,yaw,scale,natureGround:ground??'meadow',natureSource:'patch'})
 }
 function save(plan=raw){
  if(!regions||!raw||plan!==raw)return null;if(checkpointCache?.revision===revision)return checkpointCache.value;
  const regional=regions.checkpoint();for(const r of regional.regions){const {state,...decision}=r.decision;r.decision={...decision,facts:state?.facts??{},winners:winnerIds(state)}}
  // Settled deterministic targets are reproducible from the checked
  // graph. Save only transitions and winners actually held by hysteresis.
  // Most large towns have no such exceptional rows at all.
  const visible=[];for(const id of new Set([...pending.keys(),...heldTargets])){const r=current.get(id);if(r)visible.push([id,visualRow(r),winnerIds(states.get(id))])}
  // Persist the incomplete visible transition in its current insertion
  // order; reopening resumes waves rather than completing them secretly.
  const value={version:1,seed:raw.seed,plan:planFingerprint(raw),regional,visible,pending:[...pending].map(([id,r])=>[id,visualRow(r)])};checkpointCache={revision,value};return value
 }
 function dirtyAround(box,dirty,type){if(regions)changedBoxes.push({box,type});for(const id of targets.query(pad(box,regions?Math.max(8,REGION_DECOR_REACH):LOCAL)))if(!regions||type!=='road'||records.get(id)?.type!=='road')dirty.add(id);if(regions&&type==='road')for(const id of targets.query(pad(box,1.6)))dirty.add(id)}
 function remove(id,dirty){const e=records.get(id);if(!e)return;activityByRoad.delete(id);if(!regions)loopFeatureCache.clear();for(const h of e.handles){dirtyAround(h.box,dirty,e.type);world.remove(h)}if(e.target)targets.remove(e.target);for(const h of e.placeHandles??[])placeWorld.remove(h);records.delete(id);states.delete(id);heldTargets.delete(id);current.delete(id);pending.delete(id);if(e.type==='road'){if(regions)regions.remove(id);else loopCache.clear()}}
 function insert(r,dirty,cold=false){
  if(!regions)loopFeatureCache.clear();const type=typeOf(r),handles=[],entity={record:r,type,handles,placeHandles:[],door:type==='house'?directDoor(r):null,target:null};if(regions&&type==='house')entity.floors=r.cells.reduce((n,c)=>Math.max(n,directTop(r,c)+1),0);records.set(r.id,entity);
  if(type==='house')for(const c of r.cells){const rect=directRoomRect(r,c,false);const item={id:r.id,type,rect};handles.push(world.add(item,rect.box));if(placeWorld)entity.placeHandles.push(placeWorld.add(item,rect.box))}
  else{const box=type==='road'?roadBox(r,0):pointBox(r.anchor);const item={id:r.id,type};handles.push(world.add(item,box));if(placeWorld&&type!=='road')entity.placeHandles.push(placeWorld.add(item,box));if(isTarget(r))entity.target=targets.add(r.id,box)}
  if(!cold)for(const h of handles)dirtyAround(h.box,dirty,type);if(entity.target)dirty.add(r.id);if(type==='road'){if(regions)regions.insert(r);else loopCache.clear()}
 }
 function loops(list){
  // Identical bounded local subgraphs share a single cycle extraction.
  const key=list.map(r=>r.id).sort().join(',');if(loopCache.has(key))return loopCache.get(key);
  const info=roadLoopFacts(list);stats.loopBuilds++;loopCache.set(key,info);if(loopCache.size>80)loopCache.delete(loopCache.keys().next().value);return info;
 }
 function loopFeatures(cycle,cache=true){
  if(!cycle)return {loopLength:0,loopAspect:0,insideNature:0,insideHouses:0,adjacentHouses:0,standScore:0};
  if(cache&&syncFeatures?.has(cycle.id))return syncFeatures.get(cycle.id);
  if(cache&&loopFeatureCache.has(cycle.id)){const value=loopFeatureCache.get(cycle.id);syncFeatures?.set(cycle.id,value);return value}
  const nearby=(placeWorld??world).query(pad(cycle.bounds,3.5)),nature=new Set(),houses=new Set(),checkedHouses=new Set(),adjacent=new Set(),raceProps=new Set();let standScore=0;
  const edges=cycle.samples.slice(1).map((b,i)=>{const edge={a:cycle.samples[i],b};return {...edge,box:roadBox(edge,0)}});
  for(const v of nearby){const q=records.get(v.id)?.record;if(!q)continue;
   if(v.type==='nature'){if(cycle.contains(q.anchor))nature.add(q.id);if(['spectator-stand','race-barrier','race-start-totem'].includes(q.asset))raceProps.add(q.id)}
   if(v.type==='house'){
    if(cycle.contains(v.rect.center))houses.add(q.id);
    if(!adjacent.has(q.id)&&edges.some(edge=>!separated(edge.box,v.rect.box,2.8)&&roadRectDistance(edge,v.rect)<2.8))adjacent.add(q.id);
    if(!checkedHouses.has(q.id)&&q.cells.length>=2&&edges.some(edge=>!separated(edge.box,v.rect.box,2.2)&&roadRectDistance(edge,v.rect)<2.2)){
     checkedHouses.add(q.id);const placement=directPlacement(q),aspect=Math.max(...placement.half)/Math.max(.1,Math.min(...placement.half));
     const lowFraction=q.cells.filter(c=>directTop(q,c)+1<=2).length/q.cells.length;standScore=Math.max(standScore,Math.min(1,(q.cells.length-1)/2)*Math.min(1,aspect/1.5)*lowFraction)
    }
   }
  }
  standScore=Math.max(standScore,Math.min(1,raceProps.size*.4));
  const result={loopLength:cycle.length,loopAspect:cycle.aspect,insideNature:nature.size,insideHouses:houses.size,adjacentHouses:adjacent.size,standScore};
  if(cache){syncFeatures?.set(cycle.id,result);loopFeatureCache.set(cycle.id,result);if(loopFeatureCache.size>80)loopFeatureCache.delete(loopFeatureCache.keys().next().value)}return result;
 }
 function endpointRoads(point){
  let column=endpointMemo?.get(point[0]);if(column?.has(point[1]))return column.get(point[1]);
  const roads=[];for(const v of world.query(pad(pointBox(point),.085)))if(v.type==='road')roads.push(records.get(v.id).record);if(endpointMemo){if(!column)endpointMemo.set(point[0],column=new Map());column.set(point[1],roads)}return roads
 }
 // Match real region evidence, not whichever road happens to be nearest.
 // A configured theme owns the region interior or a finite perimeter band.
 // Nearby candidate ties prefer actual interior, then nearest boundary and
 // stable region identity. Hidden semantic wishes never change decor.
 function decorationContext(point){
  if(!activeThemes.size)return null;
  let best=null;
  for(const region of regions.near(pad(pointBox(point),DECORATION_THEME_RADIUS))){
   const decision=region.previous;
   if(!decision)continue;
   const theme=themeFor(decision);
   if(!theme)continue;
   const inside=region.closed&&region.contains(point);let distance=Infinity,nearest=null;
   for(let i=1;i<region.samples.length;i++){const hit=closest(point,region.samples[i-1],region.samples[i]);if(hit.distance<distance){distance=hit.distance;nearest=hit.point}}
   if(!inside&&distance>theme.radius)continue;
   if(!best||Number(inside)>Number(best.inside)||inside===best.inside&&(distance<best.distance||distance===best.distance&&region.id<best.id))best={id:region.id,theme:theme.id,inside,distance,nearest};
  }
  return best
 }
 function factsFor(r,seed){
  const type=typeOf(r),point=centerOf(r),bbox=type==='road'?roadBox(r,0):pointBox(point),near=(regions&&type==='road'?placeWorld:world).query(pad(bbox,regions?8:LOCAL));stats.queries++;
  const houses=new Set(),tallHouses=new Set(),gardenIds=new Set(),nearNature=new Map(),roads=new Map(),seenDoors=new Set();let pathDistance=regions&&type==='road'?0:MIN,houseDistance=MIN,doorDistance=MIN,nearestPath=regions&&type==='road'?point:null,nearestRoadId=regions&&type==='road'?r.id:null,nearestHouse=null,nearHouseD=Infinity;
  for(const item of near){
   const rec=records.get(item.id);if(!rec)continue;const q=rec.record;
   if(item.type==='road'){
    // In discovery mode an authored road is its own nearest path;
    // regional topology and endpoint joins already use exact local queries.
    if(regions&&type==='road')continue;
    roads.set(q.id,q);const p=closest(point,q.a,q.b),d=Math.max(0,p.distance-.52);if(d<pathDistance){pathDistance=d;nearestPath=p.point;nearestRoadId=q.id}
   }else if(item.type==='house'){
    const cutoff=Math.max(nearHouseD,houses.has(q.id)?0:HOME);
    if(!separated(bbox,item.rect.box,cutoff)){
     const d=type==='road'?roadRectDistance(r,item.rect):pointRectDistance(point,item.rect);
     if(d<houseDistance)houseDistance=d;
     if(d<nearHouseD){nearHouseD=d;nearestHouse=q}
     if(d<HOME){houses.add(q.id);if(rec.floors>=3)tallHouses.add(q.id)}
    }
    if(!seenDoors.has(q.id)&&rec.door){seenDoors.add(q.id);doorDistance=Math.min(doorDistance,type==='road'?closest(rec.door.approach,r.a,r.b).distance:dist(point,rec.door.approach))}
   }else if(q.id!==r.id){
    if(type==='nature'&&q.asset==='nature-patch')nearNature.set(q.id,q);
    const d=type==='road'?closest(q.anchor,r.a,r.b).distance:dist(q.anchor,point);if(d<GREEN)gardenIds.add(q.id)
   }
  }
  const loop=regions??loops([...roads.values()]),region=type==='nature'?loop.region(point):null,cycle=type==='road'?loop.forRoad(r.id):region??(pathDistance<=2.5&&nearestRoadId?loop.forRoad(nearestRoadId):null),features=loopFeatures(cycle);
  const regionDecision=regions&&cycle?cycle.previous:null;
  // Rare landmarks gain a locally exclusive role, avoiding a dozen
  // identical fountains or signs when a player paints a dense patch.
  const rank=stableHash(seed,r.id),featured=type==='nature'&&[...nearNature.values()].every(q=>dist(q.anchor,point)>3||stableHash(seed,q.id)>rank||stableHash(seed,q.id)===rank&&q.id>r.id);
  let centerpiece=false,parkSeat=false;
  if(region){
   const candidates=[r,...[...nearNature.values()].filter(q=>region.contains(q.anchor))],ordered=candidates.map(q=>({q,d:dist(q.anchor,region.center)})).sort((a,b)=>a.d-b.d||a.q.id.localeCompare(b.q.id));
   const centerId=ordered[0].q.id;centerpiece=centerId===r.id;
   const seats=candidates.filter(q=>q.id!==centerId).map(q=>({q,d:Math.min(...[...roads.values()].map(road=>closest(q.anchor,road.a,road.b).distance))})).sort((a,b)=>a.d-b.d||a.q.id.localeCompare(b.q.id));
   parkSeat=seats[0]?.q.id===r.id;
  }
  const decor=regions&&type==='nature'?decorationContext(point):null;
  return {cycle,regionDecision,joinA:type==='road'?endpointJoin(r,'a',regions?endpointRoads(r.a):roads.values()):null,joinB:type==='road'?endpointJoin(r,'b',regions?endpointRoads(r.b):roads.values()):null,facts:{type,...features,...(decor?{decorTheme:decor.theme,decorZone:decor.inside?'inside':'outside'}:null),regionTheme:regionDecision?.ornament??'none',raceHint:regionDecision?.surface==='raceway'&&regionDecision.raceVisible!==false?Math.max(.42,1-(cycle.gap??0)/Math.max(1,cycle.length*.45)):0,pathDistance,houseDistance,doorDistance,natureCount:gardenIds.size,houseCount:houses.size,tallHouseCount:tallHouses.size,inLoop:type==='road'&&(regions?!!cycle?.closed:loop.inLoop(r.id)),insideLoop:!!region,centerpiece,parkSeat,featured,junction:loop.junctionNear(point)},nearestPath:decor?.nearest??nearestPath,nearestHouse}
 }
 function representation(r,match,ctx,seed){
  const result=match.winners.get('appearance')?.output;if(!result)return r;
  if(r.a){const choice=ctx.regionDecision?.surface==='raceway'&&ctx.regionDecision.raceVisible===false?result:ctx.regionDecision??result;return Object.freeze({...r,surface:choice.surface,joinA:ctx.joinA,joinB:ctx.joinB,...(choice.activity&&ctx.cycle?{activityId:choice.activity+':'+ctx.cycle.id}:{})})}
  if(r.asset!=='nature-patch'||!result.assets?.length)return r;
  const asset=result.assets[stableHash(seed,r.id)%result.assets.length],half=GROWTH_GARDEN_HALF[asset],reserved=GROWTH_GARDEN_HALF[r.asset];if(!half)return r;
  let yaw=r.yaw;
  if(result.orient==='path'&&ctx.nearestPath){const dx=ctx.nearestPath[0]-r.anchor[0],dz=ctx.nearestPath[1]-r.anchor[1];if(Math.hypot(dx,dz)>.05)yaw=Math.atan2(dx,dz)}
  if(result.orient==='house'&&ctx.nearestHouse)yaw=ctx.nearestHouse.yaw;
  yaw=Math.round(yaw*1e6)/1e6;
  // Guarantee the footprint of the rotated cosmetic representation is
  // contained in the original checked square reservation.
  const angle=yaw-r.yaw,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle)),hx=half[0]*c+half[1]*s,hz=half[0]*s+half[1]*c,factor=Math.min(BOTANICAL_PATCH_GROWTH[asset]??1,reserved[0]/hx,reserved[1]/hz);
  return Object.freeze({...r,asset,yaw,scale:r.scale*factor,natureGround:result.ground??'meadow',natureSource:'patch'});
 }
 const equivalent=(a,b)=>a===b||a&&b&&a.id===b.id&&a.asset===b.asset&&a.surface===b.surface&&a.yaw===b.yaw&&a.scale===b.scale&&a.natureGround===b.natureGround&&a.joinA===b.joinA&&a.joinB===b.joinB&&a.activityId===b.activityId;
 function sync(next,now,{append=null,paused=false}={}){
  const cold=raw===null,t0=measure?.();revision++;if(cold&&regions&&restore?.version===1&&restore.seed===next.seed&&restore.plan===planFingerprint(next)&&Array.isArray(restore.visible)&&restore.visible.length<=DIRECT_LIMITS.maxRecords&&Array.isArray(restore.pending)&&restore.pending.length<=DIRECT_LIMITS.maxRecords){
   const visible=new Map(),waiting=new Map();for(const row of restore.visible)if(Array.isArray(row)&&row.length===3&&typeof row[0]==='string')visible.set(row[0],row);for(const row of restore.pending)if(Array.isArray(row)&&row.length===2&&typeof row[0]==='string')waiting.set(row[0],row[1]);restoring={regional:restore.regional,visible,waiting};lastApply=now
  }restore=null;syncFeatures=regions?new Map():null;endpointMemo=regions?new Map():null;changedBoxes=[];let regionEvaluated=0,regionCandidates=0,regionDecisions=0;const dirty=new Set(),removeList=[],insertList=[],prevRaw=raw,prevDisplay=display,appended=new Set(),immediateRoads=new Map();
  function collection(before,after,kind){
   if(before===after)return;
   if(!before){for(const r of after)insertList.push(r);return}
   if(append===kind&&before&&after.length>=before.length&&(!before.length||after[before.length-1]===before.at(-1))){
    for(let i=before.length;i<after.length;i++)insertList.push(after[i]);appended.add(kind);return
   }
   const old=new Map((before??[]).map(r=>[r.id,r])),updated=new Map(after.map(r=>[r.id,r]));
   for(const [id,r] of old){const q=updated.get(id);if(!q||!footprintSame(r,q))removeList.push(id)}
   for(const r of after){const prior=old.get(r.id);if(!prior||!footprintSame(prior,r))insertList.push(r)}
  }
  collection(raw?.roads,next.roads,'road');collection(raw?.places,next.places,'nature');
  // New geometry replaces its display immediately. Context-only changes
  // to unchanged authored records may animate, but no old anchor survives.
  for(const id of removeList)remove(id,dirty);for(const r of insertList)insert(r,dirty,cold);
  if(raw&&raw.seed!==next.seed)for(const [id,e] of records)if(e.target){dirty.add(id);pending.delete(id);states.delete(id);heldTargets.delete(id)}
  const tIndex=measure?.();
  if(regions){
   const topologyBounds=regions.refresh(),affected=new Set();if(restoring)regions.restore(restoring.regional,decodeDecision);
   if(cold){for(const region of regions.near([-DIRECT_LIMITS.bound,DIRECT_LIMITS.bound,-DIRECT_LIMITS.bound,DIRECT_LIMITS.bound]))affected.add(region)}
   else for(const box of [...changedBoxes.filter(q=>q.type!=='road').map(q=>q.box),...topologyBounds]){
    for(const cycle of regions.near(pad(box,REGION_DECOR_REACH)))affected.add(cycle);
    for(const id of targets.query(pad(box,REGION_DECOR_REACH)))dirty.add(id);
   }
   // Preserve established local attractions first. New identical candidates
   // see diminishing local opportunity, not a town-wide arbitrary quota.
   const ordered=[...affected].sort((a,b)=>Number(b.previous?.surface==='raceway')-Number(a.previous?.surface==='raceway')||a.geometryId.localeCompare(b.geometryId));
   for(const cycle of ordered){
    if(cycle.restored){delete cycle.restored;if(themeFor(cycle.previous))activeThemes.add(cycle.id);continue}
    loopFeatureCache.delete(cycle.id);syncFeatures?.delete(cycle.id);const previous=cycle.previous,features=loopFeatures(cycle),pressure=regions.near(pad(cycle.bounds,20)).reduce((v,other)=>v+(other!==cycle&&(other.previous?.activity==='race'||other.previous?.establishedRace)?Math.max(0,1-dist(cycle.center,other.center)/24):0),0);
    const raceAffordance=Math.max(features.standScore,cycle.raceAccess?(.45+.55*(cycle.raceShape??0)):0);
    // Open semantic desire predicts a useful future circuit; visible race
    // still requires actual independent contextual evidence.
    const facts={type:'region',...features,length:cycle.length,area:cycle.area,gapRatio:(cycle.gap??0)/Math.max(1,cycle.length),racePressure:previous?.surface==='raceway'&&previous.raceVisible!==false?0:pressure,raceContext:cycle.closed?raceAffordance:Math.max(.65,raceAffordance),raceShape:cycle.closed?cycle.raceShape:Math.max(.7,cycle.raceShape??0)};
    const state=matcher.choose('region',facts,previous?.state);regionEvaluated+=state.evaluated;regionCandidates+=state.candidates;regionDecisions++;const out=state.winners.get('surface')?.output??{surface:'promenade',kind:'walk'};
    const lineage=cycle.lineageRoadIds??cycle.roadIds,retained=cycle.roadIds.reduce((n,id)=>n+Number(lineage.includes(id)),0)/Math.max(1,lineage.length),established=!!previous?.establishedRace&&retained>=.6,keep=established||previous?.surface==='raceway'&&previous.raceVisible!==false&&!cycle.closed&&features.insideNature<2&&features.insideHouses===0&&retained>=.6,choice=keep?{surface:'raceway',kind:'race'}:out;
    // An open shape can wish for a race long before it should paint one.
    // Only a genuinely near-closed opening gives the full visual hint;
    // slightly wider exit tolerance retains the visible hint while editing.
    // Exact loops and established broken races retain ordinary lineage.
    // These bounds are measured in world metres and perimeter fraction,
    // independent of road count, subdivision or the player's gesture.
    const entered=previous?.surface==='raceway'&&previous.raceVisible===true;
    const raceVisible=choice.surface==='raceway'&&(cycle.closed||established||raceAffordance>=.40&&cycle.gap<=Math.min(entered?3:2.5,cycle.length*(entered ? .16 : .12)));
    // A real closed planar route is the only source of movers. The master
    // and fallback racer fit radius <= .252 at scale .35, lane <= .20.
    // Thus every corner lies <= .452 of an actual .52 road capsule.
    const activity=cycle.closed&&(choice.kind==='race'&&cycle.length>=12&&(established||features.insideHouses===0)?'race':choice.kind==='park'&&features.insideNature>=1?'park':choice.kind==='courtyard'?'courtyard':null);
    if(activity==='race')cycle.lineageRoadIds=cycle.roadIds;
    cycle.previous={surface:choice.surface,kind:choice.kind,activity,raceVisible,establishedRace:established,ornament:state.winners.get('ornament')?.output?.theme,state};
    if(themeFor(cycle.previous))activeThemes.add(cycle.id);else activeThemes.delete(cycle.id);
    for(const id of cycle.roadIds)dirty.add(id);for(const id of targets.query(pad(cycle.bounds,3.7)))dirty.add(id);
   }
   for(const id of activeThemes)if(!regions.get(id))activeThemes.delete(id);
  }
  const tRegions=measure?.();
  stats={queries:0,dirty:dirty.size,evaluated:0,candidates:0,loopBuilds:0,...(regions?{regionEvaluated,regionCandidates,regionDecisions}:{})};
  for(const id of dirty){
   const e=records.get(id);if(!e?.target)continue;const r=e.record,ctx=factsFor(r,next.seed),theme=ctx.facts.decorTheme,prior=states.get(id),saved=restoring?.visible.get(id),state=matcher.choose(theme?'venue:'+theme:e.type,ctx.facts,prior?(prior.facts.decorTheme===theme?prior:null):priorWinners(saved?.[2]));states.set(id,state);if(state.held)heldTargets.add(id);else heldTargets.delete(id);stats.evaluated+=state.evaluated;stats.candidates+=state.candidates;
   const desired=representation(r,state,ctx,next.seed);let old=current.get(id);
   if(desired.activityId&&ctx.cycle){const {roadIds,samples,dist,length,bounds,center}=ctx.cycle;activityByRoad.set(id,{id:desired.activityId,type:ctx.regionDecision?.activity??state.winners.get('appearance').output.activity,roadIds,samples,dist,length,bounds,center,...(regions?{carScale:.35,laneWidth:.20,geometryId:ctx.cycle.geometryId}: {})})}else activityByRoad.delete(id);
   if(r.a&&old&&(old.joinA!==desired.joinA||old.joinB!==desired.joinB)){old=Object.freeze({...old,joinA:desired.joinA,joinB:desired.joinB});current.set(id,old);immediateRoads.set(id,old)}
   if(!old&&saved){const was=decodeVisual(r,saved[1],desired);if(was){const wait=decodeVisual(r,restoring.waiting.get(id),desired);current.set(id,was);if(wait&&!equivalent(was,wait))pending.set(id,wait);continue}}
   if(!old){if(paused&&!cold){const start=r.a?Object.freeze({...r,surface:'trail',joinA:desired.joinA,joinB:desired.joinB}):r;current.set(id,start);if(!equivalent(start,desired))pending.set(id,desired)}else{current.set(id,desired);pending.delete(id)}}
   else if(equivalent(old,desired)){pending.delete(id)}
   else if(!equivalent(pending.get(id),desired))pending.set(id,desired);
  }
  if(restoring){const ordered=new Map();for(const id of restoring.waiting.keys())if(pending.has(id))ordered.set(id,pending.get(id));for(const [id,value] of pending)ordered.set(id,value);pending.clear();for(const [id,value] of ordered)pending.set(id,value);restoring=null}
  const tTargets=measure?.();syncFeatures=null;endpointMemo=null;
  function projected(name,kind,positions){
   const old=prevRaw?.[name],arr=next[name],prior=prevDisplay?.[name];
   // Join ownership changes immediately, even when the append path
   // preserves earlier authored records. Patch only affected slots;
   // cosmetic recipe transitions still use their normal delayed wave.
   const updates=kind==='road'?immediateRoads:null;
   if(old===arr&&(!updates||!updates.size))return {array:prior,positions};
   if((old===arr||appended.has(kind))&&prior){
    const additions=arr.slice(old.length),array=[...prior,...additions.map(r=>current.get(r.id)??r)];
    additions.forEach((r,i)=>positions.set(r.id,old.length+i));
    for(const [id,value] of updates??[]){const i=positions.get(id);if(i!==undefined)array[i]=value}
    return {array:Object.freeze(array),positions};
   }
   return {array:Object.freeze(arr.map(r=>current.get(r.id)??r)),positions:new Map(arr.map((r,i)=>[r.id,i]))}
  }
  const r=projected('roads','road',roadPos),p=projected('places','nature',placePos);roadPos=r.positions;placePos=p.positions;raw=next;
  display=withActivities({...raw,roads:r.array,places:p.array});
  if(measure){const end=measure();stats.timing={indexMs:tIndex-t0,regionsMs:tRegions-tIndex,targetMs:tTargets-tRegions,projectionMs:end-tTargets,totalMs:end-t0}}
  return display
 }
 function apply(now){
  if(!pending.size||now-lastApply<115)return [];
  const changes=[],ro=display.roads,pl=display.places;let roads=null,places=null;const count=regions?Math.min(12,Math.max(2,Math.ceil(pending.size/10))):1;
  for(let n=0;n<count&&pending.size;n++){const [id,value]=pending.entries().next().value;pending.delete(id);if(!records.has(id))continue;const road=roadPos.has(id),i=road?roadPos.get(id):placePos.get(id);if(i===undefined)continue;current.set(id,value);if(road)(roads??=[...ro])[i]=value;else(places??=[...pl])[i]=value;changes.push(value)}
  lastApply=now;if(changes.length)revision++;display=withActivities({...display,roads:roads?Object.freeze(roads):ro,places:places?Object.freeze(places):pl});return changes;
 }
 function withActivities(plan){
  const ready=new Map(),checked=new Set();
  // Activities are ephemeral visual consequences of the current recipe
  // wave. A broken circuit removes its actors immediately, even if the
  // adjacent road pigments have not yet completed their reverse wave.
  for(const a of activityByRoad.values())if(!checked.has(a.id)){checked.add(a.id);const regionalGround=regions&&a.type!=='race';if(a.roadIds.every(id=>records.has(id)&&(regionalGround||activityByRoad.get(id)?.id===a.id&&current.get(id)?.activityId===a.id))&&(!regionalGround||a.roadIds.some(id=>current.get(id)?.activityId===a.id))){ready.set(a.id,a);if(regions&&a.type==='race'){const cycle=regions.get(a.id.slice('race:'.length));if(cycle?.previous)cycle.previous.establishedRace=true}}}
  return Object.freeze({...plan,activities:Object.freeze([...ready.values()])});
 }
 // These queries are called only after committed user edits, not per frame.
 // The already refreshed region index supplies local candidate wishes.
 function patientCandidates(before,next,kind='road'){
  if(!regions||raw!==next)return [];
  const changed=[];
  function changes(a,b){
   if(a===b)return;
   // Appends are the common path/garden transaction. Reuse the immutable
   // prefix rather than allocating two full world maps for each release.
   if(a&&b.length>=a.length&&a.every((r,i)=>r===b[i])){for(let i=a.length;i<b.length;i++)changed.push({r:b[i],removed:false});return}
   const old=new Map((a??[]).map(r=>[r.id,r])),neu=new Map(b.map(r=>[r.id,r]));
   for(const r of b){const prev=old.get(r.id);if(!prev||!footprintSame(prev,r))changed.push({r,removed:false})}
   for(const r of a??[])if(!neu.has(r.id))changed.push({r,removed:true})
  }
  if(before){changes(before.roads,next.roads);changes(before.places,next.places);if(!changed.length)return []}
  const boxOf=r=>r.a?roadBox(r,0):pad(pointBox(r.anchor),r.kind==='house'?4:1.5);
  const local=new Set();
  if(!before)for(const c of regions.near([-256,256,-256,256]))local.add(c);
  else for(const e of changed.slice(0,128))for(const c of regions.near(pad(boxOf(e.r),8)))local.add(c);
  const rank=id=>Number(id.slice(1))||0,bin=n=>Math.round(n*4)/4,pointKey=p=>p.map(bin).join(',');
  const out=[];
  for(const c of local){
   const d=c.previous,st=d?.state;if(!st||c.closed||c.ghost||d.establishedRace||d.surface!=='raceway'||c.roadIds.length>64)continue;
   const currentScore=st.scores.get('loop-race'),bestAlternative=Math.max(...['loop-promenade','loop-park','loop-courtyard'].map(id=>st.scores.get(id)??-1));
   if(!Number.isFinite(currentScore)||currentScore<bestAlternative-.10)continue;
   const area=Math.floor(c.center[0]/16)+':'+Math.floor(c.center[1]/16),source=[...c.roadIds].sort((a,b)=>rank(a)-rank(b)),first=records.get(source[0])?.record;if(!first)continue;
   const personality=pathPersonality(next.seed,first.family??rank(source[0]));if(!personality.desires.includes('race')&&st.facts.standScore<.5)continue;
   // Source identity persists when a nearby branch/decor changes, but a
   // truly replaced source road geometry has a new lineage.
   const lineage=first.family!==undefined?'race:family:'+first.family:'race:'+source[0]+':'+pointKey(first.a)+':'+pointKey(first.b),sourceFingerprint=source.join('|')+':'+c.points.map(pointKey).join('|');
   const support=world.query(pad(c.bounds,5)),seen=new Set(),nearSupports=[];
   for(const v of support){if(seen.has(v.id)||source.includes(v.id))continue;seen.add(v.id);const r=records.get(v.id)?.record;if(!r)continue;
    if(r.a&&!r.autoFor)nearSupports.push(r.id+':'+pointKey(r.a)+':'+pointKey(r.b));
    else if(r.kind==='house'&&r.link)nearSupports.push(r.id+':'+r.link+':'+pointKey(r.anchor));
    else if(r.kind==='garden')nearSupports.push(r.id+':'+pointKey(r.anchor));
   }
   nearSupports.sort();const facts={closed:false,length:bin(c.length),gap:bin(c.gap),area:bin(c.area),insideNature:st.facts.insideNature,adjacentHouses:st.facts.adjacentHouses,standScore:bin(st.facts.standScore),racePressure:bin(st.facts.racePressure),nearSupportCount:nearSupports.length,nearSupportKey:nearSupports.slice(0,24).join('|')};
   const contextFingerprint=JSON.stringify(facts),near=changed.filter(e=>{const b=boxOf(e.r),a=pad(c.bounds,5);return b[0]<=a[1]&&b[1]>=a[0]&&b[2]<=a[3]&&b[3]>=a[2]}).slice(0,8);
   // One distinct semantic edit event. No clock, random draw, camera
   // movement, redraw or resident animation counts as evidence.
   const meaningful=near.some(e=>e.removed||!source.includes(e.r.id)||kind==='road');
   const event=before?{origin:'player',kind:kind==='garden'?'decorate':kind==='building'||kind==='shape'?'house':'road',fingerprint:near.map(e=>(e.removed?'−':'+')+e.r.id+':'+pointKey(centerOf(e.r))).join('|'),local:near.length>0,meaningful}:null;
   out.push({lineage,area,subject:'region',target:'race',action:'grow-side-loop',sourceFingerprint,contextFingerprint,currentScore,bestAlternative,unrealized:true,established:false,facts,roadIds:source,points:c.points,center:c.center,event})
  }
  // A second wish provider works on ordinary authored path families as
  // well as partial race regions. A nearby real, unserved garden is a
  // meaningful destination; no elapsed time or random trigger is involved.
  const families=new Map(),seenFamilies=new Set(),localBoxes=new Map();
  if(before)for(const e of changed.slice(0,64)){
   const center=centerOf(e.r),key=center.map(v=>Math.floor(v/6)).join(':'),b=boxOf(e.r),old=localBoxes.get(key);localBoxes.set(key,old?[Math.min(old[0],b[0]),Math.max(old[1],b[1]),Math.min(old[2],b[2]),Math.max(old[3],b[3])]:b)
  }
  const candidateRoads=before?[...new Map([...localBoxes.values()].flatMap(b=>world.query(pad(b,7))).filter(v=>v.type==='road').map(v=>[v.id,records.get(v.id)?.record])).values()]:next.roads;
  for(const r of candidateRoads){
   if(!r?.a||r.autoFor||r.family===undefined||seenFamilies.has(r.family))continue;
   seenFamilies.add(r.family);
   const profile=pathPersonality(next.seed,r.family),garden=profile.desires.includes('garden')&&profile.curiosity>=.62,explore=profile.desires.includes('explore')&&profile.wander>=.70&&profile.curiosity>=.80;if(!garden&&!explore)continue;
   if(families.size>=24)break;
   const localRoads=world.query(pad(roadBox(r,0),8)).map(v=>records.get(v.id)?.record).filter(v=>v?.a&&!v.autoFor&&v.family===r.family);
   const chosen=[...new Map(localRoads.map(v=>[v.id,v])).values()].sort((a,b)=>rank(a.id)-rank(b.id)).slice(0,48);
   const l=chosen.reduce((n,v)=>n+dist(v.a,v.b),0);if(l<4)continue;
   families.set(r.family,{r,chosen,l,garden,explore,profile})
  }
  for(const [family,{r,chosen,l,garden,explore,profile}] of families){
   const points=[...new Map(chosen.flatMap(v=>[v.a,v.b]).map(p=>[p.join(','),p])).values()];if(points.length<3)continue;
   const box=[Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[1]))],nearby=world.query(pad(box,10.5));
   const nearbyRoads=nearby.filter(v=>v.type==='road').map(v=>records.get(v.id)?.record).filter(v=>v?.a&&!v.autoFor),gardens=nearby.filter(v=>v.type==='nature').map(v=>records.get(v.id)?.record).filter(v=>v?.kind==='garden');
   let best=null;
   for(const g of garden?gardens:[]){
    const placement=directPlacement(g),clearance=Math.max(1.35,Math.hypot(...placement.half)+DIRECT_LIMITS.roadHalf+.20);
    if(clearance>3.5)continue;
    const d=Math.min(...points.map(p=>dist(p,g.anchor)));
    if(d>10.5||d<clearance+1.7||nearbyRoads.some(v=>closest(g.anchor,v.a,v.b).distance<clearance+.7))continue;
    if(!best||d<best.d-.001||Math.abs(d-best.d)<.001&&g.id<best.g.id)best={g,d,clearance}
   }
   const center=best?best.g.anchor:r.a,area=Math.floor(center[0]/16)+':'+Math.floor(center[1]/16),source=chosen.map(v=>v.id);
   const facts={length:bin(l),gardenId:best?.g.id??'',gardenDistance:best?bin(best.d):0,gardenPosition:best?pointKey(best.g.anchor):''};
   const near=changed.filter(e=>!e.removed&&(e.r.a&&!e.r.autoFor||e.r.kind==='garden')&&dist(centerOf(e.r),center)<9).slice(0,8);
   const event=before?{origin:'player',kind:kind==='garden'?'decorate':kind==='building'||kind==='shape'?'house':'road',fingerprint:near.map(e=>'+'+e.r.id+':'+pointKey(centerOf(e.r))).join('|'),local:near.length>0,meaningful:near.length>0}:null;
   if(garden)out.push({lineage:'garden:family:'+family,area,subject:'path',target:'garden',action:'grow-garden-spur',sourceFingerprint:String(family)+':'+source.join('|'),contextFingerprint:JSON.stringify(facts),currentScore:best?.d?Math.max(0,1-best.d/10.5):.08,bestAlternative:0,unrealized:true,established:false,facts,roadIds:source,points,center,event,gardenPoint:best?.g.anchor,gardenId:best?.g.id,gardenClearance:best?.clearance});
   if(explore&&l>=6){
    // Interior authored nodes only: this is a side branch, not an unwanted
    // extension of the destination. Search a small bounded set near center.
    const center=[(box[0]+box[1])/2,(box[2]+box[3])/2],anchors=[];
    for(const point of points){const incident=chosen.filter(v=>same(v.a,point)||same(v.b,point));if(incident.length!==2)continue;const v=incident[0];anchors.push({point,tangent:sub(v.b,v.a)})}
    anchors.sort((a,b)=>dist(a.point,center)-dist(b.point,center));const spurAnchors=anchors.slice(0,6);
    if(spurAnchors.length){
     const area=Math.floor(center[0]/16)+':'+Math.floor(center[1]/16),freshFamily=!!before&&family>=before.nextRoad&&(kind==='road'||kind==='path'),near=changed.filter(e=>!e.removed&&dist(centerOf(e.r),center)<10).slice(0,8);
     const facts={length:bin(l),freshFamily,nearCount:nearbyRoads.length,gardens:gardens.length};
     const event=before?{origin:'player',kind:kind==='garden'?'decorate':kind==='building'||kind==='shape'?'house':'road',fingerprint:near.map(e=>'+'+e.r.id+':'+pointKey(centerOf(e.r))).join('|'),local:near.length>0,meaningful:near.length>0}:null;
     out.push({lineage:'explore:family:'+family,area,subject:'path',target:'explore',action:'grow-explore-spur',sourceFingerprint:String(family)+':'+source.join('|'),contextFingerprint:JSON.stringify(facts),currentScore:.10,bestAlternative:0,unrealized:true,established:false,facts,roadIds:source,points,center,event,spurAnchors,side:profile.side})
    }
   }
  }
  return out.sort((a,b)=>b.currentScore-a.currentScore||a.lineage.localeCompare(b.lineage)).slice(0,32)
 }
 function patientEvaluate(intent,proposal){
  if(!regions||!proposal)return null;
  if(proposal.kind==='grow-explore-spur'){
   const newLength=proposal.edges.reduce((n,e)=>n+dist(e.a,e.b),0);if(proposal.edges.length<2||proposal.edges.length>5||newLength<3.5||newLength>9||!intent.spurAnchors.some(a=>dist(a.point,proposal.edges[0].a)<1e-5))return null;
   return {id:'explore-spur',action:proposal.kind,target:'explore',contextFingerprint:intent.contextFingerprint,checked:true,safe:true,afterScore:.82,bestAlternative:0,newLength,newRoadRecords:proposal.edges.length,newDecorations:0,closed:false,realizesActivity:false,usefulVisualOrConnection:true}
  }
  if(proposal.kind==='grow-garden-spur'){
   const g=records.get(intent.gardenId)?.record;if(!g||g.kind!=='garden'||proposal.target!==g.id)return null;
   const end=proposal.edges.at(-1)?.b,d=end?dist(end,g.anchor):Infinity,newLength=proposal.edges.reduce((n,e)=>n+dist(e.a,e.b),0);
   if(!end||d>intent.gardenClearance+.02||d<intent.gardenClearance-.02||newLength<1.25||newLength>9)return null;
   const afterScore=Math.max(.7,1-d/9);
   return {id:'garden-spur',action:proposal.kind,target:intent.target,contextFingerprint:intent.contextFingerprint,checked:true,safe:true,afterScore,bestAlternative:0,newLength,newRoadRecords:proposal.edges.length,newDecorations:0,closed:false,realizesActivity:false,usefulVisualOrConnection:true}
  }
  if(!proposal.ring?.length)return null;
  const roads=proposal.ring.slice(1).map((b,i)=>({id:'patient'+i,a:proposal.ring[i],b})),cycle=roadPlanarRegions(roads).cycles[0];if(!cycle||cycle.roadIds.length!==roads.length)return null;
  const features=loopFeatures(cycle,false),pressure=regions.near(pad(cycle.bounds,20)).reduce((n,o)=>n+(o.previous?.activity==='race'||o.previous?.establishedRace?Math.max(0,1-dist(cycle.center,o.center)/24):0),0);
  // Counterfactual uses the same shape/affordance score as production.
  // The checked planner's one spur connects this ring to an existing
  // source >=8m, which proves the dedicated approach fact.
  const approach=proposal.kind==='grow-side-loop'&&(intent.facts?.length??0)>=8;
  const raceContext=Math.max(features.standScore,approach?(.45+.55*cycle.raceShape):0);
  const facts={type:'region',...features,length:cycle.length,area:cycle.area,gapRatio:0,racePressure:pressure,raceContext,raceShape:cycle.raceShape};
  const state=matcher.choose('region',facts),afterScore=state.scores.get('loop-race'),bestAlternative=Math.max(...['loop-promenade','loop-park','loop-courtyard'].map(id=>state.scores.get(id)??-1)),closed=cycle.closed&&cycle.length>=12&&features.insideHouses===0;
  const newLength=proposal.edges.reduce((n,e)=>n+dist(e.a,e.b),0);
  if(!closed||state.winners.get('surface')?.output?.kind!=='race')return null;
  return {id:'side-loop',action:proposal.kind,target:intent.target,contextFingerprint:intent.contextFingerprint,checked:true,safe:true,afterScore,bestAlternative,newLength,newRoadRecords:proposal.edges.length,newDecorations:0,closed:true,realizesActivity:true,usefulVisualOrConnection:true}
 }
 function project(next,now,{shapeId=null,append=null,paused=false,deferApply=false}={}){
  // Deformation samples update only the visible house; contextual nature
  // waits until release, so a bend need not reclassify the world 120 times/s.
  if(shapeId&&raw&&next!==raw&&raw.places.length===next.places.length&&raw.roads===next.roads&&placePos.has(shapeId)){
   const i=placePos.get(shapeId),p=next.places[i];if(p?.id===shapeId){const arr=[...display.places];arr[i]=p;return {plan:{...next,roads:display.roads,places:arr,activities:display.activities},recipeRecords:null,pending:false,nextDelay:0}}
  }
  const changed=next!==raw;if(changed)sync(next,now,{append,paused});
  const changes=paused||deferApply?[]:apply(now),full=changed||unpresentedChange;
  // Persist may prepare the context before the renderer sees the edit.
  // The next visible frame still requires a full structural reconcile.
  if(deferApply){if(changed)unpresentedChange=true}else unpresentedChange=false;
  return {plan:display,recipeRecords:full?null:changes,pending:pending.size>0,nextDelay:paused?Infinity:Math.max(0,115-(now-lastApply)),revision}
 }
 return Object.freeze({project,save,hasPlan:plan=>plan===raw,revision:()=>revision,patientCandidates,patientEvaluate,stats:()=>({...stats,...(regions?.stats()??{}),rules:matcher.ruleCount,natureTargets:states.size,pending:pending.size,activities:display?.activities?.length??0,activityTypes:display?.activities?.map(a=>a.type)??[]}),state:id=>states.get(id),display:id=>current.get(id)})
}
