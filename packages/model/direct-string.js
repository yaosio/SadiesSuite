// Locally propagated motion for an unanchored articulated building spine.
// The finger is the only temporary kinematic constraint. No other point is
// fixed to the world: each node has friction, neighboring nodes exchange
// tension, and the result is reconstructed in the same checked arc joints.
// This is a bounded O(n) motion step, not a global endpoint inverse solve.
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.32';
import {axisCoords,fromAxis,jointField,jointPoint,jointHeading,posePoint,MAX_JOINT_TURN} from './direct-joints.js?v=0.17.32';
const CELL=DIRECT_LIMITS.room, EPS=1e-8;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s];
const norm=a=>Math.hypot(...a), dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const angle=a=>Math.atan2(-a[1],a[0]),wrap=t=>Math.atan2(Math.sin(t),Math.cos(t));
const rotate=(p,t)=>[p[0]*Math.cos(t)+p[1]*Math.sin(t),-p[0]*Math.sin(t)+p[1]*Math.cos(t)];
export function stepFreeString(j,pose,grip,target,limits,{maxStep=CELL*.9}={}){
 const spine=jointField(j),start=posePoint(j,pose,grip),wish=sub(target,start),distance=norm(wish);
 if(distance<EPS)return {j,pose,point:start};
 const delta=mul(wish,Math.min(1,maxStep/distance)),desired=add(start,delta);
 // A closed ring has no free end. It can translate without violating its
 // certified closure; shaping its circumference needs a cyclic constraint.
 if(j.closed)return {j,pose:{yaw:pose.yaw,offset:add(pose.offset,delta)},point:desired};
 const [u0]=axisCoords(j.axis,...grip),u=clamp(u0,spine.lo,spine.hi);
 const stations=Array.from({length:j.turns.length+1},(_,i)=>spine.lo+i*CELL);
 let g=stations.findIndex(x=>Math.abs(x-u)<.001),inserted=g<0;
 if(g<0){g=stations.findIndex(x=>x>u);stations.splice(g,0,u)}
 const points=stations.map(s=>posePoint(j,pose,fromAxis(j.axis,s,j.center)));
 const old=points.map(a=>a.slice()),lengths=old.slice(1).map((a,i)=>norm(sub(a,old[i])));
 const fixed=add(old[g],delta);
 const direction=mul(delta,1/Math.max(EPS,norm(delta))),heading=pose.yaw+jointHeading(j,grip),tangent=[Math.cos(heading),-Math.sin(heading)];
 const longitudinal=dot(direction,tangent),tip=g===0?-1:g===points.length-1?1:0,tension=tip?Math.max(0,tip*longitudinal):Math.abs(longitudinal)*.65;
 // A little friction everywhere allows the far tail to slide freely.
 // Tension carries much more movement down the chain than a sideways
 // pull; it is not an invisible fixed end.
 const tail=.08+.82*tension*tension,falloff=clamp((spine.hi-spine.lo)*.22,CELL*2.5,CELL*9);
 for(let i=0;i<points.length;i++){const w=tail+(1-tail)*Math.exp(-Math.abs(stations[i]-u)/falloff);points[i]=add(points[i],mul(delta,w))}
 points[g]=fixed;
 function link(i){
  const a=points[i],b=points[i+1],d=sub(b,a),n=norm(d),l=lengths[i];if(n<EPS||l<EPS)return;
  const correction=mul(d,(n-l)/n),ma=i===g?0:1,mb=i+1===g?0:1,m=ma+mb;if(!m)return;
  if(ma)points[i]=add(a,mul(correction,ma/m));if(mb)points[i+1]=sub(b,mul(correction,mb/m))
 }
 // A cheap soft centerline contact guide helps a coil push its own
 // neighboring stretches aside, rather than repeatedly proposing an
 // intersecting chain. It is deliberately not the collision certificate:
 // facade widths, wings, scene obstacles and actual room geometry still
 // go through the unchanged checked model. Limit local work per node.
 function separate(){
  const gap=CELL*1.18,bins=new Map(),key=(x,z)=>x+','+z;
  for(let i=0;i<points.length;i++){
   const p=points[i],x=Math.floor(p[0]/gap),z=Math.floor(p[1]/gap);let budget=8;
   for(let a=-1;a<=1&&budget;a++)for(let b=-1;b<=1&&budget;b++){
    const list=bins.get(key(x+a,z+b));if(!list)continue;
    for(let k=list.length-1;k>=0&&budget;k--){const j=list[k];if(Math.abs(stations[i]-stations[j])<2.5*CELL)continue;budget--;const d=sub(points[i],points[j]),n=norm(d);if(n>=gap)continue;
     const alt=sub(old[i],old[j]),l=norm(alt),direction=n>EPS?mul(d,1/n):l>EPS?mul(alt,1/l):[1,0],mi=i===g?0:1,mj=j===g?0:1,correction=mul(direction,(gap-n)*.55/(mi+mj||1));
     if(mi)points[i]=add(points[i],correction);if(mj)points[j]=sub(points[j],correction)
    }
   }
   const id=key(x,z),list=bins.get(id)??[];list.push(i);bins.set(id,list)
  }
 }
 // Symmetric forward/backward sweeps. The only pinned node is the
 // one touched by the player. Work stays proportional to chain length.
 for(let pass=0;pass<7;pass++){
  for(let i=g-1;i>=0;i--)link(i);for(let i=g;i<lengths.length;i++)link(i);
  for(let i=0;i<g;i++)link(i);for(let i=lengths.length-1;i>=g;i--)link(i);
  if(points.length>5&&(pass&1)===0)separate();points[g]=fixed
 }
 const boundary=Array.from({length:j.turns.length+1},(_,i)=>inserted&&i>=g?i+1:i);
 const changes=j.turns.map((_,i)=>wrap(angle(sub(points[boundary[i+1]],points[boundary[i]]))-angle(sub(old[boundary[i+1]],old[boundary[i]]))));
 // Match neighboring chord rotations with smooth shared tangents.
 // The normal equations are tridiagonal: solve them in linear time.
 const n=j.turns.length+1,diag=new Float64Array(n).fill(.04),rhs=new Float64Array(n),off=.85,stiffness=.15;
 for(let i=0;i<n-1;i++){diag[i]+=1+stiffness;diag[i+1]+=1+stiffness;rhs[i]+=2*changes[i];rhs[i+1]+=2*changes[i]}
 for(let i=1;i<n;i++){const f=off/diag[i-1];diag[i]-=f*off;rhs[i]-=f*rhs[i-1]}
 const tangents=new Float64Array(n);tangents[n-1]=rhs[n-1]/diag[n-1];for(let i=n-2;i>=0;i--)tangents[i]=(rhs[i]-off*tangents[i+1])/diag[i];
 const turns=j.turns.map(([k,t],i)=>{const step=clamp(wrap(tangents[i+1]-tangents[i]),-.22,.22);return [k,Math.abs(step)<.00035?t:Math.round(clamp(t+step,...(limits?.[i]??[-MAX_JOINT_TURN,MAX_JOINT_TURN]))*1e6)/1e6]});
 const next={axis:j.axis,center:j.center,turns},gripLocal=jointPoint(next,...grip);
 // Free orientation is fitted to all projected nodes about the grip,
 // not to the first or opposite end. The grip itself stays under the
 // finger while the spine settles in the closest overall orientation.
 let A=0,B=0;for(let i=0;i<stations.length;i++){const q=sub(jointPoint(next,...fromAxis(j.axis,stations[i],j.center)),gripLocal),r=sub(points[i],desired),w=1/(1+Math.abs(stations[i]-u)/(CELL*8));A+=w*dot(q,r);B+=w*(q[1]*r[0]-q[0]*r[1])}
 const yaw=Math.hypot(A,B)>EPS?pose.yaw+wrap(Math.atan2(B,A)-pose.yaw):pose.yaw+tangents[0],offset=sub(desired,rotate(gripLocal,yaw));
 return {j:next,pose:{yaw,offset},point:desired}
}

