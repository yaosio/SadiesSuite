// Optional connected ribbon stroke. The saved road stays an ordinary
// checked line segment. Only transient stroke steering is new.
import {EPS,clamp,add,sub,mul,dot,norm,dist,q,closest,segmentDistance} from './continuous-space.js?v=0.17.36';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.36';
export const RIBBON_SETTINGS=Object.freeze({radius:1.05,maxStep:1.55,minStep:.32,maxTurn:.38,snap:.76,trace:.22,parallel:DIRECT_LIMITS.roadHalf*2});
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const heading=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const vector=a=>[Math.cos(a),Math.sin(a)];
// Pure pursuit: a constant curvature arc points toward the user's next
// sample, bounded by one road-width radius. Chords retain original exact
// capsule collision checks. Small adaptive chords are only used in bends.
export function ribbonArc(a,tangent,target,fraction=1){
 const d=dist(a,target);if(d<RIBBON_SETTINGS.minStep-EPS)return [];
 const wanted=heading(a,target),h=tangent??wanted,phi=angle(wanted,h);
 if(Math.abs(phi)>Math.PI*.68)return []; // no inadvertent U-turn loops
 const k=clamp(2*Math.sin(phi)/d,-1/RIBBON_SETTINGS.radius,1/RIBBON_SETTINGS.radius),s=Math.min(d,RIBBON_SETTINGS.maxStep)*fraction;
 if(s<RIBBON_SETTINGS.minStep)return [];
 const n=Math.max(1,Math.min(Math.ceil(Math.abs(k*s)/RIBBON_SETTINGS.maxTurn),Math.floor(s/.35))),out=[];
 let prev=a;
 for(let i=1;i<=n;i++){
  const t=s*i/n,theta=h+k*t,p=q(Math.abs(k)<1e-8?add(a,mul(vector(h),t)):[a[0]+(Math.sin(theta)-Math.sin(h))/k,a[1]+(Math.cos(h)-Math.cos(theta))/k]);
  if(dist(prev,p)<RIBBON_SETTINGS.minStep-EPS)break;
  out.push({p,heading:theta});prev=p
 }
 return out
}
// Exact snap is allowed only if the same curvature-bounded arc could
// reach it, without introducing a sharp discontinuity at the prior tip.
function snapHeading(a,tangent,b){
 const d=dist(a,b);if(d<RIBBON_SETTINGS.minStep-EPS||d>1.95)return null;
 const wanted=heading(a,b),h=tangent??wanted,phi=angle(wanted,h);
 if(Math.abs(phi)>Math.PI*.48||Math.abs(2*Math.sin(phi)/d)>1/RIBBON_SETTINGS.radius+1e-5)return null;
 return h+2*phi
}
function traceable(a,b,nearest){
 // One pointer sample must not turn into a town-wide route search when
 // the accepted tip is far behind a blocked cursor.
 const d=dist(a,b);if(d>RIBBON_SETTINGS.maxStep*3)return false;
 const n=Math.max(5,Math.ceil(d/.20));let previous=null;
 for(let i=0;i<=n;i++){const road=nearest(add(a,mul(sub(b,a),i/n)),RIBBON_SETTINGS.trace)?.road;if(!road)return false;
  if(previous&&previous!==road&&segmentDistance(previous.a,previous.b,road.a,road.b)>.075+EPS)return false;previous=road}
 return true
}
// Parallel paths with substantially overlapping centreline intervals and
// distance less than one width are an ambiguous retrace, not a new road.
// Endpoint extension and perpendicular crossings remain valid.
function parallelOverlap(a,b,nearest){
 const mid=mul(add(a,b),.5),n=nearest(mid,RIBBON_SETTINGS.parallel);if(!n?.road)return false;
 const r=n.road,d=sub(b,a),v=sub(r.b,r.a),dl=norm(d),vl=norm(v);if(dl<EPS||vl<EPS||Math.abs(dot(d,v))/(dl*vl)<.92)return false;
 const x=closest(a,r.a,r.b),z=closest(b,r.a,r.b);
 return x.distance<RIBBON_SETTINGS.parallel&&z.distance<RIBBON_SETTINGS.parallel&&dist(x.point,z.point)>.20
}
export function advanceRibbon(stroke,from,to,{nearest,snap,append}){
 const origin=stroke.pathCursor??snap(from,RIBBON_SETTINGS.snap)?.point??q(from);
 let a=origin,h=stroke.pathHeading??null,changed=false;
 if(dist(a,to)<.14)return false;
 let targetSnap=snap(to,RIBBON_SETTINGS.snap);
 // The active tip must not magnetically catch its own upcoming stroke.
 if(targetSnap&&dist(a,targetSnap.point)<RIBBON_SETTINGS.minStep-EPS&&dist(a,to)>=RIBBON_SETTINGS.minStep)targetSnap=null;
 const target=q(targetSnap?.point??to);
 // Follow existing paving in either direction. The accepted tip can
 // move backwards without creating another road or restarting on a
 // disconnected raw sample.
 if(targetSnap&&traceable(a,target,nearest)&&dist(a,target)>.12){
  stroke.pathCursor=target;stroke.pathHeading=heading(a,target);return true
 }
 // On a new stroke begun at a genuine end, extend along its outward
 // tangent rather than making a discontinuous fork on the first sample.
 if(h===null&&!stroke.pathCursor){
  const at=snap(a,.08);
  if(at?.endpoint&&at.road){
   const other=at.endpoint==='a'?at.road.b:at.road.a,outward=heading(other,a);
   if(Math.abs(angle(heading(a,target),outward))<Math.PI*.68)h=outward
  }
 }
 const trySegment=(b,nextH)=>{
  if(dist(a,b)<RIBBON_SETTINGS.minStep-EPS||parallelOverlap(a,b,nearest))return false;
  if(!append(a,b))return false;a=b;h=nextH;changed=true;stroke.pathCursor=a;stroke.pathHeading=h;return true
 };
 const exact=targetSnap?snapHeading(a,h,target):null;
 if(exact!==null&&trySegment(target,exact))return true;
 let arc=ribbonArc(a,h,target);
 for(const step of arc){
  const local=snap(step.p,.42),join=local?snapHeading(a,h,q(local.point)):null;
  if(local&&join!==null&&trySegment(q(local.point),join))break;
  if(trySegment(step.p,step.heading))continue;
  // A checked partial near the obstacle, never skip to the far side.
  // Recompute shorter arc rather than shortening a chord and violating
  // the minimum turn radius. The candidate count is strictly bounded.
  for(const f of [.72,.46]){
   const partial=ribbonArc(a,h,target,f)[0];
   if(partial&&trySegment(partial.p,partial.heading))break
  }break
 }
 stroke.pathCursor=a;stroke.pathHeading=h;
 return changed
}
