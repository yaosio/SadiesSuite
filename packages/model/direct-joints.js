// Articulated clay: a continuous piecewise circular centerline with one
// bounded turn per room-width interval. Geometry across a joint shares
// position and tangent; each cell has a modest local curvature, while
// many connected joints may turn a complete circle.
import {arcPoint,arcInverse,arcBounds} from './direct-arc.js?v=0.13.0';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.16.0';
const CELL=DIRECT_LIMITS.room,EPS=1e-8;
export const MAX_JOINT_TURN=.55;
const cache=new WeakMap();
const finite=n=>Number.isFinite(n);
export function axisCoords(axis,x,z){return axis===0?[x,z]:[z,-x]}
export function fromAxis(axis,u,v){return axis===0?[u,v]:[-v,u]}
export function validJoints(p){
 const j=p.joints;if(j===undefined)return true;
 if(!j||![0,1].includes(j.axis)||!finite(j.center)||Math.abs(j.center)>DIRECT_LIMITS.localCell*CELL||!Array.isArray(j.turns)||!j.turns.length||j.turns.length>DIRECT_LIMITS.localCell*2+1||j.closed!==undefined&&j.closed!==true)return false;
 const values=p.cells.map(c=>c[j.axis]),lo=Math.min(...values),hi=Math.max(...values);
 if(j.turns.length!==hi-lo+1)return false;
 return j.turns.every((v,i)=>Array.isArray(v)&&v.length===2&&v[0]===lo+i&&finite(v[1])&&Math.abs(v[1])<=MAX_JOINT_TURN+EPS);
}
// Start at the first room's boundary with exactly the ordinary local
// pose. Zero turns is the identity, including irregular cross sections.
export function jointField(j){
 if(!j)return null;if(cache.has(j))return cache.get(j);
 const segments=[];let u=(j.turns[0][0]-.5)*CELL,a=u,b=j.center,theta=0;
 for(const [i,turn] of j.turns){
  const k=turn/CELL,s={index:i,lo:u,hi:u+CELL,a,b,theta,k};segments.push(s);
  const [x,z]=arcPoint(k,CELL,0),c=Math.cos(theta),sn=Math.sin(theta);a+=x*c+z*sn;b+=-x*sn+z*c;u+=CELL;theta+=turn
 }
 const first=segments[0],last=segments[segments.length-1],before={lo:-Infinity,hi:first.lo,a:first.a,b:first.b,theta:first.theta,k:0,origin:first.lo},after={lo:last.hi,hi:Infinity,a,b,theta,k:0,origin:last.hi};
 const f={axis:j.axis,center:j.center,segments,before,after,lo:first.lo,hi:last.hi,totalTurn:theta,closed:!!j.closed};cache.set(j,f);return f
}
function atSegment(f,u){
 if(u<f.lo)return f.before;if(u>=f.hi)return f.after;
 return f.segments[Math.min(f.segments.length-1,Math.floor((u-f.lo)/CELL))]
}
// Apply the true shared deformation and its 2×2 horizontal Jacobian.
// Out = x,z, dX/dx,dX/dz,dZ/dx,dZ/dz.
export function jointSample(field,x,z,out){
 if(!field){out[0]=x;out[1]=z;out[2]=1;out[3]=0;out[4]=0;out[5]=1;return out}
 const u=field.axis===0?x:z,v=(field.axis===0?z:-x)-field.center,s=atSegment(field,u),du=u-(s.origin??s.lo),angle=s.theta+s.k*du,c=Math.cos(angle),sn=Math.sin(angle),cs=Math.cos(s.theta),ss=Math.sin(s.theta);
 const a=s.k?Math.sin(s.k*du)/s.k:du,b=s.k?-2*Math.sin(s.k*du/2)**2/s.k:0;
 const U=s.a+a*cs+b*ss+v*sn,V=s.b-a*ss+b*cs+v*c,r=1+s.k*v;
 const A=r*c,B=sn,C=-r*sn,D=c;
 if(field.axis===0){out[0]=U;out[1]=V;out[2]=A;out[3]=B;out[4]=C;out[5]=D}
 else{out[0]=-V;out[1]=U;out[2]=D;out[3]=-C;out[4]=-B;out[5]=A}
 return out
}
export function jointPoint(j,x,z){const q=jointSample(jointField(j),x,z,new Float64Array(6));return [q[0],q[1]]}
export function jointInverse(j,x,z){
 const f=jointField(j);if(!f)return [x,z];const [U,V]=axisCoords(f.axis,x,z);let best=null;
 const segments=f.closed?f.segments:[f.before,...f.segments,f.after];
 for(const s of segments){
  const dx=U-s.a,dz=V-s.b,c=Math.cos(s.theta),sn=Math.sin(s.theta),[du,v]=arcInverse(s.k,dx*c-dz*sn,dx*sn+dz*c),u=du+(s.origin??s.lo);
  const outside=Math.max(0,s.lo-u,u-s.hi),score=Math.abs(v)+outside*4+(s===f.before||s===f.after?CELL*.8:0);
  if(!best||score<best.score-EPS)best={u,v:v+f.center,score}
 }
 return fromAxis(f.axis,best.u,best.v)
}
// Exact conservative extrema: each subrectangle belongs to a single
// arc segment; its analytic arc extrema are transformed into the same
// requested tangent frame and unioned. No sampling-only bounds.
export function jointBounds(j,xmin,xmax,zmin,zmax,theta=0){
 const f=jointField(j);if(!f)return arcBounds(0,xmin,xmax,zmin,zmax,theta);
 const [lo,hi,vl,vh]=f.axis===0?[xmin,xmax,zmin,zmax]:[zmin,zmax,-xmax,-xmin],rot=f.axis===0?0:-Math.PI/2,c=Math.cos(theta),sn=Math.sin(theta);
 let a=Infinity,b=-Infinity,d=Infinity,e=-Infinity;
 for(const s of [f.before,...f.segments,f.after]){
  const l=Math.max(lo,s.lo),h=Math.min(hi,s.hi);if(l>h)continue;const origin=s.origin??s.lo,[x,z]=fromAxis(f.axis,s.a,s.b),rx=x*c-z*sn,rz=x*sn+z*c;
  const [x0,x1,z0,z1]=arcBounds(s.k,l-origin,h-origin,vl-f.center,vh-f.center,theta-s.theta-rot);
  a=Math.min(a,rx+x0);b=Math.max(b,rx+x1);d=Math.min(d,rz+z0);e=Math.max(e,rz+z1)
 }
 return [a,b,d,e]
}
// Local radial certificate for every occupied rectangle, including
// flex-broadened margins supplied by the caller. Overall self-contact is
// independently checked against non-neighboring room envelopes.
export function jointRadialSafe(j,xmin,xmax,zmin,zmax){
 const f=jointField(j);if(!f)return true;
 const [lo,hi,vl,vh]=f.axis===0?[xmin,xmax,zmin,zmax]:[zmin,zmax,-xmax,-xmin];
 for(const s of f.segments){if(lo>s.hi||hi<s.lo)continue;if(Math.min(1+s.k*(vl-f.center),1+s.k*(vh-f.center))<.36-EPS)return false}
 return true
}
export function jointExtents(p,axis){const u=p.cells.map(c=>c[axis]),v=p.cells.map(c=>axis===0?c[1]:-c[0]);return {lo:Math.min(...u),hi:Math.max(...u),center:(Math.min(...v)+Math.max(...v))*CELL/2,n:Math.max(...u)-Math.min(...u)+1}}
export function straightJoints(p,axis=0,center=null,turn=0){
 const ext=jointExtents(p,axis);return {axis,center:center??ext.center,turns:Array.from({length:ext.n},(_,i)=>[ext.lo+i,turn])}
}
export function resizedJoints(p,cells){
 if(!p.joints)return undefined;const j=p.joints,ex=jointExtents({...p,cells},j.axis),map=new Map(j.turns);
 return {axis:j.axis,center:j.center,turns:Array.from({length:ex.n},(_,i)=>[ex.lo+i,map.get(ex.lo+i)??0]),...(j.closed&&ex.lo===j.turns[0][0]&&ex.hi===j.turns.at(-1)[0]?{closed:true}:{})}
}
export function loopJoints(p,axis,sign=1){
 const ext=jointExtents(p,axis),turn=sign*2*Math.PI/ext.n;
 if(Math.abs(turn)>MAX_JOINT_TURN||p.cells.length!==ext.n)return null;
 return {axis,center:ext.center,turns:Array.from({length:ext.n},(_,i)=>[ext.lo+i,turn]),closed:true}
}
export function jointClosureExact(j){
 const f=jointField(j);if(!f?.closed)return false;
 const a=fromAxis(f.axis,f.lo,f.center),b=fromAxis(f.axis,f.hi,f.center),x=jointPoint(j,...a),y=jointPoint(j,...b);
 return Math.hypot(x[0]-y[0],x[1]-y[1])<1e-5&&Math.abs(Math.abs(f.totalTurn)-2*Math.PI)<1e-6
}

