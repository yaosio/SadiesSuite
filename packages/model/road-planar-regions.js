// Experimental exact planar faces and nearly-closed simple open chains.
// No bridge is added to the actual road graph. RoadIDs retain source ownership.
import {spatial,roadBox,closest,sub,cross,dist} from './continuous-space.js?v=0.17.35';
const TOL=1e-5;
function polygonKey(points){const v=points.filter((p,i)=>Math.abs(cross(sub(p,points[(i+points.length-1)%points.length]),sub(points[(i+1)%points.length],p)))>1e-7).map(p=>p.map(n=>Math.round(n*1e5)).join(','));if(!v.length)return '';let k=0;for(let i=1;i<v.length;i++)if(v[i]<v[k])k=i;return [...v.slice(k),...v.slice(0,k)].join(';')}
// One refresh can visit the same road pair in several overlapping tiles.
// Keep the directed split parameters immutable and reuse them for this
// refresh only. No geometry/certificate is retained across world edits.
function splitPair(A,B,cache){
 const hit=cache?.get(A)?.get(B);if(hit)return hit;
 const ta=[],tb=[],v=sub(A.b,A.a),w=sub(B.b,B.a),d=sub(B.a,A.a),det=cross(v,w);
 if(Math.abs(det)>1e-10){const t=cross(d,w)/det,u=cross(d,v)/det;if(t>0&&t<1&&u>0&&u<1){ta.push(t);tb.push(u)}}
 for(const p of [A.a,A.b]){const q=closest(p,B.a,B.b);if(q.distance<=TOL&&q.t>0&&q.t<1)tb.push(q.t)}
 for(const p of [B.a,B.b]){const q=closest(p,A.a,A.b);if(q.distance<=TOL&&q.t>0&&q.t<1)ta.push(q.t)}
 const result={ta,tb};if(cache){let row=cache.get(A);if(!row)cache.set(A,row=new WeakMap());row.set(B,result)}return result
}
export function roadGraph(roads,splitCache=null){
 const n=roads.length,segments=roads.map(r=>({r,ts:[0,1]})),index=spatial(3);
 for(let i=0;i<n;i++){
  const a=segments[i],A=a.r,box=roadBox(A,TOL);
  for(const j of index.query(box)){
   const b=segments[j],{ta,tb}=splitPair(A,b.r,splitCache);a.ts.push(...ta);b.ts.push(...tb)
  }index.add(i,box)
 }
 const vertices=[],graph=[],nodes=spatial(.25),edges=new Map(),exact=new Map();
 function node(p){let row=exact.get(p[0]);if(row?.has(p[1]))return row.get(p[1]);for(const i of nodes.query([p[0]-TOL,p[0]+TOL,p[1]-TOL,p[1]+TOL]))if(dist(p,vertices[i])<=TOL)return i;const i=vertices.length;vertices.push(p);graph.push([]);nodes.add(i,[p[0],p[0],p[1],p[1]]);if(!row)exact.set(p[0],row=new Map());row.set(p[1],i);return i}
 function link(a,b,id){if(a===b)return;const k=a<b?a+':'+b:b+':'+a;let e=edges.get(k);if(!e){e={a,b,roads:new Set()};edges.set(k,e);graph[a].push(e);graph[b].push(e)}e.roads.add(id)}
 for(const {r,ts} of segments){
  // The common no-interior-split case needs no Set, sort or point list.
  // Retain the original interpolation arithmetic even for t=0 and t=1.
  const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],at=t=>node([r.a[0]+dx*t,r.a[1]+dz*t]);
  if(ts.length===2){link(at(0),at(1),r.id);continue}
  const times=[...new Set(ts.map(t=>Math.round(t*1e7)/1e7))].sort((a,b)=>a-b);
  let a=at(times[0]);for(let i=1;i<times.length;i++){const b=at(times[i]);link(a,b,r.id);a=b}
 }
 return {vertices,graph,edges,nodes};
}
// Turning concentration is unchanged by subdividing straight edges.
// 90-degree corners score zero, 30-degree or smaller bends score one.
function raceShape(points){
 let turns=0,squares=0;for(let i=0;i<points.length;i++){const u=sub(points[i],points[(i+points.length-1)%points.length]),v=sub(points[(i+1)%points.length],points[i]),a=Math.abs(Math.atan2(cross(u,v),u[0]*v[0]+u[1]*v[1]));turns+=a;squares+=a*a}
 return turns?Math.max(0,Math.min(1,(Math.PI/2-squares/turns)/(Math.PI/3)))*Math.min(1,Math.PI*2/turns):0
}
export function roadPlanarRegions(roads,splitCache=null){
 const {vertices,graph,edges,nodes}=roadGraph(roads.filter(r=>!r.autoFor),splitCache);
 const cycles=[],cycleRoads=new Set(),seen=new Set();
 // A connected forest component has E=V-1 and no bounded face. We need
 // its length later for open-guide candidates anyway, so compute the
 // component summaries once and avoid sorting/traversing empty face walks.
 const component=new Int32Array(vertices.length).fill(-1),componentLengths=[],componentCycles=[];
 for(let i=0;i<vertices.length;i++)if(component[i]===-1){const id=componentLengths.length,stack=[i];component[i]=id;let length=0,vertexCount=0,degree=0;while(stack.length){const a=stack.pop();vertexCount++;degree+=graph[a].length;for(const e of graph[a]){const b=e.a===a?e.b:e.a;length+=dist(vertices[a],vertices[b])*.5;if(component[b]===-1){component[b]=id;stack.push(b)}}}componentLengths.push(length);componentCycles.push(degree/2>=vertexCount)}
 const oriented=graph.map((list,i)=>componentCycles[component[i]]?list.map(e=>({e,to:e.a===i?e.b:e.a})).sort((a,b)=>Math.atan2(vertices[a.to][1]-vertices[i][1],vertices[a.to][0]-vertices[i][0])-Math.atan2(vertices[b.to][1]-vertices[i][1],vertices[b.to][0]-vertices[i][0])):[]);
 const key=(a,b)=>a+':'+b;
 for(let start=0;start<vertices.length;start++)for(const first of oriented[start]){
  if(seen.has(key(start,first.to)))continue;
  let a=start,b=first.to,walk=[],ws=[],safe=0;
  while(!seen.has(key(a,b))&&safe++<=edges.size*2){
   seen.add(key(a,b));walk.push(a);const e=edges.get(a<b?key(a,b):key(b,a));ws.push(e);
   const out=oriented[b],rev=out.findIndex(v=>v.to===a);[a,b]=[b,out[(rev-1+out.length)%out.length].to];
  }
  if(a!==start||b!==first.to||walk.length<3)continue;
  // Remove pendant/spur excursions: opposite half-edge in same face.
  const counts=new Map();for(const e of ws)counts.set(e,(counts.get(e)||0)+1);
  const kept=walk.map((p,i)=>({p,e:ws[i]})).filter(v=>counts.get(v.e)===1);
  const points=kept.map(v=>vertices[v.p]);if(points.length<3||new Set(kept.map(v=>v.p)).size!==points.length)continue;
  let twiceA=0,mx=0,mz=0,mxx=0,mxz=0,mzz=0;
  for(let i=0;i<points.length;i++){const [x,z]=points[i],[u,v]=points[(i+1)%points.length],w=x*v-u*z;twiceA+=w;mx+=(x+u)*w;mz+=(z+v)*w;mxx+=(x*x+x*u+u*u)*w;mzz+=(z*z+z*v+v*v)*w;mxz+=(2*x*z+x*v+u*z+2*u*v)*w}
  const area=twiceA/2;if(area<2||area>450)continue; // exterior walk negative
  const center=[mx/(3*twiceA),mz/(3*twiceA)],xx=mxx/(6*twiceA)-center[0]**2,zz=mzz/(6*twiceA)-center[1]**2,xz=mxz/(12*twiceA)-center[0]*center[1],trace=xx+zz,delta=Math.hypot(xx-zz,2*xz),aspect=Math.sqrt((trace+delta)/Math.max(1e-10,trace-delta));
  const roadIds=[...new Set(kept.flatMap(v=>[...v.e.roads]))].sort();for(const id of roadIds)cycleRoads.add(id);
  const samples=[...points,points[0]],distances=[0];for(let i=1;i<samples.length;i++)distances.push(distances.at(-1)+dist(samples[i-1],samples[i]));
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  // A dedicated loop has exactly one outside connection to a substantial
  // existing approach, not a through-route or a block in a street grid.
  // Bound exploration; 8m of distinct exterior edges is enough evidence.
  const perimeter=new Set(kept.map(v=>v.e)),boundary=new Set(kept.map(v=>v.p)),attachments=[];
  for(const v of boundary)for(const e of graph[v])if(!perimeter.has(e))attachments.push({v,e});
  let raceAccess=0;
  if(attachments.length===1){const {v,e}=attachments[0],other=e.a===v?e.b:e.a,mid=vertices[v].map((x,i)=>(x+vertices[other][i])/2);
   if(!contains(points,mid)){let length=0;const visited=new Set(),queue=[{v,e}];
    while(queue.length&&visited.size<48&&length<8){const {v,e}=queue.pop();if(visited.has(e)||perimeter.has(e))continue;visited.add(e);
     const to=e.a===v?e.b:e.a;if(boundary.has(to))continue;length+=dist(vertices[v],vertices[to]);for(const next of graph[to])if(!visited.has(next))queue.push({v:to,e:next})
    }
    raceAccess=length>=8?1:0
   }
  }
  if(distances.at(-1)<=80)cycles.push({id:roadIds.join('|')+'@'+polygonKey(points),roadIds,points,area,center,aspect,samples,dist:distances,length:distances.at(-1),bounds,closed:true,gap:0,raceShape:raceShape(points),raceAccess});
 }
 const open=[],used=new Set(),pairs=new Set(),terminalIndex=spatial(3),terminals=[],terminalComponents=[];
 const addOpen=(walk,roadIds,length)=>{
  if(walk.length<3||length<8||length>80)return;
  const points=walk.map(i=>vertices[i]),gap=dist(points[0],points.at(-1));if(gap>Math.min(7,length*.45))return;
  const area=Math.abs(points.reduce((v,p,i)=>v+cross(p,points[(i+1)%points.length]),0))/2;if(area<3||area>450)return;
  const center=points.reduce((v,p)=>[v[0]+p[0]/points.length,v[1]+p[1]/points.length],[0,0]),orderedRoadIds=[...roadIds],ids=[...roadIds].sort(),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  const k=walk[0]<walk.at(-1)?key(walk[0],walk.at(-1)):key(walk.at(-1),walk[0]);if(pairs.has(k))return;pairs.add(k);
  open.push({id:ids.join('|')+'@open',roadIds:ids,orderedRoadIds,points,area,center,aspect:1,samples:points,length,gap,bounds,closed:false,raceShape:raceShape(points),raceAccess:0});
 };
 for(let start=0;start<vertices.length;start++)if(graph[start].length===1&&componentLengths[component[start]]>=8){
  terminals.push(start);(terminalComponents[component[start]]??=[]).push(start);
  let a=start,e=graph[a][0],walk=[a],roadIds=new Set(),length=0;
  while(e&&!used.has(e)&&length<=80){used.add(e);for(const id of e.roads)roadIds.add(id);const b=e.a===a?e.b:e.a;length+=dist(vertices[a],vertices[b]);walk.push(b);const next=graph[b].length===2?graph[b].find(q=>q!==e):null;a=b;e=next}
  if(graph[a].length===1)addOpen(walk,roadIds,length);
 }
 // A branch off a nearly-complete circuit must not destroy the visual
 // recognition. Consider only three nearest dangling endpoints, then a
 // bounded shortest real route; no arbitrary combinatorial search.
 // Most ordinary path chains have two terminals. No global spatial
 // insertion/query is needed for these components; for large branching
 // components retain the bounded exact spatial shortlist.
 for(const group of terminalComponents){if(group?.length>8)for(const i of group){const p=vertices[i];terminalIndex.add(i,[p[0],p[0],p[1],p[1]])}}
 for(const start of terminals){const p=vertices[start],group=terminalComponents[component[start]],near=(group.length<=8?group:terminalIndex.query([p[0]-7,p[0]+7,p[1]-7,p[1]+7])).filter(i=>i!==start&&component[i]===component[start]&&dist(p,vertices[i])<=7).sort((a,b)=>dist(p,vertices[a])-dist(p,vertices[b])||a-b).slice(0,3);
  for(const end of near){const k=start<end?key(start,end):key(end,start);if(pairs.has(k))continue;const lengths=new Map([[start,0]]),prev=new Map(),queue=[[start,0]],done=new Set();
   while(queue.length&&done.size<256){queue.sort((a,b)=>b[1]-a[1]);const [a,d]=queue.pop();if(done.has(a))continue;if(d>80)break;done.add(a);if(a===end)break;for(const e of graph[a]){const b=e.a===a?e.b:e.a,next=d+dist(vertices[a],vertices[b]);if(next<=(lengths.get(b)??Infinity)-1e-8){lengths.set(b,next);prev.set(b,{a,e});queue.push([b,next])}}}
   if(!done.has(end)){pairs.add(k);continue}let a=end,walk=[end],links=[];while(a!==start){const q=prev.get(a);if(!q)break;links.push(q.e);a=q.a;walk.push(a)}
   if(a===start)addOpen(walk.reverse(),new Set(links.reverse().flatMap(e=>[...e.roads])),lengths.get(end));pairs.add(k)
  }
 }
 function contains(p,[x,z]){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
 function region(point){let best=null;for(const c of cycles)if(contains(c.points,point)&&(!best||c.area<best.area))best=c;return best?{...best,contains:p=>contains(best.points,p)}:null}
 function forRoad(id){let best=null;for(const c of cycles)if(c.roadIds.includes(id)&&(!best||c.area<best.area))best=c;return best?{...best,contains:p=>contains(best.points,p)}:null}
 const junctions=spatial(3);let junctionCount=0;for(let i=0;i<graph.length;i++)if(graph[i].length>2){const p=vertices[i];junctions.add(p,[p[0],p[0],p[1],p[1]]);junctionCount++}
 const decorate=c=>({...c,contains:p=>contains(c.points,p)});return {cycles:cycles.map(decorate),open:open.map(decorate),inside:point=>!!region(point),region,forRoad,inLoop:id=>cycleRoads.has(id),junctionNear:(p,r=1.6)=>junctionCount>0&&junctions.query([p[0]-r,p[0]+r,p[1]-r,p[1]+r]).some(v=>dist(p,v)<=r),cycleCount:cycles.length}
}
