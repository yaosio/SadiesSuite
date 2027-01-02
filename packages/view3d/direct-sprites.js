// One shared atlas and two instanced draws for ambient illustrated residents.
// All motion is derived from the checked road network; no save mutations.
import * as THREE from '../../vendor/three.module.min.js';
import {loadTownWalkers} from '../model/index.js?v=0.17.29';
import {CHARACTER_SPRITE_ATLAS} from './character-sprite-atlas.js?v=0.17.29';

const createTownWalkers=await loadTownWalkers();
const LIMIT=56,{cols:COLS,rows:ROWS,frames:rows}=CHARACTER_SPRITE_ATLAS, ATLAS_URL=new URL('../../content/character-sprites/town-character-atlas.webp',import.meta.url);

const VERTEX=`
 attribute vec3 iCenter;
 attribute vec2 iStyle;
 attribute float iFrame;
 varying vec2 vUv;
 void main(){
   vec4 v=modelViewMatrix*vec4(iCenter,1.);
   v.xy+=vec2(position.x,position.y-.037)*iStyle.x;
   float u=iStyle.y>.5?1.-uv.x:uv.x;
   vec2 cell=vec2(mod(iFrame,${COLS}.),floor(iFrame/${COLS}.));
   vUv=vec2((cell.x+u)/${COLS}.,1.-(cell.y+1.-uv.y)/${ROWS}.);
   gl_Position=projectionMatrix*v;
 }`;
const FRAGMENT=`
 uniform sampler2D atlas;
 varying vec2 vUv;
 void main(){
   vec4 c=texture2D(atlas,vUv);
   if(c.a<.44) discard;
   gl_FragColor=vec4(c.rgb,c.a);
   #include <colorspace_fragment>
 }`;
