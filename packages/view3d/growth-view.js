import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame} from '../camera/index.js?v=0.10.3';
import {buildGrowthAsset,growthPlacement,growthCanAppend,deriveJoinState,joinGeometry,GROWTH_LIMITS} from '../model/index.js?v=0.10.3';
import {createPieceLibrary,configureContinuousMaterial} from './pieces.js?v=0.10.3';
import {createSurfacePainter} from './surface-paint.js?v=0.10.3';
import {createOverviewCache,overviewSharpEnough,overviewCovers} from './overview-cache.js?v=0.10.3';

// One immutable validated asset template, many arbitrary rigid placements.
// Spatially batched instancing appends only changed objects; an undo/load
// deliberately rebuilds the instance index. Authored geometry lives in
// model data, including the actual window paint and all join hulls.
export function createGrowthView(canvas,{invalidate=()=>{},pixelRatioCap=1,cacheOverview=true}={}){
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
 const cache=new Map(),buckets=new Map(),dirty=new Set(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 let width=0,height=0,previous=null,roadIndex=new Map(),lightTarget=[0,0],newInstances=0,total=0,shadowDirty=true;
 const chunk=p=>Math.floor(p[0]/16)+':'+Math.floor(p[1]/16);
 function append(geometry,material,matrix,point,cast=true,order=0){
  const id=[chunk(point),geometry.uuid,material.uuid,cast,order].join(':');
  let b=buckets.get(id);
  if(!b||b.mesh.count===b.capacity){
   const cap=b?b.capacity*2:16,m=new THREE.InstancedMesh(geometry,material,cap);m.count=b?.mesh.count??0;m.castShadow=cast;m.receiveShadow=true;m.renderOrder=order;
   if(b){m.instanceMatrix.array.set(b.mesh.instanceMatrix.array.subarray(0,b.mesh.count*16));dirty.delete(b);scene.remove(b.mesh);b.mesh.dispose()}
   scene.add(m);b={mesh:m,capacity:cap};buckets.set(id,b);
  }
  b.mesh.setMatrixAt(b.mesh.count++,matrix);dirty.add(b);newInstances++;total++;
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
  const key=p.kind==='house'?[p.style,p.color,p.variant].join(':'):p.asset;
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
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.center[0],0,t.center[1]),rotation,scale);
  if(p.kind==='house'){
   // The existing local house step ends at z=1.47; join it to the
   // actual frontage. Ground stays one unbroken lawn on either side.
   path(t.anchor,t.step,t.access.half[0]*2,false);
  }
  for(const v of template(p))append(v.geometry,v.material,new THREE.Matrix4().multiplyMatrices(matrix,v.local),t.center,v.cast,v.order);
 }
 function clear(){for(const b of buckets.values()){scene.remove(b.mesh);b.mesh.dispose()}buckets.clear();dirty.clear();roadIndex=new Map();total=0}
 function sync(plan){
  if(previous===plan){newInstances=0;return}
  newInstances=0;
  const prefix=growthCanAppend(previous,plan);
  const ri=prefix?previous.roads.length:0,pi=prefix?previous.places.length:0;
  if(!prefix)clear();
  for(let i=ri;i<plan.roads.length;i++){const r=plan.roads[i];roadIndex.set(r.id,r);path(r.a,r.b,GROWTH_LIMITS.roadHalf*2)}
  for(let i=pi;i<plan.places.length;i++)addPlace(plan.places[i]);
  for(const b of dirty){b.mesh.instanceMatrix.needsUpdate=true;b.mesh.computeBoundingSphere()}dirty.clear();previous=plan;shadowDirty=true;overviewDirty=true;
 }
 function draw(view,plan,{allowOverview=true}={}){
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
  if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false}
  overviewActive=cacheOverview&&allowOverview&&distant;
  if(overviewActive){
   if(!overview||overviewSpan!==span){overview?.dispose();overview=createOverviewCache(renderer,{partial:false,span});overviewSpan=span;overviewDirty=true}
   if(overviewDirty||!overview.matches(view,plan)){const b=overview.capture(scene,view,plan,[],true);lastBakeCalls=b.calls;overviewBakes++;overviewDirty=false}
   overview.render(view,fr)
  }else renderer.render(scene,camera);
 }
 function planePoint(x,y){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),camera);const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());return hit?[hit.x,hit.z]:null}
 return Object.freeze({draw,planePoint,stats:()=>({instances:total,newInstances,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,batches:buckets.size,cachedOverview:overviewActive,overviewBakes,lastBakeCalls}),dispose(){overview?.dispose();clear();painter.dispose();library.dispose();paving.dispose();edge.dispose();ground.geometry.dispose();roadStrip.dispose();roadCap.dispose();renderer.dispose()}});
}
