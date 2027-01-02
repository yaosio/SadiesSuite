// Checked roads commit atomically; this controller is only their visual
// chronology. Independent journeys and branches overlap without owning the
// save, replaying validation, or revealing unrelated player edits.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>dist(a,b)<1e-6;
function along(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],den=x*x+z*z,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/den)):0;return {t,d:Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)}}
function segmentList(roads,reverse=false){let at=0;return (reverse?[...roads].reverse():roads).map(r=>{const a=reverse?r.b:r.a,b=reverse?r.a:r.b,length=dist(a,b),s={id:r.id,raw:r,a,b,reverse,length,at};at+=length;return s})}
function closestOnJob(point,job){let best=null;for(const s of job.segments){const q=along(point,s.a,s.b),a={job,d:q.d,at:s.at+s.length*q.t};if(!best||a.d<best.d)best=a}return best}
export function createPathGrowthVisual({speed=8}={}){
 let jobs=[],places=new Map(),epoch={},seed=null,lastRawRoads=null,lastRawPlaces=null,rawRoadIndex=null,rawPlaceIndex=null,placeCache=null,maskCache=null;
 const bump=()=>{epoch={};maskCache=null;placeCache=null};
 function clear(){jobs=[];places.clear();lastRawRoads=lastRawPlaces=null;rawRoadIndex=rawPlaceIndex=null;seed=null;bump()}
 function sync(plan){
  if(seed!==null&&seed!==plan.seed)clear();seed=plan.seed;
  if(!jobs.length&&!places.size)return;
  if(lastRawRoads!==plan.roads){lastRawRoads=plan.roads;rawRoadIndex=null;let dirty=false;
   jobs=jobs.filter(j=>{const valid=j.segments.every(s=>{let r=plan.roads[s.index];if(r?.id!==s.id){if(!rawRoadIndex)rawRoadIndex=new Map(plan.roads.map((r,i)=>[r.id,{r,i}]));const at=rawRoadIndex.get(s.id);r=at?.r;if(at)s.index=at.i}return r&&(r===s.raw||same(r.a,s.raw.a)&&same(r.b,s.raw.b))});if(!valid){j.shown=j.total;j.cancelled=true;dirty=true}return valid});if(dirty)bump()
  }
  if(lastRawPlaces!==plan.places){lastRawPlaces=plan.places;rawPlaceIndex=null;for(const [id,p] of places){let r=plan.places[p.index];if(r?.id!==id){if(!rawPlaceIndex)rawPlaceIndex=new Map(plan.places.map((r,i)=>[r.id,{r,i}]));const at=rawPlaceIndex.get(id);r=at?.r;if(at)p.index=at.i}if(r!==p.target){places.delete(id);placeCache=null}}}
 }
 function dependency(start,older){let best=null;for(const j of older){const a=closestOnJob(start,j);if(a&&a.d<.12&&(!best||a.d<best.d))best=a}return best}
 function makeJob(roads,reverse,now,guide,kind,dep=null){
  const segments=segmentList(roads,reverse),total=segments.reduce((n,s)=>n+s.length,0);
  const job={segments,total,shown:0,time:now,guide,kind,dep,visible:0};jobs.push(job);return job
 }
 function enqueue(before,after,{guide=null,priorDisplay=before.places,now=0,branch=false}={}){
  sync(before);seed=after.seed;
  // Committed path and automatic connectors are appended in the checked
  // model; never animate existing or replacement road IDs as new roads.
  const added=after.roads.slice(before.roads.length),primary=added.filter(r=>!r.autoFor),newIndices=new Map(added.map((r,i)=>[r.id,before.roads.length+i]));
  if(!primary.length)return false;
  const older=jobs.slice(),main=makeJob(primary,false,now,guide,branch?'branch':'main',dependency(primary[0].a,older));
  const connectors=new Map(),connectorJobs=new Map();
  for(const r of added)if(r.autoFor){const key=[...r.autoFor].sort().join('|'),list=connectors.get(key)??[];list.push(r);connectors.set(key,list)}
  for(const [key,roads] of connectors){const a=closestOnJob(roads[0].a,main),b=closestOnJob(roads.at(-1).b,main),reverse=!!b&&(!a||b.d<a.d),dep=reverse?b:a,job=makeJob(roads,reverse,now,null,'connector',dep&&dep.d<1.25?dep:{job:main,at:main.total});for(const id of key.split('|'))connectorJobs.set(id,job)}
  for(const j of [main,...new Set(connectorJobs.values())])for(const s of j.segments)s.index=newIndices.get(s.id);
  // Ordinary additive roads often leave the place array identical.
  // When frontage changes, compare stable slots and create a map only
  // on an exceptional reordering; avoid two town-sized maps per stroke.
  let old=null,display=null;
  if(before.places!==after.places)for(let i=0;i<after.places.length;i++){const p=after.places[i];let prior=before.places[i],priorVisual=priorDisplay[i];
   if(prior?.id!==p.id){old??=new Map(before.places.map(p=>[p.id,p]));prior=old.get(p.id)}
   if(prior===p)continue;
   if(priorVisual?.id!==p.id){display??=new Map(priorDisplay.map(p=>[p.id,p]));priorVisual=display.get(p.id)}
   // Only the records changed by this commit wait. Existing untouched
   // houses and later user edits remain visible and editable.
   const connector=connectorJobs.get(p.id),linked=connector?{job:connector,at:connector.total}:closestOnJob(p.anchor,main);
   places.set(p.id,{target:p,index:i,prior:priorVisual??null,wait:linked?{job:linked.job,at:Math.min(linked.job.total,linked.at+.35)}:{job:main,at:main.total}})
  }
  lastRawRoads=lastRawPlaces=null;bump();return true
 }
 function project(renderPlan,rawPlan,now,recipeRecords=null){
  sync(rawPlan);if(!jobs.length&&!places.size)return {plan:renderPlan,frame:null,ids:null};
  const completed=[];
  for(const j of jobs){
   const dt=Math.max(0,Math.min(.12,(now-j.time)/1000));j.time=now;
   if(j.dep&&!j.dep.job.cancelled&&j.dep.job.shown<j.dep.at-.001)continue;
   j.shown=Math.min(j.total,Math.max(Math.min(.42,j.total),j.shown+dt*speed));
   if(j.shown>=j.total-.001){j.shown=j.total;completed.push(j)}
  }
  if(completed.length){const done=new Set(completed);jobs=jobs.filter(j=>!done.has(j));bump()}
  for(const [id,p] of places)if(p.wait.job.cancelled||p.wait.job.shown>=p.wait.at-.001){places.delete(id);placeCache=null}
  if(!jobs.length&&!places.size)return {plan:renderPlan,frame:null,ids:null,finished:completed.length>0};
  const visible=new Map(),full=new Set();
  // The immutable base and the active-set token change only on actual
  // edits/recipe waves or a journey starting/ending. Reuse their suffix
  // index across animation frames, rather than searching the whole town.
  if(maskCache?.base!==renderPlan.roads||maskCache.token!==epoch){
   const ids=new Set(),renderIndex=new Map();for(const j of jobs)for(const s of j.segments)ids.add(s.id);
   let first=renderPlan.roads.length;for(let i=renderPlan.roads.length-1;i>=0;i--)if(ids.has(renderPlan.roads[i].id)){first=i;renderIndex.set(renderPlan.roads[i].id,renderPlan.roads[i]);if(renderIndex.size===ids.size)break}
   maskCache={base:renderPlan.roads,token:epoch,ids,renderIndex,first}
  }
  const {ids,renderIndex,first}=maskCache;
  for(const j of jobs){let count=0;for(const s of j.segments){const r=renderIndex.get(s.id);if(!r)continue;const left=j.shown-s.at;if(left>=s.length-.0001){visible.set(s.id,r);full.add(s.id);count++;continue}
    if(left>=.32&&s.length>0){const point=Object.freeze(s.a.map((n,k)=>n+(s.b[k]-n)*left/s.length));visible.set(s.id,Object.freeze(s.reverse?{...r,joinA:1,a:point}:{...r,joinB:1,b:point}));count++}break
   }j.visible=count}
  let ro=renderPlan.roads;
  if(ids.size){ro=ro.slice(0,first);for(let i=first;i<renderPlan.roads.length;i++){const r=renderPlan.roads[i];if(!ids.has(r.id))ro.push(r);else if(visible.has(r.id))ro.push(visible.get(r.id))}}
  let pl=renderPlan.places;
  if(places.size){if(placeCache?.base===pl)pl=placeCache.value;else{const value=[];for(const p of pl){const hidden=places.get(p.id);if(!hidden)value.push(p);else if(hidden.prior)value.push(hidden.prior)}placeCache={base:pl,value};pl=value}}
  const activities=renderPlan.activities?.filter(a=>a.roadIds.every(id=>!ids.has(id)||full.has(id)));
  const frame=ids.size?{token:epoch,baseRoads:renderPlan.roads,records:[...visible.values()],newRoadIds:ids,changes:recipeRecords}:null;
  return {plan:{...renderPlan,roads:ro,places:pl,activities},frame,ids,finished:completed.length>0}
 }
 const active=()=>jobs.length>0||places.size>0;
 return Object.freeze({enqueue,project,clear,sync,active,guide:()=>jobs.filter(j=>j.guide).at(-1)?.guide??null,status:()=>({jobs:jobs.length,primary:jobs.filter(j=>j.kind==='main').length,branches:jobs.filter(j=>j.kind==='branch'||j.kind==='connector').length,visibleBranches:jobs.filter(j=>j.kind!=='main'&&j.visible>0).length,total:jobs.reduce((n,j)=>n+j.total,0),shown:jobs.reduce((n,j)=>n+j.shown,0),visibleRoads:jobs.reduce((n,j)=>n+j.visible,0)})});
}
