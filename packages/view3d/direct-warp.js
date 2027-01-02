import * as THREE from '../../vendor/three.module.min.js';
import {flexField,flexSample,flexAffects,flexBounds,jointField,jointSample,cageSample,cageFacadeSample,directWorld} from '../model/index.js?v=0.17.39';
const STEP=.25,EPS=1e-7,ARC_EPS=1e-8;
const blend=(a,b,t)=>a+(b-a)*t;
function mix(a,b,t){return {p:[blend(a.p[0],b.p[0],t),blend(a.p[1],b.p[1],t),blend(a.p[2],b.p[2],t)],n:[blend(a.n[0],b.n[0],t),blend(a.n[1],b.n[1],t),blend(a.n[2],b.n[2],t)],uv:[blend(a.uv[0],b.uv[0],t),blend(a.uv[1],b.uv[1],t)]}}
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
function baseSectionGeometry(source,matrix,axes){
 let cached=subdivisions.get(source);if(!cached){cached=new Map();subdivisions.set(source,cached)}
 const key=matrix.elements.map(n=>Math.round(n*1e7)).join(',')+':'+axes.join(',');if(cached.has(key)){const old=cached.get(key);cached.delete(key);cached.set(key,old);return old}
 // Preserve original indexed input. Transform and read each source
 // vertex once, not again for every triangle that references it.
 const pos=source.getAttribute('position'),norm=source.getAttribute('normal'),uv=source.getAttribute('uv'),points=[],normals=[],tex=[],indices=[],vertices=new Map(),index=source.index?.array,vector=new THREE.Vector3(),normalMatrix=norm?new THREE.Matrix3().getNormalMatrix(matrix):null;
 // Transform directly into the section input, with the same Float32
 // rounding as BufferGeometry.applyMatrix4. No cloned geometry or
 // temporary copied attribute/index arrays are needed on a cache miss.
 const input=Array.from({length:pos.count},(_,i)=>{
  vector.fromBufferAttribute(pos,i).applyMatrix4(matrix);const p=[Math.fround(vector.x),Math.fround(vector.y),Math.fround(vector.z)];
  let n=[0,1,0];if(norm){vector.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix);n=[Math.fround(vector.x),Math.fround(vector.y),Math.fround(vector.z)]}
  return {p,n,uv:uv?[uv.getX(i),uv.getY(i)]:[0,0],index:undefined}
 });
 // Identical Float32 position, normal and UV triples are one vertex.
 // Hard edges and texture seams remain distinct by construction.
 function add(v){
  if(v.index!==undefined){indices.push(v.index);return}
  const px=Math.fround(v.p[0]),py=Math.fround(v.p[1]),pz=Math.fround(v.p[2]),nx=Math.fround(v.n[0]),ny=Math.fround(v.n[1]),nz=Math.fround(v.n[2]),u=Math.fround(v.uv[0]),w=Math.fround(v.uv[1]),key=px+','+py+','+pz+','+nx+','+ny+','+nz+','+u+','+w;
  let i=vertices.get(key);if(i===undefined){i=points.length/3;vertices.set(key,i);points.push(px,py,pz);normals.push(nx,ny,nz);tex.push(u,w)}v.index=i;indices.push(i)
 }
 function bands(poly,encoded){
  const axis=encoded%3;let min=Infinity,max=-Infinity;for(const v of poly){min=Math.min(min,v.p[axis]);max=Math.max(max,v.p[axis])}
  const step=encoded>=3?.625:axis===1?2:STEP,first=Math.floor(min/step),last=Math.max(first,Math.ceil(max/step)-1);
  // Most detailed furniture triangles fit entirely inside one band.
  // Preserve the triangle without needless polygon clipping.
  if(first===last)return [poly];
  const out=[];for(let band=first;band<=last;band++){let p=poly;if(band!==first)p=clip(p,band*step,1,axis);if(band!==last)p=clip(p,(band+1)*step,-1,axis);if(p.length>=3)out.push(p)}return out;
 }
 const n=index?.length??pos.count;
 function emit(a,b,c){const ux=b.p[0]-a.p[0],uy=b.p[1]-a.p[1],uz=b.p[2]-a.p[2],wx=c.p[0]-a.p[0],wy=c.p[1]-a.p[1],wz=c.p[2]-a.p[2],cx=uy*wz-uz*wy,cy=uz*wx-ux*wz,cz=ux*wy-uy*wx;
  if(cx*cx+cy*cy+cz*cz<EPS*EPS)return;add(a);add(b);add(c)
 }
 for(let i=0;i+2<n;i+=3){
  const a=input[index?index[i]:i],b=input[index?index[i+1]:i+1],c=input[index?index[i+2]:i+2];let crossing=0;
  // The vast majority of detailed triangles already sit inside every
  // required strip. Avoid temporary polygon arrays and clipping calls
  // entirely for them; the emitted triangle and dedup order are exact.
  for(let j=0;j<axes.length;j++){const encoded=axes[j],axis=encoded%3,step=encoded>=3?.625:axis===1?2:STEP,lo=Math.min(a.p[axis],b.p[axis],c.p[axis]),hi=Math.max(a.p[axis],b.p[axis],c.p[axis]),first=Math.floor(lo/step);if(Math.max(first,Math.ceil(hi/step)-1)!==first)crossing|=1<<j}
  if(!crossing){emit(a,b,c);continue}
  let polys=[[a,b,c]];for(let j=0;j<axes.length;j++)if(crossing&(1<<j))polys=polys.flatMap(p=>bands(p,axes[j]));
  for(const poly of polys)for(let j=1;j+1<poly.length;j++)emit(poly[0],poly[j],poly[j+1])
 }
 const pts=new Float32Array(points),limits=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity];for(let i=0;i<pts.length;i+=3){limits[0]=Math.min(limits[0],pts[i]);limits[1]=Math.max(limits[1],pts[i]);limits[2]=Math.min(limits[2],pts[i+2]);limits[3]=Math.max(limits[3],pts[i+2]);limits[4]=Math.min(limits[4],pts[i+1]);limits[5]=Math.max(limits[5],pts[i+1])}
 // Cage GPU sections and cage CPU picking never consume longitudinal
 // arc/joint coefficient tables. Allocate them only when actually used.
 const result={limits,points:pts,normals:new Float32Array(normals),tex:new Float32Array(tex),index:new (pts.length/3>65535?Uint32Array:Uint16Array)(indices),trig:null};cached.set(key,result);if(cached.size>64)cached.delete(cached.keys().next().value);return result;
}
 // Strip planes repeat every STEP. Translating a local source by
 // a whole strip width cannot change which triangles the planes cut.
 // Reuse the original indexed section in a normalized local cell and
 // translate its coordinates, while retaining normals/UVs/index data.
 function sectionBasis(source,matrix,axes){
  const normalized=matrix.clone(),shift=[12,13,14].map(i=>{const axis=i-12,step=axes.includes(axis+3)?.625:i===13&&axes.includes(1)?2:STEP;return Math.round(matrix.elements[i]/step)*step});
  for(let i=0;i<3;i++)normalized.elements[12+i]-=shift[i];
  return {base:baseSectionGeometry(source,normalized,axes),shift}
 }
 function sectionGeometry(source,matrix,axes,deferTranslation=false){
  const {base,shift}=sectionBasis(source,matrix,axes);if(shift.every(x=>x===0))return base;
  const limits=base.limits.map((v,i)=>Math.fround(v+shift[i<2?0:i<4?2:1]));
  // GPU-only cage sources share the normalized, immutable authored
  // section. The actual translation is applied directly into the merged
  // display buffer. CPU raycasts apply the same Float32 addition when
  // they need the exact authored position. No private translated array
  // of positions or longitudinal coefficients is retained per window.
  if(deferTranslation)return {...base,shift,limits,normalizedBasis:base,translationX:shift[0],xs:undefined,xIndex:undefined,trig:null,jointAxis:null};
  const points=new Float32Array(base.points.length);
  for(let i=0;i<points.length;i+=3){points[i]=base.points[i]+shift[0];points[i+1]=base.points[i+1]+shift[1];points[i+2]=base.points[i+2]+shift[2]}
  return {...base,points,normalizedBasis:base,translationX:shift[0],xs:base.xs?Float64Array.from(base.xs,x=>Math.fround(x+shift[0])):undefined,limits,trig:null,jointAxis:null}
 }

