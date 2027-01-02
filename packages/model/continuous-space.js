// Shared continuous geometry for the growth and direct-building models.
// The spatial hash is only a query accelerator; exact predicates decide.
export const EPS=1e-6;
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),unit=a=>mul(a,1/norm(a)),near=(a,b)=>dist(a,b)<EPS;
export const round=n=>Math.round(n*1e6)/1e6,q=p=>p.map(round),freezePoint=p=>Object.freeze([...p]);
export function closest(p,a,b){const d=sub(b,a),l=dot(d,d),t=l?clamp(dot(sub(p,a),d)/l,0,1):0,point=add(a,mul(d,t));return {t,point,distance:dist(p,point)}}
// Same scalar operation order as closest()/segmentDistance(), without
// allocating vectors and closest-point objects for distance-only queries.
function pointSegmentDistance(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?clamp(((px-ax)*dx+(pz-az)*dz)/l,0,1):0;
 return Math.hypot(px-(ax+dx*t),pz-(az+dz*t))
}
function segmentDistanceXY(ax,az,bx,bz,cx,cz,dx,dz){
 const abx=bx-ax,abz=bz-az,cdx=dx-cx,cdz=dz-cz,den=abx*cdz-abz*cdx;
 if(Math.abs(den)>EPS){const qx=cx-ax,qz=cz-az,t=(qx*cdz-qz*cdx)/den,u=(qx*abz-qz*abx)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}
 return Math.min(pointSegmentDistance(ax,az,cx,cz,dx,dz),pointSegmentDistance(bx,bz,cx,cz,dx,dz),pointSegmentDistance(cx,cz,ax,az,bx,bz),pointSegmentDistance(dx,dz,ax,az,bx,bz));
}
export function segmentDistance(a,b,c,d){return segmentDistanceXY(a[0],a[1],b[0],b[1],c[0],c[1],d[0],d[1])}
export function roadBox(r,pad=.58){return [Math.min(r.a[0],r.b[0])-pad,Math.max(r.a[0],r.b[0])+pad,Math.min(r.a[1],r.b[1])-pad,Math.max(r.a[1],r.b[1])+pad]}
export const pad=(b,v)=>[b[0]-v,b[1]+v,b[2]-v,b[3]+v];
const boxesMeet=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
export function spatial(step=5){
 // Numeric two-level bins avoid allocating a coordinate string for every
 // probe. A private per-index query serial replaces a temporary Set:
 // queries are synchronous and never invoke code supplied by the caller.
 // Preserve the original x-major/z-minor traversal and bin insertion order.
 const bins=new Map();let serial=0;
 const visit=(box,fn)=>{const x0=Math.floor(box[0]/step),x1=Math.floor(box[1]/step),z0=Math.floor(box[2]/step),z1=Math.floor(box[3]/step);for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)fn(x,z)};
 return {
  add(value,box){const item={value,box,seen:0};visit(box,(x,z)=>{let col=bins.get(x);if(!col)bins.set(x,col=new Map());let bin=col.get(z);if(!bin)col.set(z,bin=[]);bin.push(item)});return item},
  remove(item){visit(item.box,(x,z)=>{const col=bins.get(x),bin=col?.get(z);if(!bin)return;const i=bin.indexOf(item);if(i>=0)bin.splice(i,1);if(!bin.length){col.delete(z);if(!col.size)bins.delete(x)}})},
  query(box){const id=++serial,out=[],x0=Math.floor(box[0]/step),x1=Math.floor(box[1]/step),z0=Math.floor(box[2]/step),z1=Math.floor(box[3]/step);for(let x=x0;x<=x1;x++){const col=bins.get(x);if(!col)continue;for(let z=z0;z<=z1;z++){const bin=col.get(z);if(!bin)continue;for(const a of bin)if(a.seen!==id){a.seen=id;if(boxesMeet(a.box,box))out.push(a.value)}}}return out}
 };
}
export function rect(center,right,front,half){
 const corners=[];for(const i of [-1,1])for(const j of [-1,1])corners.push(add(center,add(mul(right,i*half[0]),mul(front,j*half[1]))));
 return {center,right,front,half,corners,box:[Math.min(...corners.map(v=>v[0])),Math.max(...corners.map(v=>v[0])),Math.min(...corners.map(v=>v[1])),Math.max(...corners.map(v=>v[1]))]};
}
function orderedRect(t){return t.polygon?t.corners:[t.corners[0],t.corners[2],t.corners[3],t.corners[1]]}
export function rectOverlap(a,b,margin=.09){
 if(a.polygon||b.polygon){
  const A=orderedRect(a),B=orderedRect(b),pad=margin+(a.padding??0)+(b.padding??0);
  for(const q of [A,B])for(let i=0;i<q.length;i++){const e=sub(q[(i+1)%q.length],q[i]),n=norm(e);if(n<EPS)continue;const axis=[-e[1]/n,e[0]/n],pa=A.map(v=>dot(v,axis)),pb=B.map(v=>dot(v,axis));if(Math.max(...pa)+pad<=Math.min(...pb)+EPS||Math.max(...pb)+pad<=Math.min(...pa)+EPS)return false}return true
 }
 const d=sub(b.center,a.center);
 for(const axis of [a.right,a.front,b.right,b.front]){
  const extent=t=>Math.abs(dot(axis,t.right))*t.half[0]+Math.abs(dot(axis,t.front))*t.half[1];
  if(Math.abs(dot(axis,d))>=extent(a)+extent(b)+margin-EPS)return false;
 }
 return true;
}
export function roadRectDistance(r,t){
 if(t.polygon){const q=t.corners,inside=p=>q.every((v,i)=>cross(sub(q[(i+1)%q.length],v),sub(p,v))>=-EPS);if(inside(r.a)||inside(r.b))return 0;return Math.min(...q.map((p,i)=>segmentDistance(r.a,r.b,p,q[(i+1)%q.length])))}
 const ax=r.a[0]-t.center[0],az=r.a[1]-t.center[1],bx=r.b[0]-t.center[0],bz=r.b[1]-t.center[1],
  a0=ax*t.right[0]+az*t.right[1],a1=ax*t.front[0]+az*t.front[1],b0=bx*t.right[0]+bz*t.right[1],b1=bx*t.front[0]+bz*t.front[1],[x,z]=t.half;
 if(Math.abs(a0)<=x&&Math.abs(a1)<=z||Math.abs(b0)<=x&&Math.abs(b1)<=z)return 0;
 return Math.min(segmentDistanceXY(a0,a1,b0,b1,-x,-z,x,-z),segmentDistanceXY(a0,a1,b0,b1,x,-z,x,z),segmentDistanceXY(a0,a1,b0,b1,x,z,-x,z),segmentDistanceXY(a0,a1,b0,b1,-x,z,-x,-z));
}
