import * as THREE from '../../vendor/three.module.min.js';

// World-projected tiles for a restricted orthographic camera. Color and
// linear orthographic depth are cached together; live objects can then
// use the ordinary depth test in front of or behind static scenery.
// A tile never contains the live scene. Capture uses a stable light and
// fixed clip range, independent of pan and zoom.
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export function tileProjection(view,frame,span){
 const c=Math.cos(view.yaw),s=Math.sin(view.yaw),cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),right=[c,0,-s],up=[-s*sp,cp,-c*sp],toward=[s*cp,sp,c*cp];
 const center=[dot(right,frame.target),dot(up,frame.target)],width=frame.verticalSpan*frame.aspect,height=frame.verticalSpan,left=center[0]-width/2,bottom=center[1]-height/2;
 const x0=Math.floor(left/span),x1=Math.ceil((left+width)/span),y0=Math.floor(bottom/span),y1=Math.ceil((bottom+height)/span),tiles=[];
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)tiles.push({x,y,key:x+':'+y,rect:[(x*span-left)*2/width-1,((x+1)*span-left)*2/width-1,(y*span-bottom)*2/height-1,((y+1)*span-bottom)*2/height-1]});
 return {right,up,toward,tiles}
}
export function tileDepthTransform(view,frame,bakeDistance,bakeNear,bakeFar,mainNear,mainFar){
 const cp=Math.cos(view.pitch),toward=[Math.sin(view.yaw)*cp,Math.sin(view.pitch),Math.cos(view.yaw)*cp],range=mainFar-mainNear;
 return [(bakeFar-bakeNear)/range,(frame.distance+dot(toward,frame.target)-bakeDistance+bakeNear-mainNear)/range]
}
export function createDepthTileCache(renderer,{span=16,resolution=256,maxTiles=40,distance=650,near=.1,far=1300}={}){
 if(span<=0||resolution<8||maxTiles<1||far<=near)throw Error('Invalid static tile cache');
 const guard=1,size=resolution+2*guard,worldGuard=span*guard/resolution,atlas=new Map(),bake=new THREE.OrthographicCamera(-1,1,1,-1,near,far),display=new THREE.Scene(),camera=new THREE.Camera(),plane=new THREE.PlaneGeometry(2,2);
 const vertexShader=`
 uniform vec4 rect;uniform vec2 uvInset;varying vec2 vUv;
 void main(){vUv=uvInset.x+uv*uvInset.y;gl_Position=vec4(mix(rect.x,rect.y,uv.x),mix(rect.z,rect.w,uv.y),0.,1.);}
 `,fragmentShader=`
 uniform sampler2D colorTile;uniform sampler2D depthTile;uniform vec2 depthTransform;varying vec2 vUv;
 void main(){float z=texture2D(depthTile,vUv).r;if(z>=.9999999)discard;gl_FragDepth=clamp(z*depthTransform.x+depthTransform.y,0.,1.);gl_FragColor=texture2D(colorTile,vUv);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 let angle=null,serial=0,layout=null,ready=false,bakes=0,hits=0,invalidated=0;
 function remove(k){const a=atlas.get(k);if(!a)return;display.remove(a.quad);a.quad.material.dispose();a.target.dispose();atlas.delete(k)}
 function clear(){for(const k of [...atlas.keys()])remove(k);ready=false;layout=null}
 function invalidate(rects){for(const [k,a] of atlas)for(const r of rects)if(a.x*span<r[1]+worldGuard&&(a.x+1)*span>r[0]-worldGuard&&a.y*span<r[3]+worldGuard&&(a.y+1)*span>r[2]-worldGuard){remove(k);invalidated++;break}ready=false}
 function capture(scene,tile,projection){
  const target=new THREE.WebGLRenderTarget(size,size,{depthBuffer:true,depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedIntType),minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});target.texture.generateMipmaps=false;target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
  bake.position.set(...projection.toward.map(n=>n*distance));bake.lookAt(0,0,0);bake.left=tile.x*span-worldGuard;bake.right=(tile.x+1)*span+worldGuard;bake.bottom=tile.y*span-worldGuard;bake.top=(tile.y+1)*span+worldGuard;bake.updateProjectionMatrix();bake.updateMatrixWorld(true);
  const old=renderer.getRenderTarget(),auto=renderer.autoClear;renderer.setRenderTarget(target);renderer.autoClear=true;
  try{renderer.render(scene,bake)}finally{renderer.setRenderTarget(old);renderer.autoClear=auto}
  const material=new THREE.ShaderMaterial({uniforms:{rect:{value:new THREE.Vector4()},uvInset:{value:new THREE.Vector2(guard/size,resolution/size)},colorTile:{value:target.texture},depthTile:{value:target.depthTexture},depthTransform:{value:new THREE.Vector2(1,0)}},vertexShader,fragmentShader,depthWrite:true,depthTest:true,depthFunc:THREE.AlwaysDepth,transparent:false,toneMapped:true});
  const quad=new THREE.Mesh(plane,material);quad.frustumCulled=false;quad.visible=false;display.add(quad);const a={...tile,target,quad,used:++serial};atlas.set(tile.key,a);bakes++;return a
 }
 // Limit cold captures per frame. The caller renders the ordinary live
 // scene until every visible tile has a current version.
 function prepare(scene,view,frame,{maxNew=2,mainNear=.1,mainFar=frame.far??1300}={}){
  const key=view.yaw+':'+view.pitch;if(angle!==key){clear();angle=key}
  layout=tileProjection(view,frame,span);if(layout.tiles.length>maxTiles){ready=false;return false}
  const wanted=new Set(layout.tiles.map(t=>t.key));let made=0;const transform=tileDepthTransform(view,frame,distance,near,far,mainNear,mainFar);
  for(const a of atlas.values())a.quad.visible=false;
  for(const t of layout.tiles){let a=atlas.get(t.key);if(!a&&made<maxNew){a=capture(scene,t,layout);made++}else if(a)hits++;
   if(a){a.used=++serial;a.quad.visible=true;a.quad.material.uniforms.rect.value.set(...t.rect);a.quad.material.uniforms.depthTransform.value.set(...transform)}
  }
  const stale=[...atlas.values()].filter(a=>!wanted.has(a.key)).sort((a,b)=>a.used-b.used);while(atlas.size>maxTiles&&stale.length)remove(stale.shift().key);
  ready=layout.tiles.every(t=>atlas.has(t.key));return ready
 }
 // Writes the static depth into the main buffer. Render live objects
 // with autoClear=false and their ordinary main world camera afterwards.
 function render(){if(!ready)return false;const auto=renderer.autoClear;renderer.autoClear=false;renderer.clear(true,true,true);try{renderer.render(display,camera)}finally{renderer.autoClear=auto}return true}
 return Object.freeze({prepare,render,invalidate,clear,missing(view,frame){const tiles=tileProjection(view,frame,span).tiles;if(angle!==view.yaw+':'+view.pitch)return tiles.length;return tiles.filter(t=>!atlas.has(t.key)).length},stats:()=>({bakes,hits,invalidated,resident:atlas.size,visible:layout?.tiles.length??0,ready,estimatedTargetBytes:atlas.size*size*size*8}),dispose(){clear();plane.dispose()}})
}