const clamp01=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
// Elastic preview is a monotone deformation of the pulled terminal
// section. Shared positions and normals use one function; no room record
// is saved with this temporary scaling.
// Scalar form shared by the public point helper and every moving vertex.
// A single scratch array per fill replaces allocations at each vertex.
function elasticComponents(x,z,nx,nz,visual,out){
 if(!visual?.residual){out[0]=x;out[1]=z;out[2]=nx;out[3]=nz;return}
 const ax=visual.axis===0,u=ax?x:z,v=ax?z:x,nu=ax?nx:nz,nv=ax?nz:nx,sign=visual.sign,r=visual.residual,
  progress=(sign*(u-visual.end)+2.5)/2.5,t=clamp01(progress),lo=visual.openMin?1:clamp01((v-visual.crossMin)/.35),hi=visual.openMax?1:clamp01((visual.crossMax-v)/.35),
  l=smooth(lo),h=smooth(hi),w=l*h,dl=visual.openMin||lo<=0||lo>=1?0:6*lo*(1-lo)/.35,dh=visual.openMax||hi<=0||hi>=1?0:-6*hi*(1-hi)/.35,
  du=1+(progress>0&&progress<1?r*w/2.5:0),dv=sign*r*t*(dl*h+l*dh),p=u+sign*r*t*w,n=nu/du,m=nv-dv*n;
 out[0]=ax?p:v;out[1]=ax?v:p;out[2]=ax?n:m;out[3]=ax?m:n
}
// A roof pull deforms the top storey vertically. Smooth side margins
 // let adjacent roof sections stay connected, and lower floors stay put.
 function heightWeight(x,lo,hi,openLo,openHi,out){
  const left=lo-(openLo?.65:0),right=hi+(openHi?.65:0),l=clamp01((x-left)/.35),h=clamp01((right-x)/.35);
  const a=smooth(l),b=smooth(h);out[0]=a*b;out[1]=6*l*(1-l)/.35*b-a*6*h*(1-h)/.35
 }
 function heightComponents(x,y,z,nx,ny,nz,v,out,wx,wz){
  heightWeight(x,v.xmin,v.xmax,v.xlo,v.xhi,wx);heightWeight(z,v.zmin,v.zmax,v.zlo,v.zhi,wz);
  const progress=(y-v.end+2)/2,t=clamp01(progress),w=wx[0]*wz[0],r=v.residual,dy=1+(progress>0&&progress<1?r*w/2:0),n=ny/dy;
  out[0]=y+r*t*w;out[1]=nx-r*t*wx[1]*wz[0]*n;out[2]=n;out[3]=nz-r*t*wx[0]*wz[1]*n
 }
 export function elasticPoint(position,normal,visual){
 if(!visual?.residual)return {position,normal};
 const out=new Float64Array(4);if(visual.axis===2){heightComponents(...position,...normal,visual,out,new Float64Array(2),new Float64Array(2));return {position:[position[0],out[0],position[2]],normal:[out[1],out[2],out[3]]}}elasticComponents(position[0],position[2],normal[0],normal[2],visual,out);
 return {position:[out[0],position[1],out[1]],normal:[out[2],normal[1],out[3]]}
}
// Strip subdivision in both horizontal axes is required only where the
// elastic patch (or local free-form field) can actually touch a source.
// Else a joint is affine along its cross coordinate: subdividing across
// that coordinate adds no geometric accuracy, but can multiply triangles.
const supportBoxes=new WeakMap(),localVisuals=new WeakMap();
function sourceSupport(source,matrix){
 let cache=supportBoxes.get(source);if(!cache){cache=new Map();supportBoxes.set(source,cache)}
 const key=matrix.elements.join(',');let q=cache.get(key);if(q)return q;
 if(!source.boundingBox)source.computeBoundingBox();const box=source.boundingBox.clone().applyMatrix4(matrix);
 // Include Float32 roundoff in the box rather than risk a missed support.
 const e=1e-5*Math.max(1,Math.abs(box.min.x),Math.abs(box.max.x),Math.abs(box.min.z),Math.abs(box.max.z));
 q=[box.min.x-e,box.max.x+e,box.min.z-e,box.max.z+e,box.min.y-e,box.max.y+e];cache.set(key,q);if(cache.size>128)cache.delete(cache.keys().next().value);return q
}
function elasticSupport(q,v){
 if(v.axis===undefined)return false;
 if(v.axis===2)return q[5]>v.end-2&&q[1]>v.xmin-.65&&q[0]<v.xmax+.65&&q[3]>v.zmin-.65&&q[2]<v.zmax+.65;
 const a=v.axis*2,b=2-a;
 return !(v.sign>0?q[a+1]<=v.end-2.5:q[a]>=v.end+2.5)&&
  (v.openMin||q[b+1]>v.crossMin)&&(v.openMax||q[b]<v.crossMax)
}
function localVisual(q,v){
 if(!v?.joints||v.axis===undefined&&!v.flexNodes)return v;
 const elastic=elasticSupport(q,v),flex=flexAffects(v.flexNodes,q[0],q[1],q[2],q[3]);if(elastic)return v;
 // Share the two non-elastic descriptors across the owner sample.
 let variants=localVisuals.get(v);if(!variants){variants=[];localVisuals.set(v,variants)}
 const i=flex?1:0;return variants[i]??={joints:v.joints,flexNodes:flex?v.flexNodes:undefined,scalarJoint:v.scalarJoint};
}
function axesFor(k,visual){
 if(visual?.cageRigid)return [];
 if(visual?.cage)return [3,5,1];
 if(visual?.axis===2)return [0,2,1];
 if(visual?.flexNodes)return [0,2];
 if(visual?.joints){
  const a=visual.joints.axis*2;if(visual.axis===undefined)return [a];
  // A full-width terminal pull changes only the longitudinal
  // coordinate. The joint remains affine across its cross coordinate.
  // Keep the exact same section mesh, including when residual crosses 0.
  const b=visual.axis*2;
  if(a===b&&visual.openMin&&visual.openMax)return [a];
  return [0,2]
 }
 const axes=k?[0]:[];
 if(visual){const ai=visual.axis===0?0:2,bi=ai===0?2:0;if(!axes.includes(ai))axes.push(ai);if((!visual.openMin||!visual.openMax)&&!axes.includes(bi))axes.push(bi)}
 return axes
}
// One exact trigonometric evaluation per distinct section x (many
// vertices share each strip band), and no per-vertex vector allocation
// on ordinary bending. Compute a conservative sphere from the same box.
function ensureXIndex(section){
 if(section.xs)return;if(section.normalizedBasis){const base=section.normalizedBasis;ensureXIndex(base);section.xs=Float64Array.from(base.xs,x=>Math.fround(x+section.translationX));section.xIndex=base.xIndex;return}
 const xs=[],map=new Map(),points=section.points,xIndex=new Uint32Array(points.length/3),shift=section.shift?.[0]??0;
 for(let i=0;i<points.length;i+=3){const x=Math.fround(points[i]+shift);let k=map.get(x);if(k===undefined){k=xs.length;map.set(x,k);xs.push(x)}xIndex[i/3]=k}
 section.xs=new Float64Array(xs);section.xIndex=xIndex
}
function bendCoefficients(section,k){
 ensureXIndex(section);
 if(section.trig?.k===k)return section.trig;
 const a=new Float64Array(section.xs.length*4);
 for(let i=0;i<section.xs.length;i++){const x=section.xs[i],t=k*x,c=Math.cos(t),s=Math.sin(t),o=i*4;
  a[o]=c;a[o+1]=s;a[o+2]=Math.abs(k)<ARC_EPS?x:s/k;a[o+3]=Math.abs(k)<ARC_EPS?0:-2*Math.sin(t/2)**2/k}
 return section.trig={k,a};
}
// A joint map is affine across each strip. Evaluate its shared field
// and Jacobian at two cross coordinates per distinct longitudinal
// vertex band; interpolate the same coefficients for every vertex.
function jointCoefficients(section,field,stretch=null){
 let axisIndex=section.jointAxis?.axis===field.axis?section.jointAxis:null;
 if(!axisIndex){
  if(field.axis===0){ensureXIndex(section);axisIndex={axis:0,values:section.xs,index:section.xIndex}}
  else{const seen=new Map(),values=[],index=new Uint32Array(section.points.length/3);
   for(let i=0;i<section.points.length;i+=3){const z=section.points[i+2];let k=seen.get(z);if(k===undefined){k=values.length;seen.set(z,k);values.push(z)}index[i/3]=k}
   axisIndex={axis:1,values,index}
  }section.jointAxis=axisIndex
 }
 const coeff=new Float64Array(axisIndex.values.length*12),a=new Float64Array(6),b=new Float64Array(6),invStretch=stretch?new Float64Array(axisIndex.values.length):null;
 for(let i=0;i<axisIndex.values.length;i++){let u=axisIndex.values[i];
  if(stretch){const progress=(stretch.sign*(u-stretch.end)+2.5)/2.5,t=clamp01(progress);u+=stretch.sign*stretch.residual*t;invStretch[i]=1/(1+(progress>0&&progress<1?stretch.residual/2.5:0))}
  jointSample(field,field.axis===0?u:0,field.axis===0?0:u,a);jointSample(field,field.axis===0?u:1,field.axis===0?1:u,b);
  for(let k=0;k<6;k++){coeff[i*12+k]=a[k];coeff[i*12+6+k]=b[k]-a[k]}
 }
 return {index:axisIndex.index,coeff,invStretch}
}
export function boundsFromBox(geometry){
 geometry.boundingSphere??=new THREE.Sphere();const box=geometry.boundingBox;
 box.getCenter(geometry.boundingSphere.center);geometry.boundingSphere.radius=box.isEmpty()?0:box.min.distanceTo(box.max)/2;
}
// Group footprints are conservative oriented rectangles. Intersect them
// with mapped, wall-inset floor polygons. Since the authored rectangles
// have disjoint interiors and each lies within one convex cage cell,
// their intersection areas certify support across open room seams.
const polygonArea=q=>Math.abs(q.reduce((n,p,i)=>{const b=q[(i+1)%q.length];return n+p[0]*b[1]-p[1]*b[0]},0))/2;
function clipFloor(poly,clip){
 for(let i=0;i<clip.length&&poly.length;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],dx=b[0]-a[0],dz=b[1]-a[1],side=p=>dx*(p[1]-a[1])-dz*(p[0]-a[0]),out=[];
  for(let j=0;j<poly.length;j++){const p=poly[j],q=poly[(j+1)%poly.length],u=side(p),v=side(q);if(u>=0)out.push(p);if((u>=0)!==(v>=0)){const t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}
  poly=out
 }return poly
}
function furnitureSupport(support){
 return Array.isArray(support)?{x:support[0],z:support[1],y:support[2],half:[1.25,1.25],rects:[[support[0]-1.25,support[0]+1.25,support[1]-1.25,support[1]+1.25]]}:support;
}
function fittedFurniturePose({x,z,y,half},m,floors){
 const angle=Math.atan2(m[4]-m[3],m[2]+m[5]),c=Math.cos(angle),s=Math.sin(angle),a=m[0],b=m[1];
 const fits=scale=>{const hx=(half[0]+.004)*scale,hz=(half[1]+.004)*scale,q=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]].map(([dx,dz])=>[a+c*dx-s*dz,b+s*dx+c*dz]),area=4*hx*hz;let covered=0;for(const f of floors)covered+=polygonArea(clipFloor(q,f));return covered>=area-Math.max(1e-8,area*1e-7)};
 let scale=1;if(!fits(1)){let lo=0,hi=1;for(let i=0;i<15;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}scale=lo}
 // A degenerate pose is hidden rather than showing floating furniture.
 return {x,z,y,a,b,c,s,scale}
}
const cageFurniturePoses=new WeakMap();
export function cageFurniturePose(field,support){
 // Both hidden semantic source meshes and their authored replacements
 // follow the same immutable support pose during each checked pull.
 let cache=field&&cageFurniturePoses.get(field);if(field&&!cache)cageFurniturePoses.set(field,cache=new WeakMap());
 const prior=cache?.get(support);if(prior)return prior;
 const d=furnitureSupport(support),{x,z,rects}=d,sample=(a,b)=>Array.from(cageSample(field,a,b,new Float64Array(6)).subarray(0,2)),m=cageSample(field,x,z,new Float64Array(6)),floors=rects.map(([l,r,t,u])=>[sample(l,t),sample(r,t),sample(r,u),sample(l,u)]);
 const pose=fittedFurniturePose(d,m,floors);cache?.set(support,pose);return pose
}
const supportCuts=(lo,hi,split)=>{const out=[lo];if(split)for(let i=Math.floor(lo/STEP)+1;i*STEP<hi-EPS;i++)if(i*STEP>lo+EPS)out.push(i*STEP);out.push(hi);return out};
// Legacy settled arcs/joints/flex use the exact checked local map. Unlike
// a single quadrilateral across a curved floor rectangle, these strips
// follow the same global .25m subdivision planes used by floor rendering.
// Use a numerical Jacobian solely for the rigid group's local orientation.
export function settledFurniturePose(record,support){
 const d=furnitureSupport(support),{x,z,rects}=d,p={...record,yaw:0,anchor:[0,0]},sample=(a,b)=>directWorld(p,a,b),h=1e-4,[a,b]=sample(x,z),u=sample(x+h,z),v=sample(x-h,z),w=sample(x,z+h),t=sample(x,z-h),m=[a,b,(u[0]-v[0])/(2*h),(w[0]-t[0])/(2*h),(u[1]-v[1])/(2*h),(w[1]-t[1])/(2*h)],floors=[];
 for(const [l,r,f,n] of rects){
  const flex=flexAffects(p.flexNodes,l,r,f,n),arc=!!p.bend,joint=p.joints?.axis,xs=supportCuts(l,r,flex||arc||joint===0),zs=supportCuts(f,n,flex||joint===1),rows=xs.map(a=>zs.map(b=>sample(a,b)));
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
   const p0=rows[i-1][j-1],p1=rows[i][j-1],p2=rows[i][j],p3=rows[i-1][j];
   if(flex){floors.push([p0,p1,p2],[p0,p2,p3])}else floors.push([p0,p1,p2,p3]);
  }
 }
 // Restrict intersection work to the conservative maximum footprint
 // disk, independent of the size of the surrounding logical room.
 const radius=Math.hypot(d.half[0]+.004,d.half[1]+.004),near=floors.filter(poly=>Math.min(...poly.map(q=>q[0]))<=a+radius&&Math.max(...poly.map(q=>q[0]))>=a-radius&&Math.min(...poly.map(q=>q[1]))<=b+radius&&Math.max(...poly.map(q=>q[1]))>=b-radius);
 return fittedFurniturePose(d,m,near)
}
function fill(out,section,k,visual){
 const position=out.getAttribute('position'),normal=out.getAttribute('normal'),points=position.array,normals=normal.array;if(points.length!==section.points.length)return false;
 const shift=section.shift,elastic=!!visual?.residual,cage=visual?.cage,flex=flexField(visual?.flexNodes),joint=jointField(visual?.joints),coeff=elastic||flex||joint||cage?null:bendCoefficients(section,k).a,straight=Math.abs(k)<ARC_EPS,scratch=elastic?new Float64Array(4):null,vertical=elastic&&visual.axis===2,wx=vertical?new Float64Array(2):null,wz=vertical?new Float64Array(2):null,fieldData=flex||joint||cage?new Float64Array(6):null,terminalStretch=elastic&&joint&&!flex&&visual.axis===joint.axis&&visual.openMin&&visual.openMax&&!visual.scalarJoint,
  jointCoeff=joint&&!flex&&(!elastic||terminalStretch)&&!visual?.scalarJoint?jointCoefficients(section,joint,terminalStretch?visual:null):null;
 const rigid=visual?.cageRigidPose??(visual?.cageRigid?cageFurniturePose(cage,visual.cageRigid):null);
 let xmin=Infinity,ymin=Infinity,zmin=Infinity,xmax=-Infinity,ymax=-Infinity,zmax=-Infinity;
 for(let i=0;i<points.length;i+=3){
  let x=shift?Math.fround(section.points[i]+shift[0]):section.points[i],y=shift?Math.fround(section.points[i+1]+shift[1]):section.points[i+1],z=shift?Math.fround(section.points[i+2]+shift[2]):section.points[i+2],nx0=section.normals[i],ny=section.normals[i+1],nz0=section.normals[i+2],c,s,a,b;
  if(rigid){const dx=x-rigid.x,dz=z-rigid.z;a=rigid.a+rigid.scale*(dx*rigid.c-dz*rigid.s);b=rigid.b+rigid.scale*(dx*rigid.s+dz*rigid.c);y=rigid.y+(y-rigid.y)*rigid.scale;const nx=nx0*rigid.c-nz0*rigid.s;nz0=nx0*rigid.s+nz0*rigid.c;nx0=nx;c=1;s=0}
  else if(elastic||flex||joint||cage){if(elastic&&!terminalStretch){if(vertical){heightComponents(x,y,z,nx0,ny,nz0,visual,scratch,wx,wz);y=scratch[0];nx0=scratch[1];ny=scratch[2];nz0=scratch[3]}else{elasticComponents(x,z,nx0,nz0,visual,scratch);x=scratch[0];z=scratch[1];nx0=scratch[2];nz0=scratch[3]}}if(flex){flexSample(flex,x,z,fieldData);x=fieldData[0];z=fieldData[1];const a=fieldData[2],b=fieldData[3],c=fieldData[4],d=fieldData[5],det=a*d-b*c,nx=(d*nx0-c*nz0)/det,nz=(-b*nx0+a*nz0)/det;nx0=nx;nz0=nz}if(cage){if(visual?.cageFacade&&(!elastic||vertical))cageFacadeSample(cage,x,z,visual.cageFacade,fieldData);else cageSample(cage,x,z,fieldData);a=fieldData[0];b=fieldData[1];const A=fieldData[2],B=fieldData[3],C=fieldData[4],D=fieldData[5],raw=A*D-B*C,det=Math.abs(raw)<1e-6?(raw<0?-1e-6:1e-6):raw,nx=(D*nx0-C*nz0)/det,nz=(-B*nx0+A*nz0)/det;nx0=nx;nz0=nz;c=1;s=0}else if(joint){if(jointCoeff){const index=jointCoeff.index[i/3],o=index*12,t=joint.axis===0?z:x,v=jointCoeff.coeff;
   if(terminalStretch){if(joint.axis===0)nx0*=jointCoeff.invStretch[index];else nz0*=jointCoeff.invStretch[index]}
   for(let k=0;k<6;k++)fieldData[k]=v[o+k]+t*v[o+6+k]}else jointSample(joint,x,z,fieldData);a=fieldData[0];b=fieldData[1];const A=fieldData[2],B=fieldData[3],C=fieldData[4],D=fieldData[5],det=A*D-B*C,nx=(D*nx0-C*nz0)/det,nz=(-B*nx0+A*nz0)/det;nx0=nx;nz0=nz;c=1;s=0}else if(straight){c=1;s=0;a=x;b=z}else{const t=k*x;c=Math.cos(t);s=Math.sin(t);a=s/k+z*s;b=-2*Math.sin(t/2)**2/k+z*c}}
  else{const o=section.xIndex[i/3]*4;c=coeff[o];s=coeff[o+1];a=straight?x:coeff[o+2]+z*s;b=straight?z:coeff[o+3]+z*c}
  const u=nx0/(1+k*z),nx=u*c+nz0*s,nz=-u*s+nz0*c,m=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
  points[i]=a;points[i+1]=y;points[i+2]=b;normals[i]=nx/m;normals[i+1]=ny/m;normals[i+2]=nz/m;
  // Use stored Float32 values so the bound contains the actual GPU mesh.
  const px=points[i],py=points[i+1],pz=points[i+2];xmin=Math.min(xmin,px);ymin=Math.min(ymin,py);zmin=Math.min(zmin,pz);xmax=Math.max(xmax,px);ymax=Math.max(ymax,py);zmax=Math.max(zmax,pz);
 }
 position.needsUpdate=true;normal.needsUpdate=true;out.boundingBox??=new THREE.Box3();out.boundingBox.min.set(xmin,ymin,zmin);out.boundingBox.max.set(xmax,ymax,zmax);boundsFromBox(out);return true;
}
export function prepareBendSection(source,matrix,flex=false){sectionBasis(source,matrix,Array.isArray(flex)?flex:flex?[0,2]:[0])}
export function prepareBendVisual(source,matrix,k,visual){
 const local=visual?.joints&&(visual.axis!==undefined||visual.flexNodes)?localVisual(sourceSupport(source,matrix),visual):visual;sectionBasis(source,matrix,axesFor(k,local))
}
const geometrySections=new WeakMap();
export function bendGeometry(source,matrix,k,visual=null,flatOnly=false){
 const support=visual?.joints&&(visual.axis!==undefined||visual.flexNodes)?sourceSupport(source,matrix):null;visual=support?localVisual(support,visual):visual;
 const axes=axesFor(k,visual),section=sectionGeometry(source,matrix,axes,flatOnly&&!!visual?.cage),out=new THREE.BufferGeometry();
 geometrySections.set(out,{source,matrix:[...matrix.elements],axes:axes.join(','),section,k:flatOnly?NaN:k,visual:flatOnly?null:visual,support,facadeCode:visual?.cageFacadeCode??0,flatOnly});out.setIndex(new THREE.BufferAttribute(section.index,1));
 out.setAttribute('position',new THREE.BufferAttribute(flatOnly?section.points:new Float32Array(section.points.length),3));out.setAttribute('normal',new THREE.BufferAttribute(flatOnly?section.normals:new Float32Array(section.normals.length),3));out.setAttribute('uv',new THREE.BufferAttribute(section.tex,2));
 out.getAttribute('position').setUsage(THREE.DynamicDrawUsage);out.getAttribute('normal').setUsage(THREE.DynamicDrawUsage)
 if(flatOnly){const l=section.limits;out.boundingBox=new THREE.Box3(new THREE.Vector3(l[0],l[4],l[2]),new THREE.Vector3(l[1],l[5],l[3]));boundsFromBox(out)}else fill(out,section,k,visual);return out
}
function affected(section,v){
 const q=section.limits;if(v?.joints||v?.cage)return true;if(flexAffects(v?.flexNodes,q[0],q[1],q[2],q[3]))return true;if(!v?.residual)return false;if(v.axis===2)return q[5]>v.end-2&&q[1]>v.xmin-.65&&q[0]<v.xmax+.65&&q[3]>v.zmin-.65&&q[2]<v.zmax+.65;const a=v.axis*2,b=2-a;
 if(v.sign>0?q[a+1]<=v.end-2.5:q[a]>=v.end+2.5)return false;
 if(!v.openMin&&q[b+1]<=v.crossMin||!v.openMax&&q[b]>=v.crossMax)return false;
 return true
}
 // A changed joint array does not imply that every piece bends. The
 // continuous field is determined on a section by the actual intersected
 // segment coefficients, including the accumulated pose at its boundary.
 // If those coefficients match exactly, its stored vertex/normal buffers
 // are still byte-identical and do not need CPU work or GPU uploads.
 function sameJointSection(section,a,b){
  const f=jointField(a?.joints),g=jointField(b?.joints);if(!f||!g||f.axis!==g.axis||f.center!==g.center)return false;
  const q=section.limits;
  if(a?.residual||b?.residual)return false;
  let bounds=q;if(flexAffects(a?.flexNodes,q[0],q[1],q[2],q[3])||flexAffects(b?.flexNodes,q[0],q[1],q[2],q[3])){
   if(a?.flexNodes!==b?.flexNodes)return false;bounds=flexBounds(a.flexNodes,q[0],q[1],q[2],q[3])
  }
  const off=2*f.axis,lo=bounds[off],hi=bounds[off+1];
  function sections(v){const out=[];if(lo<v.lo)out.push(v.before);const step=v.segments[0].hi-v.segments[0].lo;
   for(let i=Math.max(0,Math.floor((lo-v.lo)/step));i<=Math.min(v.segments.length-1,Math.floor((hi-v.lo)/step));i++)out.push(v.segments[i]);if(hi>=v.hi)out.push(v.after);return out}
  const x=sections(f),y=sections(g);return x.length===y.length&&x.every((s,i)=>{const t=y[i];return s.k===t.k&&s.theta===t.theta&&s.a===t.a&&s.b===t.b&&s.lo===t.lo&&s.hi===t.hi&&s.origin===t.origin})
 }
