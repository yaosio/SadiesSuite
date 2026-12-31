import * as THREE from '../../vendor/three.module.min.js';
import {arcPoint} from '../model/index.js?v=0.13.0';
const STEP=.25,EPS=1e-7;
function lerp(a,b,t){return a.map((x,i)=>x+(b[i]-x)*t)}
function mix(a,b,t){return {p:lerp(a.p,b.p,t),n:lerp(a.n,b.n,t),uv:lerp(a.uv,b.uv,t)}}
function clip(poly,x,side){
 const out=[];if(!poly.length)return out;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=(a.p[0]-x)*side,db=(b.p[0]-x)*side,inside=da>=-EPS,next=db>=-EPS;
  if(inside)out.push(a);
  if(inside!==next&&Math.abs(b.p[0]-a.p[0])>EPS){const v=mix(a,b,(x-a.p[0])/(b.p[0]-a.p[0]));v.p[0]=x;out.push(v)}
 }
 return out;
}
// Transform ordinary triangle geometry into the same continuous strip map
// used by the model. Split at global local-x bands before warping so shared
// wall/floor/roof edges meet on the same curved section boundaries.
const subdivisions=new WeakMap();
function sectionGeometry(source,matrix){
 let cached=subdivisions.get(source);if(!cached){cached=new Map();subdivisions.set(source,cached)}
 const key=matrix.elements.map(n=>Math.round(n*1e7)).join(',');if(cached.has(key)){const old=cached.get(key);cached.delete(key);cached.set(key,old);return old}
 const g=source.index?source.toNonIndexed():source.clone();g.applyMatrix4(matrix);
 const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),uv=g.getAttribute('uv'),points=[],normals=[],tex=[];
 const v=i=>({p:[pos.getX(i),pos.getY(i),pos.getZ(i)],n:norm?[norm.getX(i),norm.getY(i),norm.getZ(i)]:[0,1,0],uv:uv?[uv.getX(i),uv.getY(i)]:[0,0]});
 function add(v){points.push(...v.p);normals.push(...v.n);tex.push(...v.uv)}
 for(let i=0;i+2<pos.count;i+=3){
  const tri=[v(i),v(i+1),v(i+2)],min=Math.min(...tri.map(p=>p.p[0])),max=Math.max(...tri.map(p=>p.p[0]));
  const first=Math.floor(min/STEP),last=Math.max(first,Math.ceil(max/STEP)-1);
  for(let band=first;band<=last;band++){
   const poly=clip(clip(tri,band*STEP,1),(band+1)*STEP,-1);
   for(let j=1;j+1<poly.length;j++){const a=poly[0],b=poly[j],c=poly[j+1],u=b.p.map((x,i)=>x-a.p[i]),w=c.p.map((x,i)=>x-a.p[i]);if(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])<EPS)continue;add(a);add(b);add(c)}
  }
 }
 g.dispose();const result={points:new Float32Array(points),normals:new Float32Array(normals),tex:new Float32Array(tex)};cached.set(key,result);if(cached.size>64)cached.delete(cached.keys().next().value);return result;
}
export function bendGeometry(source,matrix,k){
 const section=sectionGeometry(source,matrix),points=new Float32Array(section.points.length),normals=new Float32Array(section.normals.length);
 for(let i=0;i<points.length;i+=3){
  const x=section.points[i],y=section.points[i+1],z=section.points[i+2],t=k*x,c=Math.cos(t),s=Math.sin(t),[a,b]=arcPoint(k,x,z),u=section.normals[i]/(1+k*z),nx=u*c+section.normals[i+2]*s,nz=-u*s+section.normals[i+2]*c,ny=section.normals[i+1],m=Math.hypot(nx,ny,nz)||1;
  points[i]=a;points[i+1]=y;points[i+2]=b;normals[i]=nx/m;normals[i+1]=ny/m;normals[i+2]=nz/m;
 }
 const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.BufferAttribute(points,3));out.setAttribute('normal',new THREE.BufferAttribute(normals,3));out.setAttribute('uv',new THREE.BufferAttribute(section.tex,2));out.computeBoundingBox();out.computeBoundingSphere();return out
}
