import {createDirectAmbient} from './direct-ambient.js?v=0.17.39';
import {NATURE_ROAD_STYLES,NATURE_GROUND_COLORS} from '../model/index.js?v=0.17.39';
import {createRoadGeometry,buildPathEntries,createStraightRoadJoinProjector,facadeRenderPiece,storybookFacade,compactStorybookBatch,sourceKey,entry,directJoinState} from './direct-render-parts.js?v=0.17.39';
import * as THREE from '../../vendor/three.module.min.js';
import {createGpuBackbone} from './direct-gpu-warp.js?v=0.17.39';
import {createDirectGpuProfile} from './direct-gpu-profile.js?v=0.17.39';
import {cameraFrame,orthographicProjector,DIRECT_REVEAL,directRevealProgress} from '../camera/index.js?v=0.17.39';
import {loadResidentWalkers,createWeightedCache,buildDirectAssetDetails,buildDirectPreviewDetails,directFurnitureSupports,directAssetKey,directPlacement,directWorld,directLocal,directDoor,directRoofCellAt,directTop,directLevels,bendOf,arcInverse,flexAffects,flexBounds,jointBounds,pullFlex,directCellYaw,directRoomRect,directClayAxis,cageField,cageBounds,jointOpenings,PRIMITIVE_PROFILES,DIRECT_LIMITS} from '../model/index.js?v=0.17.39';
import {cageFurniturePose,bendGeometry,updateBentGeometry,boundsFromBox,prepareBendSection,cloneBentGeometry,prepareBendVisual,flatWarpHit,flatWarpSection,copyFlatWarpAttribute,warpBasisArrays,canReuseBentGeometry} from './direct-warp.js?v=0.17.39';
import {createPieceLibrary,configureContinuousMaterial} from './pieces.js?v=0.17.39';
import {createSurfacePainter} from './surface-paint.js?v=0.17.39';
import {createDepthTileCache,tileProjection} from './depth-tile-cache.js?v=0.17.39';
import {createOverviewCache,overviewSharpEnough,overviewCovers,selectOverviewWindow,overviewCaptureRegion} from './overview-cache.js?v=0.17.39';