const SHADOW_VERTEX=`
 attribute vec3 iCenter;
 attribute vec2 iStyle;
 varying vec2 vUv;
 void main(){
   vec3 p=iCenter+vec3(position.x*iStyle.x*.75,0.,(position.y-.5)*iStyle.x*.55);
   vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
const SHADOW_FRAGMENT=`
 varying vec2 vUv;
 void main(){vec2 v=(vUv-vec2(.5))*2.;float a=.19*(1.-smoothstep(.12,1.,dot(v,v)));if(a<.003)discard;gl_FragColor=vec4(.13,.19,.09,a);#include <colorspace_fragment>
 }`.replace(';#include',';\n #include');
function geometry(){
 const g=new THREE.InstancedBufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,2,1,3]);
 return g
}
export function spriteDirection(dx,dz,m,prior){
 const right=dx*m[0]+dz*m[2],toward=(dx*m[8]+dz*m[10])/Math.max(.01,Math.hypot(m[8],m[10]));
 const angle=Math.atan2(right,toward),unit=Math.PI/4,requested=(Math.round(angle/unit)+8)%8;
 const drift=prior===undefined?Infinity:Math.abs(Math.atan2(Math.sin(angle-prior*unit),Math.cos(angle-prior*unit)));
 const sector=drift<unit*.67?prior:requested;
 return {sector,dir:sector===0?'front':sector===4?'back':sector===3||sector===5?'rear':'side',flip:sector>=5?1:0}
}
export function createDirectSprites(scene,{invalidate=()=>{},diagnostic=false,residentFactory=null}={}){
 const residentOrigins=!!residentFactory,route=(residentFactory??createTownWalkers)({limit:LIMIT}),root=new THREE.Group();scene.add(root);root.visible=false;
 const center=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*3),3).setUsage(THREE.DynamicDrawUsage);
 const style=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*2),2).setUsage(THREE.DynamicDrawUsage);
 const frame=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT),1).setUsage(THREE.DynamicDrawUsage);
 const shadowPos=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT*3),3).setUsage(THREE.DynamicDrawUsage);
 const geo=geometry(),shadowGeo=geometry();
 geo.setAttribute('iCenter',center);geo.setAttribute('iStyle',style);geo.setAttribute('iFrame',frame);
 shadowGeo.setAttribute('iCenter',shadowPos);shadowGeo.setAttribute('iStyle',style);
 const material=new THREE.ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,uniforms:{atlas:{value:null}},side:THREE.DoubleSide,depthTest:true,depthWrite:true,alphaToCoverage:true,toneMapped:false});
 const shadowMaterial=new THREE.ShaderMaterial({vertexShader:SHADOW_VERTEX,fragmentShader:SHADOW_FRAGMENT,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,toneMapped:false});
 const mesh=new THREE.Mesh(geo,material),shadow=new THREE.Mesh(shadowGeo,shadowMaterial);
 for(const m of [mesh,shadow]){m.frustumCulled=false;m.castShadow=false;m.receiveShadow=false;root.add(m)}
 geo.instanceCount=shadowGeo.instanceCount=0;
 let texture=null,requested=false,ready=false,disposed=false,active=false,visible=0,cats=0,people=0,frames=0,positions=[],frameIds=[],residentIds=[],directions=new Map();
 function ensureTexture(){if(requested)return;requested=true;texture=new THREE.TextureLoader().load(ATLAS_URL.href,t=>{if(disposed){t.dispose();return}t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;material.uniforms.atlas.value=t;ready=true;invalidate()},undefined,()=>{ready=false;invalidate()})}
 function hide(now=0){root.visible=false;active=false;visible=cats=people=0;positions=[];frameIds=[];residentIds=[];geo.instanceCount=shadowGeo.instanceCount=0;route.tick(now,false)}
 function update(plan,now,camera,inView,enabled,pixelsPerUnit,deferGraph=false,pauseMotion=false,roadRecord=null){
  if(residentOrigins&&!plan.roads?.length){if(!deferGraph)route.setTown(plan);hide(now);return false}
  if(!enabled||pixelsPerUnit<8||!plan.roads?.length){hide(now);return false}
  if(!deferGraph&&(residentOrigins?route.setTown(plan):route.setRoads(plan.roads,plan.seed))){if(!residentOrigins)directions.clear();else{const alive=new Set(route.snapshot().map(a=>a.id));for(const id of directions.keys())if(!alive.has(id))directions.delete(id)}}
  const agents=pauseMotion?(route.tick(now,false),route.snapshot()):route.tick(now,true);if(!agents.length){hide(now);return false}
  ensureTexture();if(!ready){hide(now);return false}
  visible=cats=people=0;positions=[];frameIds=[];residentIds=[];
  const m=camera.matrixWorld.elements;let potential=0;
  for(const a of agents){
   if(deferGraph&&roadRecord&&!route.supports(a,roadRecord))continue;
   if(a.size*pixelsPerUnit<6||!inView([a.x-.7,a.z-.7,a.x+.7,a.z+.7,a.size]))continue;potential++;if(residentOrigins&&a.hidden)continue;
   const i=visible++,direction=spriteDirection(a.dx,a.dz,m,directions.get(a.id));directions.set(a.id,direction.sector);
   const sequence=rows[a.kind][direction.dir],phase=a.travel/(a.kind==='cat'?.67:.88),f=sequence[Math.floor(phase*sequence.length)%sequence.length];
   center.setXYZ(i,a.x,.055,a.z);shadowPos.setXYZ(i,a.x,.047,a.z);style.setXY(i,a.size,direction.flip);frame.setX(i,f);if(diagnostic){positions.push([a.x,a.z]);frameIds.push(f);if(residentOrigins)residentIds.push(a.id)}
   if(a.kind==='cat')cats++;else people++;
  }
  geo.instanceCount=shadowGeo.instanceCount=visible;
  for(const a of [center,shadowPos,style,frame]){if(visible){a.clearUpdateRanges();a.addUpdateRange(0,visible*a.itemSize);a.needsUpdate=true}}
  root.visible=visible>0;active=(residentOrigins?potential>0:visible>0)&&!pauseMotion;if(active)frames++;else route.tick(now,false);return active
 }
 return Object.freeze({root,update,hide,active:()=>active,visibleCount:()=>visible,stats:()=>({...route.stats(),spriteReady:ready,spriteActive:active,spriteVisible:visible,spriteCats:cats,spritePeople:people,spriteFrames:frames,spritePositions:positions,spriteFrameIds:frameIds,spriteResidentIds:residentIds,spriteDraws:visible?2:0}),dispose(){disposed=true;hide();scene.remove(root);geo.dispose();shadowGeo.dispose();material.dispose();shadowMaterial.dispose();texture?.dispose()}})
}
