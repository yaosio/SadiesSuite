// Local clay deformation over a sparse, bounded grid of displacement
// controls. Smoothstep interpolation is C1 across shared room seams.
// Each neighbor displacement difference is <= .36 CELL. Therefore the
// two Jacobian columns have length <= .54 and ||D displacement|| < .764.
// Identity + displacement is globally injective and has a unique
// contraction inverse. All geometry uses this same mapping.
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.28';
const CELL=DIRECT_LIMITS.room,MAX=DIRECT_LIMITS.localCell+3,MIN=-MAX,MAX_NODES=DIRECT_LIMITS.maxFlexNodes,MAX_DIFF=.36*CELL,EPS=1e-8;
const gridIndex=(field,x,z)=>((z-field.minZ+1)*field.width+x-field.minX+1)*2;
const key=(x,z)=>x+','+z;
const round=n=>Math.round(n*10000)/10000;
const fields=new WeakMap();
export function validFlex(nodes){
 if(nodes===undefined)return true;
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>MAX_NODES)return false;
 const by=new Map();
 for(const n of nodes){
  if(!Array.isArray(n)||n.length!==4||!n.slice(0,2).every(v=>Number.isInteger(v)&&v>=MIN&&v<=MAX)||!n.slice(2).every(Number.isFinite)||by.has(key(n[0],n[1])))return false;
  by.set(key(n[0],n[1]),n)
 }
 for(const [x,z,dx,dz] of nodes)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const n=by.get(key(x+a,z+b));if(Math.hypot(dx-(n?.[2]??0),dz-(n?.[3]??0))>MAX_DIFF+EPS)return false
 }
 return true
}
export function flexField(nodes){
 if(!nodes?.length)return null;if(fields.has(nodes))return fields.get(nodes);
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const [x,z] of nodes){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)}
 // Only allocate the actual sparse control rectangle plus one zero
 // border. A tiny house does not pay for the whole allowable world.
 const width=maxX-minX+3,height=maxZ-minZ+3,data=new Float64Array(width*height*2),field={data,minX,maxX,minZ,maxZ,width,height,xmin:(minX-1.5)*CELL,xmax:(maxX+.5)*CELL,zmin:(minZ-1.5)*CELL,zmax:(maxZ+.5)*CELL};
 for(const [x,z,a,b] of nodes){const i=gridIndex(field,x,z);data[i]=a;data[i+1]=b}fields.set(nodes,field);return field
}
// Output mapped point and the full 2x2 Jacobian in reusable storage.
export function flexSample(field,x,z,out){
 out[0]=x;out[1]=z;out[2]=1;out[3]=0;out[4]=0;out[5]=1;
 if(!field||x<=field.xmin||x>=field.xmax||z<=field.zmin||z>=field.zmax)return out;
 const u=x/CELL+.5,v=z/CELL+.5,i=Math.floor(u),j=Math.floor(v),tx=u-i,tz=v-j,s=tx*tx*(3-2*tx),t=tz*tz*(3-2*tz),ds=6*tx*(1-tx)/CELL,dt=6*tz*(1-tz)/CELL,a=gridIndex(field,i,j),b=a+2,c=a+field.width*2,d=c+2,q=field.data;
 for(let k=0;k<2;k++){
  const p=q[a+k],r=q[b+k],m=q[c+k],n=q[d+k],bottom=p+(r-p)*s,top=m+(n-m)*s;
  out[k]+=bottom+(top-bottom)*t;
  out[2+k*2]+=ds*((r-p)*(1-t)+(n-m)*t);
  out[3+k*2]+=dt*(top-bottom)
 }return out
}
export function flexPoint(nodes,x,z){if(!nodes?.length)return [x,z];const f=flexSample(flexField(nodes),x,z,new Float64Array(6));return [f[0],f[1]]}
export function flexInverse(nodes,x,z){if(!nodes?.length)return [x,z];const field=flexField(nodes),out=new Float64Array(6);let a=x,b=z;
 for(let i=0;i<80;i++){flexSample(field,a,b,out);const c=x-(out[0]-a),d=z-(out[1]-b);if(Math.hypot(c-a,d-b)<1e-9)return [c,d];a=c;b=d}return [a,b]
}
// On each grid tile, either mapped coordinate is monotone along its
// own axis (positive diagonal Jacobian); at a fixed own-axis value the
// other axis is a smoothstep interpolation of two endpoints. Corners
// therefore contain each coordinate extremum exactly.
export function flexBounds(nodes,xmin,xmax,zmin,zmax){
 const f=flexField(nodes);if(!f||xmax<=f.xmin||xmin>=f.xmax||zmax<=f.zmin||zmin>=f.zmax)return [xmin,xmax,zmin,zmax];
 const coords=(a,b)=>{const values=[a,b];for(let i=Math.ceil(a/CELL+.5);i<=Math.floor(b/CELL+.5);i++)values.push((i-.5)*CELL);return values};
 let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;const out=new Float64Array(6);
 for(const x of coords(xmin,xmax))for(const z of coords(zmin,zmax)){flexSample(f,x,z,out);a=Math.min(a,out[0]);b=Math.max(b,out[0]);c=Math.min(c,out[1]);d=Math.max(d,out[1])}
 return [a,b,c,d]
}
export function flexAffects(nodes,xmin,xmax,zmin,zmax){const f=flexField(nodes);if(!f||xmax<=f.xmin||xmin>=f.xmax||zmax<=f.zmin||zmin>=f.zmax)return false;for(let j=Math.max(f.minZ,Math.floor(zmin/CELL+.5));j<=Math.min(f.maxZ,Math.ceil(zmax/CELL+.5));j++)for(let i=Math.max(f.minX,Math.floor(xmin/CELL+.5));i<=Math.min(f.maxX,Math.ceil(xmax/CELL+.5));i++){const k=gridIndex(f,i,j);if(f.data[k]||f.data[k+1])return true}return false}
// Local grip adds a compact radial displacement field relative to the
// immutable start of the gesture. The caller backs off rejected
// proposals and runs the ordinary collision/entrance/shape checks.
export function pullFlex(nodes,grip,delta,radius=5.5,fraction=1,fixedPoints=[],divider=null){
 const by=new Map((nodes??[]).map(n=>[key(n[0],n[1]),[...n]])),[gx,gz]=grip,[dx,dz]=delta,pinned=new Set();for(const [x,z] of fixedPoints){const i=Math.floor(x/CELL+.5),j=Math.floor(z/CELL+.5);for(const a of [0,1])for(const b of [0,1])pinned.add(key(i+a,j+b))}
 for(let j=Math.max(MIN,Math.ceil((gz-radius)/CELL+.5));j<=Math.min(MAX,Math.floor((gz+radius)/CELL+.5));j++)for(let i=Math.max(MIN,Math.ceil((gx-radius)/CELL+.5));i<=Math.min(MAX,Math.floor((gx+radius)/CELL+.5));i++){
  if(pinned.has(key(i,j)))continue;if(divider){const [dx,dz]=divider.direction,[px,pz]=divider.point,centerX=(i-.5)*CELL,centerZ=(j-.5)*CELL;if((centerX-px)*dx+(centerZ-pz)*dz<CELL*(Math.abs(dx)+Math.abs(dz)))continue;}const t=Math.max(0,1-Math.hypot((i-.5)*CELL-gx,(j-.5)*CELL-gz)/radius),w=t*t*(3-2*t);if(w<=0)continue;
  const k=key(i,j),old=by.get(k)??[i,j,0,0];old[2]=round(old[2]+dx*w*fraction);old[3]=round(old[3]+dz*w*fraction);if(Math.hypot(old[2],old[3])<.0001)by.delete(k);else by.set(k,old)
 }
 const next=[...by.values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);return next.length?next:undefined
}
