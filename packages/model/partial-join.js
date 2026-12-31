// Pure convex patch geometry for substantial partial flat contacts.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>Math.hypot(...v),eps=2e-7;
const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function hull2(points){
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const lower=[],upper=[];
 for(const p of sorted){while(lower.length>=2&&cross2(lower.at(-2),lower.at(-1),p)<=1e-10)lower.pop();lower.push(p)}
 for(const p of sorted.reverse()){while(upper.length>=2&&cross2(upper.at(-2),upper.at(-1),p)<=1e-10)upper.pop();upper.push(p)}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
export function intersect2(a,b){
 let out=a;
 for(let i=0;i<b.length;i++){
  const u=b[i],v=b[(i+1)%b.length],input=out;out=[];
  if(!input.length)break;
  let p=input.at(-1),dp=cross2(u,v,p);
  for(const q of input){
   const dq=cross2(u,v,q);
   if((dp>=-1e-9)!==(dq>=-1e-9)){
    const t=dp/(dp-dq);out.push(p.map((x,j)=>x+t*(q[j]-x)));
   }
   if(dq>=-1e-9)out.push(q);p=q;dp=dq;
  }
 }
 return out.length>=3?hull2(out):[];
}
function triangle(vertices,a,b,c,minArea=1e-10){
 const n=cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a])),len=norm(n);
 if(len<minArea)return null;
 let normal=n.map(x=>x/len),d=dot(normal,vertices[a]);
 // All normalized original hulls contain local origin in their interior.
 if(d<0){[b,c]=[c,b];normal=normal.map(x=>-x);d=-d}
 return {a,b,c,n:normal,d};
}
const initialFaces=new WeakMap();
function expandHull(base,patch,tolerance=eps,minArea=1e-10){
 const verts=base.vertices.slice();
 if(!initialFaces.has(base)){
  const faces=[];for(let k=0;k<base.triangles.length;k+=3){const t=triangle(verts,base.triangles[k],base.triangles[k+1],base.triangles[k+2]);if(t)faces.push(t)}
  initialFaces.set(base,faces);
 }
 let faces=initialFaces.get(base).slice();
 for(const point of patch){
  const visible=faces.filter(t=>dot(t.n,point)-t.d>tolerance);
  if(!visible.length)continue;
  const horizon=new Map();
  for(const t of visible)for(const [a,b] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
   const key=a+','+b,reverse=b+','+a;
   if(horizon.has(reverse))horizon.delete(reverse);else horizon.set(key,[a,b]);
  }
  const discard=new Set(visible);faces=faces.filter(t=>!discard.has(t));
  const idx=verts.length;verts.push(point);
  for(const [a,b] of horizon.values()){const t=triangle(verts,a,b,idx,minArea);if(t){t.added=true;faces.push(t)}}
 }
 // Remove orphaned vertices and duplicate coplanar support planes.
 const used=[...new Set(faces.flatMap(t=>[t.a,t.b,t.c]))],index=new Map(used.map((n,i)=>[n,i]));
 const planes=new Map(),newPlanes=[];for(const t of faces){const p=[...t.n,t.d];planes.set(p.map(x=>Math.round(x*1e7)).join(','),p);if(t.added)newPlanes.push(p)}
 return {vertices:used.map(i=>verts[i]),triangles:faces.flatMap(t=>[index.get(t.a),index.get(t.b),index.get(t.c)]),planes:[...planes.values()],newPlanes};
}


// Bounded memoization by normalized geometry, independent of world pose.
// Repeated grid layouts and rigid group transforms reuse the same hull.
const hullCache=new Map(),maxVertices=250000;let cachedVertices=0;
export function dynamicJoinHull(base,points,joinMask,baseMask=0,shape='block',joinPlanes=[]){
 const unique=new Map();
 for(const point of points){
  if(point.some(x=>!Number.isFinite(x)||Math.abs(x)>.500001))return null;
  const p=point.map(x=>Math.fround(Math.max(-.5,Math.min(.5,Math.round(x*1e7)/1e7))));
  unique.set(p.join(','),p);
 }
 const patch=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
 const planes=joinPlanes.map(p=>p.map(x=>Math.round(x*1e7)/1e7)).sort((a,b)=>a.join(',').localeCompare(b.join(',')));
 const key=shape+'/'+baseMask+'/'+joinMask+'/'+planes.map(p=>p.join(',')).join(';')+'/'+patch.map(p=>p.join(',')).join(';');
 if(hullCache.has(key)){const value=hullCache.get(key);hullCache.delete(key);hullCache.set(key,value);return value}
 const h=expandHull(base,patch,shape==='sphere'?2e-9:eps,shape==='sphere'?1e-13:1e-10),edges=new Map();
 for(let i=0;i<h.triangles.length;i+=3){
  const [a,b,c]=h.triangles.slice(i,i+3);
  for(const [u,v] of [[a,b],[b,c],[c,a]]){const e=Math.min(u,v)+','+Math.max(u,v);edges.set(e,(edges.get(e)??0)+1)}
 }
 if(h.vertices.length-edges.size+h.triangles.length/3!==2||[...edges.values()].some(n=>n!==2))return null;
 // A valid convex boundary must support every original and added vertex.
 // This is also an independent guard against numerical horizon degeneracy.
 // Old canonical planes already support all source vertices. Only
 // new horizon planes need rechecking against the original geometry.
 for(const v of base.vertices)for(const p of h.newPlanes)
  if(p[0]*v[0]+p[1]*v[1]+p[2]*v[2]>p[3]+1e-6)return null;
 for(const v of patch)for(const p of h.planes)
  if(p[0]*v[0]+p[1]*v[1]+p[2]*v[2]>p[3]+1e-6)return null;
 const frozen=Object.freeze({vertices:Object.freeze(h.vertices.map(v=>Object.freeze([...v]))),triangles:Object.freeze(h.triangles),planes:Object.freeze(h.planes.map(Object.freeze)),joinMask,joinPlanes:Object.freeze(planes.map(Object.freeze)),key});
 hullCache.set(key,frozen);cachedVertices+=frozen.vertices.length;
 while(cachedVertices>maxVertices&&hullCache.size>1){const k=hullCache.keys().next().value;cachedVertices-=hullCache.get(k).vertices.length;hullCache.delete(k)}
 return frozen;
}
