import * as THREE from '../../vendor/three.module.min.js';
import {changedOverviewRecords,dirtyOverviewRegion} from './overview-dirty.js?v=0.17.23';
// Fixed-angle distant town image, rendered entirely on the GPU. There is
// no readback or invented substitute geometry; the ordinary scene is the
// exact source. The original meshes stay available to the picking adapter.
export const OVERVIEW_SPAN=136;
export const overviewResolution=maxTextureSize=>Math.min(2048,maxTextureSize);
export function overviewSharpEnough(pixelWidth,frame,maxTextureSize,span=OVERVIEW_SPAN){return pixelWidth/(frame.verticalSpan*frame.aspect)<=overviewResolution(maxTextureSize)/span*1.15}
export function overviewUV(state,frame,span=OVERVIEW_SPAN){
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),[x,y,z]=frame.target;
 const right=x*cx-z*sx,up=-x*sx*sp+y*cp-z*cx*sp,rx=frame.verticalSpan*frame.aspect/span,ry=frame.verticalSpan/span;
 return {repeat:[rx,ry],offset:[.5+right/span-rx/2,.5+up/span-ry/2]};
}
export function overviewCovers(state,frame,span=OVERVIEW_SPAN){
 const {offset,repeat}=overviewUV(state,frame,span);
 return offset.every((v,i)=>v>=-1e-9&&v+repeat[i]<=1+1e-9);
}
export function createOverviewCache(renderer,{partial=true,span=OVERVIEW_SPAN}={}){
 if(!Number.isFinite(span)||span<=0)throw Error('Invalid overview span.');
 const tiles=32,side=overviewResolution(renderer.capabilities.maxTextureSize),target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:true});
 target.texture.minFilter=THREE.LinearFilter;target.texture.magFilter=THREE.LinearFilter;target.texture.generateMipmaps=false;
 const bake=new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,Math.max(360,span*2.3));
 const display=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
 const material=new THREE.MeshBasicMaterial({map:target.texture,depthTest:false,depthWrite:false,toneMapped:true}),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);display.add(quad);
 let key=null,previousRecords=null;
 function capture(scene,state,snapshot,records,forceFull=false){
  const dist=Math.max(150,span*.95),sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
  bake.position.set(dist*cp*sx,dist*sp,dist*cp*cx);bake.lookAt(0,0,0);bake.updateMatrixWorld(true);
  target.texture.repeat.set(1,1);target.texture.offset.set(0,0);
  const sameAngle=key?.yaw===state.yaw&&key?.pitch===state.pitch,incremental=partial&&!forceFull&&sameAngle&&previousRecords;
  let region=null;
  if(incremental){
   const changed=changedOverviewRecords(previousRecords,records);
   if(!changed.length){key={snapshot,yaw:state.yaw,pitch:state.pitch};previousRecords=records;return {tiles:0,calls:0}}
   region=dirtyOverviewRegion(changed,state,{span,tiles});
  }
  if(!region||region.tiles>tiles*tiles/4)region={x0:0,y0:0,x1:tiles,y1:tiles,tiles:tiles*tiles};
  const px=n=>Math.round(n*side/tiles),x0=px(region.x0),x1=px(region.x1),y0=px(region.y0),y1=px(region.y1);
  bake.left=span*(x0/side-.5);bake.right=span*(x1/side-.5);bake.bottom=span*(y0/side-.5);bake.top=span*(y1/side-.5);bake.updateProjectionMatrix();
  target.viewport.set(x0,y0,x1-x0,y1-y0);target.scissor.set(x0,y0,x1-x0,y1-y0);target.scissorTest=true;
  renderer.setRenderTarget(target);let calls=0;
  try{renderer.render(scene,bake);calls=renderer.info.render.calls}
  finally{renderer.setRenderTarget(null);target.viewport.set(0,0,side,side);target.scissor.set(0,0,side,side);target.scissorTest=false}
  key={snapshot,yaw:state.yaw,pitch:state.pitch};previousRecords=records;return {tiles:region.tiles,calls};
 }
 function render(state,frame){
  const uv=overviewUV(state,frame,span);target.texture.repeat.set(...uv.repeat);target.texture.offset.set(...uv.offset);
  renderer.render(display,camera);
 }
 return Object.freeze({matches:(s,d)=>key?.snapshot===d&&key.yaw===s.yaw&&key.pitch===s.pitch,capture,render,dispose(){target.dispose();quad.geometry.dispose();material.dispose()}});
}
