// Authoring-only checked ribbon clearance. Existing v3 worlds, ordinary
// validation and render union are untouched. Geometry is subdivision
// independent along the tested span; true crossing/join nodes stay legal.
import {sub,dot,cross,norm,dist,segmentDistance,add,mul,closest} from './continuous-space.js?v=0.17.32';
const WIDTH=1.04,CLEAR=WIDTH+.20,JUNCTION_SPACE=1.46,RAY_JOIN=.075,EPS=1e-7;
const fail=()=>({ok:false,crossings:[]});
function intersection(a,b,c,d){const v=sub(b,a),w=sub(d,c),det=cross(v,w);if(Math.abs(det)<EPS)return null;const delta=sub(c,a),t=cross(delta,w)/det,u=cross(delta,v)/det;return t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS?{p:add(a,mul(v,Math.max(0,Math.min(1,t)))),t,u}:null}
function raysAt(point,roads){const rays=[];for(const r of roads){if(r.autoFor||closest(point,r.a,r.b).distance>RAY_JOIN)continue;for(const end of [r.a,r.b]){const v=sub(end,point),l=norm(v);if(l<=RAY_JOIN)continue;const u=mul(v,1/l);if(!rays.some(q=>dot(q,u)>.98))rays.push(u)}}return rays}
function jointRoom(a,b,point,nearby){
 const present=raysAt(point,nearby),wanted=raysAt(point,[{a,b}]);
 // New acute rays make a wedge of paving instead of a legible junction.
 // Continuations and ordinary orthogonal/oblique three- and four-way joins remain possible.
 if(present.length+wanted.length>4||wanted.some(q=>present.some(v=>dot(v,q)>.866)))return false;
 // A junction very close to an existing T / crossing makes a dense strip.
 // Examine only roads incident on the proposed junction, then local roads.
 const incident=nearby.filter(r=>!r.autoFor&&closest(point,r.a,r.b).distance<RAY_JOIN);
 for(const x of incident)for(const y of nearby){if(x===y||y.autoFor)continue;const hit=intersection(x.a,x.b,y.a,y.b);if(!hit)continue;const d=dist(point,hit.p);if(d<=RAY_JOIN||d>=JUNCTION_SPACE)continue;
  const middle=(t,r)=>Math.min(t,1-t)*dist(r.a,r.b)>RAY_JOIN;
  if(middle(hit.t,x)||middle(hit.u,y)||raysAt(hit.p,nearby).length>=3)return false;
 }return true
}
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
 for(const point of crossings)if(!jointRoom(a,b,point,nearby))return fail();
 return {ok:true,crossings}
}
// Closely packed distinct crossings can create a broad paved slab even
// when the individual approach angles are legal. Merge shared junctions.
export function appendRibbonCrossings(known,points,a,before){
 const additions=[];for(const p of points){if(known.some(q=>dist(q.point,p)<.075)||additions.some(q=>dist(q.point,p)<.075))continue;const item={point:p,at:before+dist(a,p)};
  if(known.some(q=>Math.abs(q.at-item.at)<JUNCTION_SPACE&&dist(q.point,p)<JUNCTION_SPACE)||additions.some(q=>Math.abs(q.at-item.at)<JUNCTION_SPACE&&dist(q.point,p)<JUNCTION_SPACE))return false;additions.push(item)
 }
 known.push(...additions);return true
}