function checkedSection(out,source,matrix,k,visual,extra=false){
 const cached=geometrySections.get(out);
 if(!cached||cached.facadeCode!==(visual?.cageFacadeCode??0)||cached.source!==source||cached.matrix.some((v,i)=>v!==matrix.elements[i]))return null;
 if(visual?.joints&&(visual.axis!==undefined||visual.flexNodes)){cached.support??=sourceSupport(source,matrix);visual=localVisual(cached.support,visual)}
 const axes=axesFor(k,visual),required=axes.join(',');
 if(cached.axes!==required&&!(extra&&axes.every(a=>cached.axes.split(',').includes(String(a)))))return null;
 return {cached,visual}
}
export function canReuseBentGeometry(out,source,matrix,k,visual,extra=false){return !!checkedSection(out,source,matrix,k,visual,extra)}
export function updateBentGeometry(out,source,matrix,k,visual,extra=false){
 const check=checkedSection(out,source,matrix,k,visual,extra);if(!check)return false;
 const {cached}=check;visual=check.visual;
 // Keep the live mesh's exact tessellation even if an inactive source
 // section fell out of the bounded shared cache.
 const unchanged=cached.k===k&&(!affected(cached.section,cached.visual)&&!affected(cached.section,visual)||cached.visual===visual||sameJointSection(cached.section,cached.visual,visual));
 cached.k=k;cached.visual=visual;
 if(cached.flatOnly&&!unchanged){
  // CPU picking/cutaway gets its own mutable pose only when actually
  // requested. The immutable authored arrays continue to serve GPU
  // batches and must never be overwritten by a pick.
  out.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cached.section.points.length),3).setUsage(THREE.DynamicDrawUsage));
  out.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(cached.section.normals.length),3).setUsage(THREE.DynamicDrawUsage));cached.flatOnly=false
 }
 return unchanged||fill(out,cached.section,k,visual)
}

