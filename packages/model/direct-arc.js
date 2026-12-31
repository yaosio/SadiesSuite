// A continuous circular-strip deformation of the shared checked local
// building. F is one-to-one wherever 1+k*z>0 and the angular span < 2π.
// The vertical axis is unchanged; shared faces and floors use the same F.
const EPS=1e-8,CELL=2.5;
export const BEND_LIMIT=.18;
export const bendOf=p=>p.bend??0;
export function arcPoint(k,x,z){
 if(Math.abs(k)<EPS)return [x,z];
 const t=k*x;
 // Stable near zero: (cos(t)-1)/k = -2 sin(t/2)^2/k.
 return [Math.sin(t)/k+z*Math.sin(t),-2*Math.sin(t/2)**2/k+z*Math.cos(t)]
}
export function arcInverse(k,x,z){
 if(Math.abs(k)<EPS)return [x,z];
 const a=k*x,b=1+k*z,r=Math.hypot(a,b);
 return [Math.atan2(a,b)/k,(r-1)/k]
}
export function arcSafe(cells,k){
 if(!Number.isFinite(k)||Math.abs(k)>BEND_LIMIT+EPS||!Array.isArray(cells)||!cells.length||!cells.every(c=>Array.isArray(c)&&c.length===2&&c.every(Number.isFinite)))return false;
 const xs=cells.map(c=>c[0]*CELL),zs=cells.map(c=>c[1]*CELL),xmin=Math.min(...xs)-1.5,xmax=Math.max(...xs)+1.5,zmin=Math.min(...zs)-1.72,zmax=Math.max(...zs)+1.72;
 return Math.abs(k)*(xmax-xmin)<=1.92+EPS&&Math.max(Math.abs(k*xmin),Math.abs(k*xmax))<Math.PI-.05&&Math.min(1+k*zmin,1+k*zmax)>=.36-EPS;
}
export function maxBend(cells,sign){
 let lo=0,hi=BEND_LIMIT;for(let i=0;i<36;i++){const mid=(lo+hi)/2;if(arcSafe(cells,sign*mid))lo=mid;else hi=mid}return lo
}
// Exact extrema of curved rectangle in a tangent-aligned coordinate frame.
// x/z endpoints and the quarter-circle extrema suffice since F is affine
// in z and each projection is a sinusoid of k*x.
export function arcBounds(k,xmin,xmax,zmin,zmax,theta=0){
 const xs=[xmin,xmax];
 if(Math.abs(k)>=EPS){
  const lo=Math.min(k*xmin,k*xmax),hi=Math.max(k*xmin,k*xmax);
  for(let n=Math.ceil((lo-theta)/(Math.PI/2));n<=Math.floor((hi-theta)/(Math.PI/2));n++){const x=(theta+n*Math.PI/2)/k;if(x>=xmin-EPS&&x<=xmax+EPS)xs.push(x)}
 }
 const c=Math.cos(theta),s=Math.sin(theta),values=xs.flatMap(x=>[zmin,zmax].map(z=>{const [a,b]=arcPoint(k,x,z);return [a*c-b*s,a*s+b*c]}));
 return [Math.min(...values.map(v=>v[0])),Math.max(...values.map(v=>v[0])),Math.min(...values.map(v=>v[1])),Math.max(...values.map(v=>v[1]))]
}
