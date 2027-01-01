// Display-only GPU evaluation of the exact checked joint/flex field.
// The semantic model and collision/picking certificates remain CPU
// authoritative. Float32 vertex math is only the rendered representation.
import * as THREE from '../../vendor/three.module.min.js';
import {jointField,flexField} from '../model/index.js?v=0.17.16';
const texture=(width,height)=>{
 const t=new THREE.DataTexture(new Float32Array(width*height*4),width,height,THREE.RGBAFormat,THREE.FloatType);
 t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t
};
const glsl=`
uniform sampler2D sadieJointTex;
uniform sampler2D sadieCageTex;
uniform vec4 sadieCageInfo;
uniform float sadieCageOn;
attribute float sadieFacadeCode;
vec2 sadieCageAt(vec2 grid){return texture2D(sadieCageTex,(grid+0.5)/sadieCageInfo.zw).xy;}
void sadieCage(inout vec3 p,inout vec3 n,bool facade){
 if(facade&&sadieFacadeCode>0.5){
  float code=floor(sadieFacadeCode/5.0),face=mod(sadieFacadeCode,5.0),sign=mod(face,2.0)<0.5?1.0:-1.0;
  bool ax=face<2.5;vec2 cell=vec2(floor(code/256.0),mod(code,256.0))-128.0;
  float bound=(ax?cell.x:cell.y)*2.5+sign*1.25,d=((ax?p.x:p.z)-bound)*sign;
  if(d>=-0.00001){
   vec2 ij=cell-sadieCageInfo.xy,offset=ax?vec2(sign>0.0?1.0:0.0,0.0):vec2(0.0,sign>0.0?1.0:0.0);
   vec2 a=sadieCageAt(ij+offset),b=sadieCageAt(ij+offset+(ax?vec2(0.0,1.0):vec2(1.0,0.0))),edge=b-a;
   float l=max(length(edge),0.000001),t=((ax?p.z:p.x)-(ax?cell.y:cell.x)*2.5+1.25)/2.5;
   vec2 normal=(ax?vec2(edge.y,-edge.x):vec2(-edge.y,edge.x))/l,dx=ax?normal:edge/2.5,dz=ax?edge/2.5:normal;
   p.xz=a+edge*t+normal*d*sign;
   float det=max(dx.x*dz.y-dz.x*dx.y,0.000001);n.xz=vec2(dz.y*n.x-dx.y*n.z,-dz.x*n.x+dx.x*n.z)/det;n=normalize(n);return;
  }
 }

 vec2 grid=p.xz/2.5+0.5-sadieCageInfo.xy,ij=clamp(floor(grid),vec2(0.0),sadieCageInfo.zw-2.0),t=grid-ij;
 vec2 a=sadieCageAt(ij),b=sadieCageAt(ij+vec2(1.0,0.0)),d=sadieCageAt(ij+vec2(0.0,1.0)),c=sadieCageAt(ij+1.0);
 vec2 lo=mix(a,b,t.x),hi=mix(d,c,t.x),dx=mix(b-a,c-d,t.y)/2.5,dz=(hi-lo)/2.5;
 p.xz=mix(lo,hi,t.y);
 float A=dx.x,B=dz.x,C=dx.y,D=dz.y,det=A*D-B*C;
 if(abs(det)<0.000001)det=det<0.0?-0.000001:0.000001;
 n.xz=vec2(D*n.x-C*n.z,-B*n.x+A*n.z)/det;n=normalize(n);
}
uniform vec4 sadieJointInfo;
uniform float sadieJointRows;
uniform sampler2D sadieFlexTex;
uniform vec4 sadieFlexInfo;
uniform vec4 sadieFlexBounds;
uniform float sadieFlexOn;
uniform vec4 sadieElastic0;
uniform vec4 sadieElastic1;
uniform vec4 sadieElastic2;
vec2 sadieWeight(float l,float h){
 l=clamp(l,0.0,1.0);h=clamp(h,0.0,1.0);
 float a=l*l*(3.0-2.0*l),b=h*h*(3.0-2.0*h);
 return vec2(a*b,(6.0*l*(1.0-l)*b-a*6.0*h*(1.0-h))/0.35);
}
void sadieElastic(inout vec3 p,inout vec3 n){
 float axis=sadieElastic0.x,sgn=sadieElastic0.y,e=sadieElastic0.z,r=sadieElastic0.w;
 if(abs(r)<0.000001)return;
 if(axis>1.5){
  vec2 wx=sadieWeight((p.x-sadieElastic1.x+0.65*sadieElastic2.x)/0.35,(sadieElastic1.y+0.65*sadieElastic2.y-p.x)/0.35);
  vec2 wz=sadieWeight((p.z-sadieElastic1.z+0.65*sadieElastic2.z)/0.35,(sadieElastic1.w+0.65*sadieElastic2.w-p.z)/0.35);
  float progress=(p.y-e+2.0)/2.0,t=clamp(progress,0.0,1.0),w=wx.x*wz.x,dy=1.0+((progress>0.0&&progress<1.0)?r*w/2.0:0.0);
  n.y/=dy;n.x-=r*t*wx.y*wz.x*n.y;n.z-=r*t*wx.x*wz.y*n.y;p.y+=r*t*w;
 }else{
  bool ax=axis<0.5;float u=ax?p.x:p.z,v=ax?p.z:p.x,nu=ax?n.x:n.z,nv=ax?n.z:n.x;
  float progress=(sgn*(u-e)+2.5)/2.5,t=clamp(progress,0.0,1.0);
  vec2 w=sadieWeight(sadieElastic1.z>0.5?1.0:(v-sadieElastic1.x)/0.35,sadieElastic1.w>0.5?1.0:(sadieElastic1.y-v)/0.35);
  float du=1.0+((progress>0.0&&progress<1.0)?r*w.x/2.5:0.0),dv=sgn*r*t*w.y;
  u+=sgn*r*t*w.x;nu/=du;nv-=dv*nu;p.xz=ax?vec2(u,v):vec2(v,u);n.xz=ax?vec2(nu,nv):vec2(nv,nu);
 }
}
vec2 sadieFlexAt(vec2 grid){
 return texture2D(sadieFlexTex,(grid-sadieFlexInfo.xy+vec2(1.5))/sadieFlexInfo.zw).xy;
}
void sadieBackbone(inout vec3 p,inout vec3 n){
 sadieElastic(p,n);
 if(sadieCageOn>0.5){sadieCage(p,n,abs(sadieElastic0.w)<0.000001||sadieElastic0.x>1.5);return;}
 if(sadieFlexOn>0.5&&p.x>sadieFlexBounds.x&&p.x<sadieFlexBounds.y&&p.z>sadieFlexBounds.z&&p.z<sadieFlexBounds.w){
  vec2 grid=p.xz/2.5+0.5,ij=floor(grid),t=fract(grid),s=t*t*(3.0-2.0*t),ds=6.0*t*(1.0-t)/2.5;
  vec2 a=sadieFlexAt(ij),b=sadieFlexAt(ij+vec2(1.0,0.0)),c=sadieFlexAt(ij+vec2(0.0,1.0)),d=sadieFlexAt(ij+1.0);
  vec2 lo=mix(a,b,s.x),hi=mix(c,d,s.x),dx=mix(b-a,d-c,s.y)*ds.x,dz=(hi-lo)*ds.y;
  p.xz+=mix(lo,hi,s.y);
  float A=1.0+dx.x,B=dz.x,C=dx.y,D=1.0+dz.y,det=A*D-B*C;
  n.xz=vec2(D*n.x-C*n.z,-B*n.x+A*n.z)/det;
 }
 bool axisX=sadieJointInfo.x<0.5;
 float u=axisX?p.x:p.z,v=(axisX?p.z:-p.x)-sadieJointInfo.y;
 float row=u<sadieJointInfo.z?0.0:u>=sadieJointInfo.w?sadieJointRows-1.0:clamp(floor((u-sadieJointInfo.z)/2.5)+1.0,1.0,sadieJointRows-2.0);
 float y=(row+0.5)/sadieJointRows;
 vec4 a=texture2D(sadieJointTex,vec2(0.25,y));
 vec4 b=texture2D(sadieJointTex,vec2(0.75,y));
 float du=u-a.x,k=b.x,t=k*du,angle=a.w+t,c=cos(angle),sn=sin(angle),cs=cos(a.w),ss=sin(a.w);
 float h=sin(t*0.5),U0=abs(k)<1e-8?du:sin(t)/k,V0=abs(k)<1e-8?0.0:-2.0*h*h/k;
 float U=a.y+U0*cs+V0*ss+v*sn,V=a.z-U0*ss+V0*cs+v*c,r=1.0+k*v;
 vec2 normal=axisX?n.xz:vec2(n.z,-n.x);
 vec2 mappedNormal=vec2(normal.x*c/r+normal.y*sn,-normal.x*sn/r+normal.y*c);
 n.xz=axisX?mappedNormal:vec2(-mappedNormal.y,mappedNormal.x);
 n=normalize(n);p.xz=axisX?vec2(U,V):vec2(-V,U);
}
`;
export function createGpuBackbone(visual){
 let jointTex=texture(2,3),flexTex=texture(1,1),cageTex=texture(1,1),lastJoint=null,lastFlex=null,lastCage=null;
 const uniforms={sadieJointTex:{value:jointTex},sadieCageTex:{value:cageTex},sadieCageInfo:{value:new THREE.Vector4()},sadieCageOn:{value:0},sadieJointInfo:{value:new THREE.Vector4()},sadieJointRows:{value:3},sadieFlexTex:{value:flexTex},sadieFlexInfo:{value:new THREE.Vector4(0,0,1,1)},sadieFlexBounds:{value:new THREE.Vector4()},sadieFlexOn:{value:0},sadieElastic0:{value:new THREE.Vector4()},sadieElastic1:{value:new THREE.Vector4()},sadieElastic2:{value:new THREE.Vector4()}};
 const materials=new Map();
 function enrich(shader){
  Object.assign(shader.uniforms,uniforms);
  const normal=shader.vertexShader.includes('#include <defaultnormal_vertex>');
  shader.vertexShader=glsl+shader.vertexShader;
  if(normal)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vec3 sadieNormalPoint=position; sadieBackbone(sadieNormalPoint,objectNormal);')
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',normal?'#include <begin_vertex>\n transformed=sadieNormalPoint;':'#include <begin_vertex>\n vec3 sadieDummyNormal=vec3(0.0,1.0,0.0); sadieBackbone(transformed,sadieDummyNormal);')
 }
 function update(v){
  const j=v.joints,cage=v.cage;if(!j&&!cage)throw Error('GPU backbone requires a checked deformation field');
  uniforms.sadieElastic0.value.set(v.axis??0,v.sign??1,v.end??0,v.residual??0);
  if(v.axis===2){uniforms.sadieElastic1.value.set(v.xmin,v.xmax,v.zmin,v.zmax);uniforms.sadieElastic2.value.set(+!!v.xlo,+!!v.xhi,+!!v.zlo,+!!v.zhi)}
  else uniforms.sadieElastic1.value.set(v.crossMin??0,v.crossMax??0,+!!v.openMin,+!!v.openMax);
  uniforms.sadieCageOn.value=cage?1:0;
  if(cage&&cage!==lastCage){
   if(cageTex.image.width!==cage.width||cageTex.image.height!==cage.height){cageTex.dispose();cageTex=texture(cage.width,cage.height);uniforms.sadieCageTex.value=cageTex}
   const data=cageTex.image.data;for(let i=0;i<cage.width*cage.height;i++){data[i*4]=cage.data[i*2];data[i*4+1]=cage.data[i*2+1]}
   cageTex.needsUpdate=true;uniforms.sadieCageInfo.value.set(cage.minX,cage.minZ,cage.width,cage.height);lastCage=cage
  }
  if(cage)return;
  if(j!==lastJoint){
   const f=jointField(j),rows=f.segments.length+2;
   if(jointTex.image.height!==rows){jointTex.dispose();jointTex=texture(2,rows);uniforms.sadieJointTex.value=jointTex}
   const data=jointTex.image.data,segments=[f.before,...f.segments,f.after];
   for(let i=0;i<rows;i++){const s=segments[i],o=i*8;data[o]=s.origin??s.lo;data[o+1]=s.a;data[o+2]=s.b;data[o+3]=s.theta;data[o+4]=s.k}
   jointTex.needsUpdate=true;uniforms.sadieJointInfo.value.set(f.axis,f.center,f.lo,f.hi);uniforms.sadieJointRows.value=rows;lastJoint=j
  }
  const nodes=v.flexNodes??null;if(nodes!==lastFlex){const f=flexField(nodes);uniforms.sadieFlexOn.value=f?1:0;
   if(f){if(flexTex.image.width!==f.width||flexTex.image.height!==f.height){flexTex.dispose();flexTex=texture(f.width,f.height);uniforms.sadieFlexTex.value=flexTex}
    const data=flexTex.image.data;for(let i=0;i<f.width*f.height;i++){data[i*4]=f.data[i*2];data[i*4+1]=f.data[i*2+1]}
    flexTex.needsUpdate=true;uniforms.sadieFlexInfo.value.set(f.minX,f.minZ,f.width,f.height);uniforms.sadieFlexBounds.value.set(f.xmin,f.xmax,f.zmin,f.zmax)
   }lastFlex=nodes
  }
 }
 function material(base){
  if(materials.has(base))return materials.get(base);
  const m=base.clone(),key=base.customProgramCacheKey();m.onBeforeCompile=(shader,renderer)=>{base.onBeforeCompile.call(base,shader,renderer);enrich(shader)};
  m.customProgramCacheKey=()=>key+'|sadie-gpu-backbone-v4';materials.set(base,m);return m
 }
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 depth.onBeforeCompile=enrich;depth.customProgramCacheKey=()=> 'sadie-gpu-backbone-depth-v4';
 update(visual);
 return {update,material,depth,retainMaterials(bases){const keep=new Set(bases);for(const [base,m] of materials)if(!keep.has(base)){m.dispose();materials.delete(base)}},dispose(){jointTex.dispose();flexTex.dispose();cageTex.dispose();depth.dispose();for(const m of materials.values())m.dispose();materials.clear()}}
}
