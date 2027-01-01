import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame} from '../camera/index.js?v=0.17.17';
import {buildGrowthAsset,buildGrowthAssetDetails,growthLayout,growthAssetKey,growthPlacement,growthCanAppend,deriveJoinState,joinGeometry,GROWTH_LIMITS,growthAssetHeight} from '../model/index.js?v=0.17.17';
import {createPieceLibrary,configureContinuousMaterial} from './pieces.js?v=0.17.17';
import {createSurfacePainter} from './surface-paint.js?v=0.17.17';
import {growthBatchCoverage} from './growth-batches.js?v=0.17.17';
import {createOverviewCache,overviewSharpEnough,overviewCovers} from './overview-cache.js?v=0.17.17';

// One immutable validated asset template, many arbitrary rigid placements.
// Spatially batched instancing appends only changed objects; an undo/load
// deliberately rebuilds the instance index. Authored geometry lives in
// model data, including the actual window paint and all join hulls.
export function createGrowthView(canvas,{invalidate=()=>{},pixelRatioCap=1,cacheOverview=true,coarseWide=true}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,pixelRatioCap));renderer.setClearColor(0xbfcfbb);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 let overview=null,overviewSpan=0,overviewDirty=true,overviewActive=false,overviewBakes=0,lastBakeCalls=0,wideShadow=false;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-8,8,8,-8,.1,220),library=createPieceLibrary({onMaterialReady:()=>{overviewDirty=true;invalidate()}}),painter=createSurfacePainter();
 const groundMaterial=library.meshFor({shape:'slab',size:[1,1,1],position:[0,0,0],color:'sage',material:'grass',tint:'#a7c48c'}).material;
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.015;ground.receiveShadow=true;scene.add(ground);
 scene.add(new THREE.HemisphereLight(0xffffff,0xa6b7ba,1.9));
 const light=new THREE.DirectionalLight(0xfff0de,2.7);light.position.set(-12,23,12);light.castShadow=true;light.shadow.mapSize.set(pixelRatioCap<=1?512:1024,pixelRatioCap<=1?512:1024);Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.1,far:100});light.shadow.normalBias=.018;scene.add(light,light.target);
 const paving=library.meshFor({shape:'slab',position:[0,0,0],size:[1,1,1],color:'cream',material:'paving',tint:'#d2bd9f'}).material.clone();
 configureContinuousMaterial(paving,[0,0,0]);
 const edge=new THREE.MeshStandardMaterial({color:'#b49f80',roughness:1});
 const roadStrip=new THREE.BoxGeometry(1,.028,1),roadCap=new THREE.CylinderGeometry(.5,.5,.028,24);
 const fineRoot=new THREE.Group(),wideRoot=new THREE.Group();wideRoot.visible=false;scene.add(fineRoot,wideRoot);
 const inspectScene=new THREE.Scene(),inspectGroup=new THREE.Group();inspectScene.add(inspectGroup,ground.clone(),new THREE.HemisphereLight(0xffffff,0xa6b7ba,2.0));
 const inspectLight=new THREE.DirectionalLight(0xfff0de,2.6);inspectLight.position.set(-8,12,7);inspectScene.add(inspectLight);
 let inspection=null,inspectMeshes=[];
 function clearInspection(){for(const m of inspectMeshes)painter.remove(m.mesh);inspectGroup.clear();inspectMeshes=[];inspection=null;shadowDirty=true}
 function openInspection(place){
  clearInspection();const details=buildGrowthAssetDetails(place,{furnished:true}),joins=deriveJoinState(details.model),layout=growthLayout(place);
  inspectGroup.position.set(-layout.center[0],0,-layout.center[1]);
  for(const piece of details.model.pieces){
   const o=details.owners[piece.id];if(!o||o.y!==0||o.part==='roof'||o.part==='divider-upper')continue;
   const mesh=library.meshFor(joinGeometry(piece,joins));painter.update(mesh,piece.art);mesh.castShadow=false;mesh.receiveShadow=false;inspectGroup.add(mesh);inspectMeshes.push({mesh,owner:o});
  }
  inspection=place;return details.cells.filter(c=>c.y===0).map(c=>c.roomUse);
 }
 function drawInspection(view){
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),fr=cameraFrame(view,w/h);
  if(width!==w||height!==h){width=w;height=h;renderer.setSize(w,h,false)}
  camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.far=Math.max(220,fr.distance+fr.verticalSpan*1.3+20);camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  for(const {mesh,owner:o} of inspectMeshes)mesh.visible=!o.face||o.face.sign*(o.face.axis===0?Math.sin(view.yaw):Math.cos(view.yaw))<0||o.part==='step';
  renderer.render(inspectScene,camera);
 }
 const cache=new Map(),buckets=new Map(),wideBuckets=new Map(),dirty=new Set(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 let width=0,height=0,previous=null,roadIndex=new Map(),lightTarget=[0,0],newInstances=0,total=0,shadowDirty=true,wideBuilt=false,wideActive=false,wideTotal=0,worldBounds=null;
 function include(x,z,height=0){
  if(!worldBounds)worldBounds=[x,x,z,z,height];
  else {worldBounds[0]=Math.min(worldBounds[0],x);worldBounds[1]=Math.max(worldBounds[1],x);worldBounds[2]=Math.min(worldBounds[2],z);worldBounds[3]=Math.max(worldBounds[3],z);worldBounds[4]=Math.max(worldBounds[4],height)}
 }
 const chunk=p=>[Math.floor(p[0]/16),Math.floor(p[1]/16)],coarseChunk=([x,z])=>[Math.floor(x/4),Math.floor(z/4)];
 // Coarse wide batches reuse exactly the same geometry, materials and
 // Float32 instance matrices. Four finer chunks per axis become a single
 // draw group only when the view covers a large part of the town. Fine
 // spatial batches remain the close-view source and the append authority.
 function batch(map,root,geometry,material,matrix,cell,cast,order){
  const id=[cell.join(':'),geometry.uuid,material.uuid,cast,order].join(':');
  let b=map.get(id);
  if(!b||b.mesh.count===b.capacity){
   const cap=b?b.capacity*2:16,m=new THREE.InstancedMesh(geometry,material,cap);m.count=b?.mesh.count??0;m.castShadow=cast;m.receiveShadow=true;m.renderOrder=order;
   if(b){m.instanceMatrix.array.set(b.mesh.instanceMatrix.array.subarray(0,b.mesh.count*16));dirty.delete(b);root.remove(b.mesh);b.mesh.dispose()}
   root.add(m);b={mesh:m,capacity:cap,cell,cast,order};map.set(id,b);
  }
  b.mesh.setMatrixAt(b.mesh.count++,matrix);dirty.add(b);
 }
 function append(geometry,material,matrix,point,cast=true,order=0){
  const cell=chunk(point);batch(buckets,fineRoot,geometry,material,matrix,cell,cast,order);
  if(wideBuilt){batch(wideBuckets,wideRoot,geometry,material,matrix,coarseChunk(cell),cast,order);wideTotal++}
  newInstances++;total++;
 }
 function flushDirty(){for(const b of dirty){b.mesh.instanceMatrix.needsUpdate=true;b.mesh.computeBoundingSphere()}dirty.clear()}
 function ensureWide(){
  if(wideBuilt)return;
  const m=new THREE.Matrix4();
  for(const b of buckets.values())for(let i=0;i<b.mesh.count;i++){b.mesh.getMatrixAt(i,m);batch(wideBuckets,wideRoot,b.mesh.geometry,b.mesh.material,m,coarseChunk(b.cell),b.cast,b.order)}
  wideBuilt=true;wideTotal=[...wideBuckets.values()].reduce((n,b)=>n+b.mesh.count,0);flushDirty();
 }
 function roadMatrix(a,b,width,y){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(dz*-1,dx));
  return new THREE.Matrix4().compose(new THREE.Vector3((a[0]+b[0])/2,y,(a[1]+b[1])/2),rotation,new THREE.Vector3(len,1,width));
 }
 function capMatrix(p,width,y){return new THREE.Matrix4().makeScale(width,1,width).setPosition(p[0],y,p[1])}
 function path(a,b,width,curb=true){
  const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  if(curb){append(roadStrip,edge,roadMatrix(a,b,width+.11,.003),mid,false);for(const p of [a,b])append(roadCap,edge,capMatrix(p,width+.11,.003),p,false)}
  append(roadStrip,paving,roadMatrix(a,b,width,.018),mid,false);for(const p of [a,b])append(roadCap,paving,capMatrix(p,width,.018),p,false);
 }
 function template(p){
  const key=growthAssetKey(p);
  if(!cache.has(key)){
   const model=buildGrowthAsset(p),joins=deriveJoinState(model),parts=[];
   for(const piece of model.pieces){
    const mesh=library.meshFor(joinGeometry(piece,joins));mesh.updateMatrix();painter.update(mesh,piece.art);parts.push({geometry:mesh.geometry,material:mesh.material,local:mesh.matrix.clone(),cast:true,order:0});
    if(mesh.children.length){const overlay=mesh.children[0];parts.push({geometry:overlay.geometry,material:overlay.material,local:mesh.matrix.clone(),cast:false,order:1})}
   }
   cache.set(key,parts);
  }
  return cache.get(key);
 }
 function addPlace(p){
  const t=growthPlacement(p,roadIndex.get(p.road)),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),t.yaw),scale=new THREE.Vector3(p.scale,p.scale,p.scale);
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.origin[0],0,t.origin[1]),rotation,scale);
  for(const [x,z] of t.corners)include(x,z,growthAssetHeight(p)*p.scale);
  if(t.access){
   // Join the actual entrance or public site's front edge to its street.
   path(t.anchor,t.step,t.access.half[0]*2,false);
  }
  for(const v of template(p))append(v.geometry,v.material,new THREE.Matrix4().multiplyMatrices(matrix,v.local),t.center,v.cast,v.order);
 }
 function clear(){for(const [map,root] of [[buckets,fineRoot],[wideBuckets,wideRoot]]){for(const b of map.values()){root.remove(b.mesh);b.mesh.dispose()}map.clear()}dirty.clear();roadIndex=new Map();total=0;wideBuilt=false;wideActive=false;wideTotal=0;worldBounds=null;fineRoot.visible=true;wideRoot.visible=false}
 function sync(plan){
  if(previous===plan){newInstances=0;return}
  newInstances=0;
  const prefix=growthCanAppend(previous,plan);
  const ri=prefix?previous.roads.length:0,pi=prefix?previous.places.length:0;
  if(!prefix)clear();
  for(let i=ri;i<plan.roads.length;i++){const r=plan.roads[i];roadIndex.set(r.id,r);for(const [x,z] of [r.a,r.b]){include(x-.7,z-.7);include(x+.7,z+.7)}path(r.a,r.b,GROWTH_LIMITS.roadHalf*2)}
  for(let i=pi;i<plan.places.length;i++)addPlace(plan.places[i]);
  flushDirty();previous=plan;shadowDirty=true;overviewDirty=true;
 }
 function draw(view,plan,{allowOverview=true}={}){
  if(inspection){drawInspection(view);return}
  sync(plan);const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),fr=cameraFrame(view,w/h);
  if(width!==w||height!==h){width=w;height=h;renderer.setSize(w,h,false)}camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.far=Math.max(220,fr.distance+fr.verticalSpan*1.3+20);camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // A stable world-centred light makes the wide-view image independent
  // of panning. Close views retain the familiar high-detail shadow region.
  const span=w<h?480:256,maxTexture=renderer.capabilities.maxTextureSize;
  const distant=total>=1200&&view.zoom<=.25&&overviewSharpEnough(canvas.width,fr,maxTexture,span)&&overviewCovers(view,fr,span);
  if(distant!==wideShadow||(!distant&&Math.hypot(view.target[0]-lightTarget[0],view.target[1]-lightTarget[1])>9)){
   wideShadow=distant;lightTarget=distant?[0,0]:[...view.target];
   const size=distant?104:32,scale=distant?6:1;
   light.position.set(lightTarget[0]-12*scale,23*scale,lightTarget[1]+12*scale);light.target.position.set(lightTarget[0],0,lightTarget[1]);
   Object.assign(light.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:distant?400:100});light.shadow.camera.updateProjectionMatrix();
   shadowDirty=true;overviewDirty=true;
  }
  const wantsOverview=cacheOverview&&allowOverview&&distant;
  const stableOverview=wantsOverview&&overview&&overviewSpan===span&&!overviewDirty&&overview.matches(view,plan);
  // Do not switch/rebake a stable cached image merely because its crop
  // moves. When drawing real meshes, avoid extra offscreen submission.
  const useWide=stableOverview?wideActive:coarseWide&&total>=1200&&view.zoom<=.2&&fr.verticalSpan*fr.aspect>=70&&(wantsOverview||growthBatchCoverage(worldBounds,view,fr)>=.65);
  if(useWide){ensureWide()}
  if(useWide!==wideActive){wideActive=useWide;fineRoot.visible=!useWide;wideRoot.visible=useWide;shadowDirty=true;overviewDirty=true}
  if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false}
  overviewActive=wantsOverview;
  if(overviewActive){
   if(!overview||overviewSpan!==span){overview?.dispose();overview=createOverviewCache(renderer,{partial:false,span});overviewSpan=span;overviewDirty=true}
   if(overviewDirty||!overview.matches(view,plan)){const b=overview.capture(scene,view,plan,[],true);lastBakeCalls=b.calls;overviewBakes++;overviewDirty=false}
   overview.render(view,fr)
  }else renderer.render(scene,camera);
 }
 function pickHouse(x,y,plan){
  const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),camera);
  const roads=new Map(plan.roads.map(v=>[v.id,v]));let best=null,distance=Infinity;
  for(const p of plan.places){if(p.kind!=='house')continue;const t=growthPlacement(p,roads.get(p.road));
   const matrix=new THREE.Matrix4().makeRotationY(t.yaw).setPosition(t.center[0],0,t.center[1]).invert(),local=ray.ray.clone().applyMatrix4(matrix);
   const box=new THREE.Box3(new THREE.Vector3(-t.half[0],0,-t.half[1]),new THREE.Vector3(t.half[0],growthAssetHeight(p)*p.scale,t.half[1]));
   const hit=local.intersectBox(box,new THREE.Vector3());if(hit){const d=hit.distanceTo(local.origin);if(d<distance){best=p;distance=d}}
  }
  return best;
 }
 function planePoint(x,y){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),camera);const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());return hit?[hit.x,hit.z]:null}
 return Object.freeze({draw,planePoint,pickHouse,openInspection,clearInspection,stats:()=>({instances:total,newInstances,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,batches:wideActive?wideBuckets.size:buckets.size,coarseActive:wideActive,fineBatches:buckets.size,coarseBatches:wideBuckets.size,coarseInstances:wideTotal,cachedOverview:overviewActive,overviewBakes,lastBakeCalls}),dispose(){overview?.dispose();clearInspection();clear();painter.dispose();library.dispose();paving.dispose();edge.dispose();ground.geometry.dispose();roadStrip.dispose();roadCap.dispose();renderer.dispose()}});
}
