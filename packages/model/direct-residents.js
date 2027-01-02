// Experimental door-origin residents. Checked authored routes only.
// Independent of renderer: immutable graph/door facts and bounded excursions.
import {roadGraph} from './road-loop-facts.js?v=0.17.27';
import {directDoor} from './direct-plan.js?v=0.17.27';
import {closest,dist,spatial,roadBox,segmentDistance} from './continuous-space.js?v=0.17.27';
const MAX=56,other=(e,v)=>e.a===v?e.b:e.a,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const racing=r=>r.activityId?.startsWith('race:')||r.surface?.startsWith('race');
const hash=(seed,id)=>{let h=seed>>>0;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h^=h>>>16;return h>>>0};
const rnd=(seed,id,n)=>hash(seed,id+':'+n)/4294967296;
const sameRoad=(a,b)=>a===b||a&&b&&a.id===b.id&&a.a[0]===b.a[0]&&a.a[1]===b.a[1]&&a.b[0]===b.b[0]&&a.b[1]===b.b[1]&&!!racing(a)===!!racing(b)&&!!a.autoFor===!!b.autoFor;
const sameRoads=(a,b)=>a===b||!!a&&a.length===b.length&&a.every((r,i)=>sameRoad(r,b[i]));
const step=(e,from,to)=>({e,from,to}),full=(e,node)=>step(e,node===e.a?0:e.length,node===e.a?e.length:0),endNode=s=>s.to===0?s.e.a:s.e.b,reverse=xs=>xs.slice().reverse().map(s=>step(s.e,s.to,s.from));
const lengthOf=s=>Math.abs(s.to-s.from),pushStep=(a,s)=>{if(lengthOf(s)>1e-8)a.push(s)};
export function createResidentWalkers({limit=MAX}={}){
 limit=clamp(Math.floor(limit),0,MAX);let roads=null,places=null,seed=1,agents=[],network=null,originMap=new Map(),visits=new Map(),last=null,time=0,rebuilds=0,doorScans=0,doorComputes=0,rebinds=0,doorFacts=new WeakMap(),doorCache=[],rawIndex=spatial(6),rawById=new Map(),selected=new Map(),rootSignature=null,indexUpdates=0,selectionBuilds=0,candidateRoots=0;
 function collectDoors(next){if(next===places)return doorCache;places=next;doorScans++;doorCache=[];for(const p of next??[])if(p.kind==='house'&&p.link&&!p.anchorDetached){let fact=doorFacts.get(p);if(!fact){const d=directDoor(p);fact={id:p.id,link:p.link,approach:d.approach,front:d.front};doorFacts.set(p,fact);doorComputes++}doorCache.push(fact)}return doorCache}
 function updateIndex(next){
  const wanted=new Set(),changed=[];for(const r of next)if(!racing(r)){wanted.add(r.id);const old=rawById.get(r.id);if(old&&sameRoad(old.record,r))continue;if(old){rawIndex.remove(old.handle);changed.push(old.record)}rawById.set(r.id,{record:r,handle:rawIndex.add(r,roadBox(r,.075))});changed.push(r);indexUpdates++}
  for(const [id,old] of rawById)if(!wanted.has(id)){rawById.delete(id);rawIndex.remove(old.handle);changed.push(old.record);indexUpdates++}return changed
 }
 function rootEligible(f){
  const origin=rawById.get(f.link)?.record;if(!origin||closest(f.approach,origin.a,origin.b).distance>.46)return false;if(!origin.autoFor)return true;
  // Connectors are short checked approach paths, not city routes. Reject
  // disconnected/private-only roots before allocating a walking network.
  const queue=[origin],seen=new Set([origin.id]);for(let i=0;i<queue.length&&i<32;i++)for(const q of rawIndex.query(roadBox(queue[i],.075))){if(seen.has(q.id)||segmentDistance(queue[i].a,queue[i].b,q.a,q.b)>.075+1e-6)continue;if(!q.autoFor)return true;seen.add(q.id);queue.push(q)}return false
 }
 function chooseRoots(doors){const existing=new Set(agents.map(a=>a.id)),ordered=doors.slice().sort((a,b)=>Number(existing.has(b.id))-Number(existing.has(a.id))||hash(seed,a.id)-hash(seed,b.id)||a.id.localeCompare(b.id)),roots=[],cap=limit+Math.min(8,Math.ceil(limit/4));for(const f of ordered){if(roots.length>=cap)break;if(rootEligible(f))roots.push(f)}candidateRoots=roots.length;return roots}
 function select(doors){
  selectionBuilds++;const distances=new Map(),heap=[],out=new Map(),MAX_TOWN_TRAVEL=64;
  const push=x=>{let i=heap.length;heap.push(x);while(i>0){const p=(i-1)>>1;if(heap[p][1]<=x[1])break;heap[i]=heap[p];i=p;heap[i]=x}},pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;heap[0]=last;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;heap[i]=last}}return first};
  for(const f of doors){const r=rawById.get(f.link)?.record;if(!r||closest(f.approach,r.a,r.b).distance>.46)continue;if(!distances.has(r.id)){distances.set(r.id,0);push([r.id,0])}}
  while(heap.length){const [id,d]=pop();if(out.has(id)||d>MAX_TOWN_TRAVEL)continue;const r=rawById.get(id)?.record;if(!r)continue;out.set(id,r);for(const q of rawIndex.query(roadBox(r,.075))){if(out.has(q.id)||segmentDistance(r.a,r.b,q.a,q.b)>.075+1e-6)continue;const cost=d+dist(q.a,q.b);if(cost<=MAX_TOWN_TRAVEL&&cost<(distances.get(q.id)??Infinity)){distances.set(q.id,cost);push([q.id,cost])}}}
  return out
 }
 function touchesSelected(changes){return changes.some(r=>selected.has(r.id)||rawIndex.query(roadBox(r,.075)).some(q=>selected.has(q.id)&&segmentDistance(r.a,r.b,q.a,q.b)<=.075+1e-6))}
 function build(next){
  const records=new Map(next.filter(r=>!racing(r)).map(r=>[r.id,r])),g=roadGraph([...records.values()]),byRoad=new Map(),edgeIndex=spatial(4),publicDistance=new Int32Array(g.vertices.length).fill(-1),queue=[];
  for(const e of g.edges.values()){const a=g.vertices[e.a],b=g.vertices[e.b];e.length=dist(a,b);if(e.length<1e-8)continue;e.public=[...e.roads].some(id=>!records.get(id)?.autoFor);e.dx=(b[0]-a[0])/e.length;e.dz=(b[1]-a[1])/e.length;edgeIndex.add(e,roadBox({a,b},.4));for(const id of e.roads){let list=byRoad.get(id);if(!list)byRoad.set(id,list=[]);list.push(e)}if(e.public)for(const node of [e.a,e.b])if(publicDistance[node]<0){publicDistance[node]=0;queue.push(node)}}
  // Multi-source egress through checked automatic connectors. No separate
  // nearest road search for every house or every simulation tick.
  for(let i=0;i<queue.length;i++){const n=queue[i];for(const e of g.graph[n]){const v=other(e,n);if(publicDistance[v]<0){publicDistance[v]=publicDistance[n]+1;queue.push(v)}}}
  return {...g,records,byRoad,edgeIndex,publicDistance}
 }
 function anchor(f){const r=network.records.get(f.link);if(!r)return null;const candidates=network.byRoad.get(f.link)??[];let best=null;for(const e of candidates){const q=closest(f.approach,network.vertices[e.a],network.vertices[e.b]);if(q.distance<=.46&&(!best||q.distance<best.distance)){best={edge:e,distance:q.distance,at:q.t*e.length,point:q.point}}}if(!best)return null;const e=best.edge;if(network.publicDistance[e.a]<0&&network.publicDistance[e.b]<0)return null;return {...f,...best}}
 function egress(o,preferred=null){const e=o.edge,d=network.publicDistance;let node;
  if(e.public){const dot=(o.front?.[0]??0)*e.dx+(o.front?.[1]??0)*e.dz;node=preferred!==null?preferred:Math.abs(dot)>.15?(dot>0?e.b:e.a):(rnd(seed,o.id,1)>.5?e.b:e.a)}
  else{node=d[e.a]>=0&&(d[e.b]<0||d[e.a]<d[e.b])?e.a:e.b;if(d[e.a]===d[e.b])node=dist(o.point??o.approach,network.vertices[e.a])<dist(o.point??o.approach,network.vertices[e.b])?e.a:e.b}
  const out=[];pushStep(out,step(e,o.at,node===e.a?0:e.length));let count=0;
  while(d[node]>0&&count++<64){const next=network.graph[node].find(q=>d[other(q,node)]===d[node]-1);if(!next)return null;out.push(full(next,node));node=other(next,node)}
  return d[node]===0?{steps:out,node}:null
 }
 function excursion(home,journey=0){const begin=home.egress,route=[...begin.steps];let node=begin.node,prior=route.at(-1)?.e??null,travel=route.reduce((n,s)=>n+lengthOf(s),0),visitAt=-1,visitHome=null;
  for(let i=0;i<10&&travel<16;i++){
   const destinations=visits.get(node)??[];if(i>=2&&destinations.some(v=>v.id!==home.id)&&rnd(seed,home.id,journey*21+i+7)<.38){visitHome=destinations.find(v=>v.id!==home.id);const approach=reverse(visitHome.egress.steps);for(const s of approach)pushStep(route,s);visitAt=route.length;break}
   let best=null,score=-Infinity;const p=prior,forward=p?(p.b===node?1:-1):1;for(const e of network.graph[node])if(e.public&&e!==prior){const sign=e.a===node?1:-1,dot=p?forward*sign*(p.dx*e.dx+p.dz*e.dz):0,v=.50*dot+rnd(seed,home.id,journey*31+i*17+e.a+e.b);if(v>score){score=v;best=e}}
   if(!best){if(i>0)break;best=network.graph[node].find(e=>e.public)}if(!best)break;const s=full(best,node);route.push(s);travel+=lengthOf(s);node=other(best,node);prior=best;
  }
  return {steps:[...route,...reverse(route)],visitAt,visitHome:visitHome?.id??null}
 }
 // Bounded actual-network return after an edit. Only needed for agents
 // whose old graph was replaced, not on ordinary movement frames.
 function shortest(start,target){if(start===target)return [];const distance=new Map([[start,0]]),parent=new Map(),queue=[[start,0]],seen=new Set();while(queue.length&&seen.size<512){queue.sort((a,b)=>b[1]-a[1]);const [n,d]=queue.pop();if(seen.has(n))continue;if(d>64)break;seen.add(n);if(n===target)break;for(const e of network.graph[n]){if(!e.public)continue;const v=other(e,n),next=d+e.length;if(next<(distance.get(v)??Infinity)){distance.set(v,next);parent.set(v,{n,e});queue.push([v,next])}}}if(!seen.has(target))return null;const out=[];let n=target;while(n!==start){const q=parent.get(n);if(!q)return null;out.push(full(q.e,q.n));n=q.n}return out.reverse()}
 function rebind(prev,home){const p=[prev.cx,prev.cz],candidates=network.edgeIndex.query([p[0]-.28,p[0]+.28,p[1]-.28,p[1]+.28]);let best=null;for(const e of candidates){const q=closest(p,network.vertices[e.a],network.vertices[e.b]);if(q.distance<=.28&&(!best||q.distance<best.distance))best={edge:e,at:q.t*e.length,point:q.point,distance:q.distance,id:home.id,front:[prev.dx,prev.dz]}}if(!best)return null;
  const outward=egress(best,prev.dx*best.edge.dx+prev.dz*best.edge.dz>=0?best.edge.b:best.edge.a);if(!outward)return null;const path=shortest(outward.node,home.egress.node);if(!path)return null;const steps=[...outward.steps,...path,...reverse(home.egress.steps)];return steps.length?{steps,visitAt:-1,visitHome:null}:null}
 function pose(a){const s=a.tour.steps[a.index];if(!s){a.cx=a.x=a.home.point[0];a.cz=a.z=a.home.point[1];a.dx=a.home.front[0];a.dz=a.home.front[1];a.edge=a.home.edge;return}
  const e=s.e,t=clamp(a.at/e.length,0,1),u=network.vertices[e.a],v=network.vertices[e.b],sign=s.to>s.from?1:-1;a.edge=e;a.cx=u[0]+(v[0]-u[0])*t;a.cz=u[1]+(v[1]-u[1])*t;a.dx=e.dx*sign;a.dz=e.dz*sign;
  const fade=Math.min(1,a.at/.38,(e.length-a.at)/.38,Math.abs(a.at-s.from)/.32,Math.abs(s.to-a.at)/.32),off=a.lane*Math.max(0,fade);a.x=a.cx-a.dz*off;a.z=a.cz+a.dx*off
 }
 function create(home,prev=null,oldSeed=seed,changedGraph=true){const r=rnd(seed,home.id,0),kind=hash(seed,home.id)%3===0?'cat':'person',same=prev&&oldSeed===seed&&prev.home.link===home.link&&dist(prev.home.point,home.point)<.01;
  if(same&&!changedGraph){prev.home=home;return prev}
  const continuation=same&&!prev.hidden?rebind(prev,home):null;if(continuation)rebinds++;
  const tour=continuation??excursion(home,prev?.journey??0),a={id:home.id,kind,home,tour,index:0,at:tour.steps[0]?.from??home.at,journey:prev?.journey??0,travel:prev?.travel??0,speed:kind==='cat'?.75+r*.33:.59+r*.2,lane:kind==='cat'?.12:.16,size:kind==='cat'?.55+r*.08:1.20+r*.1,hidden:!continuation&&!!prev,rest:!continuation&&prev ? .5 : 0};pose(a);return a
 }
 function setTown(plan){const next=plan.roads??[],nextSeed=plan.seed??1,oldSeed=seed,roadChanged=nextSeed!==seed||!sameRoads(roads,next),placeChanged=plan.places!==places;roads=next;seed=nextSeed;if(!roadChanged&&!placeChanged)return false;
  const doors=collectDoors(plan.places??[]);if(!doors.length){const changed=agents.length>0;agents=[];originMap.clear();visits.clear();network=null;selected.clear();rawById.clear();rawIndex=spatial(6);rootSignature=null;candidateRoots=0;return changed}
  const changed=roadChanged||!network?updateIndex(next):[],roots=chooseRoots(doors);const signature=roots.map(f=>f.id+':'+f.link+':'+f.approach.map(n=>Math.round(n*1e6)).join(',')).sort().join('|'),rootsChanged=signature!==rootSignature||oldSeed!==seed;rootSignature=signature;const mustSelect=!network||rootsChanged||touchesSelected(changed);let changedGraph=false;
  if(mustSelect){const chosen=select(roots),same=network&&chosen.size===selected.size&&[...chosen].every(([id,r])=>sameRoad(selected.get(id),r));selected=chosen;if(!same){network=build([...selected.values()]);rebuilds++;changedGraph=true}}
  if(!changedGraph&&!rootsChanged)return false;
  const origins=[];for(const f of roots){const o=anchor(f);if(!o)continue;const e=egress(o);if(e)origins.push({...o,egress:e})}
  // Preserve existing resident slots before selecting additional homes.
  // Stable hashed order avoids favoring lexical IDs after a reload.
  const old=new Map(agents.map(a=>[a.id,a])),ordered=origins.sort((a,b)=>Number(old.has(b.id))-Number(old.has(a.id))||hash(seed,a.id)-hash(seed,b.id)||a.id.localeCompare(b.id)).slice(0,limit);
  originMap=new Map(ordered.map(o=>[o.id,o]));visits=new Map();for(const o of ordered){let a=visits.get(o.egress.node);if(!a)visits.set(o.egress.node,a=[]);a.push(o)}
  agents=ordered.map(o=>create(o,old.get(o.id),oldSeed,changedGraph));return changedGraph||placeChanged
 }
 function advance(a,dt){if(a.hidden){a.rest-=dt;if(a.rest>0)return;a.hidden=false;if(a.index>=a.tour.steps.length){a.journey++;a.tour=excursion(a.home,a.journey);a.index=0;a.at=a.tour.steps[0]?.from??a.home.at}}
  let d=dt*a.speed,count=0;a.travel+=d;
  while(d>0&&count++<64){const s=a.tour.steps[a.index];if(!s){a.hidden=true;a.rest=1.1+rnd(seed,a.id,a.journey+113)*2;pose(a);return}const left=Math.abs(s.to-a.at),sign=s.to>=s.from?1:-1;if(d<left){a.at+=sign*d;d=0;break}d-=left;a.at=s.to;pose(a);a.index++;if(a.index===a.tour.visitAt){a.hidden=true;a.rest=.8;const next=a.tour.steps[a.index];a.at=next?.from??a.at;return}const next=a.tour.steps[a.index];if(!next){a.hidden=true;a.rest=1.1+rnd(seed,a.id,a.journey+113)*2;pose(a);return}a.at=next.from}
  pose(a)
 }
 function tick(now,enabled=true){if(!enabled){last=null;return []}const dt=last===null?0:clamp((now-last)/1000,0,.12);last=now;time+=dt;for(const a of agents)advance(a,dt);return agents}
 function supports(a,current){for(const id of a.edge?.roads??[]){const before=network?.records.get(id),after=current(id);if(before&&after&&!racing(after)&&sameRoad(before,after))return true}return false}
 return Object.freeze({setTown,tick,supports,snapshot:()=>agents,stats:()=>({walkers:agents.length,walkNetworkBuilds:rebuilds,walkNetworkNodes:network?.vertices.length??0,walkTime:time,residentOrigins:originMap.size,residentCandidateRoots:candidateRoots,residentIndexedRoads:rawById.size,residentGraphRoads:selected.size,residentIndexUpdates:indexUpdates,residentSelectionBuilds:selectionBuilds,residentDoorScans:doorScans,residentDoorComputes:doorComputes,residentRebinds:rebinds,residentAtHome:agents.reduce((n,a)=>n+Number(a.hidden),0)})})
}
