// Experimental, pure two-dimensional building cage. Every footprint,
// regardless of shape, uses the same connected corner graph and local
// strain/contact constraints. The ordinary checked town format is not
// changed by this lab. No persistent hidden pins or shape classifications.
import {spatial} from './continuous-space.js?v=0.17.12';
const CELL=2.5,EPS=1e-6;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const nodeKey=(x,z)=>x+','+z;
const keyEdge=(a,b)=>a<b?a+':'+b:b+':'+a;
export function makeBuildingCage(cells,map=(x,z)=>[x,z]){
 if(!Array.isArray(cells)||!cells.length)throw Error('A cage needs connected rooms');
 const occupied=new Set(cells.map(c=>nodeKey(...c)));
 if(occupied.size!==cells.length||cells.some(c=>!Array.isArray(c)||c.length!==2||!c.every(Number.isInteger)))throw Error('Invalid cage footprint');
 const reached=new Set([nodeKey(...cells[0])]),walk=[cells[0]];for(let i=0;i<walk.length;i++){const [x,z]=walk[i];for(const n of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){const key=nodeKey(...n);if(occupied.has(key)&&!reached.has(key)){reached.add(key);walk.push(n)}}}
 if(reached.size!==cells.length)throw Error('The cage footprint must be edge-connected');
 const nodes=[],indices=new Map(),quads=[],edges=[],seen=new Set(),adj=[];
 const node=(x,z)=>{const key=nodeKey(x,z);if(indices.has(key))return indices.get(key);const i=nodes.length,p=map(x*CELL/2,z*CELL/2);if(!p.every(Number.isFinite))throw Error('Non-finite cage node');nodes.push(p);indices.set(key,i);adj.push([]);return i};
 const edge=(a,b,diagonal=false)=>{const key=keyEdge(a,b);if(seen.has(key))return;seen.add(key);const length=Math.hypot(nodes[b][0]-nodes[a][0],nodes[b][1]-nodes[a][1]);edges.push({a,b,length,min:length*(diagonal?.76:.68),max:length*(diagonal?1.28:1.32)});adj[a].push(b);adj[b].push(a)};
 for(const [x,z] of cells){const q=[node(2*x-1,2*z-1),node(2*x+1,2*z-1),node(2*x+1,2*z+1),node(2*x-1,2*z+1)];quads.push(q);for(let i=0;i<4;i++)edge(q[i],q[(i+1)%4]);edge(q[0],q[2],true);edge(q[1],q[3],true)}
 const initial=Float64Array.from(nodes.flat()),neighbors=quads.map(q=>new Set(q));
 const rest=quads.map(q=>{const x=q.reduce((a,n)=>a+initial[2*n],0)/4,z=q.reduce((a,n)=>a+initial[2*n+1],0)/4;return q.map(n=>[initial[2*n]-x,initial[2*n+1]-z])});
 const cage={cells:cells.map(c=>[...c]),quads,edges,adj,neighbors,initial,rest};
 if(!validCage(cage,initial))throw Error('The initial cage is not a checked nonoverlapping mesh');
 return cage
}
const point=(p,i)=>[p[i*2],p[i*2+1]];
export function cageGrip(cage,cell,u=.5,v=.5){const ids=cage.quads[cell];if(!ids)throw Error('Unknown room');u=clamp(u,0,1);v=clamp(v,0,1);return {ids,weights:[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v]}}
export function cagePoint(p,grip){const q=[0,0];grip.ids.forEach((n,i)=>{q[0]+=p[2*n]*grip.weights[i];q[1]+=p[2*n+1]*grip.weights[i]});return q}
function convex(p,q){
 for(let i=0;i<4;i++){const a=q[i]*2,b=q[(i+1)%4]*2,c=q[(i+2)%4]*2,ux=p[b]-p[a],uz=p[b+1]-p[a+1],vx=p[c]-p[b],vz=p[c+1]-p[b+1];if(ux*vz-uz*vx<CELL*CELL*.18)return false}return true
}
function pairs(cage,p,visit){
 // A cell-sized hash keeps collision work local even for long coils.
 const map=new Map(),boxes=cage.quads.map(q=>{let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const i of q){a=Math.min(a,p[2*i]);b=Math.max(b,p[2*i]);c=Math.min(c,p[2*i+1]);d=Math.max(d,p[2*i+1])}return [a,b,c,d]});
 for(let i=0;i<boxes.length;i++){const [a,b,c,d]=boxes[i],near=new Set();for(let x=Math.floor(a/CELL);x<=Math.floor(b/CELL);x++)for(let z=Math.floor(c/CELL);z<=Math.floor(d/CELL);z++){const k=nodeKey(x,z),list=map.get(k);if(list)for(const j of list)near.add(j);else map.set(k,[]);map.get(k).push(i)}
  for(const j of near){const [e,f,g,h]=boxes[j],x=cage.cells[i],y=cage.cells[j];if(Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1])===1)continue;if(b<e||a>f||d<g||c>h)continue;if(visit(i,j)===false)return false}
 }return true
}
// Conservative swept-box candidate cache. Envelope rebuild only when a
// current room escapes its previous padding. Every actual pair is filtered
// against the same snapshot of room AABBs as the original hash. Preserve
// its exact pair visit order (first shared bin, then insertion order).
export function createCagePairCache(cage,padding=.65){
 const n=cage.quads.length,boxes=new Float64Array(n*4),envelope=new Float64Array(n*4);
 let initialized=false,candidates=[],rebuilds=0,checks=0,visits=0;
 function each(p,visit){
  let escaped=!initialized;
  for(let i=0;i<n;i++){const q=cage.quads[i],o=i*4;let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;
   for(const j of q){a=Math.min(a,p[j*2]);b=Math.max(b,p[j*2]);c=Math.min(c,p[j*2+1]);d=Math.max(d,p[j*2+1])}
   boxes[o]=a;boxes[o+1]=b;boxes[o+2]=c;boxes[o+3]=d;
   if(a<envelope[o]||b>envelope[o+1]||c<envelope[o+2]||d>envelope[o+3])escaped=true;
  }
  if(escaped){initialized=true;rebuilds++;candidates=[];const bins=new Map();
   for(let i=0;i<n;i++){const o=i*4,a=boxes[o]-padding,b=boxes[o+1]+padding,c=boxes[o+2]-padding,d=boxes[o+3]+padding;envelope.set([a,b,c,d],o);const near=new Set();
    for(let x=Math.floor(a/CELL);x<=Math.floor(b/CELL);x++)for(let z=Math.floor(c/CELL);z<=Math.floor(d/CELL);z++){const k=nodeKey(x,z),v=bins.get(k);if(v){for(const j of v)near.add(j);v.push(i)}else bins.set(k,[i])}
    const x=cage.cells[i];for(const j of near){const y=cage.cells[j],k=j*4;if(Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1])===1)continue;if(b<envelope[k]||a>envelope[k+1]||d<envelope[k+2]||c>envelope[k+3])continue;candidates.push([i,j])}
   }
  }
  // Preserve the original hash insertion order exactly for interacting cells.
  // Usually only a few pairs per room survive this inexpensive AABB test.
  const hits=[];for(const [i,j] of candidates){checks++;const o=i*4,k=j*4;if(boxes[o+1]<boxes[k]||boxes[o]>boxes[k+1]||boxes[o+3]<boxes[k+2]||boxes[o+2]>boxes[k+3])continue;
   hits.push([i,j,Math.floor(Math.max(boxes[o],boxes[k])/CELL),Math.floor(Math.max(boxes[o+2],boxes[k+2])/CELL)])
  }
  hits.sort((a,b)=>a[0]-b[0]||a[2]-b[2]||a[3]-b[3]||a[1]-b[1]);
  for(const [i,j] of hits){visits++;if(visit(i,j)===false)return false}return true
 }
 return {each,stats:()=>({rebuilds,checks,visits,candidates:candidates.length})}
}
function sat(p,a,b){
 let penetration=Infinity,nx=0,nz=0;
 for(const q of [a,b])for(let k=0;k<4;k++){const i=q[k]*2,j=q[(k+1)%4]*2,dx=p[j]-p[i],dz=p[j+1]-p[i+1],l=Math.hypot(dx,dz);if(l<EPS)return null;
  const x=-dz/l,z=dx/l;let alo=Infinity,ahi=-Infinity,blo=Infinity,bhi=-Infinity;
  for(const n of a){const v=p[2*n]*x+p[2*n+1]*z;alo=Math.min(alo,v);ahi=Math.max(ahi,v)}
  for(const n of b){const v=p[2*n]*x+p[2*n+1]*z;blo=Math.min(blo,v);bhi=Math.max(bhi,v)}
  const left=ahi-blo,right=bhi-alo;if(left<=EPS||right<=EPS)return null;const d=Math.min(left,right);
  if(d<penetration){penetration=d;const s=right<left?1:-1;nx=x*s;nz=z*s}
 }return {penetration,nx,nz}
}
export function validCage(cage,p,cache=null){
 if(p.length!==cage.initial.length||p.some(n=>!Number.isFinite(n)))return false;
 for(const e of cage.edges){const length=Math.hypot(p[e.a*2]-p[e.b*2],p[e.a*2+1]-p[e.b*2+1]);if(length<e.min-.035||length>e.max+.035)return false}
 for(const q of cage.quads)if(!convex(p,q))return false;
 return (cache?cache.each.bind(cache):pairs.bind(null,cage))(p,(i,j)=>{const hit=sat(p,cage.quads[i],cage.quads[j]);return !hit||hit.penetration<.015})
}
function grasp(p,g,target,mass,strength=1){
 const at=cagePoint(p,g),dx=target[0]-at[0],dz=target[1]-at[1],den=g.ids.reduce((sum,n,i)=>sum+mass[n]*g.weights[i]**2,0);if(den<EPS)return;
 for(let i=0;i<g.ids.length;i++){const n=g.ids[i],w=mass[n]*g.weights[i]*strength/den;p[2*n]+=dx*w;p[2*n+1]+=dz*w}
}
export function beginCagePull(cage,positions,grip,pin=null,obstacles=[],fixed=[]){
 // Distance through the actual connected mesh supplies smooth mobility.
 // A far section has inertia, but is never fixed to the ground unless
 // the player explicitly pins a real point.
 const count=positions.length/2,dist=new Int16Array(count);dist.fill(32767);const queue=[];
 for(const n of grip.ids){dist[n]=0;queue.push(n)}
 for(let i=0;i<queue.length;i++)for(const n of cage.adj[queue[i]])if(dist[n]>dist[queue[i]]+1){dist[n]=dist[queue[i]]+1;queue.push(n)}
 const mass=Float64Array.from(dist,d=>.17+.83/(1+.16*d*d)),influence=Float64Array.from(dist,d=>Math.exp(-d/2.6)),pinPoint=pin?cagePoint(positions,pin):null;
 for(const n of fixed){mass[n]=0;influence[n]=0}
 const obstacleIndex=obstacles.length?spatial(CELL*2):null;
 for(const o of obstacles){const xs=o.points.map(q=>q[0]),zs=o.points.map(q=>q[1]),pad=o.padding??0;obstacleIndex.add(o,[Math.min(...xs)-pad,Math.max(...xs)+pad,Math.min(...zs)-pad,Math.max(...zs)+pad])}
 return {cage,positions:Float64Array.from(positions),grip,pin,pinPoint,mass,influence,obstacleIndex,contactCache:createCagePairCache(cage),lastTarget:cagePoint(positions,grip)}
}
function projectEdge(p,e,mass,rest=e.length){
 const a=e.a*2,b=e.b*2,dx=p[b]-p[a],dz=p[b+1]-p[a+1],length=Math.hypot(dx,dz);if(length<EPS)return;
 // Within the valid strain interval maintain a soft elastic preference
 // for the original section width. Outside it, project firmly.
 const low=e.min-.015,high=e.max+.015,wanted=length<low?low:length>high?high:length+(clamp(rest,low,high)-length)*.022,
  denom=mass[e.a]+mass[e.b];if(denom<EPS)return;const factor=(length-wanted)/(length*denom);
 p[a]+=dx*factor*mass[e.a];p[a+1]+=dz*factor*mass[e.a];p[b]-=dx*factor*mass[e.b];p[b+1]-=dz*factor*mass[e.b]
}
// Compliant shape matching gives each room a preferred local rotation
// without making its shared side an in-plane rigid hinge. The same
// rotational constraint distributes a pull through a strip or a branch.
function matchRooms(cage,p,mass,correction,counts,rest=cage.rest){
 correction.fill(0);counts.fill(0);
 for(let j=0;j<cage.quads.length;j++){
  const q=cage.quads[j],r=rest[j];let x=0,z=0;
  for(const n of q){x+=p[n*2];z+=p[n*2+1]}x/=4;z/=4;
  let d=0,cross=0;for(let i=0;i<4;i++){const n=q[i],dx=p[n*2]-x,dz=p[n*2+1]-z;d+=r[i][0]*dx+r[i][1]*dz;cross+=r[i][0]*dz-r[i][1]*dx}
  const angle=Math.atan2(cross,d),c=Math.cos(angle),s=Math.sin(angle);
  for(let i=0;i<4;i++){const n=q[i],tx=x+r[i][0]*c-r[i][1]*s,tz=z+r[i][0]*s+r[i][1]*c;correction[2*n]+=tx-p[2*n];correction[2*n+1]+=tz-p[2*n+1];counts[n]++}
 }
 for(let i=0;i<counts.length;i++)if(counts[i]&&mass[i]){const w=.22/counts[i];p[2*i]+=correction[2*i]*w;p[2*i+1]+=correction[2*i+1]*w}
}
// The convexity certificate is also a solver constraint. Without
// this projection a corner could approach the validity boundary and
// every subsequent proposal (even pulling away) would be discarded.
function projectConvex(cage,p,mass){
 const limit=CELL*CELL*.18+.035;
 for(const q of cage.quads)for(let j=0;j<4;j++){
  const a=q[j],b=q[(j+1)%4],c=q[(j+2)%4],ax=p[2*a],az=p[2*a+1],bx=p[2*b],bz=p[2*b+1],cx=p[2*c],cz=p[2*c+1],area=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
  if(area>=limit)continue;
  const ga=[bz-cz,cx-bx],gb=[cz-az,ax-cx],gc=[az-bz,bx-ax],den=mass[a]*(ga[0]**2+ga[1]**2)+mass[b]*(gb[0]**2+gb[1]**2)+mass[c]*(gc[0]**2+gc[1]**2);
  if(den<EPS)continue;
  const step=Math.min(.5,(limit-area)/den);
  for(const [n,g] of [[a,ga],[b,gb],[c,gc]]){p[2*n]+=step*mass[n]*g[0];p[2*n+1]+=step*mass[n]*g[1]}
 }
}
// Same separating-axis projection for all fixed obstacles; a road is
// just a capsule-shaped polygon, not a special bending mode.
function obstacleHit(p,q,o){
 let penetration=Infinity,nx=0,nz=0;const a=q.map(n=>[p[2*n],p[2*n+1]]),b=o.points,pad=o.padding??0;
 for(const poly of [a,b])for(let k=0;k<poly.length;k++){
  const u=poly[k],v=poly[(k+1)%poly.length],dx=v[0]-u[0],dz=v[1]-u[1],l=Math.hypot(dx,dz);if(l<EPS)continue;
  const x=-dz/l,z=dx/l;let alo=Infinity,ahi=-Infinity,blo=Infinity,bhi=-Infinity;
  for(const n of a){const t=n[0]*x+n[1]*z;alo=Math.min(alo,t);ahi=Math.max(ahi,t)}
  for(const n of b){const t=n[0]*x+n[1]*z;blo=Math.min(blo,t);bhi=Math.max(bhi,t)}
  const left=ahi-blo+pad,right=bhi-alo+pad;if(left<=EPS||right<=EPS)return null;
  if(Math.min(left,right)<penetration){penetration=Math.min(left,right);const sign=right<left?1:-1;nx=x*sign;nz=z*sign}
 }return {penetration,nx,nz}
}
function projectObstacles(cage,p,mass,index){
 if(!index)return 0;let count=0;
 for(const q of cage.quads){let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const n of q){const x=p[n*2],z=p[n*2+1];a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);d=Math.max(d,z)}
  for(const o of index.query([a,b,c,d])){const hit=obstacleHit(p,q,o);if(!hit)continue;count++;const m=q.reduce((v,n)=>v+mass[n],0);if(m<EPS)continue;const step=Math.min(.8,hit.penetration+.004);
   for(const n of q){const w=step*mass[n]*q.length/m;p[2*n]+=hit.nx*w;p[2*n+1]+=hit.nz*w}
  }
 }return count
}
function projectContacts(cage,p,mass,index,cache){
 let contacts=0;(cache?cache.each.bind(cache):pairs.bind(null,cage))(p,(i,j)=>{const a=cage.quads[i],b=cage.quads[j],hit=sat(p,a,b);if(!hit)return true;
  contacts++;const av=a.filter(n=>!cage.neighbors[j].has(n)),bv=b.filter(n=>!cage.neighbors[i].has(n)),ma=av.reduce((s,n)=>s+mass[n],0),mb=bv.reduce((s,n)=>s+mass[n],0),total=ma+mb;if(total<EPS)return true;
  const move=Math.min(.8,hit.penetration+.018),dx=hit.nx*move,dz=hit.nz*move;
  for(const n of av){p[2*n]+=dx*mass[n]*av.length/total;p[2*n+1]+=dz*mass[n]*av.length/total}
  for(const n of bv){p[2*n]-=dx*mass[n]*bv.length/total;p[2*n+1]-=dz*mass[n]*bv.length/total}return true
 });return contacts+projectObstacles(cage,p,mass,index)
}
export function advanceCagePull(state,target,{iterations=26,maxStep=1.0}={}){
 const {cage,positions:old,grip,pin,pinPoint,mass,influence,obstacleIndex,contactCache}=state,before=cagePoint(old,grip),wish=[target[0]-before[0],target[1]-before[1]],length=Math.hypot(...wish),step=[target[0]-state.lastTarget[0],target[1]-state.lastTarget[1]];
 state.lastTarget=[...target];if(length<.007)return {positions:old,moved:0,blocked:false,contacts:0};
 // Bounded substeps prevent tunneling, and the latest pointer motion
 // offers leverage if the absolute target is trapped across a contact.
 const goal=wish.map(v=>v*Math.min(1,maxStep/length));let best=null,contacts=0;
 // Clay retains its last accepted local shape. The rest preferences
 // move with it; only the explicit strain and contact bounds remain
 // tied to the original footprint. Otherwise distant compressed rooms
 // keep fighting to straighten themselves during every unrelated grip.
 const rest=cage.quads.map(q=>{const x=q.reduce((n,i)=>n+old[2*i],0)/4,z=q.reduce((n,i)=>n+old[2*i+1],0)/4;return q.map(i=>[old[2*i]-x,old[2*i+1]-z])}),
 edgeRest=cage.edges.map(e=>Math.hypot(old[2*e.a]-old[2*e.b],old[2*e.a+1]-old[2*e.b+1]));
 function solve(want){
  const p=old.slice(),aim=[before[0]+want[0],before[1]+want[1]],correction=new Float64Array(p.length),counts=new Uint8Array(mass.length);
  // Predict the deformation through graph distance before enforcing
  // strain and contact constraints. A connected branch receives the
  // pull gradually instead of forcing every correction through four nodes.
  for(let i=0;i<mass.length;i++){p[i*2]+=want[0]*influence[i]*.72;p[i*2+1]+=want[1]*influence[i]*.72}
  if(pin)grasp(p,pin,pinPoint,mass,1);
  for(let pass=0;pass<iterations;pass++){
   grasp(p,grip,aim,mass,.58);
   matchRooms(cage,p,mass,correction,counts,rest);
   for(let i=0;i<cage.edges.length;i++){const j=pass%2?cage.edges.length-1-i:i;projectEdge(p,cage.edges[j],mass,edgeRest[j])}
   projectConvex(cage,p,mass);
   contacts+=projectContacts(cage,p,mass,obstacleIndex,contactCache);
   if(pin)grasp(p,pin,pinPoint,mass,1);
   // Tiny distributed static friction; unlike an anchor it is relative
   // to the previous accepted frame and does not block later motion.
   if(pass<iterations-3)for(let n=0;n<mass.length;n++){const f=.008*(1-mass[n]);p[n*2]+=(old[n*2]-p[n*2])*f;p[n*2+1]+=(old[n*2+1]-p[n*2+1])*f}
  }
  // Finish with feasibility-only sweeps instead of applying the grip
  // last and repeatedly stepping out of the admissible region.
  if(!validCage(cage,p,contactCache))for(let pass=0;pass<18;pass++){
   for(let i=0;i<cage.edges.length;i++){const j=pass%2?cage.edges.length-1-i:i;projectEdge(p,cage.edges[j],mass,edgeRest[j])}
   projectConvex(cage,p,mass);contacts+=projectContacts(cage,p,mass,obstacleIndex,contactCache);
   if(pin)grasp(p,pin,pinPoint,mass,1);
   if(pass%3===2&&validCage(cage,p,contactCache))break;
  }
  for(const fraction of [1,.75,.5,.25,.125,.0625,.03125]){
   const candidate=fraction===1?p:Float64Array.from(p,(n,i)=>old[i]+(n-old[i])*fraction);
   if(pin&&Math.hypot(...cagePoint(candidate,pin).map((n,i)=>n-pinPoint[i]))>1e-5)continue;
   if(!validCage(cage,candidate,contactCache))continue;
   const maxMove=candidate.reduce((n,v,i)=>i%2?n:Math.max(n,Math.hypot(v-old[i],candidate[i+1]-old[i+1])),0);
   if(maxMove>2.4||!validCage(cage,Float64Array.from(candidate,(n,i)=>(n+old[i])*.5),contactCache))continue;
   const at=cagePoint(candidate,grip),delta=[at[0]-before[0],at[1]-before[1]],progress=Math.hypot(...delta),error=Math.hypot(target[0]-at[0],target[1]-at[1]);
   if(progress>.007)return {candidate,progress,error,delta}
  }return null
 }
 best=solve(goal);
 if(!best||best.error>=length-.01){
  const n=Math.hypot(...step),forward=n>.015?solve(step.map(v=>v*Math.min(1,maxStep/n))):null;
  if(forward&&forward.delta[0]*step[0]+forward.delta[1]*step[1]>.0001&&forward.error<=length+Math.min(.2,n*.6))best=forward
 }
 if(!best||best.error>length+.2)return {positions:old,moved:0,blocked:true,contacts};
 state.positions=best.candidate;return {positions:state.positions,moved:best.progress,blocked:false,contacts}
}
