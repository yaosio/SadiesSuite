// Camera-exact static color + depth snapshot for animated residents.
// It never approximates a changed view or a changed scene. Dynamic quads
// are depth-tested against the restored depth buffer, not composited on top.
import * as THREE from '../../vendor/three.module.min.js';
const V='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const F=`
 uniform sampler2D colorImage;
 uniform sampler2D depthImage;
 varying vec2 vUv;
 void main(){gl_FragDepth=texture2D(depthImage,vUv).r;gl_FragColor=texture2D(colorImage,vUv);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
export function createActorFrameCache(renderer,{maxBytes=24*1024*1024}={}){
 let target=null,key=null,captures=0,hits=0,bytes=0,failed=false;
 const screen=new THREE.Scene(),camera=new THREE.Camera(),overlay=new THREE.Scene(),geom=new THREE.PlaneGeometry(2,2);
 const mat=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:{colorImage:{value:null},depthImage:{value:null}},depthTest:true,depthWrite:true,depthFunc:THREE.AlwaysDepth,toneMapped:true});
 const quad=new THREE.Mesh(geom,mat);quad.frustumCulled=false;screen.add(quad);
 function drop(){target?.dispose();target=null;key=null;bytes=0}
 function prepare(w,h){
  if(failed||w*h*8>maxBytes)return false;
  if(target?.width===w&&target?.height===h)return true;
  drop();const sampleBudget=Math.min(renderer.capabilities.maxSamples??0,Math.max(0,Math.floor(maxBytes/(w*h*8))-1)),samples=sampleBudget>=4?4:sampleBudget>=2?2:0;
  target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true,depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType),minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,samples});
  target.texture.generateMipmaps=false;target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
  mat.uniforms.colorImage.value=target.texture;mat.uniforms.depthImage.value=target.depthTexture;bytes=w*h*8*(samples+1);
  return true
 }
 function render(scene,viewCamera,actorRoot,stamp,w,h){
  if(!prepare(w,h))return null;
  const same=key&&key.plan===stamp.plan&&key.view===stamp.view&&key.material===stamp.material&&key.shadows===stamp.shadows;
  const auto=renderer.autoClear,oldTarget=renderer.getRenderTarget(),parent=actorRoot.parent;
  let calls=0,triangles=0;
  try{
   // Remove the live actor group before static capture; cached depth is
   // exclusively the world, including opaque roofs and walls.
   overlay.add(actorRoot);
   if(!same){renderer.setRenderTarget(target);renderer.autoClear=true;renderer.render(scene,viewCamera);calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;key=stamp;captures++}else hits++;
   renderer.setRenderTarget(oldTarget);renderer.autoClear=true;renderer.render(screen,camera);calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;
   renderer.autoClear=false;renderer.render(overlay,viewCamera);calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;
   return {calls,triangles,hit:!!same};
  }catch(e){failed=true;drop();console.warn('Actor frame cache disabled:',e);return null}
  finally{renderer.setRenderTarget(oldTarget);renderer.autoClear=auto;parent.add(actorRoot)}
 }
 return Object.freeze({render,invalidate(){key=null},drop,stats:()=>({actorCacheCaptures:captures,actorCacheHits:hits,actorCacheBytes:bytes,actorCacheFailed:failed}),dispose(){drop();geom.dispose();mat.dispose()}})
}
