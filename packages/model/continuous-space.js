// Shared continuous geometry for the growth and direct-building models.
// The spatial hash is only a query accelerator; exact predicates decide.
export const EPS=1e-6;
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),unit=a=>mul(a,1/norm(a)),near=(a,b)=>dist(a,b)<EPS;
export const round=n=>Math.round(n*1e6)/1e6,q=p=>p.map(round),freezePoint=p=>Object.freeze([...p]);
export function closest(p,a,b){const d=sub(b,a),l=dot(d,d),t=l?clamp(dot(sub(p,a),d)/l,0,1):0,point=add(a,mul(d,t));return {t,point,distance:dist(p,point)}}
export function segmentDistance(a,b,c,d){
 const ab=sub(b,a),cd=sub(d,c),den=cross(ab,cd);
 if(Math.abs(den)>EPS){const t=cross(sub(c,a),cd)/den,u=cross(sub(c,a),ab)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}
 return Math.min(closest(a,c,d).distance,closest(b,c,d).distance,closest(c,a,b).distance,closest(d,a,b).distance);
}
export function roadBox(r,pad=.58){return [Math.min(r.a[0],r.b[0])-pad,Math.max(r.a[0],r.b[0])+pad,Math.min(r.a[1],r.b[1])-pad,Math.max(r.a[1],r.b[1])+pad]}
export const pad=(b,v)=>[b[0]-v,b[1]+v,b[2]-v,b[3]+v];
const boxesMeet=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
export function spatial(step=5){
 const bins=new Map(),key=(x,z)=>x+':'+z;
 function visit(box,fn){for(let x=Math.floor(box[0]/step);x<=Math.floor(box[1]/step);x++)for(let z=Math.floor(box[2]/step);z<=Math.floor(box[3]/step);z++)fn(key(x,z))}
 return {add(value,box){const item={value,box};visit(box,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item)});return item},remove(item){visit(item.box,k=>{const bin=bins.get(k);if(!bin)return;const i=bin.indexOf(item);if(i>=0)bin.splice(i,1);if(!bin.length)bins.delete(k)})},query(box){const visited=new Set(),out=[];visit(box,k=>{for(const a of bins.get(k)??[])if(!visited.has(a)){visited.add(a);if(boxesMeet(a.box,box))out.push(a.value)}});return out}};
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
 const local=p=>{const u=sub(p,t.center);return [dot(u,t.right),dot(u,t.front)]};
 const a=local(r.a),b=local(r.b),[x,z]=t.half,corners=[[-x,-z],[x,-z],[x,z],[-x,z]];
 if([a,b].some(p=>Math.abs(p[0])<=x&&Math.abs(p[1])<=z))return 0;
 return Math.min(...corners.map((p,i)=>segmentDistance(a,b,p,corners[(i+1)%4])));
}
