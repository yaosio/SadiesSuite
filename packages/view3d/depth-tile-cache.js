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
 uniform vec4 rect;uniform vec4 uvRect;varying vec2 vUv;
 void main(){vUv=uvRect.xy+uv*uvRect.zw;gl_Position=vec4(mix(rect.x,rect.y,uv.x),mix(rect.z,rect.w,uv.y),0.,1.);}
 `,fragmentShader=`
 uniform sampler2D colorTile;uniform sampler2D depthTile;uniform vec2 depthTransform;varying vec2 vUv;
 void main(){float z=texture2D(depthTile,vUv).r;if(z>=.9999999)discard;gl_FragDepth=clamp(z*depthTransform.x+depthTransform.y,0.,1.);gl_FragColor=texture2D(colorTile,vUv);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
 let angle=null,serial=0,layout=null,ready=false,bakes=0,hits=0,invalidated=0,capturePasses=0,targetBytes=0;
 function remove(k){const a=atlas.get(k);if(!a)return;display.remove(a.quad);a.quad.material.dispose();if(--a.shared.refs===0){a.shared.target.dispose();targetBytes-=a.shared.bytes}atlas.delete(k)}
 function clear(){for(const k of [...atlas.keys()])remove(k);ready=false;layout=null}
 function invalidate(rects){for(const [k,a] of atlas)for(const r of rects)if(a.x*span<r[1]+worldGuard&&(a.x+1)*span>r[0]-worldGuard&&a.y*span<r[3]+worldGuard&&(a.y+1)*span>r[2]-worldGuard){remove(k);invalidated++;break}ready=false}
 // Adjacent cold tiles share one render target and a single scene
 // traversal. A tile retains an independent UV rectangle and lifetime.
 // Internal edges sample real neighboring pixels instead of padding.
 function capture(scene,tiles,projection){
  const x=Math.min(...tiles.map(t=>t.x)),y=Math.min(...tiles.map(t=>t.y)),cols=Math.max(...tiles.map(t=>t.x))-x+1,rows=Math.max(...tiles.map(t=>t.y))-y+1,w=cols*resolution+2*guard,h=rows*resolution+2*guard;
  const target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true,depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType),minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});target.texture.generateMipmaps=false;target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
  bake.position.set(...projection.toward.map(n=>n*distance));bake.lookAt(0,0,0);bake.left=x*span-worldGuard;bake.right=(x+cols)*span+worldGuard;bake.bottom=y*span-worldGuard;bake.top=(y+rows)*span+worldGuard;bake.updateProjectionMatrix();bake.updateMatrixWorld(true);
  const old=renderer.getRenderTarget(),auto=renderer.autoClear;renderer.setRenderTarget(target);renderer.autoClear=true;
  try{renderer.render(scene,bake)}catch(e){target.dispose();throw e}finally{renderer.setRenderTarget(old);renderer.autoClear=auto}
  const shared={target,refs:tiles.length,bytes:w*h*8};targetBytes+=shared.bytes;capturePasses++;
  for(const tile of tiles){
   const material=new THREE.ShaderMaterial({uniforms:{rect:{value:new THREE.Vector4()},uvRect:{value:new THREE.Vector4((guard+(tile.x-x)*resolution)/w,(guard+(tile.y-y)*resolution)/h,resolution/w,resolution/h)},colorTile:{value:target.texture},depthTile:{value:target.depthTexture},depthTransform:{value:new THREE.Vector2(1,0)}},vertexShader,fragmentShader,depthWrite:true,depthTest:true,depthFunc:THREE.AlwaysDepth,transparent:false,toneMapped:true});
   const quad=new THREE.Mesh(plane,material);quad.frustumCulled=false;quad.visible=false;display.add(quad);atlas.set(tile.key,{...tile,shared,quad,used:++serial});bakes++
  }
 }
 // Limit cold captures per frame. The caller renders the ordinary live
 // scene until every visible tile has a current version.
 function prepare(scene,view,frame,{maxNew=2,bootstrap=false,mainNear=.1,mainFar=frame.far??1300}={}){
  const key=view.yaw+':'+view.pitch;if(angle!==key){clear();angle=key}
  layout=tileProjection(view,frame,span);if(layout.tiles.length>maxTiles){ready=false;return false}
  const wanted=new Set(layout.tiles.map(t=>t.key)),pending=layout.tiles.filter(t=>!atlas.has(t.key)),newKeys=new Set();let remaining=maxNew;const transform=tileDepthTransform(view,frame,distance,near,far,mainNear,mainFar);
  for(const a of atlas.values())a.quad.visible=false;
  // On a totally cold view there is no complete default framebuffer to
  // retain. A single rectangular atlas for a modest viewport avoids
  // drawing the entire live fallback plus rendering the same scene
  // again into multiple separate targets. Later edits remain tile-local.
  if(bootstrap&&maxNew>0&&pending.length===layout.tiles.length&&pending.length<=20){
   const max=renderer.capabilities.maxTextureSize,cols=Math.max(...pending.map(t=>t.x))-Math.min(...pending.map(t=>t.x))+1,rows=Math.max(...pending.map(t=>t.y))-Math.min(...pending.map(t=>t.y))+1;
   if(cols*resolution+2*guard<=max&&rows*resolution+2*guard<=max){capture(scene,pending,layout);for(const t of pending)newKeys.add(t.key);pending.length=0;remaining=0}
  }
  while(remaining>0&&pending.length){
   const t=pending.shift(),group=[t],canPair=2*resolution+2*guard<=renderer.capabilities.maxTextureSize;
   if(canPair&&remaining>=4){
    const positions=[[t.x+1,t.y],[t.x,t.y+1],[t.x+1,t.y+1]],indices=positions.map(([x,y])=>pending.findIndex(v=>v.x===x&&v.y===y));
    if(indices.every(i=>i>=0)){for(const i of indices.sort((a,b)=>b-a))group.push(pending.splice(i,1)[0])}
   }
   if(canPair&&remaining>=2&&group.length===1){const i=pending.findIndex(v=>Math.abs(v.x-t.x)+Math.abs(v.y-t.y)===1);if(i>=0)group.push(pending.splice(i,1)[0])}
   capture(scene,group,layout);remaining-=group.length;for(const v of group)newKeys.add(v.key)
  }
  for(const t of layout.tiles){const a=atlas.get(t.key);if(a&&!newKeys.has(t.key))hits++;
   if(a){a.used=++serial;a.quad.visible=true;a.quad.material.uniforms.rect.value.set(...t.rect);a.quad.material.uniforms.depthTransform.value.set(...transform)}
  }
  const stale=[...atlas.values()].filter(a=>!wanted.has(a.key)).sort((a,b)=>a.used-b.used);while((atlas.size>maxTiles||targetBytes>maxTiles*size*size*8)&&stale.length)remove(stale.shift().key);
  ready=layout.tiles.every(t=>atlas.has(t.key));return ready
 }
 // Writes the static depth into the main buffer. Render live objects
 // with autoClear=false and their ordinary main world camera afterwards.
 function render(){if(!ready)return false;const auto=renderer.autoClear;renderer.autoClear=false;renderer.clear(true,true,true);try{renderer.render(display,camera)}finally{renderer.autoClear=auto}return true}
 return Object.freeze({prepare,render,invalidate,clear,missing(view,frame){const tiles=tileProjection(view,frame,span).tiles;if(angle!==view.yaw+':'+view.pitch)return tiles.length;return tiles.filter(t=>!atlas.has(t.key)).length},stats:()=>({bakes,hits,invalidated,resident:atlas.size,visible:layout?.tiles.length??0,ready,capturePasses,estimatedTargetBytes:targetBytes}),dispose(){clear();plane.dispose()}})
}
