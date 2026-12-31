import * as THREE from '../../vendor/three.module.min.js';
import {arcPoint} from '../model/index.js?v=0.14.0';
const STEP=.25,EPS=1e-7;
function lerp(a,b,t){return a.map((x,i)=>x+(b[i]-x)*t)}
function mix(a,b,t){return {p:lerp(a.p,b.p,t),n:lerp(a.n,b.n,t),uv:lerp(a.uv,b.uv,t)}}
function clip(poly,x,side,axis){
 const out=[];if(!poly.length)return out;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=(a.p[axis]-x)*side,db=(b.p[axis]-x)*side,inside=da>=-EPS,next=db>=-EPS;
  if(inside)out.push(a);
  if(inside!==next&&Math.abs(b.p[axis]-a.p[axis])>EPS){const v=mix(a,b,(x-a.p[axis])/(b.p[axis]-a.p[axis]));v.p[axis]=x;out.push(v)}
 }
 return out;
}
// Transform ordinary triangle geometry into the same continuous strip map
// used by the model. Split at global local-x bands before warping so shared
// wall/floor/roof edges meet on the same curved section boundaries.
const subdivisions=new WeakMap();
function sectionGeometry(source,matrix,axes){
 let cached=subdivisions.get(source);if(!cached){cached=new Map();subdivisions.set(source,cached)}
 const key=matrix.elements.map(n=>Math.round(n*1e7)).join(',')+':'+axes.join(',');if(cached.has(key)){const old=cached.get(key);cached.delete(key);cached.set(key,old);return old}
 const g=source.index?source.toNonIndexed():source.clone();g.applyMatrix4(matrix);
 const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),uv=g.getAttribute('uv'),points=[],normals=[],tex=[];
 const v=i=>({p:[pos.getX(i),pos.getY(i),pos.getZ(i)],n:norm?[norm.getX(i),norm.getY(i),norm.getZ(i)]:[0,1,0],uv:uv?[uv.getX(i),uv.getY(i)]:[0,0]});
 function add(v){points.push(...v.p);normals.push(...v.n);tex.push(...v.uv)}
 function bands(poly,axis){
  const min=Math.min(...poly.map(v=>v.p[axis])),max=Math.max(...poly.map(v=>v.p[axis])),first=Math.floor(min/STEP),last=Math.max(first,Math.ceil(max/STEP)-1),out=[];
  for(let band=first;band<=last;band++){const p=clip(clip(poly,band*STEP,1,axis),(band+1)*STEP,-1,axis);if(p.length>=3)out.push(p)}return out;
 }
 for(let i=0;i+2<pos.count;i+=3){
  let polys=[[v(i),v(i+1),v(i+2)]];
  for(const axis of axes)polys=polys.flatMap(p=>bands(p,axis));
  for(const poly of polys)for(let j=1;j+1<poly.length;j++){const a=poly[0],b=poly[j],c=poly[j+1],u=b.p.map((x,i)=>x-a.p[i]),w=c.p.map((x,i)=>x-a.p[i]);if(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])<EPS)continue;add(a);add(b);add(c)}
 }
 g.dispose();const result={points:new Float32Array(points),normals:new Float32Array(normals),tex:new Float32Array(tex)};cached.set(key,result);if(cached.size>64)cached.delete(cached.keys().next().value);return result;
}
const clamp01=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
// Elastic preview is a monotone deformation of the pulled terminal
// section. Shared positions and normals use one function; no room record
// is saved with this temporary scaling.
export function elasticPoint(position,normal,visual){
 if(!visual?.residual)return {position,normal};
 const ai=visual.axis===0?0:2,bi=visual.axis===0?2:0,u=position[ai],v=position[bi],sign=visual.sign,r=visual.residual,
  progress=(sign*(u-visual.end)+2.5)/2.5,t=clamp01(progress),lo=visual.openMin?1:clamp01((v-visual.crossMin)/.35),hi=visual.openMax?1:clamp01((visual.crossMax-v)/.35),
  l=smooth(lo),h=smooth(hi),w=l*h,dl=visual.openMin||lo<=0||lo>=1?0:6*lo*(1-lo)/.35,dh=visual.openMax||hi<=0||hi>=1?0:-6*hi*(1-hi)/.35,
  du=1+(progress>0&&progress<1?r*w/2.5:0),dv=sign*r*t*(dl*h+l*dh),p=[...position],n=[...normal];
 p[ai]+=sign*r*t*w;n[ai]/=du;n[bi]-=dv*n[ai];return {position:p,normal:n}
}
function sections(source,matrix,k,visual){
 const axes=k?[0]:[];
 if(visual){const ai=visual.axis===0?0:2,bi=ai===0?2:0;if(!axes.includes(ai))axes.push(ai);if((!visual.openMin||!visual.openMax)&&!axes.includes(bi))axes.push(bi)}
 return sectionGeometry(source,matrix,axes)
}
function fill(out,section,k,visual){
 const position=out.getAttribute('position'),normal=out.getAttribute('normal'),points=position.array,normals=normal.array;if(points.length!==section.points.length)return false;
 for(let i=0;i<points.length;i+=3){
  let x=section.points[i],y=section.points[i+1],z=section.points[i+2],nx0=section.normals[i],ny=section.normals[i+1],nz0=section.normals[i+2];
  if(visual?.residual){const e=elasticPoint([x,y,z],[nx0,ny,nz0],visual);[x,y,z]=e.position;[nx0,ny,nz0]=e.normal}
  const t=k*x,c=Math.cos(t),s=Math.sin(t),[a,b]=arcPoint(k,x,z),u=nx0/(1+k*z),nx=u*c+nz0*s,nz=-u*s+nz0*c,m=Math.hypot(nx,ny,nz)||1;
  points[i]=a;points[i+1]=y;points[i+2]=b;normals[i]=nx/m;normals[i+1]=ny/m;normals[i+2]=nz/m;
 }
 position.needsUpdate=true;normal.needsUpdate=true;out.computeBoundingBox();out.computeBoundingSphere();return true
}
export function bendGeometry(source,matrix,k,visual=null){
 const section=sections(source,matrix,k,visual),out=new THREE.BufferGeometry();
 out.setAttribute('position',new THREE.BufferAttribute(new Float32Array(section.points.length),3));out.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(section.normals.length),3));out.setAttribute('uv',new THREE.BufferAttribute(section.tex,2));
 if(visual){out.getAttribute('position').setUsage(THREE.DynamicDrawUsage);out.getAttribute('normal').setUsage(THREE.DynamicDrawUsage)}
 fill(out,section,k,visual);return out
}
export function updateBentGeometry(out,source,matrix,k,visual){return fill(out,sections(source,matrix,k,visual),k,visual)}
