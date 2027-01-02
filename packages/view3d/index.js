import {pieceVisualKey,reconcileVisualRecords} from './mesh-reconcile.js?v=0.17.33';
import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame} from '../camera/index.js?v=0.17.33';
import {localAxes,pieceContains,pieceHull,surfaceProjection,deriveJoinState,halfExtents} from '../model/index.js?v=0.17.33';
import {createOverviewCache,overviewSharpEnough} from './overview-cache.js?v=0.17.33';
import {visibleToyIds} from './visible-set.js?v=0.17.33';
import {createPieceLibrary} from './pieces.js?v=0.17.33';
import {createSurfacePainter} from './surface-paint.js?v=0.17.33';

// The adapter owns all Three.js objects. Its input is a read-only view description.
export function createWorkbench(canvas,{invalidate=()=>{},pixelRatioCap=1.5,shadowSize=1024,stableInputs=false,toyGround=false,streamView=false,cacheOverview=true,partialOverview=true}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',alpha:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,pixelRatioCap));
 renderer.setClearColor(toyGround?0xdbe7da:0xe5eaf0);
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.06;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new THREE.Scene();if(stableInputs)scene.matrixWorldAutoUpdate=false;
 scene.fog=toyGround?null:new THREE.Fog(0xe5eaf0,30,110);
 const orthographic=new THREE.OrthographicCamera(-8,8,8,-8,.1,190);
 const perspective=new THREE.PerspectiveCamera(42,1,.1,190);
 const world=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshBasicMaterial({color:toyGround?0xdbe7da:0xe5eaf0}));
 world.rotation.x=-Math.PI/2;world.position.y=-.14;scene.add(world);
 // The empty platform is just an editing surface, not an authored object.
 const platform=new THREE.Mesh(toyGround?new THREE.PlaneGeometry(500,500):new THREE.BoxGeometry(20,.24,20),new THREE.MeshStandardMaterial({color:toyGround?0xd9e5d3:0xe5eef8,roughness:1}));
 if(toyGround)platform.rotation.x=-Math.PI/2;
 platform.position.y=toyGround?-.012:-.13;platform.receiveShadow=true;scene.add(platform);
 scene.add(new THREE.HemisphereLight(0xffffff,0xb5c3d2,1.8));
 const light=new THREE.DirectionalLight(0xffedda,2.6);light.position.set(-7,14,9);light.castShadow=true;light.shadow.mapSize.set(shadowSize,shadowSize);Object.assign(light.shadow.camera,{left:toyGround?-37:-12,right:toyGround?37:12,top:toyGround?37:12,bottom:toyGround?-37:-12,near:.1,far:toyGround?90:40});light.shadow.normalBias=.017;scene.add(light);
 if(!toyGround){
 const grid=new THREE.GridHelper(20,20,0x7e92a8,0xa9b6c5);grid.position.y=.003;grid.material.transparent=true;grid.material.opacity=.65;scene.add(grid);
 const major=new THREE.GridHelper(20,4,0x67819f,0x8ba2b9);major.position.y=.006;major.material.transparent=true;major.material.opacity=.65;scene.add(major);
 const frameGeo=new THREE.EdgesGeometry(new THREE.BoxGeometry(20,.24,20));
 const frame=new THREE.LineSegments(frameGeo,new THREE.LineBasicMaterial({color:0x9eafc2}));frame.position.y=-.13;scene.add(frame);
 function line(points,color){let geo=new THREE.BufferGeometry().setFromPoints(points.map(a=>new THREE.Vector3(...a)));const mesh=new THREE.Line(geo,new THREE.LineBasicMaterial({color}));scene.add(mesh)}
 line([[-.32,.018,0],[.32,.018,0]],0xc75a62); line([[0,.018,-.32],[0,.018,.32]],0x578cbd);
 const center=new THREE.Mesh(new THREE.RingGeometry(.08,.11,32),new THREE.MeshBasicMaterial({color:0x637a90,side:THREE.DoubleSide}));center.rotation.x=-Math.PI/2;center.position.y=.025;scene.add(center);
 }
 let overview=null,overviewDirty=false,overviewActive=false,overviewBakes=0,lastBakeDispatchMs=0,lastBakeTiles=0,lastBakeCalls=0;
 const library=createPieceLibrary({onMaterialReady:()=>{overviewDirty=true;invalidate()}});
 const pieces=new Map(),group=new THREE.Group();scene.add(group);const painter=createSurfacePainter();
 const selectionBox=new THREE.BoxHelper(new THREE.Mesh(),0x317bd0);selectionBox.visible=false;selectionBox.material.depthTest=false;selectionBox.renderOrder=9;scene.add(selectionBox);
 const groupBounds=new THREE.Box3(),groupOutline=new THREE.Box3Helper(groupBounds,0x317bd0);groupOutline.visible=false;groupOutline.material.depthTest=false;groupOutline.renderOrder=9;scene.add(groupOutline);
 const draftOutlines=new Map();
 function clearDraftOutlines(wanted=new Set()){
  for(const [id,outline] of draftOutlines)if(!wanted.has(id)){scene.remove(outline);outline.geometry.dispose();outline.material.dispose();draftOutlines.delete(id)}
 }
 // Actual XZ projected hull outlines, drawn quietly on the floor. The
 // guide is scene geometry, so its depth and orientation match the camera.
 const floorGuide=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x386fa5,transparent:true,opacity:.55,depthWrite:false,depthTest:false}));
 floorGuide.renderOrder=7;floorGuide.visible=false;scene.add(floorGuide);
 let floorDoc=null,floorKey='';
 function projectedHull(points){
  const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const lower=[],upper=[];
  for(const p of sorted){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=1e-7)lower.pop();lower.push(p)}
  for(const p of sorted.reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=1e-7)upper.pop();upper.push(p)}
  return [...lower.slice(0,-1),...upper.slice(0,-1)];
 }
 function updateFloorGuide(snapshot,ids,active){
  const key=ids.join('|')+(active?'!':'');
  floorGuide.visible=ids.length>0;
  if(floorDoc===snapshot&&floorKey===key)return;
  floorDoc=snapshot;floorKey=key;
  const wanted=new Set(ids),segments=[],points=[],v=new THREE.Vector3(),center=new THREE.Vector3();let count=0;
  const loop=pts=>{const hull=projectedHull(pts);for(let i=0;i<hull.length;i++){const a=hull[i],b=hull[(i+1)%hull.length];segments.push(a[0],.024,a[1],b[0],.024,b[1])}};
  for(const p of snapshot.pieces)if(wanted.has(p.id)){
   const mesh=pieces.get(p.id);if(!mesh)continue;
   if(ids.length<=40){
    const footprint=pieceHull({...p,joinMask:mesh.userData.joinMask??0,joinHull:mesh.userData.joinHull}).vertices.map(point=>{v.set(...point).applyMatrix4(mesh.matrixWorld);return [v.x,v.z]});loop(footprint);
   }else{const box=new THREE.Box3().setFromObject(mesh);points.push([box.min.x,box.min.z],[box.min.x,box.max.z],[box.max.x,box.min.z],[box.max.x,box.max.z])}
   center.add(mesh.position);count++;
  }
  if(points.length)loop(points);
  if(active&&count){center.multiplyScalar(1/count);segments.push(center.x,.024,center.z,center.x,center.y,center.z)}
  floorGuide.geometry.dispose();floorGuide.geometry=new THREE.BufferGeometry();floorGuide.geometry.setAttribute('position',new THREE.Float32BufferAttribute(segments,3));
 }
 const ghostMaterial=new THREE.MeshBasicMaterial({color:0x83baf1,transparent:true,opacity:.48,depthWrite:false});
 const invalidGhostMaterial=new THREE.MeshBasicMaterial({color:0xda6167,transparent:true,opacity:.44,depthWrite:false});
 const ghosts=[];let activeCamera=orthographic,previous=null;
 // Toy pickup is strictly visual until the shared model accepts the
 // drop. Restore exact positions and shadow flags before a new snapshot.
 let previewKey='',previewOffsetKey='',previewRecords=[];
 function previewTranslation(ids=[],delta=[0,0,0]){
  const key=ids.join('|'),offsetKey=delta.join('|');
  if(key===previewKey&&offsetKey===previewOffsetKey)return;
  if(key!==previewKey){
   for(const r of previewRecords){r.mesh.position.set(...r.position);r.mesh.castShadow=r.shadow}
   previewRecords=[];
   if(ids.length)for(const id of ids){const mesh=pieces.get(id);if(mesh){previewRecords.push({mesh,position:mesh.position.toArray(),shadow:mesh.castShadow});mesh.castShadow=false}}
   if(previewKey||key)renderer.shadowMap.needsUpdate=true;
  }
  previewKey=key;previewOffsetKey=offsetKey;
  for(const r of previewRecords)r.mesh.position.set(r.position[0]+delta[0],r.position[1]+delta[1],r.position[2]+delta[2]);
  scene.updateMatrixWorld(true);
 }
 const pointer=new THREE.Vector2(),ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 let lastMeshReconcile=null;
 function sync(snapshot,selected,ghost,guide,preparedJoins,wantedIds=null,subsetChanged=false){
  if(previous!==snapshot||subsetChanged){
   const wanted=new Set(wantedIds??snapshot.pieces.map(p=>p.id)),joins=preparedJoins??deriveJoinState(snapshot),{masks:joined,hulls,components}=joins,descriptors=new Map(snapshot.pieces.map(p=>[p.id,p])),materialKeys=new Set(),geometryKeys=new Set();let shadowChanged=false;
   let visualKeys=null;
   if(streamView&&previous!==snapshot){
    const oldRecords=[...pieces].map(([id,m])=>({id,key:m.userData.visualKey,shape:m.userData.pieceShape}));
    const nextRecords=snapshot.pieces.filter(p=>wanted.has(p.id)).map(p=>({id:p.id,key:pieceVisualKey(p,joins,descriptors),shape:p.shape}));
    visualKeys=new Map(nextRecords.map(r=>[r.id,r.key]));
    const plan=reconcileVisualRecords(oldRecords,nextRecords),old=new Map(pieces);pieces.clear();
    for(const a of plan.assignments)if(a.previousId!==null){const m=old.get(a.previousId);m.userData.pieceId=a.nextId;pieces.set(a.nextId,m)}
    for(const id of plan.removed){const m=old.get(id);painter.remove(m);group.remove(m);shadowChanged=true}
    lastMeshReconcile=plan.stats;
   }else for(const [id,m] of pieces)if(!wanted.has(id)){painter.remove(m);group.remove(m);pieces.delete(id);shadowChanged=true}
   for(const piece of snapshot.pieces){
    if(!wanted.has(piece.id))continue;
    let m=pieces.get(piece.id);
    if(m&&m.userData.pieceShape!==piece.shape){painter.remove(m);group.remove(m);pieces.delete(piece.id);m=null;shadowChanged=true}
    if(!m){m=library.meshFor(piece);m.userData.pieceId=piece.id;m.userData.pieceShape=piece.shape;pieces.set(piece.id,m);group.add(m);shadowChanged=true}
    const joinMask=joined[piece.id]??0,joinHull=hulls[piece.id]??null;
    if(m.userData.joinMask!==joinMask||m.userData.joinHull?.key!==joinHull?.key){painter.remove(m);m.geometry=library.geometryFor({...piece,joinMask,joinHull});m.userData.joinMask=joinMask;m.userData.joinHull=joinHull;shadowChanged=true}
    if(joinHull)geometryKeys.add(joinHull.key);
    const transformKey=[...piece.position,...piece.size,piece.rotation,piece.tilt].join('|');
    if(m.userData.transformKey!==transformKey){
     m.position.set(...piece.position);m.scale.set(...piece.size);m.rotation.order="YXZ";m.rotation.y=piece.rotation*Math.PI/2;m.rotation.x=(piece.tilt??0)*Math.PI/2;
     m.userData.transformKey=transformKey;shadowChanged=true;
    }
    const root=components[piece.id],origin=root?descriptors.get(root).position:null;
    const component=root?{id:streamView?'origin:'+origin.join('|'):root,origin}:null;
    const finishKey=[piece.color,piece.material,piece.tint,component?.id,...(origin??[])].join('|');
    if(m.userData.finishKey!==finishKey){library.setColor(m,piece.color,piece.material,piece.tint,component);m.userData.finishKey=finishKey}
    materialKeys.add(m.material.userData.cacheKey);
    const visual=streamView?(visualKeys?.get(piece.id)??(previous===snapshot&&m.userData.visualKey!==undefined?m.userData.visualKey:pieceVisualKey(piece,joins,descriptors))):undefined;
    if(!streamView||m.userData.visualKey!==visual)painter.update(m,piece.art??[]);
    if(streamView)m.userData.visualKey=visual;
   }
   library.pruneMaterials(materialKeys);library.pruneGeometry(geometryKeys);previous=snapshot;if(shadowChanged)renderer.shadowMap.needsUpdate=true;
  }
  scene.updateMatrixWorld(true);
  const selectedMesh=typeof selected==='string'?pieces.get(selected):null;
  selectionBox.visible=!!selectedMesh;if(selectedMesh)selectionBox.setFromObject(selectedMesh);
  groupOutline.visible=false;
  const selectedIds=selected?.ids??[];
  if(selected?.kind==='group'||selectedIds.length>40){
   clearDraftOutlines();groupBounds.makeEmpty();
   for(const id of selectedIds){const m=pieces.get(id);if(m)groupBounds.union(new THREE.Box3().setFromObject(m))}
   groupOutline.visible=!groupBounds.isEmpty();
  }else if(selected?.kind==='draft'){
   const wanted=new Set(selectedIds);clearDraftOutlines(wanted);
   for(const id of wanted){const m=pieces.get(id);if(!m)continue;let outline=draftOutlines.get(id);
    if(!outline){outline=new THREE.BoxHelper(m,0x317bd0);outline.material.depthTest=false;outline.renderOrder=9;scene.add(outline);draftOutlines.set(id,outline)}
    outline.setFromObject(m);
   }
  }else clearDraftOutlines();
  updateFloorGuide(snapshot,guide?.ids??[],guide?.active);
  const proposed=Array.isArray(ghost)?ghost:ghost?[ghost]:[];
  // A reusable object previews every part, using the same shared shape meshes.
  while(ghosts.length>proposed.length){const m=ghosts.pop();scene.remove(m)}
  for(let i=0;i<proposed.length;i++){
   const p=proposed[i];let m=ghosts[i];
   if(!m||m.userData.ghostShape!==p.shape){if(m)scene.remove(m);m=library.meshFor(p);m.userData.ghostShape=p.shape;m.material=ghostMaterial;m.castShadow=false;m.receiveShadow=false;m.renderOrder=2;scene.add(m);ghosts[i]=m}
   m.visible=true;m.material=p.invalid?invalidGhostMaterial:ghostMaterial;m.position.set(...p.position);m.scale.set(...p.size);m.rotation.order="YXZ";m.rotation.y=p.rotation*Math.PI/2;m.rotation.x=(p.tilt??0)*Math.PI/2;
  }
 }
 // Pointer projected onto a horizontal plane, deliberately ignoring all
 // geometry. Direct slide handles must never jump onto another object's face.
 function planePoint(clientX,clientY,height){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height||!Number.isFinite(height))return null;
  pointer.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,activeCamera);
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-height);
  const point=ray.ray.intersectPlane(plane,new THREE.Vector3());
  return point&&point.toArray().every(Number.isFinite)?point.toArray():null;
 }
 function hitTest(clientX,clientY,exclude){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  pointer.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,activeCamera);
  const excluded=exclude instanceof Set?exclude:new Set(exclude==null?[]:[exclude]);
  const hits=ray.intersectObjects([...pieces.values()].filter(m=>m.visible&&!excluded.has(m.userData.pieceId)),false);
  if(hits.length){
   const h=hits[0],normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
   const local=h.object.worldToLocal(h.point.clone()),surface=surfaceProjection(local.toArray(),h.face.normal.toArray());
   return {id:h.object.userData.pieceId,point:h.point.toArray(),normal:normal.toArray(),surface};
  }
  const p=ray.ray.intersectPlane(ground,new THREE.Vector3());
  if(!p||Math.abs(p.x)>100||Math.abs(p.z)>100)return null;
  return {id:null,point:p.toArray(),normal:[0,1,0]};
 }
 // A small piece can be completely hidden inside a larger one, making
 // direct ray targeting impossible unless the tap happens to cross its
 // silhouette. Include wholly-contained pieces in the enclosing piece's
 // cycling group, but not merely adjacent/touching/partially overlapping ones.
 // Bounds are cached by the same transform key used for rendering.
 function selectionBounds(mesh){
  if(mesh.userData.boundsKey!==mesh.userData.transformKey||!mesh.userData.selectionBounds){
   mesh.userData.selectionBounds=new THREE.Box3().setFromObject(mesh);
   mesh.userData.boundsKey=mesh.userData.transformKey;
  }
  return mesh.userData.selectionBounds;
 }
 function containsSelectionBox(outer,inner){
  const epsilon=.0001;
  return ['x','y','z'].every(k=>inner.min[k]>=outer.min[k]-epsilon&&inner.max[k]<=outer.max[k]+epsilon)
   && ['x','y','z'].some(k=>inner.min[k]>outer.min[k]+epsilon||inner.max[k]<outer.max[k]-epsilon);
 }
 function pickStack(clientX,clientY){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return [];
  pointer.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,activeCamera);
  const ids=[],seen=new Set(),direct=ray.intersectObjects([...pieces.values()],false);
  const directMeshes=[];
  for(const hit of direct){
   const id=hit.object.userData.pieceId;
   if(id&&!seen.has(id)){ids.push(id);seen.add(id);directMeshes.push(hit.object)}
  }
  // Preserve strict nearest-first ordering for actual intersections, then
  // append missed nested objects by camera depth (and ID for tied depth).
  const nested=[],descriptors=new Map(previous?.pieces.map(p=>[p.id,p])??[]);
  for(const outerMesh of directMeshes){
   const outer=selectionBounds(outerMesh);
   for(const [candidateId,mesh] of pieces){
    if(seen.has(candidateId))continue;
    const inner=selectionBounds(mesh);
    if(!containsSelectionBox(outer,inner))continue;
    const outerPiece=descriptors.get(outerMesh.userData.pieceId),innerPiece=descriptors.get(candidateId);
    if(!outerPiece||!innerPiece||!pieceContains({...outerPiece,joinMask:outerMesh.userData.joinMask??0,joinHull:outerMesh.userData.joinHull},{...innerPiece,joinMask:mesh.userData.joinMask??0,joinHull:mesh.userData.joinHull}))continue;
    nested.push({id:candidateId,depth:inner.getCenter(new THREE.Vector3()).dot(ray.ray.direction)});
    seen.add(candidateId);
   }
  }
  nested.sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id));
  for(const child of nested)ids.push(child.id);
  return ids;
 }
 function projectPoint(position){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  const p=new THREE.Vector3(...position).project(activeCamera);
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
  return {x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2};
 }
 // Actual convex primitive vertices give a tight projected rectangle even
 // in isometric/free views, unlike projecting the enclosing world AABB.
 // Close-camera clipping is conservatively treated as filling the canvas.
 function projectBounds(ids){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height||!previous)return null;
  const wanted=new Set(Array.isArray(ids)?ids:[ids]);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,visible=0,nearClipped=false;
  const v=new THREE.Vector3(),cameraPoint=new THREE.Vector3();
  for(const piece of previous.pieces){
   if(!wanted.has(piece.id))continue;
   const mesh=pieces.get(piece.id);if(!mesh)continue;
   for(const point of pieceHull({...piece,joinMask:mesh.userData.joinMask??0,joinHull:mesh.userData.joinHull}).vertices){
    v.set(...point).applyMatrix4(mesh.matrixWorld);
    cameraPoint.copy(v).applyMatrix4(activeCamera.matrixWorldInverse);
    if(cameraPoint.z>=-activeCamera.near){nearClipped=true;continue}
    v.project(activeCamera);
    if(!Number.isFinite(v.x)||!Number.isFinite(v.y))continue;
    const x=rect.left+(v.x+1)*rect.width/2,y=rect.top+(1-v.y)*rect.height/2;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);visible++;
   }
  }
  if(!visible)return null;
  if(nearClipped){left=Math.min(left,rect.left);top=Math.min(top,rect.top);right=Math.max(right,rect.right);bottom=Math.max(bottom,rect.bottom)}
  return {left,top,right,bottom,width:right-left,height:bottom-top};
 }
 // Screen-space handles come from the same local axes as the model resize
 // command. CSS/client coordinates remain correct for DPR, scrolling and
 // canvas offsets. Near end-on axes gracefully fall back to a screen direction.
 function projectHandles(piece){
  const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return [];
  const center=new THREE.Vector3(...piece.position);
  const project=v=>{
   const p=v.clone().project(activeCamera);
   return {x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2};
  };
  const origin=project(center);
  if(!Number.isFinite(origin.x)||!Number.isFinite(origin.y))return [];
  const fallback=[{x:1,y:0},{x:0,y:-1},{x:-1,y:0}];
  return localAxes(piece).map((axis,axisIndex)=>{
   const worldAxis=new THREE.Vector3(...axis);
   const faceWorld=center.clone().addScaledVector(worldAxis,piece.size[axisIndex]/2);
   const face=project(faceWorld),next=project(faceWorld.clone().add(worldAxis));
   const dx=next.x-face.x,dy=next.y-face.y,len=Math.hypot(dx,dy);
   const usable=Number.isFinite(len)&&len>=3;
   return {axis:axisIndex,origin,face,
    direction:usable?{x:dx/len,y:dy/len}:fallback[axisIndex],
    pixelsPerUnit:usable?Math.max(12,len):24};
  });
 }
 let oldWidth=0,oldHeight=0;
 let visibleSnapshot=null,lastHidden=null;
 function applyCutaway(snapshot,hidden){
  if(visibleSnapshot===snapshot&&lastHidden===hidden)return;
  const set=new Set(hidden??[]);let changed=false;
  for(const [id,mesh] of pieces){const on=!set.has(id);if(mesh.visible!==on){mesh.visible=on;changed=true}}
  if(changed)renderer.shadowMap.needsUpdate=true;
  visibleSnapshot=snapshot;lastHidden=hidden;
 }
 let lastSelected=null,lastGhost=null,lastGuide=null,lastSubsetKey=null,viewportCache=null;
 function draw(state,snapshot,selected=null,ghost=null,guide=null,preparedJoins=null,hidden=null,pickup=null){
  const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
  if(w!==oldWidth||h!==oldHeight){renderer.setSize(w,h,false);oldWidth=w;oldHeight=h}
  const f=cameraFrame(state,w/h);let camera,ids=null,subsetChanged=false;
  const cacheWanted=cacheOverview&&streamView&&snapshot?.pieces.length>=700&&state.zoom<=.48&&!hidden?.length&&!pickup?.ids?.length&&f.projection==='orthographic'&&overviewSharpEnough(canvas.width,f,renderer.capabilities.maxTextureSize);
  overviewActive=!!cacheWanted;
  if(streamView&&snapshot){
   const forced=pickup?.ids??null;
   if(cacheWanted)ids=snapshot.pieces.map(p=>p.id);
   else if(viewportCache?.snapshot===snapshot&&viewportCache.state===state&&viewportCache.aspect===f.aspect&&viewportCache.hidden===hidden&&viewportCache.forced===forced)ids=viewportCache.ids;
   else{
    ids=visibleToyIds(snapshot,state,f,{hidden,force:forced??[]});
    viewportCache={snapshot,state,aspect:f.aspect,hidden,forced,ids};
   }
   const key=ids.join('|');subsetChanged=key!==lastSubsetKey;lastSubsetKey=key;
  }
  if((previous!==snapshot||subsetChanged)&&previewKey)previewTranslation();
  if(snapshot&&(!stableInputs||previous!==snapshot||subsetChanged||lastSelected!==selected||lastGhost!==ghost||lastGuide!==guide)){
   sync(snapshot,selected,ghost,guide,preparedJoins,ids,subsetChanged);if(stableInputs)scene.updateMatrixWorld(true);
   if(subsetChanged)visibleSnapshot=null;
  }
  lastSelected=selected;lastGhost=ghost;lastGuide=guide;
  if(snapshot)applyCutaway(snapshot,hidden);
  if(streamView)previewTranslation(pickup?.ids??[],pickup?.delta??[0,0,0]);
  if(f.projection==='perspective'){camera=perspective;camera.aspect=f.aspect;camera.fov=f.fov}
  else{camera=orthographic;camera.top=f.verticalSpan/2;camera.bottom=-camera.top;camera.right=camera.top*f.aspect;camera.left=-camera.right;camera.far=Math.max(190,f.distance+f.verticalSpan*2+50)}
  camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);activeCamera=camera;
  if(cacheWanted){
   overview??=createOverviewCache(renderer,{partial:partialOverview});
   if(overviewDirty||!overview.matches(state,snapshot)){
    const t=performance.now(),joins=preparedJoins??deriveJoinState(snapshot),byId=new Map(snapshot.pieces.map(p=>[p.id,p]));
    const records=snapshot.pieces.map(p=>({position:p.position,half:halfExtents(p),
     signature:pieces.get(p.id)?.userData.visualKey??pieceVisualKey(p,joins,byId)}));
    const baked=overview.capture(scene,state,snapshot,records,overviewDirty);
    lastBakeDispatchMs=performance.now()-t;lastBakeTiles=baked.tiles;lastBakeCalls=baked.calls;if(baked.tiles)overviewBakes++;overviewDirty=false
   }
   overview.render(state,f);
  }else renderer.render(scene,camera);
 }
 return Object.freeze({draw,previewTranslation,viewportStats:()=>({total:previous?.pieces.length??0,realized:pieces.size,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,cachedOverview:overviewActive,overviewBakes,lastBakeDispatchMs,lastBakeTiles,lastBakeCalls,meshReconcile:lastMeshReconcile}),hitTest,planePoint,pickStack,projectHandles,projectPoint,projectBounds,dispose(){overview?.dispose();clearDraftOutlines();groupOutline.geometry.dispose();groupOutline.material.dispose();painter.dispose();library.dispose();ghostMaterial.dispose();invalidGhostMaterial.dispose();selectionBox.geometry.dispose();selectionBox.material.dispose();floorGuide.geometry.dispose();floorGuide.material.dispose();renderer.dispose()}});
}