// A sustained winding gesture can guide a long loose spine into an open
// spiral. This is a soft change of curvature, not a search for a fixed
// endpoint: the grip and distributed current node motion still define
// the freely moving pose. Reversing/straight pulls use ordinary local
// string motion, and the checked model can reject the assisted proposal.
export function guideFreeCoil(motion,grip,wind,side,limits){
 const j=motion.j,n=j.turns.length;if(j.closed||n<20||Math.abs(wind)<2.8)return motion;
 const total=wind+Math.sign(wind)*.55,weights=Array.from({length:n},(_,i)=>1/Math.sqrt(1+8*(side>0?i/(n-1):1-i/(n-1)))),sum=weights.reduce((a,b)=>a+b,0),alpha=clamp((Math.abs(wind)-2.8)*.035,.0,.14);
 const turns=j.turns.map(([i,t],k)=>[i,Math.round(clamp(t+clamp((total*weights[k]/sum-t)*alpha,-.06,.06),...(limits?.[k]??[-MAX_JOINT_TURN,MAX_JOINT_TURN]))*1e6)/1e6]),next={...j,turns};
 // Preserve the current distributed pose as closely as possible around
 // the actual grip, fitting orientation rather than pinning either end.
 const f=jointField(j),local=jointPoint(next,...grip);let A=0,B=0;
 for(let i=0;i<=n;i++){const ref=fromAxis(j.axis,f.lo+i*CELL,j.center),q=sub(jointPoint(next,...ref),local),r=sub(posePoint(j,motion.pose,ref),motion.point),w=1/(1+Math.abs(i-(side>0?n:0))/8);A+=w*dot(q,r);B+=w*(q[1]*r[0]-q[0]*r[1])}
 const yaw=Math.hypot(A,B)>EPS?motion.pose.yaw+wrap(Math.atan2(B,A)-motion.pose.yaw):motion.pose.yaw,offset=sub(motion.point,rotate(local,yaw));
 return {j:next,pose:{yaw,offset},point:motion.point}
}