// The cutaway uses exactly the already rendered shell when it opens.
// Own a separate mutable buffer, but retain its immutable section basis.
export function cloneBentGeometry(source){
 const cached=geometrySections.get(source);if(!cached)throw Error('Expected a bent source geometry');
 const copy=new THREE.BufferGeometry();copy.setIndex(new THREE.BufferAttribute(source.index.array,1));
 copy.setAttribute('uv',new THREE.BufferAttribute(source.attributes.uv.array,2));
 for(const name of ['position','normal'])copy.setAttribute(name,source.attributes[name].clone());
 copy.boundingBox=source.boundingBox.clone();copy.boundingSphere=source.boundingSphere.clone();
 geometrySections.set(copy,{...cached});return copy
}

// Recover the authored point on the exact triangle the ray actually hit.
// A tightly curled strip can have several inverse-map branches nearby;
// the triangle's barycentric coordinates identify the intended branch.
export function flatWarpHit(geometry,face,point){
 const cached=geometrySections.get(geometry);if(!cached||!face)return null;
 const {a,b,c}=face,position=geometry.attributes.position,A=new THREE.Vector3().fromBufferAttribute(position,a),B=new THREE.Vector3().fromBufferAttribute(position,b),C=new THREE.Vector3().fromBufferAttribute(position,c),weights=new THREE.Vector3();
 const w=THREE.Triangle.getBarycoord(point,A,B,C,weights);if(!w||![w.x,w.y,w.z].every(Number.isFinite))return null;
 const p=cached.section.points,shift=cached.section.shift;
 const at=(i,k)=>shift?Math.fround(p[i*3+k]+shift[k]):p[i*3+k];
 return [at(a,0)*w.x+at(b,0)*w.y+at(c,0)*w.z,at(a,2)*w.x+at(b,2)*w.y+at(c,2)*w.z]
}

