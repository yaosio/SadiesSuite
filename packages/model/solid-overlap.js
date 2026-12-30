// Solid intersection of the actual canonical convex primitives.
// Broad phase is handled by the caller. GJK is the fast common case;
// ambiguous/degenerate simplices fall back to the complete polyhedral SAT.
import {SHAPE_HULLS} from './shape-hulls.js?v=0.8.2';

export const CONTACT_EPS=2e-6;
const keyFor=piece=>piece.shape==='block'||piece.shape==='slab'?'block'+(piece.joinMask||''):piece.shape;
const vertices=Object.fromEntries(Object.entries(SHAPE_HULLS).map(([key,h])=>[key,new Float64Array(h.vertices.flat())]));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm2=a=>dot(a,a);
function descriptor(piece,axes,shrink){
 // Uniform contraction is a true subset for every convex shape, including
 // asymmetric wedges. Max displacement is at most CONTACT_EPS, rather than
 // an amount proportional to the entire world or to the smallest dimension.
 const factor=shrink?1-CONTACT_EPS/Math.max(...piece.size):1;
 return {shape:keyFor(piece),position:piece.position,axes,size:piece.size.map(v=>v*factor),verts:vertices[keyFor(piece)]};
}
function supportRelative(p,d){
 const [x,y,z]=p.axes.map((a,i)=>dot(a,d)*p.size[i]);
 const v=p.verts;let best=-Infinity,index=0;
 for(let i=0;i<v.length;i+=3){
  const score=v[i]*x+v[i+1]*y+v[i+2]*z;
  if(score>best){best=score;index=i}
 }
 const a=v[index]*p.size[0],b=v[index+1]*p.size[1],c=v[index+2]*p.size[2];
 return [p.axes[0][0]*a+p.axes[1][0]*b+p.axes[2][0]*c,
  p.axes[0][1]*a+p.axes[1][1]*b+p.axes[2][1]*c,
  p.axes[0][2]*a+p.axes[1][2]*b+p.axes[2][2]*c];
}
function minkowski(a,b,offset,d){
 const u=supportRelative(a,d),v=supportRelative(b,[-d[0],-d[1],-d[2]]);
 return [offset[0]+u[0]-v[0],offset[1]+u[1]-v[1],offset[2]+u[2]-v[2]];
}
// Closest point on a simplex by examining its nonempty affine faces.
// At most four points: this also handles line/triangle degeneracies
// cleanly without orientation-dependent branch diagrams.
function closestSimplex(points){
 let best=null;
 const n=points.length;
 for(let mask=1;mask<(1<<n);mask++){
  const simplex=[];for(let i=0;i<n;i++)if(mask&(1<<i))simplex.push(points[i]);
  const a=simplex[0],k=simplex.length;let weights;
  if(k===1)weights=[1];
  else if(k===2){
   const u=sub(simplex[1],a),uu=norm2(u);
   if(uu<1e-28)continue;
   const t=-dot(a,u)/uu;weights=[1-t,t];
  }else if(k===3){
   const u=sub(simplex[1],a),v=sub(simplex[2],a),uu=norm2(u),vv=norm2(v),uv=dot(u,v);
   const det=uu*vv-uv*uv;
   if(det<=1e-24*uu*vv)continue;
   const au=-dot(a,u),av=-dot(a,v),s=(au*vv-av*uv)/det,t=(av*uu-au*uv)/det;
   weights=[1-s-t,s,t];
  }else{
   const u=sub(simplex[1],a),v=sub(simplex[2],a),w=sub(simplex[3],a),vw=cross(v,w);
   const det=dot(u,vw),scale=Math.sqrt(norm2(u)*norm2(v)*norm2(w));
   if(!scale||Math.abs(det)<=1e-12*scale)continue;
   const rhs=[-a[0],-a[1],-a[2]];
   const s=dot(rhs,vw)/det,t=dot(u,cross(rhs,w))/det,r=dot(u,cross(v,rhs))/det;
   weights=[1-s-t-r,s,t,r];
  }
  if(!weights.every(x=>Number.isFinite(x)&&x>=-1e-11))continue;
  const p=[0,0,0];
  for(let i=0;i<k;i++)for(let j=0;j<3;j++)p[j]+=weights[i]*simplex[i][j];
  const distance=norm2(p);
  if(!best||distance<best.distance-1e-25)best={p,simplex,distance};
 }
 return best;
}
function gjk(a,b){
 const offset=sub(a.position,b.position);
 let d=norm2(offset)>1e-20?[-offset[0],-offset[1],-offset[2]]:[1,0,0];
 let nearest=closestSimplex([minkowski(a,b,offset,d)]);
 for(let iteration=0;iteration<48;iteration++){
  if(!nearest)return null;
  // The shrunken hull contains the origin, so the visible originals
  // overlap with a nonzero margin. Near-degenerate contact goes to SAT.
  if(nearest.distance<1e-20)return true;
  const p=nearest.p;d=[-p[0],-p[1],-p[2]];
  const w=minkowski(a,b,offset,d),projection=dot(w,d);
  if(projection < -1e-12*Math.sqrt(nearest.distance))return false;
  const improvement=projection+nearest.distance;
  if(improvement<=1e-13*Math.max(1,nearest.distance)||
     nearest.simplex.some(q=>norm2(sub(w,q))<1e-22)||nearest.simplex.length>=4)return null;
  const next=closestSimplex([...nearest.simplex,w]);
  if(!next||next.distance>nearest.distance+1e-18)return null;
  nearest=next;
 }
 return null;
}

