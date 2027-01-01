import * as THREE from '../../vendor/three.module.min.js';

// Reusable color+depth representation of one local asset at a fixed
// camera/light orientation. Translations and uniform scales are free;
// callers choose an orientation-specific atlas or exact nearby mesh.
// The same captured asset can move independently of static world tiles.
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export function createDepthImpostor(renderer,sourceScene,view,{span=3,resolution=128,distance=10,near=.1,far=20,capacity=512}={}){
 const cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),c=Math.cos(view.yaw),s=Math.sin(view.yaw),right=[c,0,-s],up=[-s*sp,cp,-c*sp],toward=[s*cp,sp,c*cp],bake=new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,near,far);
 bake.position.set(...toward.map(x=>x*distance));bake.lookAt(0,0,0);bake.updateMatrixWorld(true);
 const target=new THREE.WebGLRenderTarget(resolution,resolution,{depthBuffer:true,depthTexture:new THREE.DepthTexture(resolution,resolution,THREE.UnsignedIntType),minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});target.texture.generateMipmaps=false;target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
 const previous=renderer.getRenderTarget(),auto=renderer.autoClear;renderer.setRenderTarget(target);renderer.autoClear=true;try{renderer.render(sourceScene,bake)}finally{renderer.setRenderTarget(previous);renderer.autoClear=auto}
 const geometry=new THREE.InstancedBufferGeometry(),plane=new THREE.PlaneGeometry(2,2);geometry.index=plane.index;for(const [k,v] of Object.entries(plane.attributes))geometry.setAttribute(k,v);
 const rect=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4),depth=new THREE.InstancedBufferAttribute(new Float32Array(capacity*2),2);geometry.setAttribute('instanceRect',rect);geometry.setAttribute('instanceDepth',depth);
 const material=new THREE.ShaderMaterial({uniforms:{colorTile:{value:target.texture},depthTile:{value:target.depthTexture}},vertexShader:`
 attribute vec4 instanceRect;attribute vec2 instanceDepth;varying vec2 vUv;varying vec2 vDepth;
 void main(){vUv=uv;vDepth=instanceDepth;gl_Position=vec4(mix(instanceRect.x,instanceRect.y,uv.x),mix(instanceRect.z,instanceRect.w,uv.y),0.,1.);}
 `,fragmentShader:`
 uniform sampler2D colorTile;uniform sampler2D depthTile;varying vec2 vUv;varying vec2 vDepth;
 void main(){float z=texture2D(depthTile,vUv).r;if(z>=.9999999)discard;gl_FragDepth=clamp(z*vDepth.x+vDepth.y,0.,1.);gl_FragColor=texture2D(colorTile,vUv);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }
 `,depthTest:true,depthWrite:true,transparent:false,toneMapped:true});
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;
 function update(instances,frame,mainNear=.1,mainFar=frame.far??1000){
  if(instances.length>capacity)throw Error('Impostor capacity exceeded');const w=frame.verticalSpan*frame.aspect,h=frame.verticalSpan,range=mainFar-mainNear,centerR=dot(right,frame.target),centerU=dot(up,frame.target),mainD=frame.distance+dot(toward,frame.target);
  for(let i=0;i<instances.length;i++){const {position,scale=1}=instances[i],cx=(dot(right,position)-centerR)*2/w,cy=(dot(up,position)-centerU)*2/h,rx=span*scale/w,ry=span*scale/h;rect.setXYZW(i,cx-rx,cx+rx,cy-ry,cy+ry);depth.setXY(i,scale*(far-near)/range,(mainD-dot(toward,position)-scale*distance+scale*near-mainNear)/range)}
  geometry.instanceCount=instances.length;rect.needsUpdate=depth.needsUpdate=true;return mesh
 }
 return Object.freeze({mesh,update,estimatedTargetBytes:resolution*resolution*8,dispose(){geometry.dispose();plane.dispose();material.dispose();target.dispose()}})
}