// Fit a held point with small distributed joint turns. One reference
// end remains fixed in both position and orientation. The solve starts
// from the previous accepted clay sample, not a fresh straight house;
// this follows a winding finger path without toggling to another pose.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rotate=(p,t)=>[p[0]*Math.cos(t)+p[1]*Math.sin(t),-p[0]*Math.sin(t)+p[1]*Math.cos(t)];
function heading(j,ref){
 const f=jointField(j),d=new Float64Array(6);jointSample(f,...ref,d);
 return f.axis===0?Math.atan2(-d[4],d[2]):Math.atan2(-d[5],d[3])
}
export function jointPose(j,pivot,fixedPoint,fixedHeading){
 const yaw=fixedHeading-heading(j,pivot),a=rotate(jointPoint(j,...pivot),yaw);
 return {yaw,offset:[fixedPoint[0]-a[0],fixedPoint[1]-a[1]]}
}
export function jointHeading(j,ref){return heading(j,ref)}
export function posePoint(j,pose,point){const a=rotate(jointPoint(j,...point),pose.yaw);return [a[0]+pose.offset[0],a[1]+pose.offset[1]]}
export function solveJoints(start,grip,target,pivot,fixedPoint,fixedHeading,limits=null){
 const evalJ=j=>{const pose=jointPose(j,pivot,fixedPoint,fixedHeading),point=posePoint(j,pose,grip);return {j,pose,point,distance:Math.hypot(target[0]-point[0],target[1]-point[1])}};
 let best=evalJ(start);const eps=.0015,n=start.turns.length;
 const bounds=(i)=>limits?.[i]??[-MAX_JOINT_TURN,MAX_JOINT_TURN];
 const u=axisCoords(start.axis,...grip)[0]/CELL;
 const make=(j,values)=>({axis:j.axis,center:j.center,turns:j.turns.map(([i],k)=>[i,values[k]])});
 for(let pass=0;pass<7&&best.distance>.025;pass++){
  const values=best.j.turns.map(v=>v[1]),cols=[];let a=.025,b=0,d=.025;
  for(let i=0;i<n;i++){
   const [lo,hi]=bounds(i),v=values[i],step=v+eps<=hi?eps:v-eps>=lo?-eps:0;if(!step){cols.push([0,0,0]);continue}
   const perturbed=[...values];perturbed[i]+=step;const q=evalJ(make(best.j,perturbed)),x=(q.point[0]-best.point[0])/step,z=(q.point[1]-best.point[1])/step,w=.22+.78/(1+Math.abs(best.j.turns[i][0]-u)*.23);
   cols.push([x,z,w]);a+=w*x*x;b+=w*x*z;d+=w*z*z
  }
  const dx=target[0]-best.point[0],dz=target[1]-best.point[1],det=a*d-b*b;
  if(det<EPS)break;
  const x=(d*dx-b*dz)/det,z=(a*dz-b*dx)/det,steps=cols.map(([jx,jz,w])=>clamp(w*(jx*x+jz*z),-.16,.16));let chosen=null;
  for(const fraction of [1,.5,.25,.125]){
   const turns=values.map((v,i)=>clamp(v+steps[i]*fraction,...bounds(i))),candidate=evalJ(make(best.j,turns));
   if(candidate.distance<best.distance-1e-6){chosen=candidate;break}
  }
  if(!chosen)break;best=chosen
 }
 const j=make(best.j,best.j.turns.map(v=>Math.round(v[1]*1e6)/1e6));return evalJ(j)
}

