import * as THREE from '../../vendor/three.module.min.js';
// Fixed-angle distant town image, rendered entirely on the GPU. There is
// no readback or invented substitute geometry; the ordinary scene is the
// exact source. The original meshes stay available to the picking adapter.
export const OVERVIEW_SPAN=136;
export const overviewResolution=maxTextureSize=>Math.min(2048,maxTextureSize);
export function overviewSharpEnough(pixelWidth,frame,maxTextureSize){return pixelWidth/(frame.verticalSpan*frame.aspect)<=overviewResolution(maxTextureSize)/OVERVIEW_SPAN*1.15}
export function overviewUV(state,frame){
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),[x,y,z]=frame.target;
 const right=x*cx-z*sx,up=-x*sx*sp+y*cp-z*cx*sp,rx=frame.verticalSpan*frame.aspect/OVERVIEW_SPAN,ry=frame.verticalSpan/OVERVIEW_SPAN;
 return {repeat:[rx,ry],offset:[.5+right/OVERVIEW_SPAN-rx/2,.5+up/OVERVIEW_SPAN-ry/2]};
}
export function createOverviewCache(renderer){
 const span=OVERVIEW_SPAN,side=overviewResolution(renderer.capabilities.maxTextureSize),target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:true});
 target.texture.minFilter=THREE.LinearFilter;target.texture.magFilter=THREE.LinearFilter;target.texture.generateMipmaps=false;
 const bake=new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,360);
 const display=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
 const material=new THREE.MeshBasicMaterial({map:target.texture,depthTest:false,depthWrite:false,toneMapped:true}),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);display.add(quad);
 let key=null;
 function capture(scene,state,snapshot){
  const dist=150,sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
  bake.position.set(dist*cp*sx,dist*sp,dist*cp*cx);bake.lookAt(0,0,0);bake.updateMatrixWorld(true);
  target.texture.repeat.set(1,1);target.texture.offset.set(0,0);
  renderer.setRenderTarget(target);try{renderer.render(scene,bake)}finally{renderer.setRenderTarget(null)}
  key={snapshot,yaw:state.yaw,pitch:state.pitch};
 }
 function render(state,frame){
  const uv=overviewUV(state,frame);target.texture.repeat.set(...uv.repeat);target.texture.offset.set(...uv.offset);
  renderer.render(display,camera);
 }
 return Object.freeze({matches:(s,d)=>key?.snapshot===d&&key.yaw===s.yaw&&key.pitch===s.pitch,capture,render,dispose(){target.dispose();quad.geometry.dispose();material.dispose()}});
}