// Exact authored section inputs for a display-only GPU warp. The CPU
// geometry and its picking correspondence remain available separately.
export function flatWarpSection(geometry){
 const c=geometrySections.get(geometry);if(!c)return null;const s=c.section;return {position:s.points,normal:s.normals,shift:s.shift,limits:s.limits,axis:c.axes,facadeCode:c.facadeCode??0}
}

// Copy exact Float32 authored data into the merged GPU basis. Translation
// shares the normalized source allocation; assignment rounds exactly as
// the earlier private per-piece Float32 array did.
export function copyFlatWarpAttribute(geometry,name,target,offset=0){
 const c=geometrySections.get(geometry);if(!c)return false;
 const s=c.section,source=name==='position'?s.points:name==='normal'?s.normals:null;if(!source)return false;
 const d=name==='position'?s.shift:null;if(!d)target.set(source,offset);
 else for(let i=0;i<source.length;i+=3){target[offset+i]=source[i]+d[0];target[offset+i+1]=source[i+1]+d[1];target[offset+i+2]=source[i+2]+d[2]}
 return true
}

// Numeric-only audit view; no geometry content is exported in profiles.
export function warpBasisArrays(geometry){const c=geometrySections.get(geometry),s=c?.section;if(!s)return [];return [s.points,s.normals,s.tex,s.index,s.xs,s.xIndex,s.trig?.a,s.jointAxis?.index].filter(Boolean)}
