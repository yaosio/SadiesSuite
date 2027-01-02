// The production clay map uses the same checked connected corner cage as
// the lab. Geometry, interaction and disk transport share one authored
// cell coordinate system; only node positions vary with a sculpt gesture.
import {makeBuildingCage,validCage,cagePoint} from './direct-graph-lab.js?v=0.17.28';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.28';
import {flexPoint} from './direct-flex.js?v=0.17.28';
import {jointPoint} from './direct-joints.js?v=0.17.28';
import {arcPoint,bendOf} from './direct-arc.js?v=0.17.28';
const C=DIRECT_LIMITS.room,topologies=new WeakMap(),fields=new WeakMap(),checkedRefs=new WeakMap(),checkedPoses=new WeakMap(),footprintBounds=new WeakMap(),EPS=1e-7;
const key=(x,z)=>x+','+z,sorted=cells=>[...cells].sort((a,b)=>a[1]-b[1]||a[0]-b[0]),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),round=x=>Math.round(x*1e6)/1e6;
const weights=(u,v)=>[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v];
const finiteArray=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=DIRECT_LIMITS.bound*3);
function topology(cells){
 if(Object.isFrozen(cells)&&topologies.has(cells))return topologies.get(cells);
 const base=makeBuildingCage(sorted(cells)),cellIndex=new Map(base.cells.map((c,i)=>[key(...c),i])),nodeIndex=new Map(),nodes=[];
 for(let i=0;i<base.initial.length;i+=2){const x=Math.round(base.initial[i]/C+.5),z=Math.round(base.initial[i+1]/C+.5);nodeIndex.set(key(x,z),i/2);nodes.push([x,z])}
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(const c of base.cells){minX=Math.min(minX,c[0]);maxX=Math.max(maxX,c[0]);minZ=Math.min(minZ,c[1]);maxZ=Math.max(maxZ,c[1])}
 // One ghost tile outside the real cage keeps all neighboring panel
 // boundaries continuous, including window sills and roof overhangs.
 const ox=minX-1,oz=minZ-1,width=maxX-minX+4,height=maxZ-minZ+4,ghost=[];
 for(let z=oz;z<oz+height;z++)for(let x=ox;x<ox+width;x++){
  const exact=nodeIndex.get(key(x,z));if(exact!==undefined){ghost.push([[exact,1]]);continue}
  let near=[],distance=Infinity;
  for(let a=x-2;a<=x+1;a++)for(let b=z-2;b<=z+1;b++){const ci=cellIndex.get(key(a,b));if(ci===undefined)continue;const u=x-a,v=z-b,d=(u-clamp(u,0,1))**2+(v-clamp(v,0,1))**2;if(d<distance-EPS){distance=d;near=[]}if(Math.abs(d-distance)<EPS)near.push([ci,u,v])}
  if(!near.length){ghost.push(null);continue}
  const sums=new Map();for(const [ci,u,v] of near){const w=weights(u,v);base.quads[ci].forEach((n,i)=>sums.set(n,(sums.get(n)??0)+w[i]/near.length))}
  ghost.push([...sums])
 }
 const t={base,cellIndex,nodeIndex,nodes,ox,oz,width,height,ghost};if(Object.isFrozen(cells))topologies.set(cells,t);return t
}
export function cageStructure(p){
 const t=topology(p.cells),ref=p.cage?.rest;if(!ref)return t.base;
 const cached=checkedRefs.get(ref);if(cached?.topology===t)return cached.cage;
 if(!finiteArray(ref,t.base.initial.length))throw Error('Invalid cage reference positions');
 const cage=makeBuildingCage(t.base.cells,(x,z)=>{const n=t.nodeIndex.get(key(Math.round(x/C+.5),Math.round(z/C+.5)));return [ref[n*2],ref[n*2+1]]});
 // Migration can retain the modest curvature/strain of a checked legacy
 // pose, but a hand-edited file cannot give itself unlimited rest lengths.
 for(let i=0;i<cage.edges.length;i++){const ratio=cage.edges[i].length/t.base.edges[i].length;if(ratio<.42||ratio>1.85)throw Error('Cage reference exceeds authored room scale')}
 if(Object.isFrozen(ref))checkedRefs.set(ref,{topology:t,cage});return cage
}
export function validProductionCage(p){
 try{if(!p.cage||typeof p.cage!=='object'||p.joints||p.flexNodes||bendOf(p))return false;
  if(checkedPoses.get(p.cage)===p.cells)return true;const c=cageStructure(p),points=p.cage.points,ok=finiteArray(points,c.initial.length)&&validCage(c,points);
  if(ok&&Object.isFrozen(p.cage)&&Object.isFrozen(points)&&(!p.cage.rest||Object.isFrozen(p.cage.rest))&&Object.isFrozen(p.cells)&&p.cells.every(Object.isFrozen))checkedPoses.set(p.cage,p.cells);return ok}catch{return false}
}
export function freezeCage(value){
 if(Object.isFrozen(value)&&Object.isFrozen(value.points)&&(!value.rest||Object.isFrozen(value.rest))&&Object.keys(value).every(k=>k==='points'||k==='rest'))return value;
 return Object.freeze({points:Object.isFrozen(value.points)?value.points:Object.freeze([...value.points]),...(value.rest?{rest:Object.isFrozen(value.rest)?value.rest:Object.freeze([...value.rest])}:{})})
}
export function cageRecord(p){
 if(p.cage)return p;
 if(p.joints?.closed)return null; // reciprocal ring seams require an explicit weld migration
 const t=topology(p.cells),points=[];
 for(let i=0;i<t.base.initial.length;i+=2){const a=t.base.initial[i],b=t.base.initial[i+1],v=p.joints?jointPoint(p.joints,...flexPoint(p.flexNodes,a,b)):arcPoint(bendOf(p),...flexPoint(p.flexNodes,a,b));points.push(...v.map(round))}
 const {joints,flexNodes,bend,...rest}=p,record={...rest,cage:freezeCage({points,...(joints||flexNodes||bend?{rest:points.slice()}:{})})};
 return validProductionCage(record)?record:null
}
export function cageField(p){
 if(!p?.cage)return null;const cached=fields.get(p.cage);if(cached?.cells===p.cells)return cached;
 const t=topology(p.cells),positions=p.cage.points,data=new Float64Array(t.width*t.height*2);
 for(let i=0;i<t.ghost.length;i++){
  const g=t.ghost[i];if(!g){data[2*i]=(t.ox+i%t.width-.5)*C;data[2*i+1]=(t.oz+Math.floor(i/t.width)-.5)*C;continue}
  for(const [n,w] of g){data[2*i]+=positions[n*2]*w;data[2*i+1]+=positions[n*2+1]*w}
 }
 const field={cells:p.cells,topology:t,positions,data,minX:t.ox,minZ:t.oz,width:t.width,height:t.height};
 if(Object.isFrozen(p.cage))fields.set(p.cage,field);return field
}
// Output mapped x,z and exact bilinear Jacobian A,B,C,D. The GPU reads
// the same four shared vertices and evaluates the same polynomial.
export function cageSample(f,x,z,out){
 out[0]=x;out[1]=z;out[2]=1;out[3]=0;out[4]=0;out[5]=1;if(!f)return out;
 const u=x/C+.5-f.minX,v=z/C+.5-f.minZ,i=clamp(Math.floor(u),0,f.width-2),j=clamp(Math.floor(v),0,f.height-2),s=u-i,t=v-j,a=(j*f.width+i)*2,b=a+2,d=a+2*f.width,c=d+2,m=f.data;
 for(let k=0;k<2;k++){const A=m[a+k],B=m[b+k],D=m[d+k],E=m[c+k],lo=A+(B-A)*s,hi=D+(E-D)*s;out[k]=lo+(hi-lo)*t;out[2+k*2]=((B-A)*(1-t)+(E-D)*t)/C;out[3+k*2]=(hi-lo)/C}
 return out
}
// A facade belongs to its actual owning room and outward face, not
// an arbitrary extrapolated ghost tile. Continue that checked boundary
// along its physical outward normal. Its Jacobian is positive even at
// an extreme concave bend; windows/caps never fold back into the wall.
export function cageFacadeSample(f,x,z,face,out){
 const [cx,cz,axis,sign]=face,normal=axis===0?x:z,bound=(axis===0?cx:cz)*C+sign*C/2,d=(normal-bound)*sign;
 if(d< -1e-6)return cageSample(f,x,z,out);
 const i=cx-f.minX,j=cz-f.minZ,k=(j*f.width+i)*2,offset=axis===0?(sign>0?2:0):(sign>0?2*f.width:0),a=k+offset,b=a+(axis===0?2*f.width:2),m=f.data,dx=m[b]-m[a],dz=m[b+1]-m[a+1],l=Math.hypot(dx,dz);
 if(l<EPS)return cageSample(f,x,z,out);
 const t=((axis===0?z:x)-(axis===0?cz:cx)*C+C/2)/C,nx=(axis===0?dz:-dz)/l,nz=(axis===0?-dx:dx)/l;
 out[0]=m[a]+dx*t+nx*d*sign;out[1]=m[a+1]+dz*t+nz*d*sign;
 out[2]=axis===0?nx:dx/C;out[3]=axis===0?dx/C:nx;out[4]=axis===0?nz:dz/C;out[5]=axis===0?dz/C:nz;return out
}
export function cageLocalPoint(p,x,z){const a=cageSample(cageField(p),x,z,new Float64Array(6));return [a[0],a[1]]}
export function cageGripAt(p,point,cell=null){
 const t=topology(p.cells),u=point[0]/C+.5-t.ox,v=point[1]/C+.5-t.oz,i=clamp(Math.floor(u),0,t.width-2),j=clamp(Math.floor(v),0,t.height-2),a=j*t.width+i,nodes=[a,a+1,a+t.width+1,a+t.width],w=weights(u-i,v-j),combined=new Map();
 if(nodes.every(n=>t.ghost[n])){
  nodes.forEach((n,k)=>{for(const [id,weight] of t.ghost[n])combined.set(id,(combined.get(id)??0)+w[k]*weight)});
  return {ids:[...combined.keys()],weights:[...combined.values()]}
 }
 const x=point[0]/C,z=point[1]/C;let ci=cell?t.cellIndex.get(key(...cell)):undefined;
 if(ci===undefined){let best=Infinity;for(let k=0;k<t.base.cells.length;k++){const c=t.base.cells[k],d=(x-c[0])**2+(z-c[1])**2;if(d<best){best=d;ci=k}}}
 const c=t.base.cells[ci];return {ids:t.base.quads[ci],weights:weights(x-c[0]+.5,z-c[1]+.5)}
}
export function cageInverse(p,x,z){
 const f=cageField(p),t=f.topology,raw=f.positions;let best=null,score=Infinity;
 for(let i=0;i<t.base.quads.length;i++){
  const ids=t.base.quads[i],c=t.base.cells[i],bounds=ids.reduce((b,n)=>[Math.min(b[0],raw[2*n]),Math.max(b[1],raw[2*n]),Math.min(b[2],raw[2*n+1]),Math.max(b[3],raw[2*n+1])],[Infinity,-Infinity,Infinity,-Infinity]);
  const distance=Math.hypot(x-clamp(x,bounds[0],bounds[1]),z-clamp(z,bounds[2],bounds[3]));if(distance>score+3)continue;
  let a=c[0]*C,b=c[1]*C,out=new Float64Array(6);
  for(let step=0;step<12;step++){
   cageSample(f,a,b,out);const dx=x-out[0],dz=z-out[1],det=out[2]*out[5]-out[3]*out[4];if(Math.abs(det)<1e-7||Math.hypot(dx,dz)<1e-8)break;
   const da=(out[5]*dx-out[3]*dz)/det,db=(-out[4]*dx+out[2]*dz)/det;
   a=clamp(a+da,(c[0]-3)*C,(c[0]+3)*C);b=clamp(b+db,(c[1]-3)*C,(c[1]+3)*C)
  }
  cageSample(f,a,b,out);const outside=Math.hypot(a-clamp(a,(c[0]-.5)*C,(c[0]+.5)*C),b-clamp(b,(c[1]-.5)*C,(c[1]+.5)*C)),r=Math.hypot(x-out[0],z-out[1]),s=r+outside*.01;
  if(s<score){score=s;best=[a,b];if(s<1e-7)break}
 }
 return best??[x,z]
}
function bands(a,b){const v=[a,b];for(let i=Math.ceil(a/C+.5);i<=Math.floor(b/C+.5);i++){const x=(i-.5)*C;if(x>a+EPS&&x<b-EPS)v.push(x)}return v}
export function cageBounds(f,xmin,xmax,zmin,zmax,theta=0){
 const c=Math.cos(theta),s=Math.sin(theta),out=new Float64Array(6),box=[Infinity,-Infinity,Infinity,-Infinity];
 for(const x of bands(xmin,xmax))for(const z of bands(zmin,zmax)){cageSample(f,x,z,out);const a=c*out[0]-s*out[1],b=s*out[0]+c*out[1];box[0]=Math.min(box[0],a);box[1]=Math.max(box[1],a);box[2]=Math.min(box[2],b);box[3]=Math.max(box[3],b)}
 return box
}
export function cageFootprintBounds(p,theta=0){
 const f=cageField(p),canonical=theta===0&&Object.isFrozen(p.cage)&&Object.isFrozen(p.cells)&&p.cells.every(Object.isFrozen),cached=canonical?footprintBounds.get(f):null;if(cached)return cached.slice();
 const out=[Infinity,-Infinity,Infinity,-Infinity];for(const [x,z] of p.cells){const b=cageBounds(f,x*C-1.5,x*C+1.5,z*C-1.72,z*C+1.72,theta);out[0]=Math.min(out[0],b[0]);out[1]=Math.max(out[1],b[1]);out[2]=Math.min(out[2],b[2]);out[3]=Math.max(out[3],b[3])}
 if(canonical)footprintBounds.set(f,out.slice());return out
}
export function resizeProductionCage(p,cells){
 if(!p.cage)return undefined;const before=topology(p.cells),next=topology(cells);
 function resize(source){
  const values=new Map(before.nodes.map(([x,z],i)=>[key(x,z),[source[2*i],source[2*i+1]]])),known=new Set(p.cells.map(c=>key(...c))),todo=next.base.cells.filter(c=>!known.has(key(...c)));
  const corners=([x,z])=>[[x,z],[x+1,z],[x+1,z+1],[x,z+1]];
  for(let pass=0;todo.length&&pass<=cells.length;pass++)for(let i=todo.length-1;i>=0;i--){
   const [x,z]=todo[i],c=[x,z],q=corners(c),neighbor=[[x,z-1],[x+1,z],[x,z+1],[x-1,z]].findIndex(g=>known.has(key(...g)));if(neighbor<0)continue;
   const a=values.get(key(...q[neighbor])),b=values.get(key(...q[(neighbor+1)%4]));if(!a||!b)continue;
   const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<EPS)return null;
   // Grow the new room along its shared side's inward normal. Independent
   // neighboring additions share existing vertices, never overwrite them.
   const n=[-dz*C/l,dx*C/l];
   for(const [k,base] of [[(neighbor+2)%4,b],[(neighbor+3)%4,a]]){const qk=key(...q[k]);if(!values.has(qk))values.set(qk,[round(base[0]+n[0]),round(base[1]+n[1])])}
   known.add(key(x,z));todo.splice(i,1)
  }
  if(todo.length)return null;return next.nodes.flatMap(n=>values.get(key(...n))??[NaN,NaN])
 }
 const points=resize(p.cage.points),rest=p.cage.rest?resize(p.cage.rest):undefined;if(!points||p.cage.rest&&!rest)return null;const v=freezeCage({points,...(rest?{rest}:{})});return validProductionCage({...p,cells,cage:v})?v:null
}
