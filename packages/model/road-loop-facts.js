// Local planar graph extraction. Split at actual intersections and near
// snapped endpoints; fundamental cycles describe enclosed little places.
// Large city-scale cycles are deliberately outside this local recipe.
import {spatial,roadBox,closest,sub,cross,dist} from './continuous-space.js?v=0.17.39';
const TOL=.075;
export function roadGraph(roads){
 const n=roads.length,segments=roads.map(r=>({r,ts:[0,1]})),index=spatial(3);
 for(let i=0;i<n;i++){
  const a=segments[i],A=a.r,v=sub(A.b,A.a);
  for(const j of index.query(roadBox(A,TOL))){
   const b=segments[j],B=b.r,w=sub(B.b,B.a),d=sub(B.a,A.a),det=cross(v,w);
   if(Math.abs(det)>1e-10){const t=cross(d,w)/det,u=cross(d,v)/det;if(t>0&&t<1&&u>0&&u<1){a.ts.push(t);b.ts.push(u)}}
   // Snap endpoints to crossed centerlines without requiring exact equality.
   for(const p of [A.a,A.b]){const q=closest(p,B.a,B.b);if(q.distance<=TOL&&q.t>0&&q.t<1)b.ts.push(q.t)}
   for(const p of [B.a,B.b]){const q=closest(p,A.a,A.b);if(q.distance<=TOL&&q.t>0&&q.t<1)a.ts.push(q.t)}
  }index.add(i,roadBox(A,TOL))
 }
 const vertices=[],graph=[],nodes=spatial(.25),edges=new Map();
 function node(p){for(const i of nodes.query([p[0]-TOL,p[0]+TOL,p[1]-TOL,p[1]+TOL]))if(dist(p,vertices[i])<=TOL)return i;const i=vertices.length;vertices.push(p);graph.push([]);nodes.add(i,[p[0],p[0],p[1],p[1]]);return i}
 for(const {r,ts} of segments){
  const points=[...new Set(ts.map(t=>Math.round(t*1e7)/1e7))].sort((a,b)=>a-b).map(t=>node([r.a[0]+(r.b[0]-r.a[0])*t,r.a[1]+(r.b[1]-r.a[1])*t]));
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(a===b)continue;const k=a<b?a+':'+b:b+':'+a;let e=edges.get(k);if(!e){e={a,b,roads:new Set()};edges.set(k,e);graph[a].push(e);graph[b].push(e)}e.roads.add(r.id)}
 }
 return {vertices,graph,edges,nodes};
}
export function roadLoopFacts(roads){
 const {vertices,graph,edges,nodes}=roadGraph(roads);
 const parent=new Map(),parentEdge=new Map(),tree=new Set(),cycles=[],cycleRoads=new Set();
 for(let i=0;i<vertices.length;i++){
  if(parent.has(i))continue;parent.set(i,-1);const stack=[i];while(stack.length){const a=stack.pop();for(const e of graph[a]){const b=e.a===a?e.b:e.a;if(parent.has(b))continue;parent.set(b,a);parentEdge.set(b,e);tree.add(e);stack.push(b)}}
 }
 for(const e of edges.values()){
  if(tree.has(e))continue;const ancestry=new Map(),aPath=[],bPath=[];let a=e.a,b=e.b;while(a!==-1){ancestry.set(a,aPath.length);aPath.push(a);a=parent.get(a)}
  while(!ancestry.has(b)&&b!==-1){bPath.push(b);b=parent.get(b)}if(b===-1)continue;
  const left=aPath.slice(0,ancestry.get(b)+1),ids=left.concat(bPath.reverse()),points=ids.map(i=>vertices[i]);if(points.length<3)continue;
  const area=Math.abs(points.reduce((v,p,i)=>v+cross(p,points[(i+1)%points.length]),0))/2;if(area<2||area>450)continue;
  const centroid=points.reduce((v,p)=>[v[0]+p[0]/points.length,v[1]+p[1]/points.length],[0,0]),roadIds=new Set(e.roads);
  for(const part of [left,bPath])for(const j of part){const pe=parentEdge.get(j);if(pe&&j!==b)for(const id of pe.roads)roadIds.add(id)}
  for(const id of roadIds)cycleRoads.add(id);
  const covariance=points.reduce(([xx,xz,zz],p)=>{const x=p[0]-centroid[0],z=p[1]-centroid[1];return [xx+x*x,xz+x*z,zz+z*z]},[0,0,0]),trace=covariance[0]+covariance[2],delta=Math.hypot(covariance[0]-covariance[2],2*covariance[1]);
  const aspect=Math.sqrt((trace+delta)/Math.max(1e-7,trace-delta)),samples=[...points,points[0]],distances=[0];for(let i=1;i<samples.length;i++)distances.push(distances.at(-1)+dist(samples[i-1],samples[i]));
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  cycles.push({id:[...roadIds].sort().join('|'),roadIds:[...roadIds].sort(),points,area,center:centroid,aspect,samples,dist:distances,length:distances.at(-1),bounds})
 }
 function contains(p,[x,z]){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
 function region(point){let best=null;for(const c of cycles)if(contains(c.points,point)&&(!best||c.area<best.area))best=c;return best?{...best,contains:p=>contains(best.points,p)}:null}
 function forRoad(id){let best=null;for(const c of cycles)if(c.roadIds.includes(id)&&(!best||c.area<best.area))best=c;return best?{...best,contains:p=>contains(best.points,p)}:null}
 return {inside:point=>!!region(point),region,forRoad,inLoop:id=>cycleRoads.has(id),junctionNear:(p,r=1.6)=>nodes.query([p[0]-r,p[0]+r,p[1]-r,p[1]+r]).some(i=>graph[i].length>2&&dist(p,vertices[i])<=r),cycleCount:cycles.length}
}
