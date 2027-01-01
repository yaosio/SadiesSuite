// Display-only GPU evaluation of the exact checked joint/flex field.
// The semantic model and collision/picking certificates remain CPU
// authoritative. Float32 vertex math is only the rendered representation.
import * as THREE from '../../vendor/three.module.min.js';
import {jointField,flexField} from '../model/index.js?v=0.16.10';
const texture=(width,height)=>{
 const t=new THREE.DataTexture(new Float32Array(width*height*4),width,height,THREE.RGBAFormat,THREE.FloatType);
 t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t
};
const glsl=`
uniform sampler2D sadieJointTex;
uniform vec4 sadieJointInfo;
uniform float sadieJointRows;
uniform sampler2D sadieFlexTex;
uniform vec4 sadieFlexInfo;
uniform vec4 sadieFlexBounds;
uniform float sadieFlexOn;
vec2 sadieFlexAt(vec2 grid){
 return texture2D(sadieFlexTex,(grid-sadieFlexInfo.xy+vec2(1.5))/sadieFlexInfo.zw).xy;
}
void sadieBackbone(inout vec3 p,inout vec3 n){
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
 let jointTex=texture(2,3),flexTex=texture(1,1),lastJoint=null,lastFlex=null;
 const uniforms={sadieJointTex:{value:jointTex},sadieJointInfo:{value:new THREE.Vector4()},sadieJointRows:{value:3},sadieFlexTex:{value:flexTex},sadieFlexInfo:{value:new THREE.Vector4(0,0,1,1)},sadieFlexBounds:{value:new THREE.Vector4()},sadieFlexOn:{value:0}};
 const materials=new Map();
 function enrich(shader){
  Object.assign(shader.uniforms,uniforms);
  const normal=shader.vertexShader.includes('#include <beginnormal_vertex>');
  shader.vertexShader=glsl+shader.vertexShader;
  if(normal)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vec3 sadieNormalPoint=position; sadieBackbone(sadieNormalPoint,objectNormal);')
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec3 sadieDummyNormal=vec3(0.0,1.0,0.0); sadieBackbone(transformed,sadieDummyNormal);')
 }
 function update(v){
  const j=v.joints;if(!j)throw Error('GPU backbone requires checked joints');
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
  m.customProgramCacheKey=()=>key+'|sadie-gpu-backbone-v1';materials.set(base,m);return m
 }
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 depth.onBeforeCompile=enrich;depth.customProgramCacheKey=()=> 'sadie-gpu-backbone-depth-v1';
 update(visual);
 return {update,material,depth,dispose(){jointTex.dispose();flexTex.dispose();depth.dispose();for(const m of materials.values())m.dispose();materials.clear()}}
}
