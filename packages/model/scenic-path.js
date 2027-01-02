// A route has a quiet, deterministic personality: choose a beautiful
// feasible span, not the literal pointer trail or one compulsory arc.
import {add,sub,mul,dot,cross,norm,dist,q,closest,segmentDistance} from './continuous-space.js?v=0.17.38';
import {elasticPathPoints,previewPullPath} from './path-pull.js?v=0.17.38';
import {ribbonClearance,appendRibbonCrossings} from './ribbon-clearance.js?v=0.17.38';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.38';
const MAX_PROBES=256,MIN=.32,MAX_SPAN=64;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),unit=v=>mul(v,1/(norm(v)||1)),lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
function hash(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0}
// Static appetites are data, not independent random decisions. Designers
// control which personalities can pursue which transformations. Actual
// actions still require checked contextual evidence and local diversity.
export const PATH_DESIRES=Object.freeze([
 {id:'homes',any:[[['social','gte',.66],['decoration','gte',.32]]]},
 {id:'garden',any:[[['decoration','gte',.50]],[['curiosity','gte',.85]]]},
 {id:'race',any:[[['wander','gte',.68],['curiosity','gte',.70],['social','lte',.60]]]},
 {id:'explore',any:[[['curiosity','gte',.75],['wander','gte',.50]]]}
].map(r=>Object.freeze(r)));
export function pathPersonality(seed,id){const h=hash((seed^Math.imul(id+1,0x9e3779b1))>>>0),traits={wander:.15+.75*((h&255)/255),curiosity:.25+.75*(((h>>>8)&255)/255),social:.25+.75*(((h>>>16)&255)/255),side:(h&0x80000000)?1:-1,decoration:((h>>>24)&127)/127};
 return {...traits,desires:Object.freeze(PATH_DESIRES.filter(r=>r.any.some(clause=>clause.every(([k,op,n])=>op==='gte'?traits[k]>=n:traits[k]<=n))).map(r=>r.id))}
}
function sampleBezier(a,c1,c2,b){
 const n=Math.max(12,Math.min(280,Math.ceil((dist(a,c1)+dist(c1,c2)+dist(c2,b))/.24))),points=[a];
 for(let i=1;i<=n;i++){const t=i/n,s=1-t;points.push(add(add(mul(a,s*s*s),mul(c1,3*s*s*t)),add(mul(c2,3*s*t*t),mul(b,t*t*t))))}return points
}
function smoothPolyline(points){
 // Endpoints remain exactly authored. Chaikin rounds guide corners;
 // subsequent checked chord tests certify the actual visible ribbon.
 let p=points;for(let k=0;k<3;k++){const next=[p[0]];for(let i=1;i<p.length;i++){next.push(lerp(p[i-1],p[i],.25),lerp(p[i-1],p[i],.75))}next.push(p.at(-1));p=next}return p
}
function chords(points,spacing=.72){
 const total=length(points);if(total<MIN)return [];
 // Curves need short chords, straight sections need fewer. Resampling
 // every ~.9m then merging exact/near-collinear spans cuts record count.
 const samples=[q(points[0])];let at=points[0],carry=spacing;
 for(const next of points.slice(1)){
  let a=at,d=dist(a,next);while(d>=carry&&d>1e-8){a=lerp(a,next,carry/d);samples.push(q(a));carry=spacing;d=dist(a,next)}carry-=d;at=next
 }
 const end=q(points.at(-1));if(dist(samples.at(-1),end)<MIN&&samples.length>1)samples.pop();samples.push(end);
 const out=[samples[0]];let i=1;
 while(i<samples.length){let j=i;while(j+1<samples.length&&dist(out.at(-1),samples[j+1])<=2.75&&closest(samples[j],out.at(-1),samples[j+1]).distance<.028)j++;
  if(dist(out.at(-1),samples[j])>=MIN-.002)out.push(samples[j]);i=j+1
 }
 return out.slice(1)
}
function length(p){let l=0;for(let i=1;i<p.length;i++)l+=dist(p[i-1],p[i]);return l}
// A return to the original start is different from retracing a line:
// a substantial simple enclosed area, with a genuinely near-start end.
// This uses only the existing bounded pointer guide, never world queries.
export function closedGuideIntent(anchor,guide,target){
 const gap=dist(anchor,target);if(gap>2.1)return null;
 const raw=[anchor,...guide.filter((p,i)=>i||dist(p,anchor)>.05)],points=[raw[0]];
 for(const p of raw.slice(1))if(dist(p,points.at(-1))>.30)points.push(p);
 while(points.length>1&&dist(points.at(-1),anchor)<.40)points.pop();
 if(points.length<4)return null;
 const extent=Math.max(...points.map(p=>dist(anchor,p)));
 if(extent<2.6||gap>Math.min(2.1,Math.max(1.15,.28*extent)))return null;
 const loop=[...points,anchor],perimeter=length(loop);if(perimeter<7.5||perimeter>96)return null;
 let area=0;for(let i=1;i<loop.length;i++)area+=cross(sub(loop[i-1],anchor),sub(loop[i],anchor));
 area=Math.abs(area)/2;if(area<2.8||4*Math.PI*area/(perimeter*perimeter)<.13)return null;
 for(let i=1;i<loop.length;i++)for(let j=i+2;j<loop.length;j++){
  if(i===1&&j===loop.length-1)continue;
  if(segmentDistance(loop[i-1],loop[i],loop[j-1],loop[j])<.06)return null
 }
 return {points:loop,perimeter,area}
}
function shapeScore(p){
 let bend=0;
 for(let i=1;i+1<p.length;i++){const x=unit(sub(p[i],p[i-1])),y=unit(sub(p[i+1],p[i])),angle=Math.acos(clamp(dot(x,y),-1,1));bend+=angle*angle}
 return bend
}
function pathDistance(p,point){let d=Infinity;for(let i=1;i<p.length;i++)d=Math.min(d,closest(point,p[i-1],p[i]).distance);return d}
function parallelOverlap(a,b,nearest){
 const n=nearest(lerp(a,b,.5),DIRECT_LIMITS.roadHalf*2);if(!n?.road)return false;
 const r=n.road,d=sub(b,a),v=sub(r.b,r.a),dl=norm(d),vl=norm(v);if(dl<1e-6||vl<1e-6||Math.abs(dot(d,v)/(dl*vl))<.92)return false;
 const x=closest(a,r.a,r.b),z=closest(b,r.a,r.b);return x.distance<DIRECT_LIMITS.roadHalf*2&&z.distance<DIRECT_LIMITS.roadHalf*2&&dist(x.point,z.point)>.20
}
function inspectEdge(a,b,api,memory){
 const aa=q(a).join(','),bb=q(b).join(','),key=aa<bb?aa+'|'+bb:bb+'|'+aa;
 if(memory.probes.has(key))return memory.probes.get(key);
 if(memory.probeCount>=MAX_PROBES)return {ok:false,crossings:[]};
 memory.probeCount++;const result=api.inspect?api.inspect(a,b):{ok:!parallelOverlap(a,b,api.nearest)&&api.canRoad(a,b),crossings:[]};
 if(memory.probes.size>2048)memory.probes.clear();memory.probes.set(key,result);return result
}
const edgeValid=(a,b,api,memory)=>inspectEdge(a,b,api,memory).ok;
function check(anchor,points,api,memory){
 let a=anchor,travel=0;const roads=[],crossings=[];
 const append=b=>{
  const len=dist(a,b);if(roads.length>=api.maxRecords||len<MIN-.002||len>3.2)return false;
  const result=inspectEdge(a,b,api,memory);if(!result.ok)return false;
  if(api.inspect){
   // The candidate itself also cannot fold into parallel painted strips.
   const own=ribbonClearance(a,b,roads.slice(0,-1));if(!own.ok||!appendRibbonCrossings(crossings,[...result.crossings,...own.crossings],a,travel))return false
  }
  roads.push({a,b});a=b;travel+=len;return true
 };
 for(const b of points){if(append(b))continue;
  // Prefer arriving at a real compatible road rather than leaving a
  // near-miss painted slab. The ordinary checked prefix is still valid.
  const join=api.inspect&&api.snap?.(b,1.14);if(join&&dist(a,join.point)>=MIN&&dist(a,join.point)<=3.2&&append(q(join.point)))return {roads,tip:a,blocked:true,joined:true};
  // A recently crossed existing road is a meaningful place to stop if
  // the next close crossing would create a slab. Trim the already checked
  // last chord back to that exact junction instead of stopping in its cap.
  const last=roads.at(-1),junction=crossings.at(-1);
  if(last&&junction&&travel-junction.at<1.35&&closest(junction.point,last.a,last.b).distance<1e-5&&dist(last.a,junction.point)>=MIN){
   last.b=q(junction.point);return {roads,tip:last.b,blocked:true,joined:true}
  }
  return {roads,tip:a,blocked:true}
 }
 return {roads,tip:a,blocked:false}
}
function score(points,anchor,target,profile,opportunities,id,previous,guide,tangent){
 const p=[anchor,...points],d=dist(anchor,target),l=length(p),intent=[anchor,...guide,target],guideLength=length(intent),limit=Math.min(96,Math.max(d*1.8,d+5,guideLength*1.16));
 if(!points.length||dist(p.at(-1),target)>.02||l>limit)return Infinity;
 // Distance to the destination is not a proxy for the player's travel.
 // Preserve a returning/U-shaped route, while the path still rounds and
 // chooses its own width and detours. Strong intent rules out shortcuts
 // that miss most of the guide, not ordinary gentle variation.
 const desired=clamp(d+(guideLength-d)*(.82+.13*profile.wander),d,limit),bend=shapeScore(p);
 const guideError=guide.length?guide.reduce((sum,q)=>sum+Math.min(8,pathDistance(p,q)),0)/guide.length:0;
 if(guideLength>d*1.8+3&&guideError>Math.max(1.5,Math.min(4,guideLength*.10)))return Infinity;
 let value=Math.abs(l-desired)*.85+l*.10+bend*.23+guideError*2.6;
 if(tangent!==null&&tangent!==undefined){const h=unit(sub(p[1],anchor));value+=.35*(1-dot(h,[Math.cos(tangent),Math.sin(tangent)]))}

 for(const a of opportunities){const dd=pathDistance(p,a.point);if(dd<3.5)value-=Math.max(0,1-dd/3.5)*a.weight*profile.curiosity*(a.kind==='door'?profile.social+.5:1)}
 if(id===previous)value-=.18;
 return value
}
function candidates(anchor,target,tangent,profile,landscape,guide){
 const d=dist(anchor,target),v=unit(sub(target,anchor)),normal=[-v[1],v[0]],out=[];
 const aLead=tangent===null||tangent===undefined?null:add(anchor,mul([Math.cos(tangent),Math.sin(tangent)],Math.min(2.1,d*.23)));
 function addCandidate(id,p){out.push({id,points:chords(p,clamp(length(p)/48,.72,2.1))})}
 addCandidate('straight',[anchor,target]);
 if(guide.length){const p=[anchor,...guide,target];addCandidate('guided',smoothPolyline(p));if(guide.length>3)addCandidate('guided-loose',smoothPolyline([anchor,...guide.filter((_,i)=>i%2===0),target]));addCandidate('guided-raw',p)}
 const arc=elasticPathPoints(anchor,target,tangent);
 if(arc.length)out.push({id:'arc',points:arc});
 // The simple route remains a candidate, not the universal winner.
 const off=Math.min(6,Math.max(.35,d*(.13+.18*profile.wander)));
 for(const sign of [profile.side,-profile.side]){
  for(const mode of ['sweep','snake']){
   const c1=aLead??add(lerp(anchor,target,.34),mul(normal,off*sign)),c2=add(lerp(anchor,target,.66),mul(normal,off*sign*(mode==='snake'?-1:1)));
   addCandidate(mode+sign,sampleBezier(anchor,c1,c2,target))
  }
 }
 const through=(id,pts)=>addCandidate(id,smoothPolyline([anchor,...(aLead?[aLead]:[]),...pts,target]));
 // Safe nearby landmarks are suggestions, not compulsory waypoints.
 for(const [i,x] of (landscape?.opportunities??[]).slice(0,6).entries()){
  if(dist(anchor,x.point)+dist(x.point,target)<=Math.max(d*1.65,d+4))through('interest'+i,[x.point])
 }
 // Around an obstacle, try the two reasonable sides before any search.
 for(const [i,box] of (landscape?.obstacles??[]).slice(0,5).entries()){
  const [x0,x1,z0,z1]=box,center=[(x0+x1)/2,(z0+z1)/2];
  if(closest(center,anchor,target).distance>Math.hypot(x1-x0,z1-z0)/2+2)continue;
  const margin=1.65,X=x0-margin,x=x1+margin,Z=z0-margin,z=z1+margin;
  const sides=Math.abs(v[0])>=Math.abs(v[1])?[[[X,Z],[x,Z]],[[X,z],[x,z]]]:[[[X,Z],[X,z]],[[x,Z],[x,z]]];
  for(const [j,side] of sides.entries()){
   side.sort((a,b)=>dot(sub(a,anchor),v)-dot(sub(b,anchor),v));through('detour'+i+':'+j,side)
  }
 }
 return out
}
function visibilityRoute(anchor,target,tangent,landscape,api,memory){
 const nodes=[anchor,target];
 // Fixed outgoing tangent is a soft continuation preference. A short
 // lead point is included, but it may not force a dead-end behind us.
 if(tangent!==null&&tangent!==undefined)nodes.push(add(anchor,mul([Math.cos(tangent),Math.sin(tangent)],1.35)));
 for(const box of (landscape?.obstacles??[]).slice(0,6)){const [a,b,c,d]=box,m=1.65;for(const p of [[a-m,c-m],[b+m,c-m],[b+m,d+m],[a-m,d+m]])if(dist(anchor,p)+dist(p,target)<Math.max(dist(anchor,target)*2,dist(anchor,target)+7))nodes.push(q(p))}
 if(nodes.length<=2)return null;
 const line=(a,b)=>{const len=dist(a,b),n=Math.max(1,Math.ceil(len/2.65));let x=a;for(let i=1;i<=n;i++){const y=q(lerp(a,b,i/n));if(dist(x,y)<MIN-.002||!edgeValid(x,y,api,memory))return false;x=y}return true};
 const n=nodes.length,g=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=new Set();g[0]=0;
 while(seen.size<Math.min(n,20)&&memory.probeCount<MAX_PROBES){
  let i=-1,f=Infinity;for(let j=0;j<n;j++)if(!seen.has(j)&&g[j]+dist(nodes[j],target)<f){i=j;f=g[j]+dist(nodes[j],target)}
  if(i===-1)break;if(i===1){const p=[];while(i>=0){p.push(nodes[i]);i=prev[i]}p.reverse();return p}
  seen.add(i);
  // Try nearby nodes first, and the actual destination. No full world graph.
  const order=Array.from({length:n},(_,j)=>j).filter(j=>i!==j&&!seen.has(j)).sort((u,v)=>dist(nodes[i],nodes[u])+dist(nodes[u],target)-dist(nodes[i],nodes[v])-dist(nodes[v],target));
  for(const j of order){if(memory.probeCount>=MAX_PROBES)break;const d=dist(nodes[i],nodes[j]);if(d<MIN||g[i]+d>=g[j])continue;if(line(nodes[i],nodes[j])){g[j]=g[i]+d;prev[j]=i}}
 }
 return null
}
export function scenicPathPreview(anchor,target,tangent,{profile,landscape=null,memory,nearest,snap,canRoad,inspect=null,maxRecords=64,guide=[]}){
 // Give an actual closed guide its own endpoint semantics. The normal
 // short-distance fast path must not erase a full circuit. Round the
 // authored suggestion in place, retaining the exact start/end join.
 const loop=closedGuideIntent(anchor,guide,target);
 if(loop){
  memory.probes??=new Map();memory.probeCount=0;const api={nearest,snap,canRoad,inspect,maxRecords};
  let partial=null;
  for(const points of [smoothPolyline(loop.points),loop.points]){
   const spacing=clamp(length(points)/48,.85,2.1),path=check(anchor,chords(points,spacing),api,memory);
   if(!path.blocked&&path.roads.length>3&&dist(path.tip,anchor)<.002){memory.choice='closed-guide';return {...path,snapped:true,choice:'closed-guide',probes:memory.probeCount}}
   if(!partial||path.roads.reduce((n,r)=>n+dist(r.a,r.b),0)>partial.roads.reduce((n,r)=>n+dist(r.a,r.b),0))partial=path;
   if(memory.probeCount>=MAX_PROBES)break;
  }
  return {...(partial??{roads:[],tip:anchor}),blocked:true,snapped:false,choice:null,probes:memory.probeCount}
 }
 // Clamp before snapping so a road just beyond the length cap cannot
 // repeatedly snap a clamped endpoint back outside the bound.
 const raw=dist(anchor,target),limited=raw>MAX_SPAN?lerp(anchor,target,MAX_SPAN/raw):target;
 const hit=snap(limited,.80),snapped=hit&&dist(anchor,hit.point)<=MAX_SPAN&&dist(anchor,hit.point)>.33?hit:null;
 const b=q(snapped?snapped.point:limited),d=dist(anchor,b);
 if(d<MIN){memory.choice=null;return {roads:[],tip:anchor,blocked:false,snapped:false,choice:null,probes:0}}
 memory.probes??=new Map();memory.probeCount=0;const api={nearest,snap,canRoad,inspect,maxRecords};
 const cues=guide.filter(p=>dist(anchor,p)>.40&&dist(b,p)>.40).filter((_,i,a)=>a.length<=24||i===0||i===a.length-1||i%Math.ceil(a.length/24)===0);
 // For a genuinely straight gesture in an empty corridor, no reason to
 // construct and score every possible scenic detour. Certify the simple
 // path first; blocked edges still use the normal bounded search.
 const straight=u=>closest(u,anchor,b).distance<.18,dir=unit(sub(b,anchor));
 if((tangent===null||tangent===undefined||dot(dir,[Math.cos(tangent),Math.sin(tangent)])>.99)&&cues.every(straight)&&!landscape?.obstacles?.length&&!landscape?.opportunities?.length){
  const direct=check(anchor,chords([anchor,b]),api,memory);
  if(!direct.blocked&&dist(direct.tip,b)<.025){memory.choice='straight';return {...direct,snapped:!!snapped,choice:'straight',probes:memory.probeCount}}
 }
 const generated=candidates(anchor,b,tangent,profile,landscape,cues);
 if(memory.detour?.length&&dist(memory.detour.at(-1),b)<2.4)generated.push({id:'remembered-detour',points:chords(smoothPolyline([...memory.detour.slice(0,-1),b]))});
 const options=generated.map(c=>({...c,score:score(c.points,anchor,b,profile,landscape?.opportunities??[],c.id,memory.choice,cues,tangent)})).filter(c=>Number.isFinite(c.score)).sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));
 let bestPartial=null;const stronglyGuided=length([anchor,...cues,b])>d*1.8+3,partialRank=r=>stronglyGuided?-r.roads.reduce((n,x)=>n+dist(x.a,x.b),0):dist(r.tip,b);
 for(const c of options){
  const result=check(anchor,c.points,api,memory);
  if(!result.blocked&&dist(result.tip,b)<.025){memory.choice=c.id;return {...result,snapped:!!snapped,choice:c.id,probes:memory.probeCount}}
  if(!bestPartial||partialRank(result)<partialRank(bestPartial))bestPartial=result;
  if(memory.probeCount>=150)break
 }
 if(!stronglyGuided&&memory.probeCount<MAX_PROBES){
  const path=visibilityRoute(anchor,b,tangent,landscape,api,memory);
  if(path){memory.detour=path;const rounded=chords(smoothPolyline(path)),result=check(anchor,rounded,api,memory);
   if(!result.blocked&&dist(result.tip,b)<.025){memory.choice='visibility';return {...result,snapped:!!snapped,choice:'visibility',probes:memory.probeCount}}
   if(!bestPartial||dist(result.tip,b)<dist(bestPartial.tip,b))bestPartial=result
  }
 }
 // When no full curved route fits, show a safe partial rather than jumping
 // past an obstacle. Retain the deterministic original constrained arc.
 if(stronglyGuided){if(!bestPartial?.roads.length){const guided=generated.find(c=>c.id==='guided');if(guided)bestPartial=check(anchor,guided.points,api,memory)}return {...(bestPartial??{roads:[],tip:anchor,blocked:true}),snapped:!!bestPartial?.joined,choice:null,probes:memory.probeCount}}
 const rawFallback=previewPullPath(anchor,b,tangent,{nearest,snap:()=>null,canRoad:(a,b)=>edgeValid(a,b,api,memory),maxRecords}),fallback=inspect?check(anchor,rawFallback.roads.map(r=>r.b),api,memory):rawFallback;
 if(fallback.roads.length&&(!bestPartial||dist(fallback.tip,b)<dist(bestPartial.tip,b)))bestPartial=fallback;
 return {...(bestPartial??{roads:[],tip:anchor,blocked:true}),snapped:!!bestPartial?.joined,choice:null,probes:memory.probeCount}
}
