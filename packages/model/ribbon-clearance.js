// Authoring-only checked ribbon clearance. Existing v3 worlds, ordinary
// validation and render union are untouched. Geometry is subdivision
// independent along the tested span; true crossing/join nodes stay legal.
import {sub,dot,cross,norm,dist,segmentDistance,add,mul} from './continuous-space.js?v=0.17.29';
const WIDTH=1.04,CLEAR=WIDTH+.10,EPS=1e-7;
export function ribbonClearance(a,b,nearby){
 const v=sub(b,a),len=norm(v),crossings=[],parallel=[];if(len<EPS)return {ok:false,crossings};
 for(const r of nearby){if(r.autoFor)continue;const w=sub(r.b,r.a),wl=norm(w);if(wl<EPS)continue;
  // Reject appreciable along-road overlap in a close, shallow corridor.
  // Endpoint continuation has zero projected overlap and is allowed.
  const align=Math.abs(dot(v,w)/(len*wl)),unit=mul(v,1/len),x=dot(sub(r.a,a),unit),y=dot(sub(r.b,a),unit),lo=Math.max(0,Math.min(x,y)),hi=Math.min(len,Math.max(x,y));
  if(align>.82&&hi>lo&&segmentDistance(a,b,r.a,r.b)<CLEAR-EPS)parallel.push([lo,hi]);
  const det=cross(v,w);if(Math.abs(det)<EPS)continue;
  const delta=sub(r.a,a),t=cross(delta,w)/det,u=cross(delta,v)/det;
  if(t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS){const q=add(a,mul(v,Math.max(0,Math.min(1,t))));if(!crossings.some(p=>dist(p,q)<.075))crossings.push(q)}
 }
 // Union overlapping projected intervals before applying the threshold;
 // splitting an existing road into shorter records cannot evade clearance.
 let covered=0,end=-Infinity;for(const [lo,hi] of parallel.sort((a,b)=>a[0]-b[0])){covered+=Math.max(0,hi-Math.max(lo,end));end=Math.max(end,hi);if(covered>.22)return {ok:false,crossings:[]}}
 return {ok:true,crossings}
}
// Closely packed distinct crossings can create a broad paved slab even
// when the individual approach angles are legal. Merge shared junctions.
export function appendRibbonCrossings(known,points,a,before){
 const additions=[];for(const p of points){if(known.some(q=>dist(q.point,p)<.075)||additions.some(q=>dist(q.point,p)<.075))continue;const item={point:p,at:before+dist(a,p)};
  if(known.some(q=>Math.abs(q.at-item.at)<1.18&&dist(q.point,p)<1.18)||additions.some(q=>Math.abs(q.at-item.at)<1.18&&dist(q.point,p)<1.18))return false;additions.push(item)
 }
 known.push(...additions);return true
}