// A mutable brush needs chunk-local replacement, not a complete town
// rebuild for every added room. Settled objects use pooled geometry and
// chunk-local instancing. Just the changed object lives in an animated
// rigid assembly until its brief spring settles.
export function createDirectView(canvas,{invalidate=()=>{},viewport=()=>canvas.getBoundingClientRect(),pixelRatioCap=1,shadowMapSize=pixelRatioCap<=1?512:1024,animations=true,cacheOverview=true,coarseLive=true,adaptiveNearBroad=false,tintBatches=false,adaptiveOverview=false,rectangularOverview=true,diagnostic=false,profiling=false,gpuBackbone=false,clayMesh=false,depthTiles=false,bootstrapTiles=false,realShadow=false,lazyTemplates=false,natureMode=false,storybook=false,storybookInteriors=false,storybookNature=false,ribbonPaths=false,spriteExperiment=false,residentOrigins=false,spriteCacheEnabled=true,herdExperiment=false}={}){
 let materialEpoch=0,lastDrawn=null,retainedFrame=false,coldTemplateTimer=null,nearBatchMask=false;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'}),gpuProfile=profiling?createDirectGpuProfile(renderer.getContext()):null;
 gpuBackbone=!!gpuBackbone&&renderer.capabilities.maxVertexTextures>=3;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,pixelRatioCap));renderer.setClearColor(0xbfcfbb);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 let tileCache=null,tileSpan=0,tileStaticRecords=null,tileLightKey=null,tileActive=false,tileCalls=0,tileTriangles=0,tileFallback=null,tileShadowReady=false,tileBootstrapView=null;
 let lodActive=false,overview=null,overviewSpan=0,overviewSpanX=0,overviewCenter=[0,0],overviewAdaptive=false,overviewPixels=null,overviewPixelsX=null,overviewWindow=null,overviewSemantic=null,overviewDirty=true,overviewActive=false,coarseActive=false,renderSkipped=false,overviewBakes=0,shadowUpdates=0,lastBakeCalls=0,lastBakeMs=0,lastCoarseBuildMs=0,lastCaptureBuildMs=0,captureGroups=0,captureBucket="",shadowDirty=true,lastShadowAt=-Infinity,wideShadow=false,geometryDirty=false;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-8,8,8,-8,.1,220),library=createPieceLibrary({onMaterialReady:()=>{materialEpoch++;overviewDirty=true;invalidate()}}),painter=createSurfacePainter();
 const ambient=natureMode?createDirectAmbient(scene,library,painter):null;
 let sprites=null,spritesDisposed=false,actorCache=null,actorCacheFrame=null,herdSprite=null;
 if(herdExperiment)void import('./herd-sprite.js?v=0.17.39').then(({createHerdSprite})=>{if(!spritesDisposed){herdSprite=createHerdSprite(scene,{invalidate});invalidate()}});
 if(spriteExperiment)void import('./direct-sprites.js?v=0.17.39').then(async({createDirectSprites})=>{if(!spritesDisposed){const residentFactory=residentOrigins?await loadResidentWalkers():null;if(spritesDisposed)return;sprites=createDirectSprites(scene,{invalidate,diagnostic,residentFactory});if(spriteCacheEnabled){const {createActorFrameCache}=await import('./actor-frame-cache.js?v=0.17.39');if(!spritesDisposed)actorCache=createActorFrameCache(renderer,{maxBytes:(pixelRatioCap<=1.35?16:24)*1024*1024})}invalidate()}});
 let storyFurniture=null,storyFurnitureDisposed=false,storyFurnitureFailed=false,storyNature=null,storyNatureDisposed=false,storyNatureFailed=false,artReady=!(storybookNature||storybookInteriors);
 const ready=artReady?Promise.resolve(true):(async()=>{try{
  const {createNatureMasterStore}=await import('./direct-storybook-nature.js?v=0.17.39');
  if(storyNatureDisposed)return false;storyNature=createNatureMasterStore({invalidate,allAssets:storybookInteriors});
  const ok=await storyNature.prime();if(storyNatureDisposed)return false;
  if(!ok){storyNatureFailed=storyFurnitureFailed=true;return false}
  if(storybookInteriors){try{const {createStorybookFurniture}=await import('./direct-storybook-furniture.js?v=0.17.39');if(!storyFurnitureDisposed)storyFurniture=createStorybookFurniture({store:storyNature,invalidate,onChange:()=>{shadowDirty=true;overviewDirty=true}})}catch{storyFurnitureFailed=true}}
  return !storyFurnitureFailed
 }catch{storyNatureFailed=storyFurnitureFailed=true;return false}finally{artReady=true;if(!storyNatureDisposed)invalidate()}})();
 const groundMaterial=library.meshFor({shape:'slab',size:[1,1,1],position:[0,0,0],color:'sage',material:'grass',tint:'#a7c48c'}).material.clone();groundMaterial.bumpScale=.004;configureContinuousMaterial(groundMaterial);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.015;ground.receiveShadow=true;scene.add(ground,new THREE.HemisphereLight(0xffffff,0xa6b7ba,1.9));
 const light=new THREE.DirectionalLight(0xfff0de,2.7);light.position.set(-12,23,12);light.castShadow=true;light.shadow.mapSize.set(shadowMapSize,shadowMapSize);Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.1,far:100});light.shadow.normalBias=.018;scene.add(light,light.target);
 const paving=library.meshFor({shape:'slab',position:[0,0,0],size:[1,1,1],color:'cream',material:'paving',tint:'#d2bd9f'}).material.clone();configureContinuousMaterial(paving,[0,0,0]);
 const edge=new THREE.MeshStandardMaterial({color:'#b49f80',roughness:1}),{roadStrip,roadCap,roadJoin}=createRoadGeometry();
 const staticRoot=new THREE.Group(),animationRoot=new THREE.Group(),broadRoot=new THREE.Group(),focusRoot=new THREE.Group(),shapeRoot=new THREE.Group();broadRoot.visible=false;scene.add(staticRoot,animationRoot,broadRoot,focusRoot,shapeRoot);
 // During clay movement a cheap local, soft contact/cast silhouette
 // follows the actual room centers every frame. The settled world
 // shadow map is unchanged after the grabbed caster is removed once;
 // it is restored exactly on release. No stale moving shadow trail.
 const shadowProxyGeometry=new THREE.PlaneGeometry(1,1);shadowProxyGeometry.rotateX(-Math.PI/2);
 const shadowPixels=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,r=Math.hypot((x+ .5-16)/16,(y+.5-16)/16);shadowPixels[i]=shadowPixels[i+1]=shadowPixels[i+2]=255;shadowPixels[i+3]=Math.round(255*Math.max(0,1-r*r)**2)}
 const proxyTexture=new THREE.DataTexture(shadowPixels,32,32);proxyTexture.needsUpdate=true;
 const proxyMaterial=new THREE.MeshBasicMaterial({map:proxyTexture,color:0x45553a,transparent:true,opacity:.20,depthWrite:false});
 let liveShadow=null,liveShadowOwner=null,liveShadowRecord=null,privateSettledOwner=null;
 function updateLiveShadow(o){
  if(realShadow&&o?.shapeGroup&&!focuses.has(o.id)){
   for(const m of o.shapeGroup.children)m.castShadow=m.userData.shapeBaseCast??true;
   if(liveShadowOwner){liveShadowOwner=null;liveShadowRecord=null;if(liveShadow)liveShadow.visible=false}
   return false
  }
  const p=o?.record;if(!p||!o.shapeGroup||focuses.has(o.id)){
   if(liveShadowOwner){liveShadowOwner=null;liveShadowRecord=null;if(liveShadow)liveShadow.visible=false;shadowDirty=true}return false
  }
  const changedOwner=liveShadowOwner!==o.id;
  if(changedOwner){liveShadowOwner=o.id;liveShadowRecord=null;shadowDirty=true}
  for(const m of o.shapeGroup.children)m.castShadow=false;
  if(liveShadowRecord===p&&!changedOwner)return true;
  const n=p.cells.length;if(!liveShadow||liveShadow.instanceMatrix.count<n){if(liveShadow){scene.remove(liveShadow);liveShadow.dispose()}liveShadow=new THREE.InstancedMesh(shadowProxyGeometry,proxyMaterial,n);liveShadow.frustumCulled=false;liveShadow.renderOrder=1;scene.add(liveShadow)}
  liveShadow.visible=true;liveShadow.count=n;const matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),size=new THREE.Vector3(),pos=new THREE.Vector3(),hdir=light.position.clone().sub(light.target.position),slopeX=-hdir.x/Math.max(hdir.y,.1),slopeZ=-hdir.z/Math.max(hdir.y,.1);
  for(let i=0;i<n;i++){
   const c=p.cells[i],r=directRoomRect(p,c,true),height=3.2+2*directTop(p,c),x=r.center[0]+slopeX*height*.38,z=r.center[1]+slopeZ*height*.38;
   pos.set(x,.031,z);rotation.setFromAxisAngle(new THREE.Vector3(0,1,0),directCellYaw(p,c));size.set(r.half[0]*2.9+Math.abs(slopeX)*height*.6,1,r.half[1]*2.9+Math.abs(slopeZ)*height*.6);matrix.compose(pos,rotation,size);liveShadow.setMatrixAt(i,matrix)
  }liveShadow.instanceMatrix.needsUpdate=true;liveShadowRecord=p;return true
 }
 const interiorCache=createWeightedCache({maxWeight:10000,maxEntries:8,weight:v=>v.model.pieces.length+(v.cells?.length??0)}),retiredFocuses=[];let interiorRequests=0;
 const owners=new Map(),chunks=new Map(),dirty=new Set(),broadGroups=new Map(),broadDirty=new Set(),broadMeta=new Map(),moving=new Map(),templates=new Map(),focuses=new Map(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 let nextWarm=null,focusPriority=null,warmPrepared=0,warmTotal=0,cachedFocus=null,cachedFocusTimer=null,workerIdleTimer=null,profile={},activeShape=null,warmJob=null,warmDone=null,interiorWorker=null,interiorJob=null,interiorSerial=0,lastInteriorBuildMs=0,lastInteriorWorker=false,previous=null,previousGrowthFrame=null,previousVisual="",previousVisualOwner=null,previousShapeOwner=null,previousShapeEpoch=null,shapeIndex=-1,lastCameraView=null,lastCameraFrame=null,width=0,height=0,lightTarget=[0,0],total=0,changedOwners=0,rebuiltChunks=0,broadRebuilt=0,settled=0,worldRadius=0,worldHeight=0,shadowHeight=0;
 const chunk=p=>Math.floor(p[0]/16)+':'+Math.floor(p[1]/16);
 const compose=(p,yaw=0,scale=1)=>new THREE.Matrix4().compose(new THREE.Vector3(p[0],0,p[1]),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(scale,scale,scale));
 const viewFrustum=new THREE.Frustum(),frustumMatrix=new THREE.Matrix4(),testBox=new THREE.Box3();
 function ownerBounds(p,t=null){if(p.id[0]==='r'){const r=DIRECT_LIMITS.roadHalf+.1;return [Math.min(p.a[0],p.b[0])-r,Math.min(p.a[1],p.b[1])-r,Math.max(p.a[0],p.b[0])+r,Math.max(p.a[1],p.b[1])+r,.1]}
  const a=t??directPlacement(p),xs=a.corners.map(c=>c[0]),zs=a.corners.map(c=>c[1]);const lip=p.cage?.points?.length ? .6 : p.natureGround ? .9*p.scale : 0;return [Math.min(...xs)-lip,Math.min(...zs)-lip,Math.max(...xs)+lip,Math.max(...zs)+lip,a.height]}
 function includeBounds(a,b){if(!b)return a;return !a?b.slice():[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3]),Math.max(a[4],b[4])]}
 function inView(bounds,margin){if(!bounds)return false;
  // The directional sun always has the same slope (-12,23,12).
  // Include the conservative ground shadow of THIS bound, not a
  // symmetric expansion by the tallest tower anywhere in the town.
  const shadow=lazyTemplates?bounds[4]*12/23:0;
  testBox.min.set(bounds[0]-margin,-margin,bounds[1]-margin-shadow);
  testBox.max.set(bounds[2]+margin+shadow,bounds[4]+margin,bounds[3]+margin);
  return viewFrustum.intersectsBox(testBox)
 }
 // A huge building's aggregate AABB combines its tallest tower with
 // rooms at the opposite end. That conservative box can touch the screen
 // while every actual room and shadow is far away. Refine only these
 // costly owners using per-room conservative bounds in screen space.
 const heavyBounds=new WeakMap();
 function heavyOwner(p){return lazyTemplates&&p?.kind==='house'&&p.cells.length+(p.upper?.length??0)>48}
 function preciseOwnerInView(p,margin){
  if(!heavyOwner(p)||!lastCameraFrame)return true;
  let boxes=heavyBounds.get(p);
  if(!boxes){boxes=p.cells.map(cell=>{const q=directRoomRect(p,cell,true).box,lip=p.cage?.points?.length?.6:0;return [q[0]-lip,q[1]+lip,q[2]-lip,q[3]+lip,3.6+2*directTop(p,cell)]});heavyBounds.set(p,boxes)}
  const f=lastCameraFrame,v=lastCameraView,[tx,ty,tz]=f.target,c=Math.cos(v.yaw),s=Math.sin(v.yaw),cp=Math.cos(v.pitch),sp=Math.sin(v.pitch),hw=f.verticalSpan*f.aspect/2+margin,hh=f.verticalSpan/2+margin;
  for(const [x0,x1,z0,z1,h] of boxes){
   let a=Infinity,b=-Infinity,d=Infinity,e=-Infinity;
   for(const x of [x0-tx,x1-tx])for(const z of [z0-tz,z1-tz]){
    const u=x*c-z*s,w=-(x*s+z*c)*sp-ty*cp,shadow=h*12/23;
    const su=u+shadow*(c+s),sv=w-shadow*(s-c)*sp;
    a=Math.min(a,u,su);b=Math.max(b,u,su);d=Math.min(d,w,w+h*cp,sv);e=Math.max(e,w,w+h*cp,sv)
   }
   if(a<=hw&&b>=-hw&&d<=hh&&e>=-hh)return true
  }return false
 }
 function captureRegion(view,fr,span){
  const projection=tileProjection(view,fr,span),guard=span/256;
  return {right:projection.right,up:projection.up,left:Math.min(...projection.tiles.map(t=>t.x))*span-guard,rightEdge:(Math.max(...projection.tiles.map(t=>t.x))+1)*span+guard,bottom:Math.min(...projection.tiles.map(t=>t.y))*span-guard,top:(Math.max(...projection.tiles.map(t=>t.y))+1)*span+guard}
 }
 function inCaptureRegion(bounds,r,margin=0){
  if(!bounds)return false;const [x0,z0,x1,z1,h]=bounds,shadow=h*12/23,[rx,,rz]=r.right,[ux,uy,uz]=r.up;
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(const x of [x0,x1])for(const z of [z0,z1]){
   const a=rx*x+rz*z,b=ux*x+uz*z,sa=a+shadow*(rx-rz),sb=b+shadow*(ux-uz);
   left=Math.min(left,a,sa);right=Math.max(right,a,sa);bottom=Math.min(bottom,b,b+h*uy,sb);top=Math.max(top,b,b+h*uy,sb)
  }
  return left<=r.rightEdge+margin&&right>=r.left-margin&&bottom<=r.top+margin&&top>=r.bottom-margin
 }
 function setViewFrustum(){viewFrustum.setFromProjectionMatrix(frustumMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))}

 // Distant ornamental details retain shape and color, but spend far
 // fewer triangles on subpixel roundness. The exact checked source
 // meshes remain in use for picking and all near views.
 const lodGeometry=new Map();
 function lowDetail(piece,owner,mesh){
  if(mesh.userData.warpSource)return null;
  const shape=piece.shape,part=owner?.part,small=!owner&&['sphere','cylinder','cone','dome'].includes(shape)||['window','sill','window-box','flower','flower-stem','arched-transom','entry-lantern','entry-lantern-cap','planter-flower','plant','planter','trim'].includes(part),roof=part==='roof';
  if(!small&&!(roof&&['dome','cone','cylinder'].includes(shape)))return null;
  if(piece.joinHull||piece.joinMask||piece.archAxis!==undefined)return null;
  const key=shape+':'+(roof?'roof':'trim');if(lodGeometry.has(key))return lodGeometry.get(key);let g=null;
  if(shape==='block'||shape==='slab')g=new THREE.BoxGeometry(1,1,1);
  else if(shape==='sphere')g=new THREE.SphereGeometry(.5,10,6);
  else if(['cylinder','cone','dome'].includes(shape))g=new THREE.LatheGeometry(PRIMITIVE_PROFILES[shape].map(([r,y])=>new THREE.Vector2(r,y)),roof?14:8);
  if(g){g.computeBoundingBox();g.computeBoundingSphere();lodGeometry.set(key,g)}return g
 }
 function updateLod(next){
  if(lodActive===next)return;lodActive=next;
  for(const root of [staticRoot,broadRoot,animationRoot,shapeRoot])root.traverse(m=>{if(m.userData.lowGeometry)m.geometry=next?m.userData.lowGeometry:m.userData.fullGeometry});
  overviewDirty=shadowDirty=true
 }
 function disposeGroup(g){for(const m of g.children)m.dispose?.();g.clear()}
 function batches(entries){
  const by=new Map(),group=new THREE.Group();
  for(const e of entries){const key=[e.geometry.uuid,e.lowGeometry?.uuid??'',e.material.uuid,e.cast,e.order].join(':');const list=by.get(key)??[];list.push(e);by.set(key,list)}
  for(const list of by.values()){
   const e=list[0],m=new THREE.InstancedMesh(e.geometry,e.material,list.length);if(e.lowGeometry){m.userData.fullGeometry=e.geometry;m.userData.lowGeometry=e.lowGeometry}m.castShadow=e.cast;if(e.gpuDepth)m.customDepthMaterial=e.gpuDepth;m.receiveShadow=true;m.renderOrder=e.order;
   for(let i=0;i<list.length;i++)m.setMatrixAt(i,list[i].matrix);
   m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();if(lodActive&&e.lowGeometry)m.geometry=e.lowGeometry;group.add(m);
  }return group;
 }
 // Settled owners keep a shared local recipe and a single world transform.
 // Build the instance buffer directly from these two sources. A per-piece
 // permanent world matrix and wrapper duplicates both the scene and model.
 const batchKeys=new WeakMap(),neutralMaterials=new Map();
 // No equivalence inference on arbitrary materials. The library certifies
 // its owned, local, opaque standard pigments; GPU/paint/focus/component
 // materials retain their exact original batches.
 function tintKey(e){const m=e.material;return tintBatches&&!e.gpuDepth&&!m.transparent&&m.opacity===1&&m.alphaTest===0&&!m.vertexColors&&m.userData.textureOrigin===null?library.tintBatchKey(m):null}
 function neutralMaterial(source,key){let mat=neutralMaterials.get(key);if(!mat){mat=configureContinuousMaterial(source.clone());mat.color.setRGB(1,1,1);neutralMaterials.set(key,mat)}return mat}

 function ownerBatchKey(e){const prior=batchKeys.get(e);if(prior&&prior.geometry===e.geometry&&prior.low===e.lowGeometry&&prior.material===e.material&&prior.cast===e.cast&&prior.order===e.order)return prior.key;
  const tint=tintKey(e),key=[e.geometry.uuid,e.lowGeometry?.uuid??'',tint?'tint:'+tint:e.material.uuid,e.cast,e.order].join(':');batchKeys.set(e,{geometry:e.geometry,low:e.lowGeometry,material:e.material,cast:e.cast,order:e.order,key});return key
 }
 function ownerBatches(records,margin=Infinity){
  const bins=new Map(),group=new THREE.Group(),scratch=new THREE.Matrix4();
  group.userData.deferredOwners=[];
  for(const o of records){
   if(!o.template&&heavyOwner(o.record)&&!preciseOwnerInView(o.record,margin)){group.userData.deferredOwners.push(o);continue;}
   if(lazyTemplates)ensureExterior(o);o.lastResident=performance.now();let pose=o.batchPose;
   if(!pose||pose.x!==o.origin[0]||pose.z!==o.origin[1]||pose.yaw!==o.yaw||pose.scale!==o.scale){pose={x:o.origin[0],z:o.origin[1],yaw:o.yaw,scale:o.scale,world:compose(o.origin,o.yaw,o.scale)};o.batchPose=pose}
   const world=pose.world;
   for(const e of o.parts){
    const key=ownerBatchKey(e);
    const list=bins.get(key)??[];if(list.length&&list[0].material!==e.material)list.tintMixed=true;list.push(e,world);bins.set(key,list)
   }
  }
  for(const list of bins.values()){
   const e=list[0],tint=list.tintMixed?tintKey(e):null,m=new THREE.InstancedMesh(e.geometry,tint?neutralMaterial(e.material,tint):e.material,list.length/2);
   if(e.lowGeometry){m.userData.fullGeometry=e.geometry;m.userData.lowGeometry=e.lowGeometry}
   m.castShadow=e.cast;if(e.gpuDepth)m.customDepthMaterial=e.gpuDepth;m.receiveShadow=true;m.renderOrder=e.order;
   for(let i=0;i<list.length;i+=2){scratch.multiplyMatrices(list[i+1],list[i].matrix);m.setMatrixAt(i/2,scratch);if(tint)m.setColorAt(i/2,list[i].material.color)}if(m.instanceColor)m.instanceColor.needsUpdate=true;
   m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();if(lodActive&&e.lowGeometry)m.geometry=e.lowGeometry;group.add(m)
  }
  return group
 }
 // Active topology edits reuse the existing instance groups. Keep
 // unchanged shared meshes/buffers, update only changed matrix slots,
 // and replace only groups whose geometry/material or capacity differs.
 function shapeBatches(entries,group=new THREE.Group()){
  const bins=new Map(),old=new Map(group.children.map(m=>[m.userData.shapeBatchKey,m]));
  for(const e of entries){const key=[e.geometry.uuid,e.lowGeometry?.uuid??'',e.material.uuid,e.cast,e.order].join(':'),list=bins.get(key)??[];list.push(e);bins.set(key,list)}
  let reused=0,updated=0,created=0;
  for(const [key,raw] of bins){
   const e=raw[0];let list=raw,m=old.get(key);old.delete(key);
   if(!m||m.instanceMatrix.count<list.length){if(m){group.remove(m);m.dispose?.()}m=new THREE.InstancedMesh(e.geometry,e.material,Math.ceil(list.length*1.25));m.userData.shapeBatchKey=key;m.userData.shapeWarped=!!e.warped;m.userData.shapeBaseCast=e.cast;if(e.lowGeometry){m.userData.fullGeometry=e.geometry;m.userData.lowGeometry=e.lowGeometry;if(lodActive)m.geometry=e.lowGeometry}m.castShadow=e.cast;if(e.gpuDepth)m.customDepthMaterial=e.gpuDepth;m.receiveShadow=true;m.renderOrder=e.order;m.count=list.length;for(let i=0;i<list.length;i++)m.setMatrixAt(i,list[i].matrix);m.userData.shapeSlots=new Map(list.flatMap((v,i)=>v.source?[[v.source,i]]:[]));m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);created++;updated+=list.length;continue}
   reused++;const prior=m.count,array=m.instanceMatrix.array,previous=m.userData.shapeSlots,ordered=Array(list.length).fill(null),pending=[];
   // A room insertion changes ordinary recipe order but not the actual
   // retained instance. Keep its old slot when that slot still exists.
   // Fill only holes and append genuinely new/relocated instances.
   for(const item of list){const slot=previous?.get(item.source);if(slot!==undefined&&slot<ordered.length&&!ordered[slot])ordered[slot]=item;else pending.push(item)}
   let at=0;for(let i=0;i<ordered.length;i++)if(!ordered[i])ordered[i]=pending[at++];list=ordered;
   m.userData.shapeSlots=new Map(list.flatMap((v,i)=>v.source?[[v.source,i]]:[]));let lo=Infinity,hi=-1;
   for(let i=0;i<list.length;i++){const matrix=list[i].matrix.elements;let different=i>=prior;for(let j=0;j<16&&!different;j++)if(array[i*16+j]!==Math.fround(matrix[j]))different=true;if(different){m.setMatrixAt(i,list[i].matrix);lo=Math.min(lo,i);hi=Math.max(hi,i);updated++}}
   m.count=list.length;if(hi>=0){m.instanceMatrix.addUpdateRange(lo*16,(hi-lo+1)*16);m.instanceMatrix.needsUpdate=true}
   if(hi>=0||prior!==m.count||e.warped)m.computeBoundingSphere()
  }
  for(const m of old.values()){group.remove(m);m.dispose?.()}
  profile.shapeReusedBatches=(profile.shapeReusedBatches??0)+reused;profile.shapeUpdatedSlots=(profile.shapeUpdatedSlots??0)+updated;profile.shapeCreatedBatches=(profile.shapeCreatedBatches??0)+created;
  return group
 }
 const naturePads=new Map();let naturePadGeometry=null,naturePadTexture=null;
 function groundPad(color){
  if(!naturePadGeometry){naturePadGeometry=new THREE.PlaneGeometry(1.92,1.92);naturePadGeometry.rotateX(-Math.PI/2);
   const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,8,32,32,31);g.addColorStop(0,'rgba(255,255,255,.85)');g.addColorStop(.62,'rgba(255,255,255,.56)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);naturePadTexture=new THREE.CanvasTexture(c)}
  if(!naturePads.has(color))naturePads.set(color,new THREE.MeshStandardMaterial({color:NATURE_GROUND_COLORS[color]??NATURE_GROUND_COLORS.meadow,map:naturePadTexture,transparent:true,depthWrite:false,roughness:1,alphaTest:.015}));
  return entry(naturePadGeometry,naturePads.get(color),new THREE.Matrix4().makeTranslation(0,-.009,0),false,0)
 }
 const facade=(piece,joins,owner,house)=>storybook?storybookFacade(piece,joins,owner,house):facadeRenderPiece(piece,joins,owner);
 const roadStyles=new Map(),straightRoads=createStraightRoadJoinProjector({roundTurns:ribbonPaths});
 function styleMaterials(surface){
  if(!storybook&&(!natureMode||!surface||surface==='trail'||!NATURE_ROAD_STYLES[surface]))return {edge,paving};
  surface=natureMode&&NATURE_ROAD_STYLES[surface]?surface:'trail';
  if(!roadStyles.has(surface)){
   const base=NATURE_ROAD_STYLES[surface],style=storybook?({
    trail:{paving:'#f0d6ad',edge:'#d3b387',material:'storybook-biscuit'},
    garden:{paving:'#e8dcba',edge:'#a0ae86',material:'storybook-cobble'},
    street:{paving:'#c9cbba',edge:'#aea99a',material:'storybook-paving'},
    promenade:{paving:'#e5bfaa',edge:'#c39a82',material:'storybook-cobble'},
    square:{paving:'#e7d2b1',edge:'#baaa90',material:'storybook-paving'}
   }[surface]??base):base,m=library.meshFor({shape:'slab',position:[0,0,0],size:[1,1,1],color:'cream',material:style.material??'paving',tint:style.paving}).material;
   // Same world-continuous mapping and shared texture; only pigment varies.
   const top=m.clone();configureContinuousMaterial(top,[0,0,0]);
   roadStyles.set(surface,{edge:new THREE.MeshStandardMaterial({color:style.edge,roughness:1}),paving:top,surfaceOffset:base.offset??0})
  }
  return roadStyles.get(surface)
 }
 const pathEntries=(r,mid)=>buildPathEntries(r,mid,{...styleMaterials(r.surface),roadStrip,roadCap,roadJoin});
 const flexKeys=new WeakMap(),jointKeys=new WeakMap(),cageKeys=new WeakMap(),visualTopos=new WeakMap(),visualKeys=new WeakMap(),warpVisuals=new WeakMap();
 const immutableKey=(cache,value)=>{if(!value)return '';if(!cache.has(value))cache.set(value,JSON.stringify(value));return cache.get(value)},flexKey=p=>immutableKey(flexKeys,p.flexNodes),jointKey=p=>immutableKey(jointKeys,p.joints),cageKey=p=>immutableKey(cageKeys,p.cage?.points);
 // Recipe meshes in one immutable owner/sample share the same shape
 // descriptor. Never serialize its control support separately per mesh.
 const warpVisual=(p,v)=>{if(!p.flexNodes&&!p.joints&&!p.cage&&!v?.previewFlexNodes)return v;let c=warpVisuals.get(p);if(!c||c.v!==v){c={v,value:{...v,flexNodes:v?.previewFlexNodes??p.flexNodes,joints:p.joints,cage:p.cage?cageField(v?.previewCageHouse??p):null,cagePoints:(v?.previewCageHouse??p).cage?.points}};warpVisuals.set(p,c)}return c.value};
 const visualTopo=v=>{if(!v)return '';if(!visualTopos.has(v))visualTopos.set(v,[v.id,v.axis,v.sign,v.end,v.crossMin,v.crossMax,v.openMin,v.openMax,v.xmin,v.xmax,v.zmin,v.zmax,v.xlo,v.xhi,v.zlo,v.zhi,(v.previewFlexNodes??v.flexNodes)?.filter(n=>n[2]||n[3]).map(n=>n[0]+','+n[1]).join(';'),v.joints?.axis,v.cage?'cage':''].join(':'));return visualTopos.get(v)};
 const visualKey=v=>{if(!v)return '';if(!visualKeys.has(v))visualKeys.set(v,visualTopo(v)+':'+v.residual+':'+immutableKey(flexKeys,v.previewFlexNodes??v.flexNodes)+':'+immutableKey(jointKeys,v.joints)+':'+immutableKey(cageKeys,v.cagePoints));return visualKeys.get(v)};
 // Cold subdivision is pure derived geometry. While Shape is selected
 // and no fingers are down, prepare just the nearest visible house in
 // short idle slices. Never warm the town, or compete with a gesture.
 function cancelShapeWarmup(){if(warmJob?.handle!==undefined){if(warmJob.timer)clearTimeout(warmJob.handle);else cancelIdleCallback(warmJob.handle)}warmJob=null}
 function warmShape(view,preferred=null,grip=null){
  if(!grip&&(typeof requestIdleCallback!=='function'||view.zoom<.13)){cancelShapeWarmup();return}
  const toBounds=o=>{const [x,z]=grip??view.target,b=o.bounds;return Math.hypot(Math.max(0,b[0]-x,x-b[2]),Math.max(0,b[1]-z,z-b[3]))};
  let candidate=preferred&&owners.get(preferred);
  if(!candidate||candidate.path||candidate.record.kind!=='house'||!grip&&toBounds(candidate)>10){
   candidate=null;let best=10;for(const o of owners.values()){if(o.path||o.record.kind!=='house')continue;const d=toBounds(o);if(d<best){candidate=o;best=d}}
  }
  if(!candidate||candidate.visual||candidate.animation){cancelShapeWarmup();return}
  const f=focuses.get(candidate.id);if(f?.pending||interiorJob?.owner===candidate.id){cancelShapeWarmup();return}const at=directLocal(candidate.record,grip??view.target),cell=at.map(v=>Math.round(v/DIRECT_LIMITS.room)),jointAxis=directClayAxis(candidate.record,grip?at:null),meshMode=clayMesh||!!candidate.record.cage,articulated=meshMode||jointAxis!==null,axes=meshMode?[3,5,1]:articulated&&!candidate.record.flexNodes?[jointAxis*2]:[0,2],key=(candidate.template?.key??directAssetKey(candidate.record))+'|'+(f?'furnished':'shell')+'|'+(meshMode?'cage':articulated?'joint:'+jointAxis:cell.join(','));
  if(warmDone===key||warmJob?.key===key)return;cancelShapeWarmup();
  const meshes=f&&f.alpha>.25?f.meshes.filter(v=>!v.removed).map(v=>v.mesh):[...(candidate.template?.sources??[])],tasks=[],seen=new Set(),limit=meshMode?(f?128:160):articulated?(f?128:96):(f?72:36),field=articulated?null:pullFlex(undefined,at,[.4,.4],candidate.record.cells.length>8?6.8:candidate.record.cells.length>1?5.5:4.5);
  const distance=mesh=>{const o=mesh.userData.directPieceOwner;return o?Math.hypot(o.x*DIRECT_LIMITS.room-at[0],o.z*DIRECT_LIMITS.room-at[1]):0};
  meshes.sort((a,b)=>distance(a)-distance(b));
  function add(source,matrix){
   if(!source.boundingBox)source.computeBoundingBox();const box=source.boundingBox.clone().applyMatrix4(matrix);
   if(!articulated&&!flexAffects(field,box.min.x,box.max.x,box.min.z,box.max.z))return;
   const normalized=matrix.elements.map((v,i)=>{const step=meshMode?(i===13?2:.625):.25;return Math.round((i>=12&&i<=14?v-Math.round(v/step)*step:v)*1e7)}),signature=source.uuid+':'+normalized.join(',');if(seen.has(signature))return;seen.add(signature);
   const cost=(source.index?.count??source.attributes.position.count)*(1+Math.min(4,(box.max.x-box.min.x+box.max.z-box.min.z)/2));tasks.push([source,matrix,axes,cost])
  }
  // The held object, not the whole town: prepare a few nearby distinct
  // two-axis tessellations during the deliberate hold. A quick pull or
  // any movement cancels this idle-only work immediately.
  for(const mesh of meshes){if(!articulated&&(mesh.userData.warpSource||distance(mesh)>7.5)||tasks.length>=limit)continue;const prior=mesh.userData.warpSource;mesh.updateMatrix();const matrix=prior?.matrix??mesh.matrix.clone();add(prior?.geometry??mesh.geometry,matrix);for(const child of mesh.children){child.updateMatrix();const source=child.userData.warpSource;add(source?.geometry??child.geometry,source?.matrix??new THREE.Matrix4().multiplyMatrices(matrix,child.matrix))}}
  if(f||articulated)tasks.sort((a,b)=>b[3]-a[3]);const job={key,tasks,cursor:0,handle:undefined,timer:!!grip||!!f&&f.alpha>.25};warmJob=job;warmPrepared=0;warmTotal=tasks.length;
  const step=deadline=>{if(warmJob!==job)return;job.handle=undefined;const start=performance.now();
   const budget=job.timer?6:4;while(job.cursor<tasks.length&&(job.timer||deadline.timeRemaining()>2)&&performance.now()-start<budget){const [source,matrix,local]=tasks[job.cursor++];prepareBendSection(source,matrix,local)}warmPrepared=job.cursor;
   if(job.cursor===tasks.length){warmDone=key;warmJob=null}else queueWarm()
  };
  // Browsers may supply almost no requestIdleCallback time during a
  // touch hold. A stationary deliberate grip allows small cancellable
  // timer slices, yielding to pointer events between each section batch.
  function queueWarm(){job.handle=job.timer?setTimeout(()=>step(null),0):requestIdleCallback(step)}
  queueWarm();
 }
 // A positive pull already checked the immediately next supported
 // module in the model. Prepare only that shell's changed terminal
 // sections during the pull; no speculative town or furnishing work.
 function cancelNextShapeWarmup(){if(!nextWarm)return;clearTimeout(nextWarm.handle);nextWarm=null;geometryDirty=true}
 function warmNextShape(preview){
  if(!preview){cancelNextShapeWarmup();return}
  const p=preview.house,v=warpVisual(p,preview.visual),key=templateKey(p,preview.visual);
  if(nextWarm?.key===key)return;
  cancelNextShapeWarmup();const job={key,cursor:0,geometryKeys:new Set(),handle:null,prepared:false};nextWarm=job;
  const queue=()=>{job.handle=setTimeout(step,0)};
  function step(){
   if(nextWarm!==job)return;job.handle=null;const t=performance.now();
   if(!job.prepared){
    const d=buildDirectAssetDetails(p,{exterior:true}),joins=directJoinState(d),o=owners.get(p.id),known=new Map((focuses.get(p.id)?.meshes.filter(v=>!v.removed).map(v=>v.mesh)??o?.template?.sources??[]).map(m=>[m.userData.directSourceKey,m]));
    job.tasks=d.model.pieces.map(piece=>({piece,render:facade(piece,joins,d.owners?.[piece.id],p)})).filter(({render})=>!known.get(sourceKey(render))?.userData.warpSource);
    job.prepared=true;queue();return
   }
   // Between actual finger samples, create cached section bases only.
   // New owner creation will transfer all matching real source meshes.
   while(job.cursor<job.tasks.length&&performance.now()-t<2.5){
    const {render}=job.tasks[job.cursor++],mesh=library.meshFor(render);if(render.joinHull)job.geometryKeys.add(render.joinHull.key);
    if(!needsWarp(mesh,bendOf(p),v))continue;mesh.updateMatrix();
    prepareBendVisual(mesh.geometry,mesh.matrix,bendOf(p),v)
   }
   if(job.cursor<job.tasks.length)queue()
  }queue()
 }
 // With zero canonical curvature, only the terminal elastic strip
 // actually deforms. Keep all other real pieces in their existing rigid
 // source geometry and instance pose, rather than tessellating a house
 // full of stationary rooms merely because one wall is being pulled.
 function needsWarp(mesh,k,visual){
  if(k||visual?.joints||visual?.cage)return true;if(!visual)return false;
  let box=mesh.userData.directLocalBox;if(!box){const source=mesh.userData.warpSource;mesh.updateMatrix();const geometry=source?.geometry??mesh.geometry,matrix=source?.matrix??mesh.matrix;if(!geometry.boundingBox)geometry.computeBoundingBox();box=mesh.userData.directLocalBox=geometry.boundingBox.clone().applyMatrix4(matrix)}
  if(flexAffects(visual.flexNodes,box.min.x,box.max.x,box.min.z,box.max.z))return true;if(visual.axis===undefined)return false;if(visual.axis===2)return box.max.y>visual.end-2&&box.max.x>visual.xmin-.65&&box.min.x<visual.xmax+.65&&box.max.z>visual.zmin-.65&&box.min.z<visual.zmax+.65;const axis=visual.axis===0?'x':'z',cross=visual.axis===0?'z':'x';
  return !(visual.sign>0?box.max[axis]<=visual.end-2.5:box.min[axis]>=visual.end+2.5)&&
    (visual.openMin||box.max[cross]>visual.crossMin)&&(visual.openMax||box.min[cross]<visual.crossMax)
 }
 const rigidVisuals=new WeakMap();
 function pieceVisual(mesh,visual){const o=mesh.userData.directPieceOwner;if(!visual?.cage||!o)return visual;
  let rooms=rigidVisuals.get(visual);if(!rooms){rooms=new Map();rigidVisuals.set(visual,rooms)}
  const support=o.furnitureSupport;if(support){
   if(!rooms.has(support))rooms.set(support,{...visual,cageRigid:support,cageRigidPose:cageFurniturePose(visual.cage,support)});return rooms.get(support)
  }
  if(o.face&&[0,2].includes(o.face.axis)){const {axis,sign}=o.face,code=((o.x+128)*256+o.z+128)*5+(axis===0?0:2)+(sign>0?2:1);
   if(!rooms.has(code))rooms.set(code,{...visual,cageFacade:[o.x,o.z,axis,sign],cageFacadeCode:code});return rooms.get(code)
  }return visual
 }
 const focusOwner=(details,piece,supports)=>{const owner=details.owners[piece.id],support=supports?.get(piece.id);return support?{...owner,furnitureSupport:support}:owner};
 function warpMesh(mesh,k,owned,visual=null,needed=null,flatOnly=false){
  visual=pieceVisual(mesh,visual);
  if(!(needed??needsWarp(mesh,k,visual))){mesh.userData.noWarpTopo=visualTopo(visual);return}
  mesh.updateMatrix();const matrix=mesh.matrix.clone(),original=mesh.geometry,geometry=bendGeometry(original,matrix,k,visual,flatOnly);mesh.userData.warpSource={geometry:original,matrix};mesh.geometry=geometry;owned.push(geometry);
  for(const child of mesh.children){child.updateMatrix();const transform=new THREE.Matrix4().multiplyMatrices(matrix,child.matrix),source=child.geometry,g=bendGeometry(source,transform,k,visual,flatOnly);child.userData.warpSource={geometry:source,matrix:transform};child.geometry=g;owned.push(g);child.position.set(0,0,0);child.quaternion.identity();child.scale.setScalar(1);child.updateMatrix()}
  mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);mesh.updateMatrix();mesh.updateMatrixWorld(true);
 }
 function unwarpMesh(mesh,visual){
  const source=mesh.userData.warpSource,inv=source.matrix.clone().invert();
  for(const child of mesh.children){const original=child.userData.warpSource,matrix=new THREE.Matrix4().multiplyMatrices(inv,original.matrix);child.geometry=original.geometry;matrix.decompose(child.position,child.quaternion,child.scale);child.updateMatrix();delete child.userData.warpSource}
  mesh.geometry=source.geometry;source.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.updateMatrix();mesh.updateMatrixWorld(true);delete mesh.userData.warpSource;delete mesh.userData.borrowedWarp;mesh.userData.noWarpTopo=visualTopo(visual)
 }
 function refreshMesh(mesh,k,visual,owned=null,extra=false){
  visual=pieceVisual(mesh,visual);
  if(!mesh.userData.warpSource)return !k&&mesh.userData.noWarpTopo===visualTopo(visual);
  for(const m of [mesh,...mesh.children]){
   const source=m.userData.warpSource;if(!source)return false;
   // Medium cutaways display a borrowed exact shell. The first edit
   // that would mutate that source takes its own independent buffer.
   if(m.userData.borrowedWarp){
    const copy=cloneBentGeometry(m.geometry);
    if(!updateBentGeometry(copy,source.geometry,source.matrix,k,visual,extra)){copy.dispose();return false}
    m.geometry=copy;delete m.userData.borrowedWarp;owned?.push(copy)
   }else if(!updateBentGeometry(m.geometry,source.geometry,source.matrix,k,visual,extra))return false
  }return true
 }
 // Rigid source meshes retain original vertices and their local matrix
 // for picking. Batch their transformed vertices with the moving strip
 // once; thereafter upload only the curved/elastic source ranges.
 function batchBounds(e){if(!e.geometry.boundingBox)e.geometry.computeBoundingBox();return e.warped?e.geometry.boundingBox:e.geometry.boundingBox.clone().applyMatrix4(e.matrix)}
 function copyBatchAttribute(array,offset,e,name){
  const src=e.geometry.getAttribute(name);
  if(e.warped||name==='uv'){array.set(src.array,offset);return}
  const v=new THREE.Vector3(),normal=name==='normal'?new THREE.Matrix3().getNormalMatrix(e.matrix):null;
  for(let i=0;i<src.count;i++){v.fromBufferAttribute(src,i);if(normal)v.applyNormalMatrix(normal);else v.applyMatrix4(e.matrix);v.toArray(array,offset+i*3)}
 }
 // Each GPU batch uses the authored bounds of its spatial/floor tile.
 // Previously a single huge owner box made an offscreen tower submit
 // every roof/window from all other wings and floors. Union exact source
 // limits once per spatial tile, then map that tile's conservative box
 // through the same checked cage on each bend.
 function cageBatchSpatialKey(e){
  const owner=e.source?.userData.directPieceOwner??e.source?.parent?.userData.directPieceOwner;
  return owner?[Math.floor(owner.x/8),Math.floor(owner.z/8),Math.floor(owner.y/8)].join(':'):'all'
 }
 function cageGpuBounds(parts){
  const by=new Map();
  for(const e of parts){const sources=e.mergeSources??[e],key=cageBatchSpatialKey(sources[0]);let q=by.get(key);
   if(!q){q={limits:[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity],lip:0,entries:[]};by.set(key,q)}q.entries.push(e);
   for(const source of sources){const section=flatWarpSection(source.geometry);if(!section)continue;const a=section.limits;for(const i of [0,2,4])q.limits[i]=Math.min(q.limits[i],a[i]);for(const i of [1,3,5])q.limits[i]=Math.max(q.limits[i],a[i]);if(section.facadeCode)q.lip=.6}
  }return [...by.values()]
 }
 function gpuBounds(t,p){
  const visual=t.gpu.visual,r=Math.abs(visual.residual??0);
  if(visual.cage&&t.gpu.boundsBuckets){
   for(const bucket of t.gpu.boundsBuckets){const q=bucket.limits,lip=bucket.lip,[xmin,xmax,zmin,zmax]=cageBounds(visual.cage,q[0]-r,q[1]+r,q[2]-r,q[3]+r);
    for(const e of bucket.entries){e.geometry.boundingBox??=new THREE.Box3();e.geometry.boundingBox.min.set(xmin-.03-lip,q[4]-r-.03,zmin-.03-lip);e.geometry.boundingBox.max.set(xmax+.03+lip,q[5]+r+.03,zmax+.03+lip);boundsFromBox(e.geometry)}
   }return
  }
  const d=directPlacement({...p,joints:undefined,flexNodes:undefined,cage:undefined}),[x,z]=d.localCenter,[a,b]=d.half;
  const [xmin,xmax,zmin,zmax]=visual.cage?cageBounds(visual.cage,x-a-r,x+a+r,z-b-r,z+b+r):jointBounds(visual.joints,...flexBounds(visual.flexNodes,x-a-r,x+a+r,z-b-r,z+b+r));
  for(const e of t.gpu.parts){e.geometry.boundingBox??=new THREE.Box3();const lip=visual.cage?.positions?.length ? .6 : 0;e.geometry.boundingBox.min.set(xmin-.02-lip,-r-.02,zmin-.02-lip);e.geometry.boundingBox.max.set(xmax+.02+lip,d.height+r+.02,zmax+.02+lip);boundsFromBox(e.geometry)}
 }
 function disposeGpu(g,keep=null){if(!g)return;for(const e of g.parts)if(!e.gpuShared&&!keep?.has(e.geometry))e.geometry.dispose();if(!keep)g.field.dispose()}
 function detachGpu(t){if(!t?.gpu)return null;const g=t.gpu;t.parts=g.cpu;t.gpu=null;return g}
 function gpuPartKey(e){return e.mergeKey??'source:'+e.geometry.uuid}
 function attachFacadeCodes(g,sources){const a=new Float32Array(g.attributes.position.count);let at=0;for(const src of sources){const f=flatWarpSection(src.geometry),n=f.position.length/3;if(f.facadeCode)a.fill(f.facadeCode,at,at+n);at+=n}g.setAttribute('sadieFacadeCode',new THREE.BufferAttribute(a,1))}
 function activateGpu(t,p,visual,prior=null){
  const cpu=t.parts;
  if(!cpu.length||cpu.some(e=>!e.warped||!(e.mergeSources??[e]).every(v=>flatWarpSection(v.geometry)))){disposeGpu(prior);return false}
  const field=prior?.field??createGpuBackbone(visual),parts=[],previous=new Map(prior?.parts.map(e=>[e.gpuKey,e])??[]),kept=new Set();
  for(const e of cpu){
   const sources=e.mergeSources??[e],key=gpuPartKey(e),old=previous.get(key),refs=sources.map(s=>s.geometry);
   if(old&&(!old.gpuShared||old.geometry===e.geometry)&&old.gpuSources.length===refs.length&&refs.every((v,i)=>v===old.gpuSources[i])){
    parts.push({...e,geometry:old.geometry,material:field.material(e.material),gpuDepth:field.depth,gpuKey:key,gpuSources:refs,gpuShared:old.gpuShared,mergeSources:undefined,mergeVersions:undefined,lowGeometry:undefined});
    kept.add(old.geometry);profile.gpuReused=(profile.gpuReused??0)+1;continue
   }
   // A merged cage batch already contains an immutable authored basis.
   // Share it with the shader rather than allocating and copying another
   // entire position/normal/index buffer. CPU fallback owns the same
   // buffer and fills it only after detaching the GPU shader.
   if(e.flatBasis){if(visual.cage&&!e.geometry.hasAttribute("sadieFacadeCode"))attachFacadeCodes(e.geometry,sources);parts.push({...e,material:field.material(e.material),gpuDepth:field.depth,gpuKey:key,gpuSources:refs,gpuShared:true,mergeSources:undefined,mergeVersions:undefined,lowGeometry:undefined});profile.gpuShared=(profile.gpuShared??0)+1;continue}
   const g=new THREE.BufferGeometry(),base=e.geometry;
   for(const name of ['position','normal']){
    const values=new Float32Array(base.attributes[name].array.length);let at=0;
    for(const source of sources){copyFlatWarpAttribute(source.geometry,name,values,at);at+=source.geometry.attributes[name].array.length}
    g.setAttribute(name,new THREE.BufferAttribute(values,3))
   }
   g.setAttribute('uv',new THREE.BufferAttribute(base.attributes.uv.array,2));g.setIndex(new THREE.BufferAttribute(base.index.array,1));if(visual.cage)attachFacadeCodes(g,sources);
   parts.push({...e,geometry:g,material:field.material(e.material),gpuDepth:field.depth,gpuKey:key,gpuSources:refs,mergeSources:undefined,mergeVersions:undefined,lowGeometry:undefined});
   profile.gpuPrepared=(profile.gpuPrepared??0)+1
  }
  if(prior)disposeGpu(prior,kept);field.retainMaterials(cpu.map(e=>e.material));field.update(visual);
  const boundsBuckets=visual.cage?cageGpuBounds(cpu):null;
  if(boundsBuckets){const indices=new Map(cpu.map((e,i)=>[e,i]));for(const b of boundsBuckets)b.entries=b.entries.map(e=>parts[indices.get(e)])}
  t.gpu={field,parts,cpu,visual,boundsBuckets};t.parts=parts;gpuBounds(t,p);return true
 }
 function deactivateGpu(t){const g=detachGpu(t);if(!g)return false;disposeGpu(g);return true}
 // Broad-phase exact source picking uses the room/floor first. A zoom
 // anchor or tap on a tall building no longer evaluates every facade's
 // deformation bounds individually. Group limits contain all members;
 // each surviving member still uses its original checked exact test.
 function gpuPickGroups(t){
  if(t.gpu.pickGroups)return t.gpu.pickGroups;
  const groups=new Map(),unbounded=[],order=new Map();
  for(const [i,m] of t.sources.entries()){order.set(m,i);const section=flatWarpSection(m.geometry),o=m.userData.directPieceOwner;if(!section||!o){unbounded.push(m);continue}
   const key=[o.x,o.y,o.z].join(','),q=section.limits;let g=groups.get(key);if(!g){g={limits:[...q],lip:0,members:[]};groups.set(key,g)}
   for(const i of [0,2,4])g.limits[i]=Math.min(g.limits[i],q[i]);for(const i of [1,3,5])g.limits[i]=Math.max(g.limits[i],q[i]);
   g.lip=Math.max(g.lip,section.facadeCode?.6:0);g.members.push({m,section})
  }
  return t.gpu.pickGroups={groups:[...groups.values()],unbounded,order}
 }
 function gpuSourceMeshes(t,p,localRay=null){
  // The authored garden only needs a raycast wrapper when the broad
  // phase really finds a candidate; no legacy recipe, duplicate geometry
  // or additional GPU draw required.
  if(t?.storyNature){if(!t.pickSources){const e=t.parts[0],m=new THREE.Mesh(e.geometry,e.material);m.matrixAutoUpdate=false;m.matrix.copy(e.matrix);m.updateMatrixWorld(true);t.pickSources=[m]}return t.pickSources}
  if(!t?.gpu)return t?.sources??[];const visual=t.gpu.visual,out=[],box=new THREE.Box3(),r=Math.abs(visual.residual??0);
  const hits=(q,lip)=>{const [a,b,c,d]=visual.cage?cageBounds(visual.cage,q[0]-r,q[1]+r,q[2]-r,q[3]+r):jointBounds(p.joints,...flexBounds(visual.flexNodes,q[0]-r,q[1]+r,q[2]-r,q[3]+r));box.min.set(a-.03-lip,q[4]-r-.03,c-.03-lip);box.max.set(b+.03+lip,q[5]+r+.03,d+.03+lip);return localRay.intersectsBox(box)};
  const add=m=>{if(!refreshMesh(m,0,visual,null,true))throw Error('GPU source tessellation changed unexpectedly.');out.push(m)};
  if(!localRay){for(const m of t.sources)add(m);return out}
  const {groups,unbounded,order}=gpuPickGroups(t);for(const m of unbounded)add(m);
  for(const g of groups){if(!hits(g.limits,g.lip))continue;for(const {m,section} of g.members)if(hits(section.limits,section.facadeCode?.6:0))add(m)}
  return out.sort((a,b)=>order.get(a)-order.get(b))
 }
 function refreshTemplate(t,k,visual,extra=false){
  if(!t.sources.every(mesh=>refreshMesh(mesh,k,visual,null,extra)))return false;
  for(const part of t.parts)if(part.mergeSources)refreshMergedPart(part);
  t.visualKey=visualKey(visual);return true
 }
 function refreshMergedPart(part){
  if(part.flatBasis){part.flatBasis=false;for(const name of ['position','normal'])part.mergeVersions[name].fill(-1)}
  let positionChanged=false;
  for(const name of ['position','normal']){
   const attr=part.geometry.getAttribute(name),versions=part.mergeVersions[name];let offset=0,changed=false;
   for(let i=0;i<part.mergeSources.length;i++){
    const e=part.mergeSources[i],src=e.geometry.getAttribute(name),a=src.array;
    if(versions[i]!==src.version){copyBatchAttribute(attr.array,offset,e,name);versions[i]=src.version;attr.addUpdateRange(offset,a.length);changed=true}offset+=a.length
   }
   if(changed){if(attr.updateRanges.length>64){attr.clearUpdateRanges();attr.addUpdateRange(0,attr.array.length)}attr.needsUpdate=true;if(name==='position')positionChanged=true}
  }
  if(positionChanged){part.geometry.boundingBox.makeEmpty();for(const e of part.mergeSources)part.geometry.boundingBox.union(batchBounds(e));boundsFromBox(part.geometry)}
 }
 function mergeBentParts(parts,owned,prior=[],transferred=null,tiles=false,flatOnly=false){
  // A room-count change affects local geometry and a few material groups.
  // Stable eight-room tiles retain their exact merged GPU buffers. Never
  // replace a hundred-room merged surface merely to append a terminal room.
  const by=new Map(),out=[],previous=new Map(prior.filter(e=>e.mergeKey).map(e=>[e.mergeKey,e]));
  for(const part of parts){if(!part.warped){out.push(part);continue}const owner=part.source?.userData.directPieceOwner??part.source?.parent?.userData.directPieceOwner,k=[part.material.uuid,part.cast,part.order,tiles&&owner?Math.floor(owner.x/8):0,tiles&&owner?Math.floor(owner.z/8):0,flatOnly&&owner?Math.floor(owner.y/8):0].join(':'),list=by.get(k)??[];list.push(part);by.set(k,list)}
  for(const [key,raw] of by){let list=raw;
   if(list.length===1){out.push(list[0]);continue}
   const retained=previous.get(key);
   // Order in the regenerated recipe is not a visual change. Retain
   // the old exact source order if every geometry identity survives.
   if(retained&&list.length===retained.mergeSources.length&&!list.every((e,i)=>e.geometry===retained.mergeSources[i].geometry)){const byGeometry=new Map(list.map(e=>[e.geometry,e]));if(byGeometry.size===list.length&&retained.mergeSources.every(e=>byGeometry.has(e.geometry)))list=retained.mergeSources.map(e=>byGeometry.get(e.geometry))}
   if(retained&&retained.mergeTiled===tiles&&list.length===retained.mergeSources.length&&list.every((e,i)=>e.geometry===retained.mergeSources[i].geometry)&&(!flatOnly||retained.flatBasis)){
    retained.mergeSources=list;if(!flatOnly)refreshMergedPart(retained);out.push(retained);owned.push(retained.geometry);transferred?.add(retained.geometry);
    profile.mergedReused=(profile.mergedReused??0)+1;continue
   }
   profile.mergedCreated=(profile.mergedCreated??0)+1;
   const g=new THREE.BufferGeometry(),attrs=['position','normal','uv'];
   for(const name of attrs){
    const n=list[0].geometry.getAttribute(name).itemSize,total=list.reduce((sum,p)=>sum+p.geometry.getAttribute(name).array.length,0),array=new Float32Array(total);let offset=0;
    for(const e of list){if(!(flatOnly&&name!=='uv'&&copyFlatWarpAttribute(e.geometry,name,array,offset)))copyBatchAttribute(array,offset,e,name);offset+=e.geometry.getAttribute(name).array.length}
    g.setAttribute(name,new THREE.BufferAttribute(array,n).setUsage(name==='uv'?THREE.StaticDrawUsage:THREE.DynamicDrawUsage))
   }
   const vertexCount=g.getAttribute('position').count,indexCount=list.reduce((sum,p)=>sum+(p.geometry.index?.count??p.geometry.getAttribute('position').count),0),indices=new (vertexCount>65535?Uint32Array:Uint16Array)(indexCount);let vertexBase=0,indexOffset=0;
   for(const p of list){
    const source=p.geometry.index?.array,n=source?.length??p.geometry.getAttribute('position').count;
    for(let i=0;i<n;i++)indices[indexOffset+i]=(source?source[i]:i)+vertexBase;indexOffset+=n;vertexBase+=p.geometry.getAttribute('position').count
   }
   g.setIndex(new THREE.BufferAttribute(indices,1));
   g.boundingBox=new THREE.Box3();for(const p of list)g.boundingBox.union(batchBounds(p));boundsFromBox(g);owned.push(g);
   out.push({...list[0],geometry:g,matrix:new THREE.Matrix4(),mergeKey:key,mergeTiled:tiles,flatBasis:flatOnly,mergeSources:list,mergeVersions:Object.fromEntries(['position','normal'].map(name=>[name,list.map(p=>p.geometry.getAttribute(name).version)]))});
  }return out
 }
 // A changed room count does not invalidate every local piece. Match
 // exact source geometry, finish, transform and paint (never the mutable
 // piece ID). Exclusive active meshes can transfer to the next template.
 function sourcePool(meshes){const pool=new Map();for(const m of meshes){const key=m.userData.directSourceKey,list=pool.get(key)??[];list.push(m);pool.set(key,list)}return pool}
 function reusableMesh(pool,key,k,visual,owned,transferred,flatOnly=false,owner=null,fastCage=false){
  const list=pool?.get(key);if(!list?.length)return null;
  const mesh=list.pop(),oldOwner=mesh.userData.directPieceOwner;if(owner)mesh.userData.directPieceOwner=owner;const isWarped=!!mesh.userData.warpSource;if(!isWarped&&!k&&!visual?.joints&&!visual?.cage&&mesh.userData.noWarpTopo===visualTopo(visual))return mesh;const wantsWarp=needsWarp(mesh,k,visual);
  if(isWarped){
   if(!wantsWarp)unwarpMesh(mesh,visual);
   else{
    // GPU batches consume the authored strip basis, not the previous
    // CPU pose. Reuse supported bases and defer CPU deformation to the
    // first actual pick/inspection or a renderer fallback.
    // Production exterior cage tessellation always uses the same three
    // authored split axes regardless of pose, height or elastic stretch.
    // The exact source key already proves geometry/transform/paint; a
    // matching facade code proves the same owning room continuation.
    const sameFace=fastCage&&oldOwner&&owner&&!oldOwner.furnitureSupport&&!owner.furnitureSupport&&oldOwner.x===owner.x&&oldOwner.z===owner.z&&oldOwner.face?.axis===owner.face?.axis&&oldOwner.face?.sign===owner.face?.sign;
    const basisReady=sameFace||flatOnly&&[mesh,...mesh.children].every(m=>{
     const src=m.userData.warpSource;return src&&canReuseBentGeometry(m.geometry,src.geometry,src.matrix,k,pieceVisual(mesh,visual),true)
    });
    if(!basisReady&&!refreshMesh(mesh,k,visual))return null;if(sameFace)profile.fastCageSources=(profile.fastCageSources??0)+1;
    for(const m of [mesh,...mesh.children]){owned.push(m.geometry);transferred.add(m.geometry)}}
  }else warpMesh(mesh,k,owned,visual,wantsWarp,flatOnly);
  return mesh
 }
 function freshMesh(renderPiece,piece,k,visual,owned,key,owner=null,flatOnly=false){
  const mesh=library.meshFor(renderPiece);mesh.updateMatrix();mesh.updateMatrixWorld(true);painter.update(mesh,renderPiece.art);if(owner)mesh.userData.directPieceOwner=owner;warpMesh(mesh,k,owned,visual,null,flatOnly);mesh.userData.directSourceKey=key;return mesh
 }
 const natureMaster=p=>storybookNature&&p.kind==='garden'?storyNature?.selection(storyNature.choice(p)):null;
 const natureExtra=(p,m=natureMaster(p))=>lastNatureRace&&m&&p.natureSource==='patch'?storyNature?.selection(storyNature.companion(p.asset)?.id):null;
 const templateKey=(p,visual)=>directAssetKey(p)+':nature:'+String(p.natureGround??'')+(natureMaster(p)?':master:'+natureMaster(p).key:'')+(natureExtra(p)?':extra:'+natureExtra(p).key:'')+':bend:'+bendOf(p)+':flex:'+flexKey(p)+':joints:'+jointKey(p)+':cage:'+cageKey(p)+':elastic:'+visualTopo(visual);
 function acquire(p,visual=null,reuse=null){
  const key=templateKey(p,visual);visual=warpVisual(p,visual);let t=templates.get(key),master=natureMaster(p);
  // The checked garden record keeps its existing reservation and ground.
  // A shared resident master replaces the complete primitive template,
  // never a fragment of it or a second overlaid mesh.
  if(master&&!visual){if(!t){const parts=[entry(master.geometry,master.material,new THREE.Matrix4().makeScale(master.renderScale,master.renderScale,master.renderScale))],extra=natureExtra(p,master);if(extra){for(const at of storyNature.companion(p.asset).positions)parts.push(entry(extra.geometry,extra.material,new THREE.Matrix4().makeTranslation(...at)));storyNature.retain(extra)}if(natureMode&&p.natureGround)parts.push(groundPad(p.natureGround));storyNature.retain(master);t={key,parts,sources:[],warped:[],geometryKeys:new Set(),visualKey:visualKey(null),refs:0,storyNature:master,storyExtra:extra};templates.set(key,t)}t.refs++;return t}
  const gpuEligible=gpuBackbone&&(!!p.cage||!!p.joints&&p.cells.length+(p.upper?.length??0)>=48);let priorGpu=null;if(!t&&reuse?.refs===1){if(gpuEligible)priorGpu=detachGpu(reuse);else deactivateGpu(reuse)}
  if(!t){const start=performance.now(),details=buildDirectAssetDetails(p,{exterior:true}),model=details.model,joins=directJoinState(details),parts=[],sources=[],warped=[],geometryKeys=new Set(),pool=reuse?.refs===1?sourcePool(reuse.sources):null,transferred=new Set(),retained=new Set(),k=bendOf(p),recipeDone=performance.now();profile.templateRecipeMs=(profile.templateRecipeMs??0)+(recipeDone-start);
   const cageTransfer=!!priorGpu?.visual?.cage&&!!visual?.cage,oldEntries=new Map();
   if(cageTransfer)for(const e of priorGpu.cpu)for(const v of e.mergeSources??[e])if(v.source)oldEntries.set(v.source,v);
   const sourceEntry=(m,cast,order,renderPiece,owner)=>{const prior=oldEntries.get(m);if(prior&&prior.geometry===m.geometry&&prior.material===m.material&&prior.cast===cast&&prior.order===order)return prior;return {...entry(m.geometry,m.material,m.matrix.clone(),cast,order),source:m,warped:!!m.userData.warpSource,...(order===0?{lowGeometry:lowDetail(renderPiece,owner,m)}:{})}};
   for(const piece of model.pieces){
    const owner=details.owners?.[piece.id],renderPiece=facade(piece,joins,owner,p);if(renderPiece.joinHull)geometryKeys.add(renderPiece.joinHull.key);const signature=sourceKey(renderPiece);let mesh=reusableMesh(pool,signature,k,visual,warped,transferred,gpuEligible,owner,cageTransfer);
    if(mesh)retained.add(mesh);else mesh=freshMesh(renderPiece,piece,k,visual,warped,signature,owner,gpuEligible);
    mesh.userData.directPieceOwner=details.owners?.[piece.id];mesh.userData.directRenderPiece=renderPiece;sources.push(mesh);parts.push(sourceEntry(mesh,true,0,renderPiece,owner));
    if(mesh.children.length){const overlay=mesh.children[0];const prior=oldEntries.get(overlay);parts.push(prior&&prior.geometry===overlay.geometry&&prior.material===overlay.material?prior:{...entry(overlay.geometry,overlay.material,mesh.matrix.clone(),false,1),source:overlay,warped:!!overlay.userData.warpSource})}}
   if(natureMode&&p.kind==='garden'&&p.natureGround)parts.push(groundPad(p.natureGround));
   if(pool){reuse.sources=reuse.sources.filter(m=>!retained.has(m));profile.reusedSources=(profile.reusedSources??0)+retained.size}
   const sourcesDone=performance.now(),renderParts=k||visual?mergeBentParts(parts,warped,pool?reuse.parts:[],transferred,gpuEligible||visual?.axis!==undefined||!!pool&&reuse.parts.some(e=>e.mergeTiled),gpuEligible&&!!p.cage):parts;
   if(pool)reuse.warped=reuse.warped.filter(g=>!transferred.has(g));
   profile.templateSourcesMs=(profile.templateSourcesMs??0)+(sourcesDone-recipeDone);profile.templateMergeMs=(profile.templateMergeMs??0)+(performance.now()-sourcesDone);t={key,parts:renderParts,sources,warped,geometryKeys,visualKey:visualKey(visual),refs:0};templates.set(key,t);
   if(gpuEligible&&!activateGpu(t,p,visual,priorGpu)&&!refreshTemplate(t,k,visual,true))throw Error('GPU fallback tessellation changed unexpectedly.');
  }else if(visual&&t.visualKey!==visualKey(visual)){if(t.gpu){t.gpu.field.update(visual);t.gpu.visual=visual;gpuBounds(t,p);t.visualKey=visualKey(visual)}else if(!refreshTemplate(t,bendOf(p),visual))throw Error('Elastic template topology changed unexpectedly.')}t.refs++;return t;
 }
 // A new clay support or elastic direction changes the affected
 // geometry, not the underlying checked ordinary source recipe. Retarget
 // the exclusive active template directly instead of re-querying every
 // source key, deriving joins, and reconstructing the whole owner.
 function retargetTemplate(t,k,visual,flatOnly=false){
  const owned=[],parts=[],oldOwned=t.warped,rigid=new Map(t.parts.filter(e=>!e.warped).map(e=>[e.source,e]));
  const topo=visualTopo(visual);
  for(const mesh of t.sources){
   const isWarped=!!mesh.userData.warpSource,wants=needsWarp(mesh,k,visual);
   // Local control support often changes while thousands of other pieces
   // remain rigid. Their canonical source, matrix and material are already
   // known; retain the exact entry and its stable instance slot.
   if(!isWarped&&!wants&&rigid.has(mesh)&&mesh.children.every(c=>rigid.has(c))){mesh.userData.noWarpTopo=topo;parts.push(rigid.get(mesh));for(const c of mesh.children)parts.push(rigid.get(c));continue}
   if(isWarped){
    if(!wants)unwarpMesh(mesh,visual);
    else if(!refreshMesh(mesh,k,visual)){unwarpMesh(mesh,visual);warpMesh(mesh,k,owned,visual,true,flatOnly)}
    else for(const m of [mesh,...mesh.children])owned.push(m.geometry)
   }else warpMesh(mesh,k,owned,visual,wants,flatOnly);
   parts.push({...entry(mesh.geometry,mesh.material,mesh.matrix.clone()),source:mesh,warped:!!mesh.userData.warpSource,lowGeometry:lowDetail(mesh.userData.directRenderPiece,mesh.userData.directPieceOwner,mesh)});
   if(mesh.children.length){const overlay=mesh.children[0];parts.push({...entry(overlay.geometry,overlay.material,mesh.matrix.clone(),false,1),source:overlay,warped:!!overlay.userData.warpSource})}
  }
  t.parts=k||visual?mergeBentParts(parts,owned,t.parts,null,flatOnly||visual?.axis!==undefined||t.parts.some(e=>e.mergeTiled),flatOnly):parts;t.warped=owned;t.visualKey=visualKey(visual);
  const retained=new Set(owned);return oldOwned.filter(g=>!retained.has(g))
 }
 function release(t){if(!t)return;if(--t.refs>0)return;deactivateGpu(t);for(const mesh of t.sources)painter.remove(mesh);for(const g of t.warped)g.dispose();if(t.storyNature)storyNature.release(t.storyNature);if(t.storyExtra)storyNature.release(t.storyExtra);templates.delete(t.key);geometryDirty=true}
 function ownerFor(p,visual=null,reuse=null,deferExterior=false){
  const path=p.id[0]==='r';let t,parts,origin,yaw=0,scale=1,center,pivot=[0,0],bounds;
  if(path){center=origin=[(p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2];parts=pathEntries(p,center);bounds=ownerBounds(p)}
  else{const place=directPlacement(p);t=deferExterior?null:acquire(p,visual,reuse);parts=t?.parts??[];origin=place.origin;center=place.center;yaw=place.yaw;scale=place.scale;pivot=place.localCenter??[0,0];bounds=ownerBounds(p,place)}
  worldRadius=Math.max(worldRadius,Math.abs(center[0]),Math.abs(center[1]));return {id:p.id,record:p,signature:JSON.stringify(p),visual,visualKey:visualKey(visual),path,center,pivot,origin,yaw,scale,parts,bounds,template:t,chunk:chunk(center),animation:null,static:false,lastResident:performance.now(),partEstimate:parts.length};
 }
 function ensureExterior(o){
  if(o.path||o.template)return;
  const t=acquire(o.record,o.visual);o.template=t;o.parts=t.parts;o.partEstimate=o.parts.length;o.lastResident=performance.now();total+=o.parts.length
 }
 function releaseOwner(o){
  dropCachedFocus(o.id);if(!o.path)shadowDirty=true;dropShapeGroup(o);
  if(focuses.has(o.id))closeFocus(focuses.get(o.id),false);
  if(o.animation){animationRoot.remove(o.animation.group);disposeGroup(o.animation.group);moving.delete(o.id);o.animation=null}
  if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  total-=o.parts.length;release(o.template);
 }
 function settle(o,lazy=false){
  if(!lazy)ensureExterior(o);if(!o.path)shadowDirty=true;
  if(o.animation){animationRoot.remove(o.animation.group);disposeGroup(o.animation.group);moving.delete(o.id);o.animation=null;settled++}
  let ch=chunks.get(o.chunk);if(!ch){ch={owners:new Set(),group:null};chunks.set(o.chunk,ch)}ch.owners.add(o.id);o.static=true;dirty.add(o.chunk);
 }
 // Keep the grabbed owner out of static chunks for the duration of a
 // Shape gesture. Neighbors' instance buffers remain unchanged. The
 // temporary group uses exactly the same geometry and owner transform.
 function dropShapeGroup(o){if(!o?.shapeGroup)return;shapeRoot.remove(o.shapeGroup);disposeGroup(o.shapeGroup);o.shapeGroup=null;o.privateSettled=false;if(privateSettledOwner===o.id)privateSettledOwner=null}
 function promotePrivate(o){if(!o?.privateSettled)return;dropShapeGroup(o);if(o.static)dirty.add(o.chunk)}
 function settlePrivate(o){
  if(privateSettledOwner&&privateSettledOwner!==o.id)promotePrivate(owners.get(privateSettledOwner));
  o.privateSettled=true;privateSettledOwner=o.id;updateShapeGroup(o);for(const m of o.shapeGroup.children)m.castShadow=m.userData.shapeBaseCast??true;
  // Keep the exact private instance buffer already uploaded during the
  // gesture. A quiet release must not destroy and rebuild that entire
  // curved owner just to change which collection owns the buffer.
  settle(o)
 }
 function updateShapeGroup(o,deform=false){
  const g=o.shapeGroup;if(!g)return;
  g.position.set(o.origin[0],0,o.origin[1]);g.rotation.y=o.yaw;g.scale.setScalar(o.scale);
  if(deform)for(const m of g.children)if(m.userData.shapeWarped)m.computeBoundingSphere()
 }
 function attachShapeGroup(o){
  if(!o||o.animation||focuses.has(o.id)||o.shapeGroup)return;
  ensureExterior(o);if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  o.shapeGroup=shapeBatches(o.parts);shapeRoot.add(o.shapeGroup);updateShapeGroup(o)
 }
 function changeShapeOwner(id){
  if(activeShape===id)return;
  if(id)cancelInteriorJob();
  const old=owners.get(activeShape);if(old?.shapeGroup){if(!id)settlePrivate(old);else{dropShapeGroup(old);settle(old)}}
  if(id&&privateSettledOwner){const settled=owners.get(privateSettledOwner);if(settled?.id===id){settled.privateSettled=false;privateSettledOwner=null;if(settled.static){chunks.get(settled.chunk)?.owners.delete(id);dirty.add(settled.chunk);settled.static=false}}else promotePrivate(settled)}
  activeShape=id;if(id)dropCachedFocus();
 }
 function animate(o,changed,now,old=null){
  // Use the actual local center as pivot. Individual pieces remain their
  // canonical checked geometry; only this ephemeral display transform
  // deforms the assembly, leaving saved collision shapes untouched.
  const shift=new THREE.Matrix4().makeTranslation(-o.pivot[0],0,-o.pivot[1]);
  const local=o.parts.map(v=>({...v,matrix:new THREE.Matrix4().multiplyMatrices(shift,v.matrix)})),group=batches(local);
  group.position.set(o.center[0],0,o.center[1]);group.rotation.y=o.yaw;animationRoot.add(group);
  o.animation={group,start:now,duration:o.path?220:330,changed,fromYaw:old?.yaw??o.yaw,fromCenter:old?.center??o.center};moving.set(o.id,o);
 }
 // An active Shape sample changes a checked owner, not the furniture
 // recipe. Keep its private template and cutaway alive when topology and
 // local pieces are unchanged. Never mutate a shared settled template.
 function refreshOwner(o,p,v){
  const old=o.record,k=bendOf(p),oldK=bendOf(old),t=o.template,f=focuses.get(o.id),warp=warpVisual(p,v),oldWarp=warpVisual(old,o.visual);
  if(o.path||o.animation||!t&&!f||directAssetKey(old)!==directAssetKey(p))return false;
  const key=templateKey(p,v),supportChanged=!!oldK!==!!k||visualTopo(oldWarp)!==visualTopo(warp),deform=supportChanged||oldK!==k||flexKey(old)!==flexKey(p)||jointKey(old)!==jointKey(p)||cageKey(old)!==cageKey(p)||o.visualKey!==visualKey(v);
  if(deform&&t&&(t.refs!==1||(templates.has(key)&&templates.get(key)!==t)))return false;
  if(supportChanged&&(!t||f))return false;
  let gpuSwitched=false;
  if(deform){
   // First lab uses the exact existing tessellation and the CPU path on
   // any changed local support/topology. Persistent large clay bends
   // upload only compact field coefficients, not every vertex.
   const gpuEligible=gpuBackbone&&!!t&&!f&&(!!p.cage||!!p.joints&&p.cells.length+(p.upper?.length??0)>=48);
   const useGpu=gpuEligible&&(p.cage&&old.cage||p.joints&&old.joints&&p.joints.axis===old.joints.axis)&&(!supportChanged||old.visual&&!v||p.cage&&old.cage);
   let gpuUsed=false;
   if(useGpu){
    if(!t.gpu){gpuSwitched=activateGpu(t,p,warp)}
    if(t.gpu){t.gpu.field.update(warp);t.gpu.visual=warp;gpuBounds(t,p);t.visualKey=visualKey(warp);gpuUsed=true;profile.gpuWarp=1}
   }
   if(!gpuUsed){
   const priorGpu=gpuEligible?detachGpu(t):null;if(priorGpu)gpuSwitched=true;else if(t?.gpu)gpuSwitched=deactivateGpu(t);
   if(supportChanged){const start=performance.now();
    const sameCoverage=t.sources.every(m=>!!m.userData.warpSource===needsWarp(m,k,warp));
    if(sameCoverage)for(const m of t.sources)if(!m.userData.warpSource)m.userData.noWarpTopo=visualTopo(warp);
    if(sameCoverage&&refreshTemplate(t,k,warp)){profile.retargetUnchanged=1}
    else{const previousCount=o.parts.length,dead=retargetTemplate(t,k,warp,gpuEligible&&!!p.cage);total+=t.parts.length-previousCount;o.parts=t.parts;if(o.shapeGroup)o.shapeGroup=shapeBatches(o.parts,o.shapeGroup);for(const g of dead)g.dispose()}
    profile.retargetMs=performance.now()-start
   }else if(t&&!refreshTemplate(t,k,warp))throw Error('Shape template topology changed unexpectedly.');
   if(f&&!f.meshes.filter(v=>!v.removed).every(({mesh})=>refreshMesh(mesh,k,warp,f.warped)))throw Error('Shape cutaway topology changed unexpectedly.');updateFocusBatchBounds(f);
   if(gpuEligible&&!t.gpu){gpuSwitched=activateGpu(t,p,warp,priorGpu)||gpuSwitched;if(t.gpu)profile.gpuWarp=1;else if(!refreshTemplate(t,k,warp,true))throw Error("GPU fallback retarget failed")}
   }
   if(gpuSwitched&&t){o.parts=t.parts;if(o.shapeGroup)o.shapeGroup=shapeBatches(o.parts,o.shapeGroup)}
   if(t&&key!==t.key){templates.delete(t.key);t.key=key;templates.set(key,t)}
  }
  const place=directPlacement(p),oldChunk=o.chunk;
  Object.assign(o,{record:p,signature:JSON.stringify(p),visual:v,visualKey:visualKey(v),origin:place.origin,center:place.center,pivot:place.localCenter??[0,0],yaw:place.yaw,scale:place.scale,bounds:ownerBounds(p,place),chunk:chunk(place.center)});
  if(o.static){
   if(oldChunk!==o.chunk){chunks.get(oldChunk)?.owners.delete(o.id);dirty.add(oldChunk);let ch=chunks.get(o.chunk);if(!ch){ch={owners:new Set(),group:null};chunks.set(o.chunk,ch)}ch.owners.add(o.id)}
   dirty.add(o.chunk)
  }
  if(f){f.group.position.set(p.anchor[0],0,p.anchor[1]);f.group.rotation.y=p.yaw}
  updateShapeGroup(o,deform);
  shadowDirty=overviewDirty=true;return true
 }
 function reconcile(plan,animateEdits,now,visual=null,shapeOwner=null,shapeEpoch=null,recipeRecords=null,growingRoadIds=null,growthFrame=null){
  changedOwners=0;const vk=visualKey(visual),continuing=!!shapeOwner&&shapeOwner===previousShapeOwner&&shapeEpoch!==null&&shapeEpoch===previousShapeEpoch;
  if(!continuing)shapeIndex=shapeOwner?plan.places.findIndex(p=>p.id===shapeOwner):-1;previousShapeOwner=shapeOwner;previousShapeEpoch=shapeEpoch;
  const localPreview=continuing&&previous?.places.length===plan.places.length&&shapeIndex>=0&&previous.places[shapeIndex]?.id===shapeOwner&&plan.places[shapeIndex]?.id===shapeOwner;
  // The slow visual extrusion owns a small checked suffix. A continuous
  // frame can replay only that visible suffix plus exact old-road recipe
  // changes, provided the same immutable base or its supplied delta is
  // available. First/final/exceptional/atlas-resume frames are full diffs.
  const localGrowth=!!(natureMode&&previous&&growthFrame&&previousGrowthFrame?.token===growthFrame.token&&previous.places===plan.places&&!shapeOwner&&previousVisual===vk&&(previousGrowthFrame.baseRoads===growthFrame.baseRoads||Array.isArray(growthFrame.changes)));
  const localRecipe=!!(!localGrowth&&natureMode&&previous&&recipeRecords?.length&&!shapeOwner&&previous.roads.length===plan.roads.length&&previous.places.length===plan.places.length&&previousVisual===vk);
  if(previous===plan&&previousVisual===vk){previousGrowthFrame=growthFrame;return}
  // The optional wide cache may receive a new wrapper around the same
  // immutable semantic arrays. This is not an owner/geometry change.
  // Do not set overviewDirty for it; pre-existing material/geometry
  // invalidations remain intact and real array/visual changes replay.
  if(adaptiveOverview&&!shapeOwner&&!visual&&!growthFrame&&!recipeRecords?.length&&sameOverviewRecords(previous,plan)&&previousVisual===vk){previous=plan;previousGrowthFrame=null;return}
  // A continuing checked Shape transaction has exactly one place owner.
  // Even if its new immutable array is large, the other places have
  // not changed. Release and exceptional collections still replay the
  // ordinary full difference; changed road ownership is checked separately.
  const roadsChanged=previous?.roads!==plan.roads,placesChanged=previous?.places!==plan.places,
   next=new Map((localGrowth?[...growthFrame.records,...(previousGrowthFrame.baseRoads===growthFrame.baseRoads?[]:growthFrame.changes.filter(r=>r.a&&!growthFrame.newRoadIds.has(r.id)))]:localRecipe?recipeRecords:roadsChanged?(natureMode?plan.roads:straightRoads.project(plan.roads)):[]).map(p=>[p.id,p]));
  if(placesChanged&&!localRecipe&&!localGrowth){if(localPreview)next.set(shapeOwner,plan.places[shapeIndex]);else for(const p of plan.places)next.set(p.id,p)}
  if(!placesChanged&&previousVisual!==vk)for(const id of new Set([previousVisualOwner,visual?.id]))if(id){const p=localPreview&&id===shapeOwner?plan.places[shapeIndex]:plan.places.find(v=>v.id===id);if(p)next.set(id,p)}
  for(const p of localGrowth?previousGrowthFrame.records:localRecipe?[]:[...(roadsChanged?previous?.roads??[]:[]),...(placesChanged&&!localPreview?previous?.places??[]:[])])if(!next.has(p.id)){const o=owners.get(p.id);if(o){releaseOwner(o);owners.delete(p.id);changedOwners++}}
  profile.reconcileCandidates=next.size;if(localGrowth)profile.growthLocal=1;
  for(const [id,p] of next){
   const old=owners.get(id),v=visual?.id===id?visual:null,same=old&&(old.record===p||old.signature===JSON.stringify(p));
   if(same&&old.visualKey===visualKey(v)){old.record=p;continue}
   if(same&&v&&old.visual&&visualTopo(v)===visualTopo(old.visual)&&old.template?.refs===1&&!old.template.gpu&&refreshTemplate(old.template,bendOf(p),warpVisual(p,v))){
    const f=focuses.get(id);if(!f||f.meshes.filter(v=>!v.removed).every(({mesh})=>refreshMesh(mesh,bendOf(p),warpVisual(p,v),f.warped))){old.record=p;old.visual=v;old.visualKey=visualKey(v);updateFocusBatchBounds(f);updateShapeGroup(old,true);if(old.static)dirty.add(old.chunk);changedOwners++;shadowDirty=overviewDirty=true;continue}
   }
   if(old&&(id===shapeOwner||id===privateSettledOwner||old.visual&&!v||id===visual?.id&&old.visual)&&refreshOwner(old,p,v)){changedOwners++;continue}
   // Acquire new shared paint/template before releasing old resources.
   const priorFocus=focuses.get(id),privateRelease=!!old&&!shapeOwner&&id===privateSettledOwner,localShape=!!old&&(id===shapeOwner||privateRelease)&&!animateEdits,
    keepFocus=!!priorFocus&&!animateEdits&&(localShape||!old?.template),deferExterior=keepFocus&&(priorFocus.alpha>.25||!old?.template),
    deferWorld=lazyTemplates&&!old&&!animateEdits&&!shapeOwner&&p.id[0]!=='r'&&(heavyOwner(p)?!preciseOwnerInView(p,4+(lastCameraFrame?.verticalSpan??30)*.12):!inView(ownerBounds(p),20+(lastCameraFrame?.verticalSpan??30)*.18)),
    o=ownerFor(p,v,localShape&&!deferExterior?old.template:null,deferExterior||deferWorld);
   if(priorFocus)o.focusSeed={alpha:priorFocus.alpha,level:priorFocus.level};
   if(keepFocus)focuses.delete(id);
   if(localShape&&!deferExterior&&old?.shapeGroup){o.shapeGroup=shapeBatches(o.parts,old.shapeGroup);old.shapeGroup=null;updateShapeGroup(o,true)}
   if(old)releaseOwner(old);owners.set(id,o);total+=o.parts.length;changedOwners++;if(!o.path)shadowDirty=true;
   if(animations&&animateEdits&&!growingRoadIds?.has(id)&&!(old?.path&&old.record.a===p.a&&old.record.b===p.b))animate(o,!!old,now,old);else if(localShape&&!deferExterior){if(!o.shapeGroup)attachShapeGroup(o);if(privateRelease&&o.shapeGroup)settlePrivate(o)}else if(!deferExterior)settle(o,deferWorld);
   if(keepFocus)openFocus(o,now,priorFocus.level,priorFocus);

  }
  // During a local preview only expand this conservative world bound.
  // Recompute it exactly for ordinary collections and committed edits.
  if(!localPreview&&!localRecipe&&!localGrowth){worldRadius=0;worldHeight=0}for(const o of localPreview||localRecipe||localGrowth?[...next.keys()].map(id=>owners.get(id)).filter(Boolean):owners.values()){worldRadius=Math.max(worldRadius,Math.abs(o.center[0]),Math.abs(o.center[1]));if(o.record.kind==='house')worldHeight=Math.max(worldHeight,3.6+2*(directLevels(o.record)-1))}
  previous=plan;previousGrowthFrame=growthFrame;previousVisual=vk;previousVisualOwner=visual?.id??null;overviewDirty=true;
 }
 function tick(now){
  for(const o of [...moving.values()]){
   const a=o.animation,t=Math.min(1,(now-a.start)/a.duration);
   if(t>=1){settle(o);continue}
   // Critically damped, lightly overshooting clay-like spring. A changed
   // house wobbles gently rather than disappearing and popping back up.
   const spring=1-Math.exp(-6.5*t)*Math.cos(11*t),v=a.changed?.84+.16*spring:.08+.92*spring;
   const horizontal=o.path?.55+.45*spring:.96+.04*spring+.07*(1-v);
   a.group.scale.set(o.scale*horizontal,o.scale*(o.path?Math.max(.35,v):v),o.scale*horizontal);
   const wobble=Math.sin(t*15)*Math.exp(-4*t)*(a.changed?.035:.06);
   const ease=1-(1-t)**3,turn=Math.atan2(Math.sin(o.yaw-a.fromYaw),Math.cos(o.yaw-a.fromYaw));a.group.position.set(a.fromCenter[0]+(o.center[0]-a.fromCenter[0])*ease,0,a.fromCenter[1]+(o.center[1]-a.fromCenter[1])*ease);a.group.rotation.set(o.path?0:wobble,a.fromYaw+turn*ease,o.path?0:-wobble*.7);if(!o.path)shadowDirty=true;
  }
  if(moving.size)invalidate();
 }
 // Per-type projected error, not a district/global cut. Existing
 // visible owner templates are swapped only after a complete new source
 // has arrived, then normal chunk invalidation updates color AND shadow.
 let lastNatureFrame=null,lastNatureWindow=null,lastNaturePlan=null,lastNatureMoving=-1,lastNatureRevision=-1,lastNatureRace=false,natureVisible=new Map(),natureResidents=[];
 const sameOverviewRecords=(a,b)=>!!a&&!!b&&a.roads===b.roads&&a.places===b.places&&a.activities===b.activities&&a.seed===b.seed;
 function syncStoryNature(fr,activities,zoom,window=null){
  if(!storybookNature||!storyNature)return;
  const race=!!(!activeShape&&zoom>=.28&&activities?.some(a=>a.type==='race'&&inView([a.bounds[0],a.bounds[2],a.bounds[1],a.bounds[3],.8],2)));
  const cameraChanged=(window?lastNatureWindow!==window:lastNatureWindow!==null||lastNatureFrame!==fr)||(window?!sameOverviewRecords(lastNaturePlan,previous):lastNaturePlan!==previous)||lastNatureMoving!==moving.size||changedOwners>0||race!==lastNatureRace;lastNatureRace=race;
  if(cameraChanged){
   const margin=8+fr.verticalSpan*.12,visible=new Map(),residents=[],px=window?window.resolution/window.span:canvas.height/fr.verticalSpan,region=window?overviewCaptureRegion(lastCameraView,window):null,within=b=>region?inCaptureRegion(b,region,6):inView(b,margin*1.6);
   const consider=o=>{if(!o||o.record.kind!=='garden'||!within(o.bounds))return;
    const id=storyNature.choice(o.record),companion=race&&o.record.natureSource==='patch'?storyNature.companion(o.record.asset):null;visible.set(id,Math.max(visible.get(id)??0,companion?1000:px*o.scale));if(companion)visible.set(companion.id,Math.max(visible.get(companion.id)??0,px*o.scale));if(o.static&&!o.privateSettled&&!o.animation)residents.push(o)};
   for(const [k,ch] of chunks)if(dirty.has(k)||within(ch.bounds))for(const id of ch.owners)consider(owners.get(id));
   for(const o of moving.values())consider(o);
   if(race)visible.set('storybook-racer',Math.max(visible.get('storybook-racer')??0,px*.42));
   lastNatureFrame=fr;lastNatureWindow=window;lastNaturePlan=previous;lastNatureMoving=moving.size;natureVisible=visible;natureResidents=residents;
  }
  if(!cameraChanged&&lastNatureRevision===storyNature.revision())return;
  storyNature.sync(natureVisible);lastNatureRevision=storyNature.revision();
  for(const o of natureResidents){const next=natureMaster(o.record);if(!next||!o.template||o.template.storyNature===next&&o.template.storyExtra===natureExtra(o.record,next))continue;
   const old=o.template,t=acquire(o.record);if(t===old){release(t);continue}total+=t.parts.length-o.parts.length;o.template=t;o.parts=t.parts;o.partEstimate=t.parts.length;dirty.add(o.chunk);release(old);shadowDirty=overviewDirty=true;
  }
 }
 const broadKey=k=>{const [x,z]=k.split(':').map(Number);return Math.floor(x/2)+':'+Math.floor(z/2)};
 function invalidateBroad(k){
  const parent=broadKey(k),old=broadGroups.get(parent);if(old){broadRoot.remove(old);disposeGroup(old);broadGroups.delete(parent)}broadDirty.add(parent)
 }
 function dropFine(ch){if(ch.group){staticRoot.remove(ch.group);disposeGroup(ch.group);ch.group=null}}
 function flush(){
  rebuiltChunks=dirty.size;const parents=new Set();
  for(const k of dirty){
   parents.add(broadKey(k));
   invalidateBroad(k);const ch=chunks.get(k);if(!ch)continue;dropFine(ch);
   if(!ch.owners.size){chunks.delete(k);continue}
   let bounds=null;for(const id of ch.owners){const o=owners.get(id);if(o)bounds=includeBounds(bounds,o.bounds)}ch.bounds=bounds;
  }dirty.clear();if(rebuiltChunks)overviewDirty=true;
  for(const k of parents){const [x,z]=k.split(':').map(Number),children=[];let bounds=null;
   for(let dx=0;dx<2;dx++)for(let dz=0;dz<2;dz++){const ch=chunks.get((2*x+dx)+':'+(2*z+dz));if(ch){bounds=includeBounds(bounds,ch.bounds);children.push(ch)}}
   if(bounds)broadMeta.set(k,{bounds,children});else broadMeta.delete(k);
  }
 }
 // Chunk membership and checked local source templates are the durable
 // representation. Instanced render buffers are a camera-local cache,
 // including a conservative shadow/anticipation margin. Near views do
 // not keep thousands of invisible InstancedMesh objects resident.
 function syncFine(margin){
  let made=0;for(const ch of chunks.values()){
   if(inView(ch.bounds,margin)){
    if(ch.group?.userData.deferredOwners?.some(o=>preciseOwnerInView(o.record,margin)))dropFine(ch);
    if(!ch.group){const records=[];for(const id of ch.owners){const o=owners.get(id);if(o&&!o.privateSettled)records.push(o)}ch.group=ownerBatches(records,margin);staticRoot.add(ch.group);made++}
   }else if(!inView(ch.bounds,margin*1.6))dropFine(ch)
  }return made
 }
 function clearBroad(){for(const g of broadGroups.values()){broadRoot.remove(g);disposeGroup(g)}broadGroups.clear();broadDirty.clear();for(const k of chunks.keys())broadDirty.add(broadKey(k))}
 function prepareBroad(margin=Infinity,region=null,keepExtra=false,nearCull=false,captureComplete=false){
  const intersects=(b,pad=0)=>region?inCaptureRegion(b,region,pad):inView(b,margin+pad);
  const start=performance.now(),all=!Number.isFinite(margin);broadRebuilt=0;
  const nearOwner=(o,guard)=>inView(o.bounds,o.bounds[4]>8?margin:guard);
  for(const [k,g] of broadGroups)if(!!g.userData.nearCull!==nearCull||g.userData.deferredOwners?.some(o=>preciseOwnerInView(o.record,captureComplete?Infinity:margin))||nearCull&&g.userData.nearOmitted?.some(o=>nearOwner(o,2))){broadRoot.remove(g);disposeGroup(g);broadGroups.delete(k);broadDirty.add(k)}
  for(const k of [...broadDirty]){
   // A parent's immutable bounds and child references were already
   // repaired on a checked chunk edit. No owner scan for remote bins.
   const meta=broadMeta.get(k);if(!meta){broadDirty.delete(k);continue}
   const {bounds,children}=meta;if(!all&&!intersects(bounds))continue;
   const records=[];for(const ch of children)for(const id of ch.owners){const o=owners.get(id);if(o&&!o.privateSettled)records.push(o)}
   if(records.length){
    // Near broad batches keep a conservative owner-level entry guard.
    // Omitted owners are checked each camera frame and the complete bin
    // is rebuilt before they can reach the screen or cast visible shade.
    // Wide/capture bins continue to include all their source records.
    const chosen=nearCull?records.filter(o=>nearOwner(o,4)):records,group=ownerBatches(chosen,captureComplete?Infinity:margin);
    group.userData.bounds=bounds;group.userData.nearCull=nearCull;
    if(nearCull){const included=new Set(chosen);group.userData.nearOmitted=records.filter(o=>!included.has(o))}
    broadGroups.set(k,group);broadRoot.add(group);broadRebuilt++
   }
   broadDirty.delete(k)
  }
  if(!all&&!keepExtra)for(const [k,g] of broadGroups)if(!intersects(g.userData.bounds,region?2:margin*.6)){broadRoot.remove(g);disposeGroup(g);broadGroups.delete(k);broadDirty.add(k)}
  lastCoarseBuildMs=performance.now()-start
 }
 // The measured cold capture benefits from wider 64-unit buckets,
 // but keeping a second whole-world cache is unnecessary. Build one
 // transient capture group only when the shared hierarchy is cold;
 // dispose immediately. A warm 32-unit hierarchy is reused directly.
 function coldCapture(region=null){
  const start=performance.now(),cells=new Map(),root=new THREE.Group();
  for(const o of owners.values())if(o.static&&!o.privateSettled&&(!region||inCaptureRegion(o.bounds,region,4))){const k=Math.floor(o.center[0]/64)+':'+Math.floor(o.center[1]/64),list=cells.get(k)??[];list.push(o);cells.set(k,list)}
  for(const list of cells.values())root.add(ownerBatches(list));lastCaptureBuildMs=performance.now()-start;captureBucket='transient64';captureGroups=cells.size;return root
 }
 function releaseCapture(root){scene.remove(root);for(const g of [...root.children]){root.remove(g);disposeGroup(g)}}
 // Continuous interior reveal: replace just the selected static owner
 // with its actual furnished shell at the SAME world transform, and
 // gradually blend the occluding parts. Other chunks remain untouched.
 // The cutaway belongs to the camera lens, not a selected house.
 // Project real supported room levels into this frame. A few dominant
 // visible owners get an on-demand cutaway; nearby wings and houses
 // follow the view as it moves. A deliberate zoom anchor/held object
 // gets priority, never a permanent selection.
 const lensCache=new WeakMap(),lensBounds=new WeakMap();
 function lensRooms(p){
  if(lensCache.has(p))return lensCache.get(p);
  const cells=p.cells.map(cell=>({point:directWorld(p,cell[0]*DIRECT_LIMITS.room,cell[1]*DIRECT_LIMITS.room),top:directTop(p,cell)}));lensCache.set(p,cells);return cells
 }
 function focusCandidates(view,plan,hint,level,ownerId=null,levelOwner=null,screen=null){
  const reveal=directRevealProgress(view.zoom);if(reveal<=.002)return [];
  const project=orthographicProjector(view,{left:0,top:0,width,height}),span=cameraFrame(view,width/height).verticalSpan,pad=DIRECT_LIMITS.room*height/span*.9,center=[width/2,height/2],lens=screen?[(screen[0]-(viewport().left??0)),(screen[1]-(viewport().top??0))]:center,candidates=[];
  for(const p of plan.places){
   if(p.kind!=='house')continue;const wanted=p.id===ownerId,o=owners.get(p.id),levelAt=level==null||p.id!==levelOwner?null:Math.max(0,Math.round(level));
   // A conservative projected envelope rejects remote owners before
   // mapping all their rooms. Tall roofs are included in the same
   // envelope; a ground-plane-only search misses towers.
   if(o&&!wanted){let bounds=lensBounds.get(p);if(!bounds){bounds=directPlacement(p);lensBounds.set(p,bounds)}const r=Math.hypot(...bounds.half)*height/span*1.5,a=project([o.center[0],0,o.center[1]]),b=project([o.center[0],directLevels(p)*2+1.6,o.center[1]]);if(Math.max(a[0],b[0])+r<0||Math.min(a[0],b[0])-r>width||Math.max(a[1],b[1])+r<0||Math.min(a[1],b[1])-r>height)continue}
   const rooms=lensRooms(p);let score=Infinity,attention=Infinity,anchor=false,bestLevel=Math.min(directLevels(p)-1,levelAt??0);
   for(const room of rooms){
    if(hint&&Math.hypot(room.point[0]-hint[0],room.point[1]-hint[1])<1.8)anchor=true;
    // A camera pan chooses the actual projected closest supported
    // floor, not a stale ground-floor index from an earlier building.
    const ground=project([room.point[0],.8,room.point[1]]),next=project([room.point[0],2.8,room.point[1]]),projectedLevel=Math.max(0,Math.min(room.top,Math.round((lens[1]-ground[1])/(next[1]-ground[1])))),chosen=Math.min(room.top,levelAt??projectedLevel);
    for(const [h,lev] of [[chosen*2+.8,chosen],[room.top*2+2.55,levelAt==null?room.top:chosen]]){
     const [x,z]=project([room.point[0],h,room.point[1]]);if(x< -pad||x>width+pad||z< -pad||z>height+pad)continue;
     const visibleDistance=Math.max(Math.max(0,Math.abs(x-center[0])-pad*.4)/(width*.5),Math.max(0,Math.abs(z-center[1])-pad*.4)/(height*.5)),d=Math.max(Math.max(0,Math.abs(x-lens[0])-pad*.4)/(width*.5),Math.max(0,Math.abs(z-lens[1])-pad*.4)/(height*.5));score=Math.min(score,visibleDistance);if(d<attention){attention=d;bestLevel=lev}
    }
   }
   if(wanted||anchor){score=wanted?-2:-1;if(levelAt!==null)bestLevel=Math.min(directLevels(p)-1,levelAt)}
   if(score>1.22)continue;
   const weight=score<.95?1:Math.max(0,Math.min(1,(1.22-score)/.27));
   if(weight*reveal>.002)candidates.push({p,level:levelAt===null?bestLevel:Math.min(directLevels(p)-1,levelAt),alpha:reveal*weight,score:Math.min(score,attention)})
  }
  candidates.sort((a,b)=>a.score-b.score||a.p.id.localeCompare(b.p.id));
  return candidates.slice(0,view.zoom>.94?3:2)
 }
 // Only visible inspection asks for a detailed checked interior.
 // Worker results cannot commit or change a town; they are keyed by the
 // exact immutable source recipe and discarded when no longer relevant.
 function cancelInteriorJob(){
  if(!interiorJob)return;clearTimeout(workerIdleTimer);workerIdleTimer=null;if(interiorJob.timer!==undefined)clearTimeout(interiorJob.timer);
  interiorJob=null;interiorWorker?.terminate();interiorWorker=null
 }
 function rememberInterior(key,town){
  interiorCache.set(key,town)
 }
 function finishInterior(job,town,ms=0,worker=false){
  if(interiorJob!==job)return;interiorJob=null;lastInteriorBuildMs=ms;lastInteriorWorker=worker;rememberInterior(job.key,town);
  const f=focuses.get(job.owner);if(f?.assetKey===job.key&&f.deferred)f.ready=town;
  clearTimeout(workerIdleTimer);workerIdleTimer=setTimeout(()=>{if(!interiorJob){interiorWorker?.terminate();interiorWorker=null}},12000);invalidate()
 }
 function localInterior(job){
  job.timer=setTimeout(()=>{if(interiorJob!==job)return;const start=performance.now();let town;
   try{town=buildDirectAssetDetails(job.house,{furnished:true})}catch{try{town=buildDirectAssetDetails(job.house)}catch{town=buildDirectAssetDetails(job.house,{exterior:true})}}
   finishInterior(job,town,performance.now()-start,false)
  },80)
 }
 function startInterior(house,key,background=false){
  if(interiorCache.has(key))return;
  if(interiorJob?.key===key&&interiorJob.owner===house.id){if(!background)interiorJob.background=false;return}
  if(background&&interiorJob)return;
  clearTimeout(workerIdleTimer);workerIdleTimer=null;cancelInteriorJob();const job={id:++interiorSerial,key,owner:house.id,house,timer:undefined,background};interiorJob=job;interiorRequests++;
  try{
   if(!interiorWorker){
    interiorWorker=new Worker(new URL('./direct-interior-worker.js?v=0.17.39',import.meta.url),{type:'module'});
    interiorWorker.onmessage=({data})=>{const j=interiorJob;if(!j||data.id!==j.id)return;if(data.town)finishInterior(j,data.town,data.ms,true);else if(j.background)cancelInteriorJob();else localInterior(j)};
    interiorWorker.onerror=event=>{event.preventDefault();const j=interiorJob;interiorWorker?.terminate();interiorWorker=null;if(j?.background)cancelInteriorJob();else if(j)localInterior(j)};
   }
   interiorWorker.postMessage({id:job.id,house:job.house})
  }catch{interiorWorker?.terminate();interiorWorker=null;if(job.background)cancelInteriorJob();else localInterior(job)}
 }
 function requestInterior(f){
  const key=f.assetKey;if(interiorCache.has(key)){f.ready=interiorCache.get(key);return}startInterior(f.o.record,key,false)
 }
 // Opportunistically prepare a checked LOCAL model only after a released
 // edit and an idle interval. Never create or update invisible meshes.
 // A visible cutaway promotes the same job; another visible target or a
 // new editing gesture cancels the background computation.
 function prewarmInterior(house){if(house?.kind==='house'&&!activeShape&&!focuses.size){startInterior(house,directAssetKey(house),true);invalidate()}}
 function cancelBackgroundInterior(){if(interiorJob?.background)cancelInteriorJob()}
 // Large cutaways use spatially bounded instanced material batches.
 // Source meshes remain attached to a hidden picking group so hit tests
 // use their real surfaces; no separate unchecked collision geometry.
 function disposeFocusBatches(f){for(const b of f?.batches??[])b.mesh.dispose();if(f){f.batches=[];f.fineRoot?.clear();f.coarseRoot?.clear()}}
 function batchFocus(f,list){
  if(!f.large)return;const shift=new THREE.Matrix4();
  for(const item of list)if(!item.removed)item.links=[];
  // A small spatial tier limits vertices during a close pan. A wide
  // tier keeps draw calls low during the transparent zoom transition.
  // Both share exact source buffers and materials; only one is drawn.
  for(const [size,root] of [[5,f.fineRoot],[12.5,f.coarseRoot]]){
   const buckets=new Map();
   for(const item of list){
    if(item.removed)continue;const {mesh,mask}=item,owner=mesh.userData.directPieceOwner,cx=Math.floor(owner.x*DIRECT_LIMITS.room/size)*size+size/2,cz=Math.floor(owner.z*DIRECT_LIMITS.room/size)*size+size/2;mesh.updateMatrix();shift.makeTranslation(-cx,0,-cz);
    for(const m of [mesh,...mesh.children]){
     m.updateMatrix();const matrix=m===mesh?mesh.matrix:new THREE.Matrix4().multiplyMatrices(mesh.matrix,m.matrix),relative=new THREE.Matrix4().multiplyMatrices(shift,matrix);
     const key=[cx,cz,m.geometry.uuid,m.material.uuid].join(':'),b=buckets.get(key)??{cx,cz,mask,geometry:m.geometry,material:m.material,entries:[]};b.entries.push({item,matrix:relative,warped:!!m.userData.warpSource});buckets.set(key,b)
    }
   }
   for(const b of buckets.values()){
    const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.entries.length);mesh.position.set(b.cx,0,b.cz);mesh.receiveShadow=true;mesh.visible=b.material.opacity>.012;mesh.castShadow=b.material.opacity>.25&&!b.mask.split('|')[3]?.startsWith('w');
    const record={mesh,mask:b.mask,warped:b.entries.some(e=>e.warped),items:storybookInteriors?b.entries.map(e=>e.item):null};
    for(let i=0;i<b.entries.length;i++){const e=b.entries[i];mesh.setMatrixAt(i,e.matrix);e.item.links.push({mesh,index:i,batch:record})}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);f.batches.push(record);if(storybookInteriors&&record.items.some(v=>v.mesh.userData.storybookHidden)){record.storyDirty=true;compactStorybookBatch(record)}
   }
  }
 }
 // Atomic complete-household replacement in existing spatial batches.
 // Compact the instance matrix prefix, not degenerate triangles. Retain
 // an exact original snapshot only while any of this batch's pieces hide.
 function flushStorybookFocus(f){if(f?.large)for(const b of f.batches)compactStorybookBatch(b)}
 function updateFocusBatchBounds(f){if(f?.large)for(const b of f.batches)if(b.warped)b.mesh.computeBoundingSphere()}
 function makeFocusRoots(group,large){
  if(!large)return {sourceRoot:group,batchRoot:null};
  const sourceRoot=new THREE.Group(),batchRoot=new THREE.Group(),fineRoot=new THREE.Group(),coarseRoot=new THREE.Group();sourceRoot.visible=false;fineRoot.visible=false;batchRoot.add(fineRoot,coarseRoot);group.add(sourceRoot,batchRoot);return {sourceRoot,batchRoot,fineRoot,coarseRoot}
 }
 function destroyFocus(f){focusRoot.remove(f.group);disposeFocusBatches(f);for(const {mesh} of f.meshes)painter.remove(mesh);
  f.group.clear();for(const g of f.warped)g.dispose();for(const v of f.materials.values())v.material.dispose();geometryDirty=true
 }
 function retireOrDestroyFocus(f){if(activeShape){focusRoot.remove(f.group);retiredFocuses.push(f)}else destroyFocus(f)}
 function dropCachedFocus(id){if(cachedFocus&&(!id||cachedFocus.o.id===id)){clearTimeout(cachedFocusTimer);cachedFocusTimer=null;const f=cachedFocus;cachedFocus=null;retireOrDestroyFocus(f)}}
 function focusMask(p,owner,phase=''){
  const part=owner.part==='roof'||owner.part==='divider-upper'?'roof':owner.face&&owner.part!=='step'?owner.face.axis+':'+owner.face.sign:'solid';
  const turn=part==='solid'||part==='roof'?0:p.flexNodes||p.joints||p.cage?owner.x+','+owner.z:bendOf(p)?owner.x*DIRECT_LIMITS.room:0;return owner.y+'|'+part+'|'+turn+'|'+phase+'|'+directTop(p,[owner.x,owner.z])
 }
 function cloneFocusMaterial(material,mask,materials,usedMaterials){
  const key=material.uuid+':'+mask;let v=materials.get(key);
  if(!v){v={material:material.clone(),base:material.opacity,baseTransparent:material.transparent,depth:material.depthWrite,mask};
   if(Object.hasOwn(material.userData,'textureOrigin'))configureContinuousMaterial(v.material,material.userData.textureOrigin?.toArray()??null);materials.set(key,v)}
  usedMaterials?.add(key);return v.material
 }
 // During a topology drag the new exterior is already checked by
 // the model. Old interior objects can remain as a *display preview*
 // only in cells whose local footprint and neighboring supports did
 // not change. Do not synchronously reconstruct or refurnish the house.
 function safeRetainedItems(reuse,p){
  const previous=reuse.o.record,cellKey=(x,y,z)=>x+','+y+','+z,occupancy=h=>new Set([...h.cells.map(([x,z])=>cellKey(x,0,z)),...(h.upper??[]).map(([x,z,y])=>cellKey(x,y,z))]),old=occupancy(previous),next=occupancy(p),result=[],a=directDoor(previous)?.entry,b=directDoor(p)?.entry,doorChanged=JSON.stringify(a)!==JSON.stringify(b),nearDoor=(x,z)=>doorChanged&&[a,b].some(v=>v&&Math.abs(v.cell[0]-x)+Math.abs(v.cell[1]-z)<=1),C=DIRECT_LIMITS.room;
  for(const item of reuse.meshes){
   if(item.removed)continue;const mesh=item.mesh,owner=mesh.userData.directPieceOwner,part=owner.part,y=owner.y;
   if(part!=='floor'&&!part.startsWith('divider-')&&!part.startsWith('furniture-'))continue;
   if(p.cage&&part.startsWith('furniture-'))continue;
   if(!old.has(cellKey(owner.x,y,owner.z))||!next.has(cellKey(owner.x,y,owner.z)))continue;
   if(part==='floor'){result.push(item);continue}
   const src=mesh.userData.warpSource,geometry=src?.geometry??mesh.geometry,matrix=src?.matrix??mesh.matrix;if(!geometry.boundingBox)geometry.computeBoundingBox();const box=geometry.boundingBox.clone().applyMatrix4(matrix);
   const xmin=Math.floor((box.min.x+C/2+1e-6)/C),xmax=Math.floor((box.max.x+C/2-1e-6)/C),zmin=Math.floor((box.min.z+C/2+1e-6)/C),zmax=Math.floor((box.max.z+C/2-1e-6)/C);let safe=true;
   for(let x=xmin;x<=xmax&&safe;x++)for(let z=zmin;z<=zmax&&safe;z++){
    if(!old.has(cellKey(x,y,z))||!next.has(cellKey(x,y,z))||nearDoor(x,z)||JSON.stringify(jointOpenings(previous,x,z,y))!==JSON.stringify(jointOpenings(p,x,z,y))){safe=false;break}
    for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){const k=cellKey(x+dx,y,z+dz);if(old.has(k)!==next.has(k)){safe=false;break}}
   }if(safe)result.push(item)
  }return result
 }
 function openFocus(o,now,level,reuse=null,ready=null){
  if(o.animation)return null;
  if(!reuse&&!ready&&cachedFocus?.o===o&&cachedFocus.recordSignature===o.signature&&!o.visual){
   const f=cachedFocus;cachedFocus=null;clearTimeout(cachedFocusTimer);cachedFocusTimer=null;dropShapeGroup(o);if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
   f.alpha=0;f.level=level;f.last=now;f.renderAlpha=-1;focusRoot.add(f.group);focuses.set(o.id,f);shadowDirty=overviewDirty=true;return f
  }
  if(cachedFocus?.o.id===o.id)dropCachedFocus(o.id);
  if(o.template?.gpu)gpuSourceMeshes(o.template,o.record);
  const focusStart=performance.now(),p=o.record,assetKey=directAssetKey(p),roomCount=p.cells.length+(p.upper?.length??0),large=roomCount>36,progressive=roomCount>12;let d,deferred=false,keepOld=[];
  if(ready)d=ready;
  else if(reuse?.assetKey===assetKey){d=reuse.details;deferred=reuse.deferred;if(reuse.retainedPreview)keepOld=safeRetainedItems(reuse,p)}
  else if(interiorCache.has(assetKey)&&!activeShape&&!o.visual&&!progressive){d=interiorCache.get(assetKey)}
  else if(reuse&&activeShape===o.id){d=buildDirectAssetDetails(p,{exterior:true});keepOld=safeRetainedItems(reuse,p);deferred=true}
  else if(reuse){d=buildDirectPreviewDetails(p,reuse.details);deferred=true}
  else{d=buildDirectAssetDetails(p,{exterior:true});deferred=true}
  dropShapeGroup(o);if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  const supports=p.cage?directFurnitureSupports(d):null,joins=d.joins??directJoinState(d),group=reuse?.group??new THREE.Group(),meshes=[],materials=reuse?.materials??new Map(),warped=[],geometryKeys=new Set(),pool=reuse?sourcePool(reuse.meshes.filter(v=>!v.removed).map(v=>v.mesh)):null,retained=new Set(),transferred=new Set(),usedMaterials=new Set(),k=bendOf(p),focusRecipeDone=performance.now();profile.focusRecipeMs=focusRecipeDone-focusStart;
  if(reuse){storyFurniture?.clear(reuse);disposeFocusBatches(reuse);group.clear()}else focusRoot.add(group);const {sourceRoot,batchRoot,fineRoot,coarseRoot}=makeFocusRoots(group,large),exteriorPool=!reuse&&o.template?sourcePool(o.template.sources):null;group.position.set(p.anchor[0],0,p.anchor[1]);group.rotation.y=p.yaw;
  const clone=(material,mask)=>cloneFocusMaterial(material,mask,materials,usedMaterials),retainedFloors=new Set();
  for(const item of keepOld){
   const prior=item.mesh,owner=prior.userData.directPieceOwner,signature=prior.userData.directSourceKey,mesh=reusableMesh(pool,signature,k,warpVisual(p,o.visual),warped,transferred,false,owner);if(!mesh)continue;
   retained.add(mesh);const mask=focusMask(p,owner);for(const m of [mesh,...mesh.children])m.material=clone(m.userData.directBaseMaterial,mask);
   mesh.userData.directPieceOwner=owner;sourceRoot.add(mesh);meshes.push({mesh,mask});
   if(owner.part==='floor')retainedFloors.add([owner.x,owner.y,owner.z].join(','));
  }
  if(keepOld.length)for(const key of reuse.geometryKeys)geometryKeys.add(key);
  for(const piece of d.model.pieces){
   const owner=focusOwner(d,piece,supports);if(!owner||owner.part==='floor'&&retainedFloors.has([owner.x,owner.y,owner.z].join(',')))continue;
   const renderPiece=facade(piece,joins,owner,p);if(renderPiece.joinHull)geometryKeys.add(renderPiece.joinHull.key);
   const signature=sourceKey(renderPiece);let mesh=reusableMesh(pool,signature,k,warpVisual(p,o.visual),warped,transferred,false,owner);
   if(mesh)retained.add(mesh);else{
    const candidates=exteriorPool?.get(signature),src=candidates?.pop();
    if(src&&!src.children.length&&!piece.art?.length){
     const source=src.userData.warpSource,g=source&&large?cloneBentGeometry(src.geometry):src.geometry;
     mesh=new THREE.Mesh(g,src.material);mesh.position.copy(src.position);mesh.quaternion.copy(src.quaternion);mesh.scale.copy(src.scale);mesh.updateMatrix();mesh.userData.directSourceKey=signature;
     if(source){mesh.userData.warpSource=source;if(large)warped.push(g);else mesh.userData.borrowedWarp=true}else mesh.userData.noWarpTopo=src.userData.noWarpTopo;
     profile.focusCopiedShell=(profile.focusCopiedShell??0)+1
    }
    else mesh=freshMesh(renderPiece,piece,k,warpVisual(p,o.visual),warped,signature,owner);
    for(const m of [mesh,...mesh.children])m.userData.directBaseMaterial=m.material
   }
   mesh.userData.directPieceOwner=owner;if(storybookInteriors)mesh.userData.directPieceId=piece.id;mesh.castShadow=true;mesh.receiveShadow=true;
   const newDetail=!!ready&&!retained.has(mesh)&&(owner.part.startsWith('furniture-')||owner.part.startsWith('divider-')),mask=focusMask(p,owner,newDetail?'fresh':'');
   for(const m of [mesh,...mesh.children])m.material=clone(m.userData.directBaseMaterial,mask);
   sourceRoot.add(mesh);meshes.push({mesh,mask});
  }
  if(reuse){
   for(const {mesh} of reuse.meshes)if(!retained.has(mesh))painter.remove(mesh);
   for(const g of reuse.warped)if(!transferred.has(g))g.dispose();
   for(const [key,v] of materials)if(!usedMaterials.has(key)){v.material.dispose();materials.delete(key)}
   geometryDirty=true;profile.reusedFocusSources=(profile.reusedFocusSources??0)+retained.size
  }
  const f={o,group,sourceRoot,batchRoot,fineRoot,coarseRoot,large,progressive,batches:[],waveStarts:new Map(),meshes,materials,warped,geometryKeys,assetKey,details:d,deferred,retainedPreview:keepOld.length>0,storybookPreviewDetails:keepOld.some(v=>v.mesh.userData.directPieceOwner?.part.startsWith('furniture-'))?(reuse?.storybookPreviewDetails??reuse?.details):null,detailStart:ready?now:null,alpha:reuse?.alpha??o.focusSeed?.alpha??0,level:Math.min(directLevels(p)-1,reuse?.level??o.focusSeed?.level??level),last:now};const focusSourcesDone=performance.now();batchFocus(f,meshes);profile.focusSourcesMs=focusSourcesDone-focusRecipeDone;profile.focusBatchMs=performance.now()-focusSourcesDone;focuses.set(o.id,f);shadowDirty=overviewDirty=true;return f
 }
 // The worker derives and validates the complete recipe. For a large
 // cutaway, instantiate it in small visible waves nearest the player's
 // current room; keep the old shell and compatible details as context.
 const ownerKey=o=>[o.x,o.y,o.z,o.part,o.face?.axis,o.face?.sign].join(':');
 function beginInteriorWaves(f,d,view){
  storyFurniture?.clear(f);flushStorybookFocus(f);
  const local=directLocal(f.o.record,view.target),old=f.meshes.filter(v=>!v.removed),pool=new Map(),oldByOwner=new Map();
  for(const item of old){const key=item.mesh.userData.directSourceKey,list=pool.get(key)??[];list.push(item);pool.set(key,list);const k=ownerKey(item.mesh.userData.directPieceOwner),owners=oldByOwner.get(k)??[];owners.push(item);oldByOwner.set(k,owners)}
  const supports=f.o.record.cage?directFurnitureSupports(d):null,queue=d.model.pieces.filter(piece=>d.owners[piece.id]).map(piece=>({piece,owner:focusOwner(d,piece,supports)}));
  const score=o=>Math.hypot(o.x*DIRECT_LIMITS.room-local[0],o.z*DIRECT_LIMITS.room-local[1])+Math.abs(o.y-f.level)*12;for(const v of queue)v.distance=score(v.owner);
  const order=o=>o.part==='floor'?0:o.part.startsWith('divider-')?1:o.part.startsWith('furniture-')?3:2;
  queue.sort((a,b)=>a.distance-b.distance||a.owner.y-b.owner.y||a.owner.z-b.owner.z||a.owner.x-b.owner.x||order(a.owner)-order(b.owner)||a.piece.id.localeCompare(b.piece.id));
  f.pending={d,joins:d.joins??directJoinState(d),queue,cursor:0,old,storySources:new Map(),storyIds:[],pool,oldByOwner,kept:new Set(),newGeometryKeys:new Set(),wave:0};f.ready=null;f.waveStarts??=new Map();f.renderAlpha=-1;invalidate()
 }
 function discardFocusItem(f,item){
  if(item.removed)return;item.removed=true;f.removedCount=(f.removedCount??0)+1;item.mesh.visible=false;f.sourceRoot.remove(item.mesh);painter.remove(item.mesh);
  if(item.links?.length){const empty=new THREE.Matrix4().makeScale(1e-6,1e-6,1e-6).setPosition(0,-1000,0);for(const {mesh,index} of item.links){mesh.setMatrixAt(index,empty);mesh.instanceMatrix.needsUpdate=true}}
 }
 function stepInteriorWaves(f,now,quiet){
  const j=f.pending;if(!j)return false;const p=f.o.record,k=bendOf(p),start=performance.now(),fresh=[],phase='w'+j.wave++;
  let processed=0;
  while(j.cursor<j.queue.length&&processed<(quiet?64:28)&&(processed<1||performance.now()-start<(quiet?4:2.2))){
   const {piece,owner}=j.queue[j.cursor++];processed++;
   const renderPiece=facade(piece,j.joins,owner,p),signature=sourceKey(renderPiece);if(renderPiece.joinHull){f.geometryKeys.add(renderPiece.joinHull.key);j.newGeometryKeys.add(renderPiece.joinHull.key)}
   const prior=j.pool.get(signature)?.find(v=>!v.removed&&!j.kept.has(v)&&ownerKey(v.mesh.userData.directPieceOwner)===ownerKey(owner)&&v.mesh.userData.directPieceOwner.furnitureSupport===owner.furnitureSupport);
   if(prior){j.kept.add(prior);if(storybookInteriors){prior.mesh.userData.directPieceId=piece.id;j.storySources.set(piece.id,prior);j.storyIds.push(piece.id)}continue}
   const detail=owner.part.startsWith('furniture-')||owner.part.startsWith('divider-');
   // Replace the matching old floor/partition exactly when the new one
   // is instantiated: no z-fighting or open holes while rooms assemble.
   if(owner.part==='floor'||owner.part.startsWith('divider-')||owner.furnitureSupport)for(const v of j.oldByOwner.get(ownerKey(owner))??[])if(!j.kept.has(v))discardFocusItem(f,v);
   const mesh=freshMesh(renderPiece,piece,k,warpVisual(p,f.o.visual),f.warped,signature,owner),mask=focusMask(p,owner,detail?phase:'');
   mesh.userData.directPieceOwner=owner;if(storybookInteriors)mesh.userData.directPieceId=piece.id;mesh.castShadow=true;mesh.receiveShadow=true;
   for(const m of [mesh,...mesh.children]){m.userData.directBaseMaterial=m.material;m.material=cloneFocusMaterial(m.material,mask,f.materials)}
   if(detail&&!f.waveStarts.has(phase))f.waveStarts.set(phase,now);
   f.sourceRoot.add(mesh);const item={mesh,mask};f.meshes.push(item);fresh.push(item);if(storybookInteriors){j.storySources.set(piece.id,item);j.storyIds.push(piece.id)}
  }
  if(fresh.length){batchFocus(f,fresh);f.renderAlpha=-1;if(fresh.some(v=>!v.mask.split('|')[3]?.startsWith('w')&&v.mesh.userData.directPieceOwner?.part!=='floor'))shadowDirty=true}
  if(j.cursor>=j.queue.length){for(const item of j.old)if(!j.kept.has(item))discardFocusItem(f,item);f.meshes=f.meshes.filter(v=>!v.removed);f.removedCount=0;f.details=j.d;f.storybookPreviewDetails=null;f.geometryKeys=j.newGeometryKeys;f.deferred=false;f.pending=null;geometryDirty=true;f.compactPending=true;f.renderAlpha=-1}
  profile.interiorSliceMs=performance.now()-start;profile.interiorSlicePieces=processed;invalidate();return true
 }
 // Fade-wave material variants are temporary. Consolidate their instances
 // when input is idle and the animation is finished, never during a pan.
 function compactFocus(f){
  if(!f.compactPending||f.pending||[...f.waveStarts.values()].some(t=>performance.now()-t<200))return;
  const old=f.materials,materials=new Map();
  for(const item of f.meshes){const [layer,part,turn,,top]=item.mask.split('|');item.mask=[layer,part,turn,'',top].join('|');
   for(const m of [item.mesh,...item.mesh.children]){const prior=m.material,next=cloneFocusMaterial(m.userData.directBaseMaterial,item.mask,materials);next.opacity=prior.opacity;next.transparent=prior.transparent;next.depthWrite=prior.depthWrite;m.material=next}}
  disposeFocusBatches(f);const live=new Set(f.meshes.flatMap(({mesh})=>[mesh.geometry,...mesh.children.map(v=>v.geometry)]));for(const g of f.warped)if(!live.has(g))g.dispose();f.warped=f.warped.filter(g=>live.has(g));for(const v of old.values())v.material.dispose();f.materials=materials;f.waveStarts.clear();f.compactPending=false;batchFocus(f,f.meshes);f.renderAlpha=-1;shadowDirty=true;invalidate()
 }
 function closeFocus(f,restore=true){
  storyFurniture?.clear(f);flushStorybookFocus(f);
  if(interiorJob?.owner===f.o.id)cancelInteriorJob();
  focuses.delete(f.o.id);
  // Keep one most recently inspected large interior warm, off scene.
  // No furniture or GPU draw work occurs while it is closed. Changing
  // the owner invalidates the retained checked geometry.
  if(restore&&f.progressive&&!f.o.visual&&!activeShape){dropCachedFocus();focusRoot.remove(f.group);f.recordSignature=f.o.signature;cachedFocus=f;cachedFocusTimer=setTimeout(()=>{dropCachedFocus();invalidate()},12000)}
  else retireOrDestroyFocus(f);
  if(restore&&owners.get(f.o.id)===f.o){if(activeShape===f.o.id)attachShapeGroup(f.o);else settle(f.o)}shadowDirty=overviewDirty=true;
 }
 function updateFocus(view,plan,hint,level,now,enabled=true,focusOwner=null,quiet=true,levelOwner=null,screen=null){
  const desired=enabled?focusCandidates(view,plan,hint,level,focusOwner,levelOwner,screen):[],targets=new Map(desired.map(d=>[d.p.id,d]));focusPriority=desired[0]?.p.id??null;let needsFrame=false;
  const missing=desired.filter(d=>!focuses.has(d.p.id));
  if(missing.length){const d=missing[0],o=owners.get(d.p.id);if(o)openFocus(o,now,d.level);if(missing.length>1)needsFrame=true}
  if(interiorJob){if(targets.has(interiorJob.owner)){interiorJob.background=false}else if(!interiorJob.background||desired.length)cancelInteriorJob()}
  const firstWaiting=desired.find(d=>{const f=focuses.get(d.p.id);return f?.deferred&&!f.pending&&!f.ready});
  let waveUsed=false;
  for(let f of [...focuses.values()].sort((a,b)=>(targets.get(a.o.id)?.score??Infinity)-(targets.get(b.o.id)?.score??Infinity))){
   const want=targets.get(f.o.id),target=want?.alpha??0;
   if(target>0&&f.deferred&&!activeShape&&!f.o.visual){
    if(f.pending){if(!waveUsed){stepInteriorWaves(f,now,quiet);waveUsed=true}}
    else{
     if(!f.ready&&!interiorJob&&firstWaiting?.p.id===f.o.id)requestInterior(f);
     if(f.ready){if(f.progressive){if(!waveUsed){beginInteriorWaves(f,f.ready,view);stepInteriorWaves(f,now,quiet);waveUsed=true}}
     else f=openFocus(f.o,now,want?.level??f.level,f,f.ready)}
    }
   }
   const dt=Math.max(16,Math.min(50,now-f.last));f.last=now;
   const before=f.alpha,beforeLevel=f.level,targetLevel=want?.level??f.level;f.alpha+=(target-f.alpha)*Math.min(1,dt/100);f.level+=(targetLevel-f.level)*Math.min(1,dt/100);if(Math.abs(targetLevel-f.level)<.008)f.level=targetLevel;else needsFrame=true;
   if(Math.abs(target-f.alpha)<.008)f.alpha=target;else needsFrame=true;
   if(!target&&f.alpha===0){closeFocus(f);continue}
   if(f.large){const broad=f.alpha<.9||view.zoom<.94;f.coarseRoot.visible=broad;f.fineRoot.visible=!broad}
   const k=bendOf(f.o.record),flex=flexKey(f.o.record)+jointKey(f.o.record)+cageKey(f.o.record),detail=f.detailStart===null?1:Math.min(1,(now-f.detailStart)/200),waveActive=[...f.waveStarts.values()].some(t=>now-t<200);if(detail<1||waveActive||f.pending)needsFrame=true;
   const sameMask=f.renderDetail===detail&&f.renderAlpha===f.alpha&&f.renderLevel===f.level&&f.renderYaw===view.yaw&&f.renderOwnerYaw===f.o.yaw&&f.renderK===k&&f.renderFlex===flex&&!waveActive&&!f.renderWaveActive;
   if(sameMask)continue;
   const yaw=view.yaw-f.o.yaw,opacities=new Map();
   const strength=mask=>{
    const [layer,part,turn,,top]=mask.split('|'),y=Number(layer),localLevel=Math.min(f.level,Number(top??f.level));
    const above=Math.max(0,Math.min(1,y-localLevel)),near=Math.max(0,1-Math.abs(y-localLevel));
    if(part==='roof')return Math.max(above,near);
    if(part==='solid')return above;
    const localYaw=flex?view.yaw-directCellYaw(f.o.record,turn.split(',').map(Number)):yaw-k*Number(turn??0),[axis,sign]=part.split(':').map(Number),front=sign*(axis===0?Math.sin(localYaw):Math.cos(localYaw))>0;
    return Math.max(above,front?near:0)
   };
   for(const v of f.materials.values()){
    let opacity=opacities.get(v.mask);
    if(opacity===undefined){const phase=v.mask.split('|')[3],wave=phase?.startsWith('w')?Math.min(1,Math.max(0,(now-(f.waveStarts.get(phase)??now))/200)):phase==='fresh'?detail:1,ease=wave*wave*(3-2*wave);opacity=(1-f.alpha*strength(v.mask))*ease;opacities.set(v.mask,opacity)}
    v.material.opacity=v.base*opacity;const transparent=v.baseTransparent||v.material.opacity<.995;
    if(v.material.transparent!==transparent){v.material.transparent=transparent;v.material.needsUpdate=true}
    v.material.depthWrite=v.depth&&v.material.opacity>.995;
   }
   let casterChanged=false;
   if(!f.large)for(const {mesh,mask,removed} of f.meshes)if(mask&&!removed&&!mesh.userData.storybookHidden){const opacity=opacities.get(mask)??1-f.alpha*strength(mask),wave=mask.split('|')[3]?.startsWith('w'),cast=opacity>.25&&!wave;if(!f.large&&mesh.castShadow!==cast)casterChanged=true;mesh.visible=opacity>.012;mesh.castShadow=cast}
   for(const {mesh,mask} of f.batches??[]){const opacity=opacities.get(mask)??1-f.alpha*strength(mask),phase=mask.split('|')[3],cast=opacity>.25&&!phase?.startsWith('w');if(phase?.startsWith('w')){const t=Math.min(1,Math.max(0,(now-(f.waveStarts.get(phase)??now))/200));mesh.position.y=-.14*(1-t)+.06*Math.sin(Math.PI*t)}if(mesh.castShadow!==cast&&mesh.parent?.visible)casterChanged=true;mesh.visible=opacity>.012;mesh.castShadow=cast}
   if(casterChanged)shadowDirty=true;f.yaw=view.yaw;Object.assign(f,{renderDetail:detail,renderAlpha:f.alpha,renderLevel:f.level,renderYaw:view.yaw,renderOwnerYaw:f.o.yaw,renderK:k,renderFlex:flex,renderWaveActive:waveActive});
  }
  if(needsFrame)invalidate();
 }
 function setupCamera(view){const rect=viewport(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(lastCameraView===view&&width===w&&height===h)return lastCameraFrame;const fr=cameraFrame(view,w/h);
  if(width!==w||height!==h){width=w;height=h;renderer.setSize(w,h,false)}
  camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.far=fr.far??Math.max(220,fr.distance+fr.verticalSpan*1.4+100);camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();camera.updateMatrixWorld();lastCameraView=view;lastCameraFrame=fr;return fr}
 function pruneUnusedGeometry(){if(geometryDirty){const used=new Set();for(const t of templates.values())for(const k of t.geometryKeys)used.add(k);for(const f of focuses.values())for(const k of f.geometryKeys)used.add(k);if(cachedFocus)for(const k of cachedFocus.geometryKeys)used.add(k);for(const f of retiredFocuses)for(const k of f.geometryKeys)used.add(k);if(nextWarm)for(const k of nextWarm.geometryKeys)used.add(k);library.pruneGeometry(used);geometryDirty=false}}
 const triangleEstimates=new WeakMap();
 function estimatedTownTriangles(){let n=0;for(const o of owners.values()){if(!o.parts.length&&!o.path){n+=o.record.kind==="house"?1000*(o.record.cells.length+(o.record.upper?.length??0)):500;continue}if(!triangleEstimates.has(o.parts))triangleEstimates.set(o.parts,o.parts.reduce((v,e)=>v+(e.geometry.index?.count??e.geometry.attributes.position.count)/3,0));n+=triangleEstimates.get(o.parts)}return n}
 function tileDirtyBounds(bounds,view){
  const c=Math.cos(view.yaw),s=Math.sin(view.yaw),cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),[a,b,d,e,h]=bounds,ld=light.position.clone().sub(light.target.position),sx=-ld.x/Math.max(.1,ld.y),sz=-ld.z/Math.max(.1,ld.y);
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const x of [a,d])for(const z of [b,e])for(const y of [0,h])for(const [u,v,w] of [[x,y,z],[x+sx*y,0,z+sz*y]]){const q=u*c-w*s,r=v*cp-(u*s+w*c)*sp;xmin=Math.min(xmin,q);xmax=Math.max(xmax,q);ymin=Math.min(ymin,r);ymax=Math.max(ymax,r)}
  return [xmin-1.5,xmax+1.5,ymin-1.5,ymax+1.5]
 }
 function refreshTileRecords(view,force=false){
  if(!tileCache)return;const lightKey=JSON.stringify([light.position.toArray(),light.target.position.toArray(),light.shadow.camera.left,light.shadow.camera.far,materialEpoch]);
  if(tileLightKey!==lightKey){tileCache.clear();tileLightKey=lightKey;tileShadowReady=false;force=true}
  if(!force&&!rebuiltChunks&&!changedOwners&&tileStaticRecords)return;
  const next=new Map();for(const o of owners.values())if(o.static&&!o.privateSettled)next.set(o.id,{signature:o.signature+(o.template?.storyNature?'|'+o.template.storyNature.key:'')+(o.template?.storyExtra?'|'+o.template.storyExtra.key:''),bounds:o.bounds});
  const rects=[];for(const [id,o] of tileStaticRecords??[])if(next.get(id)?.signature!==o.signature)rects.push(tileDirtyBounds(o.bounds,view));
  for(const [id,o] of next)if(tileStaticRecords?.get(id)?.signature!==o.signature)rects.push(tileDirtyBounds(o.bounds,view));
  if(rects.length){tileCache.invalidate(rects);tileShadowReady=false}tileStaticRecords=next
 }
 function tryDepthTiles(view,fr,margin,allowCapture,span){
  if(!tileCache||tileSpan!==span){tileCache?.dispose();tileCache=createDepthTileCache(renderer,{span,resolution:256,maxTiles:40});tileSpan=span;tileStaticRecords=null;tileLightKey=null;tileShadowReady=false;tileBootstrapView=bootstrapTiles&&!lastDrawn?view:null}
  refreshTileRecords(view);const prev=tileCache.stats(),missing=tileCache.missing(view,fr);
  if(allowCapture&&missing){
   prepareBroad(margin+span,captureRegion(view,fr,span));
   if(!tileShadowReady||broadRebuilt||rebuiltChunks)renderer.shadowMap.needsUpdate=true;
   // Templates may have just requested shared surface textures. Baking
   // their white placeholders only to clear every tile as the images
   // arrive duplicates the expensive static capture. The live fallback
   // stays interactive; onMaterialReady requests the next frame.
   const pending=library.stats().pendingTextures;
   if(pending){profile.tileWaitTextures=pending;return false}
  }
  const before=performance.now(),shadowVisible=liveShadow?.visible,visibility=[staticRoot.visible,broadRoot.visible,animationRoot.visible,shapeRoot.visible,focusRoot.visible];
  staticRoot.visible=false;broadRoot.visible=true;animationRoot.visible=shapeRoot.visible=focusRoot.visible=false;if(liveShadow)liveShadow.visible=false;
  let ready;
  try{ready=tileCache.prepare(scene,view,fr,{maxNew:allowCapture?(prev.resident?Math.max(2,Math.min(4,Math.round(canvas.width*canvas.height/(256*256)))):2):0,bootstrap:tileBootstrapView===view&&prev.resident===0,mainNear:camera.near,mainFar:camera.far})}finally{[staticRoot.visible,broadRoot.visible,animationRoot.visible,shapeRoot.visible,focusRoot.visible]=visibility;if(liveShadow)liveShadow.visible=shadowVisible}
  const after=tileCache.stats();if(after.bakes>prev.bakes){tileShadowReady=true;tileBootstrapView=null}profile.tileCaptureMs=performance.now()-before;profile.tileBakes=after.bakes-prev.bakes;profile.tileCapturePasses=after.capturePasses-prev.capturePasses;profile.tileResident=after.resident;
  if(!ready){if(allowCapture&&after.visible<=40)invalidate();return false}
  for(const ch of chunks.values())dropFine(ch);if(broadGroups.size)clearBroad();renderer.shadowMap.needsUpdate=false;tileCache.render();tileCalls=renderer.info.render.calls;tileTriangles=renderer.info.render.triangles;
  // Static color/depth is already present. Live groups use exact ordinary
  // geometry and depth, but cannot accidentally clear the cached frame.
  if(animationRoot.children.length||shapeRoot.children.length||liveShadow?.visible){const auto=renderer.autoClear;renderer.autoClear=false;staticRoot.visible=broadRoot.visible=ground.visible=false;try{renderer.render(scene,camera);tileCalls+=renderer.info.render.calls;tileTriangles+=renderer.info.render.triangles}finally{renderer.autoClear=auto;staticRoot.visible=true;broadRoot.visible=false;ground.visible=true}}
  return true
 }
 function semanticPartEstimate(){if(!lazyTemplates)return total;let n=total;for(const o of owners.values())if(!o.template&&!o.path)n+=o.partEstimate|| (o.record.kind==='house'?8*(o.record.cells.length+(o.record.upper?.length??0)):5);return n}
 // A distant owner keeps only its checked record and conservative bounds.
 // Shared templates survive if any resident owner still references them.
 // Drop after a grace interval, and only after every instanced group that
 // could reference the source has been released.
 function evictColdTemplates(now,margin,atlas=false){
  if(!lazyTemplates)return;let evicted=0,next=Infinity;
  for(const o of owners.values()){
   if(o.path||!o.template||!o.static||o.privateSettled||o.animation||focuses.has(o.id)||cachedFocus?.o===o||!atlas&&inView(o.bounds,margin*1.8))continue;
   if(chunks.get(o.chunk)?.group||broadGroups.has(broadKey(o.chunk)))continue;
   const delay=2500-(now-o.lastResident);if(delay>0){next=Math.min(next,delay);continue}
   o.partEstimate=o.parts.length;total-=o.parts.length;release(o.template);o.template=null;o.parts=[];o.batchPose=null;evicted++
  }if(evicted){profile.evictedTemplates=(profile.evictedTemplates??0)+evicted;pruneUnusedGeometry()}
  // A quiet event-driven town may not draw again after panning. Expire
  // unreferenced cold templates without resubmitting its existing frame.
  if(Number.isFinite(next))coldTemplateTimer=setTimeout(()=>{coldTemplateTimer=null;evictColdTemplates(performance.now(),margin,atlas)},Math.max(1,Math.ceil(next)));
 }
 function draw(view,plan,{ambientPaused=false,animateEdits=false,allowOverview=true,allowCapture=true,focusHint=null,focusLevel=null,focusLevelOwner=null,focusScreen=null,allowInterior=true,focusOwner=null,shapeOwner=null,shapeEpoch=null,shapePulse=0,shapeMotion=null,visual=null,skipRender=false,recipeRecords=null,growingRoadIds=null,growthFrame=null,herdPose=null,overviewFastPan=true}={}){
  if(!artReady){renderSkipped=true;return}
  const now=performance.now(),wasSkipped=renderSkipped,cameraChanged=lastCameraView!==view;retainedFrame=false;actorCacheFrame=null;profile={reusedSources:0,reusedFocusSources:0};broadRebuilt=0;
  renderSkipped=!!skipRender;tileActive=false;tileCalls=tileTriangles=0;
  // A complete, unchanged projected image needs the display quad and
  // the updated picking camera, not a second owner/recipe/eviction scan.
  // Every semantic/material/geometry/asset revision or tier exit uses
  // the ordinary draw path, which also maintains the cold-owner timer.
  if(overviewFastPan&&adaptiveOverview&&overviewAdaptive&&overviewActive&&!wasSkipped&&!renderSkipped&&allowOverview&&view.zoom<.16&&(!allowInterior||directRevealProgress(view.zoom)<=.002)&&overview&&overviewWindow&&!depthTiles&&!overviewDirty&&!shadowDirty&&!geometryDirty&&!dirty.size&&!renderer.shadowMap.needsUpdate&&!shapeOwner&&!shapePulse&&!visual&&!growthFrame&&!previousGrowthFrame&&!growingRoadIds&&!recipeRecords?.length&&!activeShape&&!moving.size&&!focuses.size&&!retiredFocuses.length&&!interiorJob&&!focusOwner&&!focusLevelOwner&&previousVisual===''&&sameOverviewRecords(previous,plan)&&sameOverviewRecords(overviewSemantic,plan)&&overview.matches(view,overviewSemantic)&&(!storybookNature||storyNature&&lastNatureRevision===storyNature.revision()&&lastNatureWindow===overviewWindow)){
   const fr=setupCamera(view);setViewFrustum();
   if(overviewSharpEnough(canvas.width,fr,overviewWindow.resolution,overviewWindow.span)&&overviewCovers(view,fr,overviewWindow.span,overviewWindow.center,overviewWindow.spanX)){
    previous=plan;previousGrowthFrame=null;changedOwners=rebuiltChunks=0;coarseActive=false;ambient?.hide();sprites?.hide(now);herdSprite?.hide();actorCache?.drop();
    overview.render(view,fr);Object.assign(profile,{reconcile:0,focus:0,flush:0,overviewFastPan:1});lastDrawn={plan,view,owner:shapeOwner,motion:shapeMotion,visual:'',pulse:shapePulse,material:materialEpoch};return
   }
  }
  clearTimeout(coldTemplateTimer);coldTemplateTimer=null;
  if(renderSkipped){
   previousGrowthFrame=null;ambient?.hide();sprites?.hide(now);herdSprite?.hide();actorCache?.drop();tileFallback=null;if(!wasSkipped){updateLiveShadow(null);changeShapeOwner(null);if(privateSettledOwner)promotePrivate(owners.get(privateSettledOwner));for(const f of [...focuses.values()])closeFocus(f);for(const o of [...moving.values()])settle(o);for(const ch of chunks.values())dropFine(ch);clearBroad()}
   storyFurniture?.sync([],null);storyNature?.sync(new Map());lastNatureFrame=lastNatureWindow=null;
   // A changed authored map cannot reuse the old captured texture.
   // Keep a valid unchanged capture for zooming back; otherwise free it.
   if(overview&&previous!==plan&&(!overviewAdaptive||!sameOverviewRecords(previous,plan))){overview.dispose();overview=null;overviewDirty=true}
   if(tileCache&&previous!==plan){tileCache.dispose();tileCache=null;tileStaticRecords=null;tileLightKey=null;tileShadowReady=false}
   if(allowCapture&&retiredFocuses.length){destroyFocus(retiredFocuses.shift());if(retiredFocuses.length)invalidate()}pruneUnusedGeometry();if(allowCapture&&!activeShape&&!moving.size&&!focuses.size)evictColdTemplates(now,0,true);
   changedOwners=rebuiltChunks=0;overviewActive=coarseActive=false;Object.assign(profile,{reconcile:0,focus:0,flush:0});return
  }
  // A blocked or motionless exterior grip often receives many native
  // samples but changes neither checked geometry nor the screen. Preserve
  // the already drawn canvas instead of resubmitting the same scene.
  const vkey=visualKey(visual),priorDraw=lastDrawn;
  if(!wasSkipped&&shapeOwner&&shapeOwner===activeShape&&!allowInterior&&!moving.size&&!focuses.size&&!retiredFocuses.length&&!geometryDirty&&!dirty.size&&!(realShadow&&shadowDirty)&&shapePulse===0&&priorDraw?.pulse===0&&priorDraw.plan===plan&&priorDraw.view===view&&priorDraw.owner===shapeOwner&&priorDraw.motion===shapeMotion&&priorDraw.visual===vkey&&priorDraw.material===materialEpoch&&width===Math.round(viewport().width)&&height===Math.round(viewport().height)){
   changedOwners=rebuiltChunks=0;retainedFrame=true;Object.assign(profile,{reconcile:0,focus:0,flush:0});return
  }
  const fr=setupCamera(view);setViewFrustum();changeShapeOwner(shapeOwner);if(!allowInterior&&activeShape&&focuses.size){cancelInteriorJob();for(const f of [...focuses.values()])closeFocus(f)}reconcile(plan,animateEdits&&!wasSkipped,now,visual,shapeOwner,shapeEpoch,recipeRecords,growingRoadIds,growthFrame);const afterReconcile=performance.now();tick(now);
  // Asset choices for a complete capture are tied to its immutable
  // projected window and texel density, not the moving viewport crop.
  // Thus later pans cannot swap a newly visible offscreen source and
  // invalidate a still-valid static image.
  const adaptiveWindow=adaptiveOverview&&cacheOverview&&view.zoom<.16&&semanticPartEstimate()>=1000?selectOverviewWindow(view,fr,canvas.width,renderer.capabilities.maxTextureSize,overviewWindow,rectangularOverview):null;
  if(adaptiveWindow)overviewWindow=adaptiveWindow;
  syncStoryNature(fr,plan.activities,view.zoom,allowOverview&&!moving.size&&!activeShape&&!focuses.size?adaptiveWindow:null);updateFocus(view,plan,focusHint,focusLevel,now,allowInterior,focusOwner,allowCapture,focusLevelOwner,focusScreen);if(storyFurniture){for(const f of focuses.values())if(f.o.record.cage)f.storybookCageField=warpVisual(f.o.record,f.o.visual)?.cage??cageField(f.o.record);else f.storybookCageField=null;storyFurniture.sync(focuses.values(),activeShape,canvas.height/fr.verticalSpan);for(const f of focuses.values())flushStorybookFocus(f)}if(activeShape){const o=owners.get(activeShape);attachShapeGroup(o);if(o?.shapeGroup)o.shapeGroup.scale.y=o.scale*(1+shapePulse)}for(const f of focuses.values())f.group.scale.y=1+(f.o.id===activeShape?shapePulse:0);if(allowInterior&&allowCapture&&!activeShape)for(const f of focuses.values())compactFocus(f);if(allowCapture&&!activeShape&&retiredFocuses.length){destroyFocus(retiredFocuses.shift());geometryDirty=true;if(retiredFocuses.length)invalidate()}const afterFocus=performance.now(),estimate=semanticPartEstimate();updateLod(estimate>=400&&view.zoom<.56&&!focuses.size);flush();storyNature?.sweep();const afterFlush=performance.now();Object.assign(profile,{reconcile:afterReconcile-now,focus:afterFocus-afterReconcile,flush:afterFlush-afterFocus});
  pruneUnusedGeometry()
  const legacySpan=worldRadius>125?2000:width<height?480:320,wideEnough=view.zoom<=.2&&estimate>=1000;
  const span=adaptiveWindow?.span??legacySpan,spanX=adaptiveWindow?.spanX??span,center=adaptiveWindow?.center??[0,0],distant=wideEnough&&(!!adaptiveWindow||overviewSharpEnough(canvas.width,fr,renderer.capabilities.maxTextureSize,span)&&overviewCovers(view,fr,span,center));
  const spanTile=Math.max(16,2**Math.ceil(Math.log2(Math.max(fr.verticalSpan,fr.verticalSpan*fr.aspect)/5))),tileEligible=depthTiles&&!focuses.size&&!activeShape&&view.zoom<=.27&&(estimate>=300||estimatedTownTriangles()>=100000)&&256/spanTile>=canvas.height/fr.verticalSpan*.65;
  const margin=8+(lazyTemplates?0:worldHeight*.8)+fr.verticalSpan*.12;
  // No moving actors are baked into overview/depth captures; detailed
  // visible routes animate on the live layer only, and pause during Sculpt.
  ambient?.update(plan.activities,now,bounds=>inView(bounds,2),!tileEligible&&!distant&&view.zoom>=.16,!activeShape,storybookNature?storyNature:null);
  sprites?.update(plan,now,camera,bounds=>inView(bounds,1),!tileEligible&&!distant,height/fr.verticalSpan,ambientPaused||!!activeShape||[...moving.values()].some(o=>o.path||residentOrigins&&o.record?.kind==='house'),!!activeShape,id=>owners.get(id)?.record);if(actorCache&&(!sprites?.visibleCount()||tileEligible||distant))actorCache.drop();
  herdSprite?.update(herdPose,!tileEligible&&!distant&&!!herdPose&&height/fr.verticalSpan>4&&inView([herdPose.x-2,herdPose.z-2,herdPose.x+2,herdPose.z+2,3.3],1));
  const broadLight=distant||tileEligible,shadowY=broadLight?worldHeight/2:Math.max(0,Math.min(worldHeight/2,view.targetHeight??0));
  if(broadLight!==wideShadow||Math.abs(shadowY-shadowHeight)>8||!broadLight&&Math.hypot(view.target[0]-lightTarget[0],view.target[1]-lightTarget[1])>12){
   wideShadow=broadLight;shadowHeight=shadowY;lightTarget=broadLight?[0,0]:[...view.target];const size=broadLight?Math.max(104,worldRadius*1.5):Math.max(32,Math.min(80,worldHeight*.7)),scale=broadLight?Math.max(6,size/20):Math.max(1,size/32);light.position.set(lightTarget[0]-12*scale,shadowHeight+23*scale,lightTarget[1]+12*scale);light.target.position.set(lightTarget[0],shadowHeight,lightTarget[1]);
   Object.assign(light.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:broadLight?scale*90:Math.max(100,worldHeight+80)});light.shadow.camera.updateProjectionMatrix();overviewDirty=shadowDirty=true;
  }
  const oldLiveShadow=liveShadowOwner,liveClayShadow=updateLiveShadow(['clay','edge','height'].includes(shapeMotion)&&activeShape?owners.get(activeShape):null),proxyChanged=oldLiveShadow!==liveShadowOwner;
  const refreshResidentShadow=made=>{if(!liveClayShadow&&cameraChanged&&made&&!renderer.shadowMap.needsUpdate){renderer.shadowMap.needsUpdate=true;lastShadowAt=now;shadowUpdates++}};
  if(shadowDirty&&(!liveClayShadow||proxyChanged)&&(!realShadow||!activeShape||now-lastShadowAt>=33||proxyChanged)){renderer.shadowMap.needsUpdate=true;shadowDirty=false;lastShadowAt=now;shadowUpdates++}
  if(realShadow&&activeShape&&shadowDirty)invalidate();
  if(adaptiveWindow&&!sameOverviewRecords(overviewSemantic,plan))overviewSemantic={roads:plan.roads,places:plan.places,activities:plan.activities,seed:plan.seed};
  const overviewSnapshot=adaptiveWindow?overviewSemantic:plan;
  const sameWindow=overview&&overviewSpan===span&&overviewSpanX===spanX&&overviewAdaptive===!!adaptiveWindow&&overviewPixels===(adaptiveWindow?.resolution??null)&&overviewPixelsX===(adaptiveWindow?.resolutionX??null)&&overviewCenter[0]===center[0]&&overviewCenter[1]===center[1],ready=sameWindow&&!overviewDirty&&overview.matches(view,overviewSnapshot);
  overviewActive=!!(!tileEligible&&cacheOverview&&allowOverview&&!moving.size&&!focuses.size&&distant&&(ready||allowCapture&&(!adaptiveWindow||!library.stats().pendingTextures&&!storyNature?.stats().natureMasterPending)));
  if(tileEligible&&tryDepthTiles(view,fr,margin,allowCapture,spanTile)){tileFallback=null;tileActive=true;coarseActive=false;if(overview){overview.dispose();overview=null;overviewDirty=true}}
  else if(tileEligible&&allowCapture&&tileCache?.stats().visible<=40&&tileFallback?.plan===plan&&tileFallback.view===view&&tileFallback.material===materialEpoch&&!moving.size&&!focuses.size&&!activeShape&&!changedOwners&&!rebuiltChunks){
   // A quiet cold tile bake only changes offscreen color/depth targets.
   // The last complete fallback frame is still the displayed scene, so
   // there is no reason to submit the same full world between captures.
   coarseActive=tileFallback.coarse;retainedFrame=true;profile.tileRetained=1;
  }
  else if(overviewActive){
   tileFallback=null;coarseActive=false;for(const ch of chunks.values())dropFine(ch);
   if(!sameWindow){overview?.dispose();overview=createOverviewCache(renderer,{partial:false,span,spanX,center,worldSafe:!!adaptiveWindow,resolution:adaptiveWindow?.resolution??null,resolutionX:adaptiveWindow?.resolutionX??null});overviewSpan=span;overviewSpanX=spanX;overviewCenter=center;overviewAdaptive=!!adaptiveWindow;overviewPixels=adaptiveWindow?.resolution??null;overviewPixelsX=adaptiveWindow?.resolutionX??null;overviewDirty=true}
   if(overviewDirty||!overview.matches(view,overviewSnapshot)){
    let temporary=null;const region=adaptiveWindow?overviewCaptureRegion(view,adaptiveWindow):null;
    if(!broadGroups.size&&broadDirty.size>16){temporary=coldCapture(region);scene.add(temporary)}
    else{const start=performance.now();if(region)prepareBroad(margin,region,false,false,true);else prepareBroad();lastCaptureBuildMs=performance.now()-start;captureBucket='shared32';captureGroups=broadGroups.size;broadRoot.visible=true}
    staticRoot.visible=false;
    // The capture may add casters beyond the former live/cached region.
    // Its static color must include their current shadows before it is
    // published; Three does not automatically refresh the shadow map.
    if((temporary||broadRebuilt)&&!renderer.shadowMap.needsUpdate){renderer.shadowMap.needsUpdate=true;lastShadowAt=now;shadowUpdates++}
    const bakeStart=performance.now();tileShadowReady=false;
    try{
     // Preparing an offscreen capture guard can lazily create the first
     // template using a surface texture. Its neutral placeholder is a
     // valid live fallback, but not a complete reusable static image.
     // Check again after preparation; readiness callback invalidates.
     if(adaptiveWindow&&(library.stats().pendingTextures||storyNature?.stats().natureMasterPending)){
      overviewActive=false;coarseActive=true;profile.overviewWaitSource=1;renderer.render(scene,camera)
     }else{lastBakeCalls=overview.capture(scene,view,overviewSnapshot,[],true).calls;lastBakeMs=performance.now()-bakeStart;overviewBakes++;overviewDirty=false}
    }finally{if(temporary)releaseCapture(temporary);broadRoot.visible=false;staticRoot.visible=true}
   }if(overviewActive)overview.render(view,fr)
  }else{
   // The shared hierarchy works during path/garden/build animations too:
   // moving and grabbed owners have independent exact render groups.
   const wasCoarse=coarseActive,minSpan=Math.min(fr.verticalSpan,fr.verticalSpan*fr.aspect),canBroad=coarseLive&&!focuses.size&&estimate>=600;
   // Dense portrait views often expose many independently batched 16m
   // chunks even before the wide-view cutoff. Use the existing exact
   // 32m bins when this local density warrants them, with hysteresis to
   // avoid repeated rebuilds around the zoom threshold. Sparse close-ups
   // retain the fine bins and their tighter frustum rejection.
   let enoughLocalChunks=false;
   if(canBroad&&adaptiveNearBroad&&minSpan<46&&minSpan>=(wasCoarse?26:30)){
    let n=0,records=0;for(const ch of chunks.values())if(inView(ch.bounds,margin)){n++;records+=ch.owners.size;if(n>=(wasCoarse?6:8)&&records>=(wasCoarse?36:48)){enoughLocalChunks=true;break}}
   }
   coarseActive=!!(canBroad&&(minSpan>=46||enoughLocalChunks));const previousNearMask=nearBatchMask;nearBatchMask=!!(adaptiveNearBroad&&coarseActive&&minSpan<(previousNearMask?50:46));if(wasCoarse!==coarseActive||previousNearMask!==nearBatchMask)actorCache?.invalidate();
   // The same exact camera/scene cache is valid for either live batch
   // granularity. A switch or new resident batch invalidates the capture.
   const renderLive=()=>{
    const eligible=actorCache&&sprites?.active()&&!herdSprite?.active()&&allowCapture&&!ambientPaused&&!activeShape&&!moving.size&&!focuses.size&&!retiredFocuses.length&&!ambient?.stats().ambientActive&&!tileEligible&&!distant&&priorDraw?.plan===plan&&priorDraw?.view===view&&priorDraw?.material===materialEpoch&&!changedOwners&&!rebuiltChunks&&!broadRebuilt&&!geometryDirty&&!dirty.size&&!shadowDirty&&!renderer.shadowMap.needsUpdate&&!library.stats().pendingTextures;
    if(eligible)actorCacheFrame=actorCache.render(scene,camera,sprites.root,{plan,view,material:materialEpoch,shadows:shadowUpdates},canvas.width,canvas.height);
    else actorCache?.invalidate();if(!actorCacheFrame)renderer.render(scene,camera)
   };
   if(coarseActive){const prepareStart=performance.now();for(const ch of chunks.values())dropFine(ch);prepareBroad(margin,null,tileEligible,nearBatchMask);profile.nearBatchMs=performance.now()-prepareStart;profile.nearBatchRebuilt=broadRebuilt;refreshResidentShadow(broadRebuilt);if(renderer.shadowMap.needsUpdate)tileShadowReady=false;staticRoot.visible=false;broadRoot.visible=true;const submit=performance.now();try{if(nearBatchMask)renderLive();else{actorCache?.invalidate();renderer.render(scene,camera)}}finally{profile.liveSubmitMs=performance.now()-submit;broadRoot.visible=false;staticRoot.visible=true}}
   else{const prepareStart=performance.now(),made=syncFine(margin);profile.nearBatchMs=performance.now()-prepareStart;profile.nearBatchRebuilt=made;refreshResidentShadow(made);if(renderer.shadowMap.needsUpdate)tileShadowReady=false;for(const [k,g] of broadGroups)if(!inView(g.userData.bounds,margin*1.6)){broadRoot.remove(g);disposeGroup(g);broadGroups.delete(k);broadDirty.add(k)}const submit=performance.now();renderLive();profile.liveSubmitMs=performance.now()-submit}
   tileFallback=tileEligible&&!moving.size&&!focuses.size&&!activeShape?{plan,view,material:materialEpoch,coarse:coarseActive}:null;
  }
  if(allowCapture&&!activeShape&&!moving.size&&!focuses.size)evictColdTemplates(now,margin);
  lastDrawn={plan,view,owner:shapeOwner,motion:shapeMotion,visual:vkey,pulse:shapePulse,material:materialEpoch};
 }
 function screenRay(x,y){const r=viewport();ray.setFromCamera(new THREE.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),camera)}
 function planePoint(x,y){screenRay(x,y);const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());return hit?[hit.x,hit.z]:null}
 // Broad phase uses the reserved envelope; the actual shared geometry
 // then decides what the player touched (not empty air around a roof).
 const localPicker=new THREE.Raycaster(),pickBox=new THREE.Box3();
 function pickPlaceHit(x,y,plan,includeGarden=false,preferVisible=false,currentView=null){if(renderSkipped)return null;if(currentView)setupCamera(currentView);screenRay(x,y);let best=null,nearest=Infinity;
  for(const p of plan.places){if(p.kind!=='house'&&!includeGarden)continue;
   const o=owners.get(p.id);if(!o)continue;
   // The cached world envelope contains the legacy local picking boxes;
   // avoid every remote matrix/room allocation. A projected Nature
   // record or pre-draw edit may differ from this renderer owner, so
   // in that case keep the original exact candidate path.
   if(o.record===p){const b=o.bounds;pickBox.min.set(b[0]-1e-6,-1e-6,b[1]-1e-6);pickBox.max.set(b[2]+1e-6,b[4]+1e-6,b[3]+1e-6);if(!ray.ray.intersectsBox(pickBox))continue}
   const picked=p.kind==='garden'&&o.record.kind==='garden'?o.record:p,transform=compose(picked.anchor,picked.yaw,picked.kind==='garden'?picked.scale:1),local=ray.ray.clone().applyMatrix4(transform.clone().invert());
   const t=directPlacement(picked),room=DIRECT_LIMITS.room;
   if(p.kind==='house'&&(bendOf(p)||p.flexNodes||p.joints||p.cage)&&!local.intersectsBox(new THREE.Box3(new THREE.Vector3(t.localCenter[0]-t.half[0],0,t.localCenter[1]-t.half[1]),new THREE.Vector3(t.localCenter[0]+t.half[0],t.height,t.localCenter[1]+t.half[1]))))continue;
   if(p.kind==='house'&&!bendOf(p)&&!p.flexNodes&&!p.joints&&!p.cage&&!p.cells.some(([cx,cz])=>local.intersectsBox(new THREE.Box3(new THREE.Vector3(cx*room-1.5,0,cz*room-1.72),new THREE.Vector3(cx*room+1.5,3.6+2*directTop(p,[cx,cz]),cz*room+1.72)))))continue;
   if(p.kind==='garden'&&!local.intersectsBox(new THREE.Box3(new THREE.Vector3(-t.half[0]/picked.scale,0,-t.half[1]/picked.scale),new THREE.Vector3(t.half[0]/picked.scale,t.height/picked.scale,t.half[1]/picked.scale))))continue;
   const f=(preferVisible||!o.template)&&focuses.get(p.id);let hit,real,localPoint;
   if(f&&(f.alpha>.25||!o.template)){f.group.updateMatrixWorld(true);hit=ray.intersectObjects(f.meshes.filter(m=>!m.removed&&(f.large||m.mesh.visible)&&m.mesh.material.opacity>(preferVisible?.35:.18)).map(m=>m.mesh),false)[0];if(!hit)continue;real=hit.point.clone();localPoint=real.clone().applyMatrix4(transform.clone().invert())}
   else{if(!o.template&&lazyTemplates)ensureExterior(o);if(!o.template)continue;localPicker.ray.copy(local);hit=localPicker.intersectObjects(gpuSourceMeshes(o.template,p,local),false)[0];if(!hit)continue;localPoint=hit.point;real=hit.point.clone().applyMatrix4(transform)}
   const d=real.distanceTo(ray.ray.origin);if(d>=nearest)continue;
   if(p.kind==='garden'){best={place:p,point:p.anchor};nearest=d;continue}
   const meta=hit.object.userData.directPieceOwner,flat=flatWarpHit(hit.object.geometry,hit.face,localPoint)??(p.flexNodes||p.joints||p.cage?directLocal(p,[real.x,real.z]):arcInverse(bendOf(p),localPoint.x,localPoint.z)),cell=meta?.part==='roof'?directRoofCellAt(p,flat,meta.y):meta?[meta.x,meta.z]:p.cells.reduce((a,b)=>Math.hypot(flat[0]-a[0]*room,flat[1]-a[1]*room)<Math.hypot(flat[0]-b[0]*room,flat[1]-b[1]*room)?a:b);
   const level=directTop(p,cell);best={place:p,point:[real.x,real.z],local:flat,height:real.y,cell,level,hitLevel:meta?.y??level,face:meta?.face??null,part:meta?.part??null,roof:meta?.part==='roof'&&meta.y===level};nearest=d;
  }return best
 }
 const pickHouseHit=(x,y,p,v=null)=>pickPlaceHit(x,y,p,false,false,v);
 const pickShapeHit=(x,y,p,v=null)=>pickPlaceHit(x,y,p,false,true,v);
 const pickHouse=(x,y,p)=>pickHouseHit(x,y,p)?.place??null;
 // Count retained typed-array backing stores once. These are actual
 // JS geometry-buffer bytes, NOT total JS heap or estimated GPU VRAM.
 // The measurement is on demand at profile export, never in a frame.
 function memoryStats(){
  const all=new Set(),categories=new Map(),seenGeometry=new Set();
  const add=(category,array)=>{if(!array?.buffer)return;const buffer=array.buffer;all.add(buffer);let set=categories.get(category);if(!set){set=new Set();categories.set(category,set)}set.add(buffer)};
  const geom=(category,g)=>{if(!g)return;seenGeometry.add(g);for(const a of Object.values(g.attributes))add(category,a.array);add(category,g.index?.array)};
  for(const t of templates.values()){
   for(const mesh of t.sources)for(const m of [mesh,...mesh.children]){geom('sourceGeometry',m.geometry);for(const array of warpBasisArrays(m.geometry))add('authoredBasis',array);if(m.userData.warpSource)geom('originalPrimitive',m.userData.warpSource.geometry)}
   for(const e of t.gpu?.cpu??t.parts)geom('mergedCpu',e.geometry);
   if(t.gpu)for(const e of t.gpu.parts)geom('gpuDisplay',e.geometry)
  }
  for(const f of [...focuses.values(),...retiredFocuses,...(cachedFocus?[cachedFocus]:[])])for(const {mesh,removed} of f.meshes)if(!removed)for(const m of [mesh,...mesh.children]){geom('focusGeometry',m.geometry);for(const array of warpBasisArrays(m.geometry))add('focusBasis',array)}
  for(const f of [...focuses.values(),...retiredFocuses,...(cachedFocus?[cachedFocus]:[])])for(const b of f.batches??[])add('storybookFallbackMatrices',b.fullMatrices);
  for(const g of storyFurniture?.geometries()??[])geom('storybookMasters',g);
  for(const g of storyNature?.geometries()??[])geom('natureMasters',g);const cover=storyNature?.coverBuffer();if(cover)add('natureMasterCover',new Uint8Array(cover));
  for(const root of [staticRoot,broadRoot,animationRoot,shapeRoot,focusRoot,...(ambient?[ambient.root]:[]),...(sprites?[sprites.root]:[])])root.traverse(m=>{if(m.geometry)geom('residentRender',m.geometry);if(m.instanceMatrix)add('instanceMatrices',m.instanceMatrix.array);if(m.instanceColor)add('instanceColors',m.instanceColor.array)});
  const bytes=set=>[...set].reduce((n,b)=>n+b.byteLength,0);return {uniqueTypedArrayBytes:bytes(all),categories:Object.fromEntries([...categories].map(([k,v])=>[k,bytes(v)])),geometryObjects:seenGeometry.size,semanticOwners:owners.size,residentTemplates:templates.size,deferredOwners:[...owners.values()].filter(o=>!o.path&&!o.template).length,uploadedGeometries:renderer.info.memory.geometries,uploadedTextures:renderer.info.memory.textures,tileTargetEstimateBytes:tileCache?.stats().estimatedTargetBytes??0,overviewTargetEstimateBytes:overview?.stats().estimatedTargetBytes??0,actorFrameTargetEstimateBytes:actorCache?.stats().actorCacheBytes??0,spriteAtlasEstimateBytes:sprites?.stats().spriteReady?Math.ceil(1152*1152*4*4/3):0,note:'Distinct retained geometry ArrayBuffers; category totals overlap. Excludes JS objects, caches not referenced by live geometry, driver allocations and texture pixels.'}
 }
 return Object.freeze({ready:()=>ready,artReady:()=>artReady,memoryStats,gpuProfile,draw,warmShape,cancelShapeWarmup,warmNextShape,cancelNextShapeWarmup,prewarmInterior,cancelBackgroundInterior,planePoint,pickHouse,pickHouseHit,pickPlaceHit,pickShapeHit,stats:()=>({...(ambient?.stats()??{}),...(sprites?.stats()??{}),...(herdSprite?.stats()??{}),...(actorCache?.stats()??{}),actorCacheActive:!!actorCacheFrame,actorCacheHit:!!actorCacheFrame?.hit,...(storyNature?.stats()??(storybookNature?{natureMasterAssets:0,natureMasterPermanentBytes:0,natureMasterSourceBytes:0,natureMasterCoverBytes:0,natureMasterStreamedBytes:0,natureMasterPending:Number(!storyNatureFailed),natureMasterFailures:Number(storyNatureFailed),natureMasterLevels:[0,0,0]}:{})),...(storybookNature?{natureMasterOwners:[...templates.values()].reduce((n,t)=>n+(t.storyNature?t.refs:0),0),natureMasterCompanions:[...templates.values()].reduce((n,t)=>n+(t.storyExtra?t.refs*3:0),0)}:{}),...(storyFurniture?.stats()??(storybookInteriors?{storybookObjects:0,storybookReplacedParts:0,storybookEligible:0,storybookSourceBytes:0,storybookStreamedBytes:0,storybookPending:Number(!storyFurnitureFailed),storybookFailures:Number(storyFurnitureFailed)}:{})),profile,texturesPending:library.stats().pendingTextures,texturesFailed:library.stats().failedTextures,tileActive,tileCache:tileCache?.stats()??null,warmPrepared,warmTotal,lodActive,gpuOwners:gpuBackbone?[...templates.values()].filter(t=>t.gpu).length:0,...(profiling?{interiorRequests,backgroundInterior:!!interiorJob?.background,retiredInteriors:retiredFocuses.length,liveShadow:!!liveShadowOwner,privateSettled:!!privateSettledOwner,residentFine:[...chunks.values()].filter(c=>!!c.group).length,residentBroad:broadGroups.size,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}:{}),...(diagnostic?{visibleRoofPieces:[...focuses.values()].reduce((n,f)=>n+f.meshes.filter(v=>!v.removed&&(f.large?v.mesh.material.opacity>.012:v.mesh.visible)&&v.mesh.userData.directPieceOwner?.part==='roof').length,0),solidTransparent:[...focuses.values()].reduce((n,f)=>n+f.meshes.filter(v=>!v.removed&&(f.large||v.mesh.visible)&&v.mesh.material.opacity>.995&&v.mesh.material.transparent&&!v.mesh.userData.directBaseMaterial?.transparent).length,0),cachedInterior:!!cachedFocus,lensOwners:[...focuses.values()].filter(f=>f.alpha>.1).map(f=>f.o.id).join(','),interiorRequests,backgroundInterior:!!interiorJob?.background,retiredInteriors:retiredFocuses.length,liveShadow:!!liveShadowOwner,residentFine:[...chunks.values()].filter(c=>!!c.group).length,privateSettled:!!privateSettledOwner,residentBroad:broadGroups.size,lensLevels:Object.fromEntries([...focuses.values()].filter(f=>f.alpha>.1).map(f=>[f.o.id,f.level]))}:{}),interiorReady:focuses.has(focusPriority)?!focuses.get(focusPriority).deferred&&focuses.get(focusPriority).alpha>.1:[...focuses.values()].some(f=>!f.deferred&&f.alpha>.1),interiorZones:[...focuses.values()].reduce((n,f)=>n+f.details.cells.reduce((a,c)=>a+(c.zones?.length??0),0),0),interiorBusy:!!interiorJob||[...focuses.values()].some(f=>!!f.pending),interiorProgress:Math.max(0,...[...focuses.values()].map(f=>f.pending?f.pending.cursor/f.pending.queue.length:f.deferred?0:1)),interiorPieces:[...focuses.values()].reduce((n,f)=>n+f.meshes.length-(f.removedCount??0),0),lastInteriorBuildMs,lastInteriorWorker,focus:focuses.get(focusPriority)?.o.id??[...focuses.values()].sort((a,b)=>b.alpha-a.alpha)[0]?.o.id??'',interiorFade:Math.max(0,...[...focuses.values()].map(f=>f.alpha)),interiorLevel:focuses.get(focusPriority)?.level??[...focuses.values()].sort((a,b)=>b.alpha-a.alpha)[0]?.level??0,instances:total,drawCalls:renderSkipped||retainedFrame?0:tileActive?tileCalls:actorCacheFrame?actorCacheFrame.calls:renderer.info.render.calls,triangles:renderSkipped||retainedFrame?0:tileActive?tileTriangles:actorCacheFrame?actorCacheFrame.triangles:renderer.info.render.triangles,renderSkipped,retainedFrame,animations:moving.size,settled,changedOwners,rebuiltChunks,chunks:chunks.size,cachedOverview:overviewActive,overviewBakes,overviewWindow:overview?.stats()??null,shadowUpdates,lastBakeCalls,lastBakeMs,lastCoarseBuildMs,lastCaptureBuildMs,captureGroups,captureBucket,coarseChunks:broadGroups.size,broadRebuilt,coarseActive,dynamicGeometries:library.stats().dynamicGeometries,templates:templates.size}),dispose(){clearTimeout(coldTemplateTimer);coldTemplateTimer=null;gpuProfile?.clear();cancelShapeWarmup();cancelNextShapeWarmup();cancelInteriorJob();interiorWorker?.terminate();if(liveShadow){scene.remove(liveShadow);liveShadow.dispose()}shadowProxyGeometry.dispose();proxyMaterial.dispose();proxyTexture.dispose();interiorCache.clear();dropCachedFocus();for(const f of [...focuses.values()])closeFocus(f,false);for(const f of retiredFocuses.splice(0))destroyFocus(f);overview?.dispose();tileCache?.dispose();clearBroad();for(const o of owners.values())releaseOwner(o);flush();painter.dispose();storyFurnitureDisposed=true;storyFurniture?.dispose();ambient?.dispose();spritesDisposed=true;sprites?.dispose();herdSprite?.dispose();actorCache?.dispose();storyNatureDisposed=true;storyNature?.dispose();for(const g of lodGeometry.values())g.dispose();lodGeometry.clear();for(const m of neutralMaterials.values())m.dispose();neutralMaterials.clear();library.dispose();naturePadGeometry?.dispose();naturePadTexture?.dispose();for(const m of naturePads.values())m.dispose();naturePads.clear();ground.geometry.dispose();groundMaterial.dispose();roadStrip.dispose();roadCap.dispose();roadJoin.dispose();for(const m of roadStyles.values()){m.edge.dispose();m.paving.dispose()}edge.dispose();paving.dispose();renderer.dispose()}})
}