// End pose closure is a three-constraint solve: meet at the same point
// with the same tangent. Fit the current shape rather than replacing it
// with a circle. This is only offered for near-contact, after collision
// and room-face validation by the editor.
function solve3(m,r){
 const a=m.map((row,i)=>[...row,r[i]]);
 for(let i=0;i<3;i++){
  let p=i;for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;
  if(Math.abs(a[p][i])<1e-10)return null;
  [a[p],a[i]]=[a[i],a[p]];const d=a[i][i];for(let j=i;j<4;j++)a[i][j]/=d;
  for(let k=0;k<3;k++)if(k!==i){const d=a[k][i];for(let j=i;j<4;j++)a[k][j]-=d*a[i][j]}
 }
 return a.map(row=>row[3])
}
export function fitClosure(start,sign=1){
 const n=start.turns.length,goal=sign*2*Math.PI,weight=CELL*n/Math.PI;
 if(n*MAX_JOINT_TURN+EPS<Math.abs(goal))return null;
 const evaluate=j=>{const f=jointField(j),a=fromAxis(f.axis,f.lo,f.center),b=fromAxis(f.axis,f.hi,f.center),x=jointPoint(j,...a),y=jointPoint(j,...b);return [y[0]-x[0],y[1]-x[1],weight*(f.totalTurn-goal)]};
 const make=values=>({axis:start.axis,center:start.center,turns:start.turns.map(([k],i)=>[k,values[i]])}),norm=r=>Math.hypot(...r);
 let j=start,e=evaluate(j);
 for(let pass=0;pass<60&&norm(e)>1e-8;pass++){
  const values=j.turns.map(v=>v[1]),cols=[],m=[[.0001,0,0],[0,.0001,0],[0,0,.0001]];
  for(let i=0;i<n;i++){const step=values[i]+.00001<=MAX_JOINT_TURN?.00001:-.00001,v=[...values];v[i]+=step;const f=evaluate(make(v)),a=f.map((x,k)=>(x-e[k])/step);cols.push(a);for(let k=0;k<3;k++)for(let l=0;l<3;l++)m[k][l]+=a[k]*a[l]}
  const u=solve3(m,e.map(x=>-x));if(!u)break;const d=cols.map(a=>clamp(a.reduce((s,x,k)=>s+x*u[k],0),-.12,.12));let found=false;
  for(const t of [1,.5,.25,.125,.0625]){const candidate=make(values.map((v,i)=>clamp(v+t*d[i],-MAX_JOINT_TURN,MAX_JOINT_TURN))),r=evaluate(candidate);if(norm(r)<norm(e)){j=candidate;e=r;found=true;break}}
  if(!found)break
 }
 const closed={...j,closed:true};return jointClosureExact(closed)?closed:null
}

