import * as THREE from '../../vendor/three.module.min.js';
import {changedOverviewRecords,dirtyOverviewRegion} from './overview-dirty.js?v=0.17.34';
// Fixed-angle distant town image, rendered entirely on the GPU. There is
// no readback or invented substitute geometry; the ordinary scene is the
// exact source. The original meshes stay available to the picking adapter.
export const OVERVIEW_SPAN=136;
export const overviewResolution=maxTextureSize=>Math.min(2048,maxTextureSize);
export function overviewSharpEnough(pixelWidth,frame,maxTextureSize,span=OVERVIEW_SPAN){return pixelWidth/(frame.verticalSpan*frame.aspect)<=overviewResolution(maxTextureSize)/span*1.15}
export function overviewUV(state,frame,span=OVERVIEW_SPAN,center=[0,0]){
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),[x,y,z]=frame.target;
 const right=x*cx-z*sx,up=-x*sx*sp+y*cp-z*cx*sp,rx=frame.verticalSpan*frame.aspect/span,ry=frame.verticalSpan/span;
 return {repeat:[rx,ry],offset:[.5+(right-center[0])/span-rx/2,.5+(up-center[1])/span-ry/2]};
}
export function overviewCovers(state,frame,span=OVERVIEW_SPAN,center=[0,0]){
 const {offset,repeat}=overviewUV(state,frame,span,center);
 return offset.every((v,i)=>v>=-1e-9&&v+repeat[i]<=1+1e-9);
}
// Sharp bounded capture window in the actual camera's projected plane.
// Preserve the previous window throughout a covered pan. The world radius
// does not determine texture density, nor does an off-center town.
export function selectOverviewWindow(state,frame,pixelWidth,maxTextureSize,previous=null){
 if(previous?.yaw===state.yaw&&previous.pitch===state.pitch&&overviewSharpEnough(pixelWidth,frame,previous.resolution??maxTextureSize,previous.span)&&overviewCovers(state,frame,previous.span,previous.center))return previous;
 const extent=Math.max(frame.verticalSpan,frame.verticalSpan*frame.aspect);
 const fits=[256,320,480,640,960,1280,2000].filter(span=>span>=extent*1.20&&overviewSharpEnough(pixelWidth,frame,maxTextureSize,span));
 const span=fits.find(s=>s>=extent*1.45)??fits[0];if(!span)return null;
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),[x,y,z]=frame.target,step=Math.max(8,Math.min(64,(span-extent)/3));
 const center=[x*cx-z*sx,-x*sx*sp+y*cp-z*cx*sp].map(n=>Math.round(n/step)*step);
 const resolution=Math.min(overviewResolution(maxTextureSize),Math.max(128,Math.ceil(pixelWidth*span/(frame.verticalSpan*frame.aspect)/128)*128));
 return overviewCovers(state,frame,span,center)?{span,center,resolution,yaw:state.yaw,pitch:state.pitch}:null
}
export function overviewCaptureRegion(state,window){
 const {span,center}=window,sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
 return {right:[cx,0,-sx],up:[-sx*sp,cp,-cx*sp],left:center[0]-span/2,rightEdge:center[0]+span/2,bottom:center[1]-span/2,top:center[1]+span/2}
}
export function createOverviewCache(renderer,{partial=true,span=OVERVIEW_SPAN,center=[0,0],worldSafe=false,resolution=null}={}){
 if(!Number.isFinite(span)||span<=0||!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite))throw Error('Invalid overview window.');if(center.some(n=>n!==0))partial=false;
 const tiles=32,side=resolution??overviewResolution(renderer.capabilities.maxTextureSize);if(!Number.isInteger(side)||side<8||side>overviewResolution(renderer.capabilities.maxTextureSize))throw Error('Invalid overview resolution');const target=new THREE.WebGLRenderTarget(side,side,{depthBuffer:true});
 target.texture.minFilter=THREE.LinearFilter;target.texture.magFilter=THREE.LinearFilter;target.texture.generateMipmaps=false;
 const bake=new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,Math.max(worldSafe?1300:360,span*2.3));
 const display=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
 const material=new THREE.MeshBasicMaterial({map:target.texture,depthTest:false,depthWrite:false,toneMapped:true}),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);display.add(quad);
 let key=null,previousRecords=null;
 function capture(scene,state,snapshot,records,forceFull=false){
  const dist=Math.max(worldSafe?650:150,span*.95),sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
  const x=center[0]*cx-center[1]*sx*sp,y=center[1]*cp,z=-center[0]*sx-center[1]*cx*sp;bake.position.set(x+dist*cp*sx,y+dist*sp,z+dist*cp*cx);bake.lookAt(x,y,z);bake.updateMatrixWorld(true);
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
  const uv=overviewUV(state,frame,span,center);target.texture.repeat.set(...uv.repeat);target.texture.offset.set(...uv.offset);
  renderer.render(display,camera);
 }
 return Object.freeze({matches:(s,d)=>key?.snapshot===d&&key.yaw===s.yaw&&key.pitch===s.pitch,capture,render,stats:()=>({resolution:side,span,center:[...center],estimatedTargetBytes:side*side*8}),dispose(){target.dispose();quad.geometry.dispose();material.dispose()}});
}
