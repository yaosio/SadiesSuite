// An anchored elastic path span, unlike a painted polyline. Each preview
// is regenerated from one immutable origin and the current destination.
import {add,sub,mul,dist,dot,norm,q,closest} from './continuous-space.js?v=0.17.33';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.33';
const MIN=.32,MAX=2.75,RADIUS=1.05,MAX_SPAN=64,TURN=.36;
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const pullHeading=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
export function elasticPathPoints(anchor,target,tangent){
 const raw=dist(anchor,target),d=Math.min(MAX_SPAN,raw);
 if(d<MIN)return [];
 const wanted=pullHeading(anchor,target),h=tangent??wanted,phi=angle(wanted,h);
 // Pulling back across the anchor retracts the span, rather than scribbling.
 if(Math.abs(phi)>Math.PI*.62)return [];
 const curvature=Math.max(-1/RADIUS,Math.min(1/RADIUS,2*Math.sin(phi)/d));
 const ideal=Math.abs(phi)<1e-5?d:d*phi/Math.sin(phi);
 const L=Math.min(MAX_SPAN,Math.abs(curvature)<1e-6?d:Math.abs(curvature-2*Math.sin(phi)/d)<1e-6?ideal:d);
 const n=Math.max(1,Math.min(Math.floor(L/.35),Math.max(Math.ceil(L/MAX),Math.ceil(Math.abs(curvature*L)/TURN))));
 const result=[];let prev=anchor;
 for(let i=1;i<=n;i++){
  const s=i*L/n,t=h+curvature*s;
  const p=q(Math.abs(curvature)<1e-6?add(anchor,mul([Math.cos(h),Math.sin(h)],s)):[anchor[0]+(Math.sin(t)-Math.sin(h))/curvature,anchor[1]+(Math.cos(h)-Math.cos(t))/curvature]);
  if(dist(prev,p)<MIN-.002)continue;
  result.push(p);prev=p;
 }
 return result
}
function retrace(a,b,nearest){
 const mid=mul(add(a,b),.5),n=nearest(mid,DIRECT_LIMITS.roadHalf*2);
 if(!n?.road)return false;
 const r=n.road,d=sub(b,a),v=sub(r.b,r.a),dlen=norm(d),vlen=norm(v);
 if(dlen<1e-5||vlen<1e-5||Math.abs(dot(d,v)/(dlen*vlen))<.92)return false;
 const x=closest(a,r.a,r.b),z=closest(b,r.a,r.b);
 return x.distance<DIRECT_LIMITS.roadHalf*2&&z.distance<DIRECT_LIMITS.roadHalf*2&&dist(x.point,z.point)>.20
}
export function previewPullPath(anchor,target,tangent,{nearest,snap,canRoad,maxRecords=64}){
 const targetSnap=snap(target,.80),b=q(targetSnap&&dist(anchor,targetSnap.point)>.33?targetSnap.point:target);
 const points=elasticPathPoints(anchor,b,tangent),roads=[];let p=anchor,blocked=false;
 for(const point of points){
  if(roads.length>=maxRecords){blocked=true;break}
  if(retrace(p,point,nearest)||!canRoad(p,point)){
   blocked=true;
   // Keep only physically checked prefix, and a small exact partial
   // near the obstacle. No distant restart after hitting the building.
   for(const f of [.7,.45,.25]){
    const partial=q(add(p,mul(sub(point,p),f)));
    if(dist(p,partial)>=MIN&&!retrace(p,partial,nearest)&&canRoad(p,partial)){roads.push({a:p,b:partial});p=partial;break}
   }break
  }
  roads.push({a:p,b:point});p=point
 }
 return {roads,tip:p,blocked,snapped:!!targetSnap&&dist(p,targetSnap.point)<.10}
}