// Complete polyhedral SAT fallback. All candidate true edge directions are
// obtained from the support planes and vertices; extra coplanar diagonals
// are harmless (a separating projection is valid in any direction).
const edges=new Map();
function axisKey(v){
 const length=Math.sqrt(norm2(v));if(length<1e-10)return null;
 let n=v.map(x=>x/length);
 const first=n.find(x=>Math.abs(x)>1e-9);if(first<0)n=n.map(x=>-x);
 return {n,key:n.map(x=>Math.round(x*1e7)).join(',')};
}
function shapeEdges(shape){
 if(edges.has(shape))return edges.get(shape);
 const hull=SHAPE_HULLS[shape],unique=new Map();
 for(const [a,b,c,d] of hull.planes){
  const face=hull.vertices.filter(v=>Math.abs(a*v[0]+b*v[1]+c*v[2]-d)<2e-6);
  for(let i=0;i<face.length;i++)for(let j=i+1;j<face.length;j++){
   const axis=axisKey(sub(face[i],face[j]));
   if(axis&&!unique.has(axis.key))unique.set(axis.key,axis.n);
  }
 }
 const result=[...unique.values()];edges.set(shape,result);return result;
}
function transformLocal(p,v,inverseScale=false){
 const a=v[0]*(inverseScale?1/p.size[0]:p.size[0]),b=v[1]*(inverseScale?1/p.size[1]:p.size[1]),c=v[2]*(inverseScale?1/p.size[2]:p.size[2]);
 return [p.axes[0][0]*a+p.axes[1][0]*b+p.axes[2][0]*c,
  p.axes[0][1]*a+p.axes[1][1]*b+p.axes[2][1]*c,
  p.axes[0][2]*a+p.axes[1][2]*b+p.axes[2][2]*c];
}
function sat(a,b){
 const offset=sub(a.position,b.position),seen=new Set();
 function separating(v){
  const axis=axisKey(v);if(!axis||seen.has(axis.key))return false;
  seen.add(axis.key);
  const n=axis.n,negative=[-n[0],-n[1],-n[2]],relative=dot(offset,n);
  const maxA=relative+dot(supportRelative(a,n),n),minA=relative+dot(supportRelative(a,negative),n);
  const maxB=dot(supportRelative(b,n),n),minB=dot(supportRelative(b,negative),n);
  return Math.min(maxA,maxB)-Math.max(minA,minB)<=CONTACT_EPS;
 }
 for(const p of [a,b])for(const plane of SHAPE_HULLS[p.shape].planes)
  if(separating(transformLocal(p,plane,true)))return false;
 const ae=shapeEdges(a.shape).map(v=>transformLocal(a,v)),be=shapeEdges(b.shape).map(v=>transformLocal(b,v));
 for(const u of ae)for(const v of be)if(separating(cross(u,v)))return false;
 return true;
}

// Exposed for independent test comparison of the fast and full algorithms.
export function convexSolidOverlap(a,b,axesA,axesB,{reference=false}={}){
 const originalA=descriptor(a,axesA,false),originalB=descriptor(b,axesB,false);
 if(reference)return sat(originalA,originalB);
 const result=gjk(descriptor(a,axesA,true),descriptor(b,axesB,true));
 return result===null?sat(originalA,originalB):result;
}
