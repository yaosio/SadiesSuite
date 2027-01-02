// A rare scene event, not a resident swarm simulation. Only a meaningful
// committed world event can earn a herd. Motion time never starts one.
import {roadGraph} from './road-planar-regions.js?v=0.17.36';
import {directDoor,directPlacement} from './direct-plan.js?v=0.17.36';
import {closest,dist,roadRectDistance} from './continuous-space.js?v=0.17.36';
const MAX_ROADS=96,MAX_EDGES=768,MAX_ROOTS=4,MAX_SINKS=12,MAX_DISTANCE=32,MIN_DISTANCE=6,LOCAL=30,AREA=24;
const text=(v,n=512)=>typeof v==='string'&&v.length>0&&v.length<=n;
const point=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=256);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const eligible=r=>r&&!r.surface?.startsWith('race')&&!r.activityId?.startsWith('race:');
const sameRoad=(a,b)=>eligible(a)&&eligible(b)&&a.id===b.id&&a.a[0]===b.a[0]&&a.a[1]===b.a[1]&&a.b[0]===b.b[0]&&a.b[1]===b.b[1]&&!!a.autoFor===!!b.autoFor;
const eventClass=Object.freeze({road:'connection',path:'connection',house:'home',building:'home',decorate:'garden',garden:'garden',transform:'discovery'});
const lex=(a,b)=>a<b?-1:a>b?1:0;
const areaOf=p=>p.map(n=>Math.floor((n+AREA/2)/AREA)).join(':');
const other=(e,v)=>e.a===v?e.b:e.a;
function makeNetwork(plan,at){
 // A whole-world immutable road list can be inspected once on a qualifying
 // edit, but only the nearest bounded patch is graph-expanded.
 const raw=plan.roads.filter(eligible).map(r=>({r,d:closest(at,r.a,r.b).distance})).filter(v=>v.d<=LOCAL).sort((a,b)=>a.d-b.d||lex(a.r.id,b.r.id)).slice(0,MAX_ROADS).map(v=>v.r);
 const records=new Map(raw.map(r=>[r.id,r])),g=roadGraph(raw);if(g.edges.size>MAX_EDGES)return null;
 const byRoad=new Map();for(const e of g.edges.values()){const a=g.vertices[e.a],b=g.vertices[e.b];e.length=dist(a,b);e.support=[...e.roads].map(id=>records.get(id)).filter(r=>r&&closest(a,r.a,r.b).distance<=2e-5&&closest(b,r.a,r.b).distance<=2e-5);e.public=e.support.some(r=>!r.autoFor);
  if(!e.support.length||e.length<1e-7){e.length=Infinity;continue}
  for(const r of e.support){let list=byRoad.get(r.id);if(!list)byRoad.set(r.id,list=[]);list.push(e)}
 }
 return {...g,records,byRoad}
}
function anchor(net,p,{garden=false}={}){
 if(!garden){if(!p.link||p.anchorDetached)return null;const d=directDoor(p),r=net.records.get(p.link);if(!r)return null;let best=null;
  for(const e of net.byRoad.get(p.link)??[]){const q=closest(d.approach,net.vertices[e.a],net.vertices[e.b]);if(q.distance<=.46&&(!best||q.distance<best.distance))best={e,at:q.t*e.length,point:q.point,distance:q.distance}}
  return best?{...best,id:p.id,kind:'door',link:p.link,anchorPoint:d.approach}:null
 }
 // A garden is a real destination, but the herd fades at its actual
 // adjacent public road, not at an arbitrary grass coordinate.
 const t=directPlacement(p);let best=null;
 for(const e of net.edges.values()){if(!e.public||!Number.isFinite(e.length))continue;const a=net.vertices[e.a],b=net.vertices[e.b],gap=roadRectDistance({a,b},t),q=closest(t.center,a,b);
  if(gap<=1.2&&q.distance<=4&&(!best||gap<best.gap-1e-7||Math.abs(gap-best.gap)<=1e-7&&q.distance<best.distance))best={e,at:q.t*e.length,point:q.point,distance:q.distance,gap}
 }
 return best?{...best,id:p.id,kind:'garden',anchorPoint:[...p.anchor]}:null
}
function routeFrom(net,source){
 const distances=new Map(),parents=new Map(),queue=[],done=new Set();
 for(const [node,d] of [[source.e.a,source.at],[source.e.b,source.e.length-source.at]]){distances.set(node,d);parents.set(node,null);queue.push([node,d])}
 while(queue.length&&done.size<MAX_EDGES+1){queue.sort((a,b)=>b[1]-a[1]||b[0]-a[0]);const [n,d]=queue.pop();if(done.has(n))continue;if(d>MAX_DISTANCE)break;done.add(n);
  for(const e of net.graph[n]){const to=other(e,n),nd=d+e.length;if(nd<=MAX_DISTANCE&&nd<(distances.get(to)??Infinity)-1e-7){distances.set(to,nd);parents.set(to,{node:n,e});queue.push([to,nd])}}
 }
 function segment(e,a,b){const length=dist(a,b);return length<1e-7?null:{a:[...a],b:[...b],length,public:e.public,support:e.support}}
 function route(sink){
  let route=[],cost=Infinity;
  if(source.e===sink.e){const s=segment(source.e,source.point,sink.point);if(s){route=[s];cost=s.length}}
  const v=net.vertices;
  for(const [node,tail] of [[sink.e.a,sink.at],[sink.e.b,sink.e.length-sink.at]]){const d=(distances.get(node)??Infinity)+tail;if(d>=cost-1e-7||d>MAX_DISTANCE||!done.has(node))continue;
   let n=node,rev=[];for(let i=0;i<MAX_EDGES&&parents.get(n);i++){const p=parents.get(n);rev.push(segment(p.e,v[p.node],v[n]));n=p.node}
   if(n!==source.e.a&&n!==source.e.b)continue;
   const head=segment(source.e,source.point,v[n]),last=segment(sink.e,v[node],sink.point);route=[head,...rev.reverse(),last].filter(Boolean);cost=d
  }
  const total=route.reduce((n,s)=>n+s.length,0),publicLength=route.reduce((n,s)=>n+(s.public?s.length:0),0);
  return total>=MIN_DISTANCE&&total<=MAX_DISTANCE&&publicLength>=2?{steps:route,total}:null
 }
 return route
}
function planHerd(plan,at,used){
 // Do not evaluate every origin or garden in a huge town. Cheap anchor
 // proximity gates exact door/placement work.
 const local=plan.places.map(p=>({p,d:dist(p.anchor,at)})).filter(v=>v.d<=LOCAL).sort((a,b)=>a.d-b.d||lex(a.p.id,b.p.id));
 if(!local.some(({p})=>p.kind==='house'&&p.link&&!p.anchorDetached&&!used.has(p.id)))return {route:null,roads:0,nodes:0};
 const net=makeNetwork(plan,at);if(!net)return {route:null,roads:0,nodes:0};
 const doors=[],gardens=[];let doorScans=0,gardenScans=0;for(const {p} of local){
  if(p.kind==='house'&&p.link&&!p.anchorDetached&&doorScans<24&&doors.length<MAX_ROOTS+MAX_SINKS){doorScans++;const a=anchor(net,p);if(a)doors.push(a)}
  else if(p.kind==='garden'&&gardenScans<32&&gardens.length<MAX_SINKS){gardenScans++;const a=anchor(net,p,{garden:true});if(a)gardens.push(a)}
 }
 const sources=doors.filter(a=>!used.has(a.id)).slice(0,MAX_ROOTS);let best=null;for(const source of sources){const find=routeFrom(net,source),sinks=[...gardens,...doors.filter(d=>d.id!==source.id)].slice(0,MAX_SINKS);
  for(const sink of sinks){const r=find(sink);if(!r)continue;
   // Prefer a distinct garden surprise, then a moderately long actual
   // trip. Stable nearest source and IDs resolve ties, never a random roll.
   const score=(sink.kind==='garden'?3:0)+Math.min(r.total,18)*.10-dist(at,source.point)*.10;
   if(!best||score>best.score+1e-7||Math.abs(score-best.score)<=1e-7&&lex(source.id+'|'+sink.id,best.source.id+'|'+best.sink.id)<0)best={...r,source,sink,score}
  }
 }
 return {route:best,roads:net.records.size,nodes:net.vertices.length}
}
function validDestination(plan,f){
 const p=plan.places.find(p=>p.id===f.id);if(!p)return false;
 if(f.kind==='garden')return p.kind==='garden'&&dist(p.anchor,f.anchorPoint)<1e-5;
 return p.kind==='house'&&p.link===f.link&&!p.anchorDetached&&dist(directDoor(p).approach,f.anchorPoint)<1e-5
}
const publicAnchor=f=>Object.freeze({id:f.id,kind:f.kind,point:Object.freeze([...f.point])});
export function createHerdController({maxAreas=32,restore=null,speed=3.1,count=12}={}){
 if(!Number.isSafeInteger(maxAreas)||maxAreas<1||maxAreas>64||!Number.isFinite(speed)||speed<=0||speed>8||!Number.isSafeInteger(count)||count<2||count>32)throw Error('Invalid herd limits');
 let seed=null,plan=null,active=null,last=null,serial=0,lastObservation=null;const areas=new Map(),used=new Set();
 const statsData={events:0,plans:0,starts:0,exits:0,invalidated:0,graphRoads:0,graphNodes:0};
 function reset(nextSeed){seed=nextSeed;areas.clear();used.clear();active=null;last=null;lastObservation=null;
  if(restore?.version===1&&restore.seed===seed){for(const a of (Array.isArray(restore.areas)?restore.areas:[]).slice(0,maxAreas))if(a&&text(a.key,32)&&point(a.point)&&text(a.first)&&['connection','home','garden','discovery'].includes(a.category)&&Number.isInteger(a.attempts)&&a.attempts>=0&&a.attempts<=4)areas.set(a.key,{key:a.key,point:[...a.point],first:a.first,category:a.category,attempts:a.attempts,spent:a.spent===true,seen:(Array.isArray(a.seen)?a.seen:[]).filter(v=>text(v)).slice(0,4)});
   for(const id of (Array.isArray(restore.used)?restore.used:[]).slice(0,maxAreas))if(text(id,32))used.add(id)
  }
  restore=null
 }
 function setTown(next){if(!next||!Array.isArray(next.roads)||!Array.isArray(next.places))throw Error('Invalid herd town');if(next===plan)return false;
  if(seed!==next.seed)reset(next.seed);
  if(active&&(!validDestination(next,active.source)||!validDestination(next,active.sink)||next.roads!==plan?.roads&&(()=>{const map=new Map(next.roads.map(r=>[r.id,r]));return !active.steps.every(s=>s.support.some(r=>sameRoad(r,map.get(r.id))))})())){
   active=null;last=null;statsData.invalidated++
  }plan=next;return true
 }
 function observe(next,e){setTown(next);const category=eventClass[e?.kind];
  if(!category||e.meaningful!==true||!point(e.point)||!text(e.fingerprint)||!(e.origin==='player'||e.origin==='semantic'&&category==='discovery'))return {status:'ignored'};
  // Same immutable authored records cannot act as two different world
  // edits merely because a caller supplies a new label/fingerprint.
  // Semantic discovery may change the ready activity identity separately.
  const activityKey=e.origin==='semantic'?(next.activities??[]).map(a=>a.id).sort().join('|'):null;
  if(lastObservation&&lastObservation.roads===next.roads&&lastObservation.places===next.places&&(e.origin==='player'||lastObservation.activityKey===activityKey))return {status:'unchanged'};
  lastObservation={roads:next.roads,places:next.places,activityKey};
  statsData.events++;if(active)return {status:'busy'};const key=areaOf(e.point),old=areas.get(key);
  if(old?.spent)return {status:'spent'};
  if(!old){if(areas.size>=maxAreas)return {status:'bounded'};areas.set(key,{key,point:[...e.point],first:e.fingerprint,category,attempts:0,spent:false,seen:[]});return {status:'armed'}}
  if(old.first===e.fingerprint||old.seen.includes(e.fingerprint)||old.category===category||dist(old.point,e.point)>14||old.attempts>=4)return {status:'waiting'};
  old.seen.push(e.fingerprint);old.attempts++;statsData.plans++;
  const {route,roads,nodes}=planHerd(next,e.point,used);statsData.graphRoads=roads;statsData.graphNodes=nodes;
  if(!route)return {status:'no-route'};
  old.spent=true;used.add(route.source.id);active={...route,id:'herd'+serial++,index:0,distance:0,along:0};last=null;statsData.starts++;
  return {status:'started',herd:pose()}
 }
 function pose(){if(!active)return null;const {steps,index,along,total,distance}=active,s=steps[index];if(!s)return null;
  const t=clamp(along/s.length),dx=(s.b[0]-s.a[0])/s.length,dz=(s.b[1]-s.a[1])/s.length;
  return {id:active.id,source:publicAnchor(active.source),sink:publicAnchor(active.sink),x:s.a[0]+(s.b[0]-s.a[0])*t,z:s.a[1]+(s.b[1]-s.a[1])*t,dx,dz,heading:Math.atan2(dx,dz),phase:(distance/.85)%1,spin:(distance/1.25)%1,progress:distance/total,alpha:clamp(Math.min(distance/.65,(total-distance)/.85)),count,total}
 }
 function tick(now,enabled=true){if(!active)return null;if(!enabled){last=null;return null}if(!Number.isFinite(now))return pose();let d=last===null?0:clamp((now-last)/1000,0,.12)*speed;last=now;
  while(d>0&&active){const s=active.steps[active.index],left=s.length-active.along,take=Math.min(left,d);active.along+=take;active.distance+=take;d-=take;
   if(active.along>=s.length-1e-8){active.index++;active.along=0;if(active.index>=active.steps.length){active=null;last=null;statsData.exits++;return null}}
  }return pose()
 }
 function supports(currentRoad){if(!active||typeof currentRoad!=='function')return false;return active.steps[active.index].support.some(r=>sameRoad(r,currentRoad(r.id)))}
 function save(){return {version:1,seed,areas:[...areas.values()].map(a=>({...a,point:[...a.point],seen:[...a.seen]})),used:[...used]}}
 return Object.freeze({setTown,observe,tick,supports,snapshot:pose,save,stats:()=>({...statsData,active:Number(!!active),areas:areas.size,usedSources:used.size})})
}
