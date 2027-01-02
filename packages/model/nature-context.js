// Incremental local fact provider and reversible display projection.
// Authored Nature patches reserve the largest possible physical envelope;
// recipes only choose checked, contained variants. No rule edits the save.
import {directRoomRect,directDoor,directPlacement,directTop} from './direct-plan.js?v=0.17.23';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.23';
import {GROWTH_GARDEN_HALF} from './growth-plan.js?v=0.17.23';
import {spatial,roadBox,pad,closest,roadRectDistance,dist,dot,sub} from './continuous-space.js?v=0.17.23';
import {compileRecipes} from './recipe-matcher.js?v=0.17.23';
import {NATURE_RECIPES} from './nature-recipes.js?v=0.17.23';
import {roadLoopFacts} from './road-loop-facts.js?v=0.17.23';
const LOCAL=12,GREEN=3.7,HOME=4.5,MIN=20;
const pointBox=([x,z])=>[x,x,z,z],centerOf=r=>r.a?[(r.a[0]+r.b[0])/2,(r.a[1]+r.b[1])/2]:r.anchor;
const typeOf=r=>r.a?'road':r.kind==='house'?'house':'nature';
const isTarget=r=>r.a||r.kind==='garden'&&r.asset==='nature-patch';
const same=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const footprintSame=(a,b)=>a===b||a?.kind==='house'&&b?.kind==='house'&&same(a.anchor,b.anchor)&&a.yaw===b.yaw&&a.cells===b.cells&&a.upper===b.upper&&a.cage===b.cage&&a.joints===b.joints&&a.flexNodes===b.flexNodes&&a.bend===b.bend&&((!a.entry&&!b.entry)||a.entry?.face===b.entry?.face&&same(a.entry?.cell,b.entry?.cell));
const stableHash=(s,id)=>{let h=s>>>0;for(const c of id){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0}h^=h>>>16;return h>>>0};
const orderCorners=r=>r.polygon?r.corners:[r.corners[0],r.corners[2],r.corners[3],r.corners[1]];
function pointRectDistance(point,r){
 if(!r.polygon){const d=sub(point,r.center);return Math.hypot(Math.max(0,Math.abs(dot(d,r.right))-r.half[0]),Math.max(0,Math.abs(dot(d,r.front))-r.half[1]))}
 const c=orderCorners(r);let inside=true,sign=0,min=Infinity;for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length],v=(b[0]-a[0])*(point[1]-a[1])-(b[1]-a[1])*(point[0]-a[0]);if(Math.abs(v)>1e-8){if(sign&&sign!==Math.sign(v))inside=false;sign=Math.sign(v)}min=Math.min(min,closest(point,a,b).distance)}return inside?0:min;
}
// Render a single shared capsule join at connected endpoints. Straight
// continuations need no end cap; the same centerline still drives collision.
function endpointJoin(r,end,roads){
 const p=r[end],other=r[end==='a'?'b':'a'],neighbors=[];let interior=false,nearDistinct=false;
 const vec=sub(other,p),length=Math.hypot(...vec),minLength=DIRECT_LIMITS.roadHalf+.06;
 for(const q of roads){if(q.id===r.id)continue;let found=false;
  for(const k of ['a','b'])if(dist(q[k],p)<.085){found=true;if(q[k][0]===p[0]&&q[k][1]===p[1])neighbors.push({id:q.id,v:sub(q[k==='a'?'b':'a'],p)});else nearDistinct=true;break}
  if(!found&&closest(p,q.a,q.b).distance<.085)interior=true;
 }
 // Nearby distinct vertices still need their own original half caps:
 // a shared disc centred on the other endpoint cannot cover both.
 if(nearDistinct)return 1;
 if(!neighbors.length)return 1;
 if(neighbors.length===1&&!interior){const v=neighbors[0].v,n=Math.hypot(...v);if(length>=minLength&&n>=minLength&&dot(vec,v)<0&&Math.abs(vec[0]*v[1]-vec[1]*v[0])<=1e-10*length*n)return 0}
 return [r.id,...neighbors.map(q=>q.id)].sort()[0]===r.id?2:0;
}
export function createNatureContext({recipes=NATURE_RECIPES}={}){
 const matcher=compileRecipes(recipes),world=spatial(6),targets=spatial(6),records=new Map(),states=new Map(),current=new Map(),pending=new Map(),loopCache=new Map(),loopFeatureCache=new Map(),activityByRoad=new Map();
 let raw=null,display=null,placePos=new Map(),roadPos=new Map(),lastApply=-Infinity,stats={queries:0,dirty:0,evaluated:0,candidates:0,loopBuilds:0};
 function dirtyAround(box,dirty){for(const id of targets.query(pad(box,LOCAL)))dirty.add(id)}
 function remove(id,dirty){const e=records.get(id);if(!e)return;activityByRoad.delete(id);loopFeatureCache.clear();for(const h of e.handles){dirtyAround(h.box,dirty);world.remove(h)}if(e.target)targets.remove(e.target);records.delete(id);states.delete(id);current.delete(id);pending.delete(id);if(e.type==='road')loopCache.clear()}
 function insert(r,dirty){
  loopFeatureCache.clear();const type=typeOf(r),handles=[],entity={record:r,type,handles,door:type==='house'?directDoor(r):null,target:null};records.set(r.id,entity);
  if(type==='house')for(const c of r.cells){const rect=directRoomRect(r,c,false);handles.push(world.add({id:r.id,type,rect},rect.box))}
  else{const box=type==='road'?roadBox(r,0):pointBox(r.anchor);handles.push(world.add({id:r.id,type},box));if(isTarget(r))entity.target=targets.add(r.id,box)}
  for(const h of handles)dirtyAround(h.box,dirty);if(entity.target)dirty.add(r.id);if(type==='road')loopCache.clear()
 }
 function loops(list){
  // Identical bounded local subgraphs share a single cycle extraction.
  const key=list.map(r=>r.id).sort().join(',');if(loopCache.has(key))return loopCache.get(key);
  const info=roadLoopFacts(list);stats.loopBuilds++;loopCache.set(key,info);if(loopCache.size>80)loopCache.delete(loopCache.keys().next().value);return info;
 }
 function loopFeatures(cycle){
  if(!cycle)return {loopLength:0,loopAspect:0,insideNature:0,insideHouses:0,adjacentHouses:0,standScore:0};
  if(loopFeatureCache.has(cycle.id))return loopFeatureCache.get(cycle.id);
  const nearby=world.query(pad(cycle.bounds,3.5)),nature=new Set(),houses=new Set(),checkedHouses=new Set(),adjacent=new Set(),raceProps=new Set();let standScore=0;
  const edges=cycle.samples.slice(1).map((b,i)=>({a:cycle.samples[i],b}));
  for(const v of nearby){const q=records.get(v.id)?.record;if(!q)continue;
   if(v.type==='nature'){if(cycle.contains(q.anchor))nature.add(q.id);if(['spectator-stand','race-barrier','race-start-totem'].includes(q.asset))raceProps.add(q.id)}
   if(v.type==='house'){
    if(cycle.contains(v.rect.center))houses.add(q.id);
    if(!adjacent.has(q.id)&&edges.some(edge=>roadRectDistance(edge,v.rect)<2.8))adjacent.add(q.id);
    if(!checkedHouses.has(q.id)&&q.cells.length>=2&&edges.some(edge=>roadRectDistance(edge,v.rect)<2.2)){
     checkedHouses.add(q.id);const placement=directPlacement(q),aspect=Math.max(...placement.half)/Math.max(.1,Math.min(...placement.half));
     const lowFraction=q.cells.filter(c=>directTop(q,c)+1<=2).length/q.cells.length;standScore=Math.max(standScore,Math.min(1,(q.cells.length-1)/2)*Math.min(1,aspect/1.5)*lowFraction)
    }
   }
  }
  standScore=Math.max(standScore,Math.min(1,raceProps.size*.4));
  const result={loopLength:cycle.length,loopAspect:cycle.aspect,insideNature:nature.size,insideHouses:houses.size,adjacentHouses:adjacent.size,standScore};
  loopFeatureCache.set(cycle.id,result);if(loopFeatureCache.size>80)loopFeatureCache.delete(loopFeatureCache.keys().next().value);return result;
 }
 function factsFor(r,seed){
  const type=typeOf(r),point=centerOf(r),bbox=type==='road'?roadBox(r,0):pointBox(point),near=world.query(pad(bbox,LOCAL));stats.queries++;
  const houses=new Set(),gardenIds=new Set(),nearNature=new Map(),roads=new Map(),seenDoors=new Set();let pathDistance=MIN,houseDistance=MIN,doorDistance=MIN,nearestPath=null,nearestRoadId=null,nearestHouse=null,nearHouseD=Infinity;
  for(const item of near){
   const rec=records.get(item.id);if(!rec)continue;const q=rec.record;
   if(item.type==='road'){
    roads.set(q.id,q);const p=closest(point,q.a,q.b),d=Math.max(0,p.distance-.52);if(d<pathDistance){pathDistance=d;nearestPath=p.point;nearestRoadId=q.id}
   }else if(item.type==='house'){
    const d=type==='road'?roadRectDistance(r,item.rect):pointRectDistance(point,item.rect);
    if(d<houseDistance)houseDistance=d;
    if(d<nearHouseD){nearHouseD=d;nearestHouse=q}
    if(d<HOME)houses.add(q.id);
    if(!seenDoors.has(q.id)&&rec.door){seenDoors.add(q.id);doorDistance=Math.min(doorDistance,type==='road'?closest(rec.door.approach,r.a,r.b).distance:dist(point,rec.door.approach))}
   }else if(q.id!==r.id){
    if(q.asset==='nature-patch')nearNature.set(q.id,q);
    const d=type==='road'?closest(q.anchor,r.a,r.b).distance:dist(q.anchor,point);if(d<GREEN)gardenIds.add(q.id)
   }
  }
  const loop=loops([...roads.values()]),region=type==='nature'?loop.region(point):null,cycle=type==='road'?loop.forRoad(r.id):region??(pathDistance<=2.5&&nearestRoadId?loop.forRoad(nearestRoadId):null),features=loopFeatures(cycle);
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
  return {cycle,joinA:type==='road'?endpointJoin(r,'a',roads.values()):null,joinB:type==='road'?endpointJoin(r,'b',roads.values()):null,facts:{type,...features,pathDistance,houseDistance,doorDistance,natureCount:gardenIds.size,houseCount:houses.size,inLoop:type==='road'&&loop.inLoop(r.id),insideLoop:!!region,centerpiece,parkSeat,featured,junction:loop.junctionNear(point)},nearestPath,nearestHouse}
 }
 function representation(r,match,ctx,seed){
  const result=match.winners.get('appearance')?.output;if(!result)return r;
  if(r.a)return Object.freeze({...r,surface:result.surface,joinA:ctx.joinA,joinB:ctx.joinB,...(result.activity&&ctx.cycle?{activityId:result.activity+':'+ctx.cycle.id}:{})});
  if(r.asset!=='nature-patch'||!result.assets?.length)return r;
  const asset=result.assets[stableHash(seed,r.id)%result.assets.length],half=GROWTH_GARDEN_HALF[asset],reserved=GROWTH_GARDEN_HALF[r.asset];if(!half)return r;
  let yaw=r.yaw;
  if(result.orient==='path'&&ctx.nearestPath){const dx=ctx.nearestPath[0]-r.anchor[0],dz=ctx.nearestPath[1]-r.anchor[1];if(Math.hypot(dx,dz)>.05)yaw=Math.atan2(dx,dz)}
  if(result.orient==='house'&&ctx.nearestHouse)yaw=ctx.nearestHouse.yaw;
  yaw=Math.round(yaw*1e6)/1e6;
  // Guarantee the footprint of the rotated cosmetic representation is
  // contained in the original checked square reservation.
  const angle=yaw-r.yaw,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle)),hx=half[0]*c+half[1]*s,hz=half[0]*s+half[1]*c,factor=Math.min(1,reserved[0]/hx,reserved[1]/hz);
  return Object.freeze({...r,asset,yaw,scale:r.scale*factor,natureGround:result.ground??'meadow',natureSource:'patch'});
 }
 const equivalent=(a,b)=>a===b||a&&b&&a.id===b.id&&a.asset===b.asset&&a.surface===b.surface&&a.yaw===b.yaw&&a.scale===b.scale&&a.natureGround===b.natureGround&&a.joinA===b.joinA&&a.joinB===b.joinB&&a.activityId===b.activityId;
 function sync(next,now,{append=null}={}){
  const dirty=new Set(),removeList=[],insertList=[],prevRaw=raw,prevDisplay=display,appended=new Set(),immediateRoads=new Map();
  function collection(before,after,kind){
   if(before===after)return;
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
  for(const id of removeList)remove(id,dirty);for(const r of insertList)insert(r,dirty);
  if(raw&&raw.seed!==next.seed)for(const [id,e] of records)if(e.target){dirty.add(id);pending.delete(id);states.delete(id)}
  stats={queries:0,dirty:dirty.size,evaluated:0,candidates:0,loopBuilds:0};
  for(const id of dirty){
   const e=records.get(id);if(!e?.target)continue;const r=e.record,ctx=factsFor(r,next.seed),state=matcher.choose(e.type,ctx.facts,states.get(id));states.set(id,state);stats.evaluated+=state.evaluated;stats.candidates+=state.candidates;
   const desired=representation(r,state,ctx,next.seed);let old=current.get(id);
   if(desired.activityId&&ctx.cycle){const {roadIds,samples,dist,length,bounds,center}=ctx.cycle;activityByRoad.set(id,{id:desired.activityId,type:state.winners.get('appearance').output.activity,roadIds,samples,dist,length,bounds,center})}else activityByRoad.delete(id);
   if(r.a&&old&&(old.joinA!==desired.joinA||old.joinB!==desired.joinB)){old=Object.freeze({...old,joinA:desired.joinA,joinB:desired.joinB});current.set(id,old);immediateRoads.set(id,old)}
   if(!old){current.set(id,desired);pending.delete(id)}
   else if(equivalent(old,desired)){pending.delete(id)}
   else if(!equivalent(pending.get(id),desired))pending.set(id,desired);
  }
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
  return display
 }
 function apply(now){
  if(!pending.size||now-lastApply<115)return [];
  const [id,value]=pending.entries().next().value;pending.delete(id);if(!records.has(id))return [];current.set(id,value);lastApply=now;
  const road=roadPos.has(id),i=road?roadPos.get(id):placePos.get(id);if(i===undefined)return [];
  const arr=[...(road?display.roads:display.places)];arr[i]=value;display=withActivities({...display,[road?'roads':'places']:Object.freeze(arr)});return [value];
 }
 function withActivities(plan){
  const ready=new Map();
  // Activities are ephemeral visual consequences of the current recipe
  // wave. A broken circuit removes its actors immediately, even if the
  // adjacent road pigments have not yet completed their reverse wave.
  for(const a of activityByRoad.values())if(!ready.has(a.id)&&a.roadIds.every(id=>records.has(id)&&activityByRoad.get(id)?.id===a.id&&current.get(id)?.activityId===a.id))ready.set(a.id,a);
  return Object.freeze({...plan,activities:Object.freeze([...ready.values()])});
 }
 function project(next,now,{shapeId=null,append=null}={}){
  // Deformation samples update only the visible house; contextual nature
  // waits until release, so a bend need not reclassify the world 120 times/s.
  if(shapeId&&raw&&next!==raw&&raw.places.length===next.places.length&&raw.roads===next.roads&&placePos.has(shapeId)){
   const i=placePos.get(shapeId),p=next.places[i];if(p?.id===shapeId){const arr=[...display.places];arr[i]=p;return {plan:{...next,roads:display.roads,places:arr,activities:display.activities},recipeRecords:null,pending:false,nextDelay:0}}
  }
  const changed=next!==raw;if(changed)sync(next,now,{append});
  const changes=apply(now);
  return {plan:display,recipeRecords:changed?null:changes,pending:pending.size>0,nextDelay:Math.max(0,115-(now-lastApply))}
 }
 return Object.freeze({project,stats:()=>({...stats,rules:matcher.ruleCount,natureTargets:states.size,pending:pending.size,activities:display?.activities?.length??0,activityTypes:display?.activities?.map(a=>a.type)??[]}),state:id=>states.get(id),display:id=>current.get(id)})
}