export {createGrowthView} from './growth-view.js?v=0.17.33';
export {createDirectView} from './direct-view.js?v=0.17.33';

export {createDirectAtlas,atlasAmount} from './direct-atlas.js?v=0.17.33';

export {createGraphLabView} from './direct-graph-view.js?v=0.17.33';

export async function createRaceLabView(...args){const lab=await import('./race-lab-view.js?v=0.17.33');return lab.createRaceLabView(...args)}

export async function createApartmentLabView(...args){const lab=await import('./apartment-lab-view.js?v=0.17.33');return lab.createApartmentLabView(...args)}

export async function createGardenArtView(...args){const lab=await import('./garden-art-view.js?v=0.17.33');return lab.createGardenArtView(...args)}

export async function createGreenhouseLabView(...args){const lab=await import('./greenhouse-lab-view.js?v=0.17.33');return lab.createGreenhouseLabView(...args)}

export async function createGeometryHierarchyView(...args){const lab=await import('./geometry-hierarchy-view.js?v=0.17.33');return lab.createGeometryHierarchyView(...args)}

export async function createSadieAnimationView(...args){const lab=await import('./sadie-animation-view.js?v=0.17.33');return lab.createSadieAnimationView(...args)}

export async function createObjectCoverView(...args){const lab=await import('./object-cover-view.js?v=0.17.33');return lab.createObjectCoverView(...args)}
