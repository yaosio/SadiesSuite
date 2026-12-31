// Exact support-plane feature intersection for bounded curved collars.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const length=Math.hypot(...v);return length>1e-10?v.map(x=>x/length):null};
const EPS=2e-6,TANGENT_EPS=5e-6;
const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function featureHull(points){
 const unique=new Map(points.map(p=>[p.map(v=>Math.round(v*1e8)).join(','),p]));
 const sorted=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(sorted.length<3)return sorted;
 const lower=[],upper=[];
 for(const p of sorted){while(lower.length>=2&&cross2(lower.at(-2),lower.at(-1),p)<=1e-10)lower.pop();lower.push(p)}
 for(const p of sorted.reverse()){while(upper.length>=2&&cross2(upper.at(-2),upper.at(-1),p)<=1e-10)upper.pop();upper.push(p)}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
function inSegment(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<=TANGENT_EPS;
}
function inFeature(p,poly){
 if(poly.length===1)return Math.hypot(p[0]-poly[0][0],p[1]-poly[0][1])<=TANGENT_EPS;
 if(poly.length===2)return inSegment(p,...poly);
 return poly.length>=3&&poly.every((a,i)=>{const b=poly[(i+1)%poly.length];return cross2(a,b,p)>=-TANGENT_EPS*Math.hypot(b[0]-a[0],b[1]-a[1])});
}
function segments(poly){return poly.length<2?[]:poly.length===2?[[poly[0],poly[1]]]:poly.map((p,i)=>[p,poly[(i+1)%poly.length]])}
function intersection(a,b){
 const points=[...a.filter(p=>inFeature(p,b)),...b.filter(p=>inFeature(p,a))];
 for(const [p,q] of segments(a))for(const [r,s] of segments(b)){
  const u=[q[0]-p[0],q[1]-p[1]],v=[s[0]-r[0],s[1]-r[1]],w=[r[0]-p[0],r[1]-p[1]],det=u[0]*v[1]-u[1]*v[0];
  if(Math.abs(det)<1e-14)continue;
  const t=(w[0]*v[1]-w[1]*v[0])/det,k=(w[0]*u[1]-w[1]*u[0])/det;
  if(t>=-1e-7&&t<=1+1e-7&&k>=-1e-7&&k<=1+1e-7)points.push([p[0]+u[0]*t,p[1]+u[1]*t]);
 }
 if(!points.length)return null;
 return points.reduce((sum,p)=>[sum[0]+p[0]/points.length,sum[1]+p[1]/points.length],[0,0]);
}
export function contactPlane(A,B,extra=[]){
 const delta=sub(B.position,A.position),seen=new Set();
 function test(axis){
  let n=unit(axis);if(!n)return null;if(dot(n,delta)<0)n=n.map(v=>-v);
  const key=n.map(v=>Math.round(v*1e7)).join(',');if(seen.has(key))return null;seen.add(key);
  let maxA=-Infinity,minB=Infinity;
  for(const p of A.vertices)maxA=Math.max(maxA,dot(p,n));
  for(const p of B.vertices)minB=Math.min(minB,dot(p,n));
  const gap=minB-maxA;if(Math.abs(gap)>EPS)return null;
  const seed=[0,1,2].map(i=>i===n.map(Math.abs).indexOf(Math.min(...n.map(Math.abs)))?1:0),u=unit(cross(n,seed)),v=cross(n,u);
  const project=p=>[dot(sub(p,A.position),u),dot(sub(p,A.position),v)];
  const fa=featureHull(A.vertices.filter(p=>maxA-dot(p,n)<=EPS).map(project)),fb=featureHull(B.vertices.filter(p=>dot(p,n)-minB<=EPS).map(project));
  const p=intersection(fa,fb);if(!p)return null;
  const plane=(maxA+minB)/2,offset=plane-dot(A.position,n);
  const center=A.position.map((x,i)=>x+n[i]*offset+u[i]*p[0]+v[i]*p[1]);
  return {normal:n,u,v,center,gap};
 }
 for(const axis of [...extra,[1,0,0],[0,1,0],[0,0,1],delta,...A.normals,...B.normals]){const hit=test(axis);if(hit)return hit}
 return null;
}
export function collar(A,B,contact,scaleFactor=.20){
 const {normal,u,v,center}=contact,scale=Math.min(...A.size,...B.size);
 let radius=scaleFactor*scale;
 for(let k=0;k<3;k++){
  const tangent=Math.hypot(u[k],v[k]);if(tangent<1e-10)continue;
  const margin=Math.min(center[k]-A.position[k]+A.half[k],A.position[k]+A.half[k]-center[k],center[k]-B.position[k]+B.half[k],B.position[k]+B.half[k]-center[k]);
  radius=Math.min(radius,(margin-2e-7)/tangent);
 }
 if(radius<.06*scale)return null;
 const points=Array.from({length:16},(_,i)=>center.map((x,k)=>x+radius*(u[k]*Math.cos(i*Math.PI/8)+v[k]*Math.sin(i*Math.PI/8))));
 return {points,radius,normal,center};
}
