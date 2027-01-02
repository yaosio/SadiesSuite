// Derived ambient routes; no authored state is changed or persisted.
import {roadGraph} from './road-loop-facts.js?v=0.17.36';
import {spatial,roadBox,closest,dist} from './continuous-space.js?v=0.17.36';
const MAX=56, STEP=6.8, OTHER=(e,v)=>e.a===v?e.b:e.a;
const mix=(a,b,t)=>a+(b-a)*t;
const chance=(i,n,seed)=>{let x=(Math.imul((i+1)^seed,0x9e3779b1)^Math.imul(n+1,0x85ebca6b))>>>0;x=Math.imul(x^(x>>>16),0x7feb352d)>>>0;x=Math.imul(x^(x>>>15),0x846ca68b)>>>0;return ((x^(x>>>16))>>>0)/4294967296};
const excluded=r=>r.autoFor||r.activityId?.startsWith('race:')||r.surface?.startsWith('race');
function sameGeometry(a,b){return a===b||!!a&&!!b&&a.length===b.length&&a.every((r,i)=>r===b[i]||r.id===b[i].id&&r.a[0]===b[i].a[0]&&r.a[1]===b[i].a[1]&&r.b[0]===b[i].b[0]&&r.b[1]===b[i].b[1]&&!!excluded(r)===!!excluded(b[i]))}
export function createTownWalkers({limit=MAX}={}){
 let roads=null,agents=[],graph=null,seed=1,last=null,rebuilds=0,time=0,boundRoads=new Map();
 function setRoads(next, townSeed=1){
  if(townSeed===seed&&sameGeometry(roads,next)){roads=next;return false}
  const old=agents,oldSeed=seed;roads=next;seed=townSeed;last=null;rebuilds++;const eligible=next.filter(r=>!excluded(r));boundRoads=new Map(eligible.map(r=>[r.id,r]));graph=roadGraph(eligible);
  let total=0;const edges=[],prefix=[],index=spatial(4);
  for(const e of graph.edges.values()){
   e.length=dist(graph.vertices[e.a],graph.vertices[e.b]);if(e.length<.001)continue;
   total+=e.length;edges.push(e);prefix.push(total);index.add(e,roadBox({a:graph.vertices[e.a],b:graph.vertices[e.b]},.4))
  }
  const count=total<1.3?0:Math.min(limit,Math.max(1,Math.floor(total/STEP)));
  function choose(t){let l=0,r=prefix.length-1;while(l<r){const m=(l+r)>>1;if(prefix[m]<t)l=m+1;else r=m}return {e:edges[l],f:(t-(prefix[l-1]??0))/edges[l].length}}
  agents=Array.from({length:count},(_,i)=>{
   const prev=old[i],kind=i%3===0?'cat':'person',rnd=chance(i,0,seed);
   let {e,f}=choose(total*(i+.24+.50*rnd)/count);let forward=chance(i,1,seed)>.5;
   if(prev&&oldSeed===townSeed){
    const p=[prev.cx,prev.cz],candidates=index.query([p[0]-.4,p[0]+.4,p[1]-.4,p[1]+.4]);let nearest=null;
    for(const candidate of candidates){const q=closest(p,graph.vertices[candidate.a],graph.vertices[candidate.b]);if(q.distance<.22&&(!nearest||q.distance<nearest.q.distance))nearest={e:candidate,q}}
    if(nearest){e=nearest.e;f=nearest.q.t;const a=graph.vertices[e.a],b=graph.vertices[e.b];forward=(b[0]-a[0])*prev.dx+(b[1]-a[1])*prev.dz>=0}
   }
   const from=forward?e.a:e.b,to=OTHER(e,from),len=e.length,
    a={id:i,kind,edge:e,from,to,s:len*(forward?f:1-f),turns:prev?.turns??0,travel:prev?.travel??rnd*2,
     speed:kind==='cat'?.75+rnd*.33:.59+rnd*.2,lane:kind==='cat'?.12:.16,size:kind==='cat'?.55+rnd*.08:1.20+rnd*.1};
   const p=graph.vertices[from],q=graph.vertices[to];a.dx=(q[0]-p[0])/len;a.dz=(q[1]-p[1])/len;pose(a);return a;
  });return true
 }
 function pose(a){const p=graph.vertices[a.from],q=graph.vertices[a.to],t=Math.max(0,Math.min(1,a.s/a.edge.length));a.cx=mix(p[0],q[0],t);a.cz=mix(p[1],q[1],t);const fade=Math.min(1,a.s/.38,(a.edge.length-a.s)/.38),off=a.lane*Math.max(0,fade);a.x=a.cx-a.dz*off;a.z=a.cz+a.dx*off}
 function advance(a,d){
  a.travel+=d;let count=0;
  while(d>0&&count++<64){
   const left=a.edge.length-a.s;if(d<=left){a.s+=d;break}
   d-=left;const node=a.to;
   let choices=graph.graph[node].filter(e=>e!==a.edge&&e.length>.001);
   if(!choices.length)choices=[a.edge];
   // Favor continuing straight while occasionally taking another branch.
   const p=graph.vertices[node];const ordered=choices.map(e=>{const q=graph.vertices[OTHER(e,node)];const dot=((q[0]-p[0])*a.dx+(q[1]-p[1])*a.dz)/e.length;return {e,score:.60*dot+chance(a.id,++a.turns,seed)}}).sort((a,b)=>b.score-a.score);
   a.edge=ordered[0].e;a.from=node;a.to=OTHER(a.edge,node);a.s=0;const q=graph.vertices[a.to];a.dx=(q[0]-p[0])/a.edge.length;a.dz=(q[1]-p[1])/a.edge.length
  }
  pose(a)
 }
 function tick(now,enabled=true){if(!enabled){last=null;return []}const dt=last===null?0:Math.max(0,Math.min(.12,(now-last)/1000));last=now;time+=dt;for(const a of agents)advance(a,a.speed*dt);return agents}
 // During an edit, the old graph may contain a deleted segment.
 // Only hide a resident whose actual underpinning road is no longer
 // present; unrelated residents keep moving without a network rebuild.
 function supports(a,current){for(const id of a.edge.roads){const before=boundRoads.get(id),after=current(id);if(before&&after&&!excluded(after)&&before.a[0]===after.a[0]&&before.a[1]===after.a[1]&&before.b[0]===after.b[0]&&before.b[1]===after.b[1])return true}return false}
 return Object.freeze({setRoads,tick,supports,snapshot:()=>agents,stats:()=>({walkers:agents.length,walkNetworkBuilds:rebuilds,walkNetworkNodes:graph?.vertices.length??0,walkTime:time})})
}