// The closed strip identifies exactly one reciprocal face pair at each
// shared supported storey. The checked flat recipe omits those walls;
// the physical joint certificate makes their floor edges coincide.
export function jointOpenings(p,x,z,y=0){
 const j=p.joints;if(!j?.closed)return undefined;
 const ex=jointExtents(p,j.axis),c=[x,z],u=c[j.axis],sign=u===ex.lo?-1:u===ex.hi?1:0;if(!sign)return undefined;
 const mate=[...c];mate[j.axis]=sign<0?ex.hi:ex.lo;
 if(!p.cells.some(v=>v[0]===mate[0]&&v[1]===mate[1])||y>0&&!(p.upper??[]).some(v=>v[0]===mate[0]&&v[1]===mate[1]&&v[2]===y))return undefined;
 return {[j.axis*2+':'+sign]:mate}
}

// A straight strip pulled around a smooth arc has a natural low-energy
// solution: distributed equal turns. Use it as a second starting point
// only while shaping a fresh strip, and keep the free articulated solve
// for arbitrary or already-sculpted shapes.
export function smoothJointHint(start,grip,target,pivot,fixedPoint,fixedHeading,limits,prior){
 const n=start.turns.length,lo=Math.max(-2*Math.PI/n,...limits.map(v=>v[0])),hi=Math.min(2*Math.PI/n,...limits.map(v=>v[1])),first=(start.turns[0][0]-.5)*CELL,axis=start.axis;
 const last=prior.turns.reduce((s,v)=>s+v[1],0)/n,[gu,gv]=axisCoords(axis,...grip),[pu,pv]=axisCoords(axis,...pivot);
 // Equal turns form one analytic arc. Score that arc directly; only
 // materialize the winning articulated record once. The exact same
 // local point and fixed tangent determine its world translation.
 const at=t=>{const k=t/CELL,a=arcPoint(k,gu-first,gv-start.center),b=arcPoint(k,pu-first,pv-start.center),delta=fromAxis(axis,a[0]-b[0],a[1]-b[1]),yaw=fixedHeading-(axis===0?0:-Math.PI/2)-k*(pu-first),r=rotate(delta,yaw),point=[fixedPoint[0]+r[0],fixedPoint[1]+r[1]],distance=Math.hypot(target[0]-point[0],target[1]-point[1]);return {t,distance,score:distance+.12*n*Math.abs(t-last)}};
 let best=at(clamp(last,lo,hi)),step=(hi-lo)/48;
 for(let i=0;i<=48;i++){const q=at(lo+i*step);if(q.score<best.score)best=q}
 let a=Math.max(lo,best.t-step),b=Math.min(hi,best.t+step);
 for(let i=0;i<18;i++){const l=at((2*a+b)/3),r=at((a+2*b)/3);if(l.score<=r.score){b=r.t;if(l.score<best.score)best=l}else{a=l.t;if(r.score<best.score)best=r}}
 const j={axis,center:start.center,turns:start.turns.map(([i])=>[i,best.t])},pose=jointPose(j,pivot,fixedPoint,fixedHeading),point=posePoint(j,pose,grip);return {j,pose,point,distance:Math.hypot(target[0]-point[0],target[1]-point[1])}
}
