import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame,DIRECT_REVEAL,directRevealProgress} from '../camera/index.js?v=0.15.6';
import {buildDirectAssetDetails,buildDirectPreviewDetails,directAssetKey,directPlacement,directLocal,directRoofCellAt,directTop,directLevels,bendOf,arcInverse,flexAffects,directCellYaw,DIRECT_LIMITS,deriveJoinState,joinGeometry} from '../model/index.js?v=0.15.6';
import {bendGeometry,updateBentGeometry,boundsFromBox,prepareBendSection} from './direct-warp.js?v=0.15.6';
import {createPieceLibrary,configureContinuousMaterial} from './pieces.js?v=0.15.6';
import {createSurfacePainter} from './surface-paint.js?v=0.10.4';
import {createOverviewCache,overviewSharpEnough,overviewCovers} from './overview-cache.js?v=0.10.4';

// A mutable brush needs chunk-local replacement, not a complete town
// rebuild for every added room. Settled objects use pooled geometry and
// chunk-local instancing. Just the changed object lives in an animated
// rigid assembly until its brief spring settles.
export function createDirectView(canvas,{invalidate=()=>{},pixelRatioCap=1,animations=true,cacheOverview=true,coarseLive=true}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,pixelRatioCap));renderer.setClearColor(0xbfcfbb);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 let overview=null,overviewSpan=0,overviewDirty=true,overviewActive=false,coarseActive=false,renderSkipped=false,overviewBakes=0,shadowUpdates=0,lastBakeCalls=0,lastBakeMs=0,lastCoarseBuildMs=0,lastCaptureBuildMs=0,captureGroups=0,captureBucket="",shadowDirty=true,wideShadow=false,geometryDirty=false;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-8,8,8,-8,.1,220),library=createPieceLibrary({onMaterialReady:()=>{overviewDirty=true;invalidate()}}),painter=createSurfacePainter();
 const groundMaterial=library.meshFor({shape:'slab',size:[1,1,1],position:[0,0,0],color:'sage',material:'grass',tint:'#a7c48c'}).material.clone();groundMaterial.bumpScale=.004;configureContinuousMaterial(groundMaterial);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.015;ground.receiveShadow=true;scene.add(ground,new THREE.HemisphereLight(0xffffff,0xa6b7ba,1.9));
 const light=new THREE.DirectionalLight(0xfff0de,2.7);light.position.set(-12,23,12);light.castShadow=true;light.shadow.mapSize.set(pixelRatioCap<=1?512:1024,pixelRatioCap<=1?512:1024);Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.1,far:100});light.shadow.normalBias=.018;scene.add(light,light.target);
 const paving=library.meshFor({shape:'slab',position:[0,0,0],size:[1,1,1],color:'cream',material:'paving',tint:'#d2bd9f'}).material.clone();configureContinuousMaterial(paving,[0,0,0]);
 const edge=new THREE.MeshStandardMaterial({color:'#b49f80',roughness:1}),roadStrip=new THREE.BoxGeometry(1,.028,1),roadCap=new THREE.CylinderGeometry(.5,.5,.028,24);
 const staticRoot=new THREE.Group(),animationRoot=new THREE.Group(),broadRoot=new THREE.Group(),focusRoot=new THREE.Group(),shapeRoot=new THREE.Group();broadRoot.visible=false;scene.add(staticRoot,animationRoot,broadRoot,focusRoot,shapeRoot);
 const interiorCache=new Map();
 const owners=new Map(),chunks=new Map(),dirty=new Set(),broadGroups=new Map(),broadDirty=new Set(),moving=new Map(),templates=new Map(),focuses=new Map(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 let profile={},activeShape=null,warmJob=null,warmDone=null,interiorWorker=null,interiorJob=null,interiorSerial=0,lastInteriorBuildMs=0,lastInteriorWorker=false,previous=null,previousVisual="",previousVisualOwner=null,lastCameraView=null,lastCameraFrame=null,width=0,height=0,lightTarget=[0,0],total=0,changedOwners=0,rebuiltChunks=0,broadRebuilt=0,settled=0,worldRadius=0;
 const chunk=p=>Math.floor(p[0]/16)+':'+Math.floor(p[1]/16);
 const compose=(p,yaw=0,scale=1)=>new THREE.Matrix4().compose(new THREE.Vector3(p[0],0,p[1]),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(scale,scale,scale));
 const entry=(geometry,material,matrix,cast=true,order=0)=>({geometry,material,matrix,cast,order});
 function disposeGroup(g){for(const m of g.children)m.dispose?.();g.clear()}
 function batches(entries){
  const by=new Map(),group=new THREE.Group();
  for(const e of entries){const key=[e.geometry.uuid,e.material.uuid,e.cast,e.order].join(':');const list=by.get(key)??[];list.push(e);by.set(key,list)}
  for(const list of by.values()){
   const e=list[0],m=new THREE.InstancedMesh(e.geometry,e.material,list.length);m.castShadow=e.cast;m.receiveShadow=true;m.renderOrder=e.order;
   for(let i=0;i<list.length;i++)m.setMatrixAt(i,list[i].matrix);
   m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);
  }return group;
 }
 function pathEntries(r,mid){
  const a=[r.a[0]-mid[0],r.a[1]-mid[1]],b=[r.b[0]-mid[0],r.b[1]-mid[1]],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),w=DIRECT_LIMITS.roadHalf*2,rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-dz,dx));
  const strip=(width,y)=>new THREE.Matrix4().compose(new THREE.Vector3(0,y,0),rotation,new THREE.Vector3(len,1,width));
  const cap=(p,width,y)=>new THREE.Matrix4().makeScale(width,1,width).setPosition(p[0],y,p[1]);
  const out=[];for(const [material,width,y] of [[edge,w+.1,.003],[paving,w,.018]]){out.push(entry(roadStrip,material,strip(width,y),false));for(const p of [a,b])out.push(entry(roadCap,material,cap(p,width,y),false))}
  return out;
 }
 const flexKeys=new WeakMap(),flexKey=p=>{if(!p.flexNodes)return '';if(!flexKeys.has(p.flexNodes))flexKeys.set(p.flexNodes,JSON.stringify(p.flexNodes));return flexKeys.get(p.flexNodes)},warpVisual=(p,v)=>p.flexNodes?{...v,flexNodes:p.flexNodes}:v;
 const visualTopo=v=>v?[v.id,v.axis,v.sign,v.end,v.crossMin,v.crossMax,v.openMin,v.openMax,v.xmin,v.xmax,v.zmin,v.zmax,v.xlo,v.xhi,v.zlo,v.zhi,v.flexNodes?.map(n=>n[0]+','+n[1]).join(';')].join(':'):"";
 const visualKey=v=>v?visualTopo(v)+':'+v.residual+':'+(v.flexNodes?JSON.stringify(v.flexNodes):''):"";
 // Cold subdivision is pure derived geometry. While Shape is selected
 // and no fingers are down, prepare just the nearest visible house in
 // short idle slices. Never warm the town, or compete with a gesture.
 function cancelShapeWarmup(){if(warmJob?.handle!==undefined)cancelIdleCallback(warmJob.handle);warmJob=null}
 function warmShape(view,preferred=null){
  if(typeof requestIdleCallback!=='function'||view.zoom<.25){cancelShapeWarmup();return}
  let candidate=preferred&&owners.get(preferred);
  if(!candidate||candidate.path||candidate.record.kind!=='house'||Math.hypot(candidate.center[0]-view.target[0],candidate.center[1]-view.target[1])>10){
   candidate=null;let best=10;for(const o of owners.values()){if(o.path||o.record.kind!=='house')continue;const d=Math.hypot(o.center[0]-view.target[0],o.center[1]-view.target[1]);if(d<best){candidate=o;best=d}}
  }
  if(!candidate||bendOf(candidate.record)||candidate.record.flexNodes||candidate.visual||candidate.animation){cancelShapeWarmup();return}
  const f=focuses.get(candidate.id),key=(candidate.template?.key??directAssetKey(candidate.record))+'|'+(f?'furnished':'shell');
  if(warmDone===key||warmJob?.key===key)return;cancelShapeWarmup();
  const meshes=[...(candidate.template?.sources??[]),...(f?.meshes.map(v=>v.mesh)??[])],tasks=[];
  for(const mesh of meshes){if(mesh.userData.warpSource)continue;mesh.updateMatrix();const matrix=mesh.matrix.clone();tasks.push([mesh.geometry,matrix]);for(const child of mesh.children){child.updateMatrix();tasks.push([child.geometry,new THREE.Matrix4().multiplyMatrices(matrix,child.matrix)])}}
  const job={key,tasks,cursor:0,handle:undefined};warmJob=job;
  const step=deadline=>{if(warmJob!==job)return;job.handle=undefined;const start=performance.now();
   while(job.cursor<tasks.length&&deadline.timeRemaining()>2&&performance.now()-start<5){const [source,matrix]=tasks[job.cursor++];prepareBendSection(source,matrix)}
   if(job.cursor===tasks.length){warmDone=key;warmJob=null}else job.handle=requestIdleCallback(step)
  };job.handle=requestIdleCallback(step);
 }
 // With zero canonical curvature, only the terminal elastic strip
 // actually deforms. Keep all other real pieces in their existing rigid
 // source geometry and instance pose, rather than tessellating a house
 // full of stationary rooms merely because one wall is being pulled.
 function needsWarp(mesh,k,visual){
  if(k)return true;if(!visual)return false;
  const source=mesh.userData.warpSource;mesh.updateMatrix();const geometry=source?.geometry??mesh.geometry,matrix=source?.matrix??mesh.matrix;
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  const box=geometry.boundingBox.clone().applyMatrix4(matrix);if(flexAffects(visual.flexNodes,box.min.x,box.max.x,box.min.z,box.max.z))return true;if(visual.axis===undefined)return false;if(visual.axis===2)return box.max.y>visual.end-2&&box.max.x>visual.xmin-.65&&box.min.x<visual.xmax+.65&&box.max.z>visual.zmin-.65&&box.min.z<visual.zmax+.65;const axis=visual.axis===0?'x':'z',cross=visual.axis===0?'z':'x';
  return !(visual.sign>0?box.max[axis]<=visual.end-2.5:box.min[axis]>=visual.end+2.5)&&
    (visual.openMin||box.max[cross]>visual.crossMin)&&(visual.openMax||box.min[cross]<visual.crossMax)
 }
 function warpMesh(mesh,k,owned,visual=null){
  if(!needsWarp(mesh,k,visual)){mesh.userData.noWarpTopo=visualTopo(visual);return}
  mesh.updateMatrix();const matrix=mesh.matrix.clone(),original=mesh.geometry,geometry=bendGeometry(original,matrix,k,visual);mesh.userData.warpSource={geometry:original,matrix};mesh.geometry=geometry;owned.push(geometry);
  for(const child of mesh.children){child.updateMatrix();const transform=new THREE.Matrix4().multiplyMatrices(matrix,child.matrix),source=child.geometry,g=bendGeometry(source,transform,k,visual);child.userData.warpSource={geometry:source,matrix:transform};child.geometry=g;owned.push(g);child.position.set(0,0,0);child.quaternion.identity();child.scale.setScalar(1);child.updateMatrix()}
  mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);mesh.updateMatrix();mesh.updateMatrixWorld(true);
 }
 function unwarpMesh(mesh,visual){
  const source=mesh.userData.warpSource,inv=source.matrix.clone().invert();
  for(const child of mesh.children){const original=child.userData.warpSource,matrix=new THREE.Matrix4().multiplyMatrices(inv,original.matrix);child.geometry=original.geometry;matrix.decompose(child.position,child.quaternion,child.scale);child.updateMatrix();delete child.userData.warpSource}
  mesh.geometry=source.geometry;source.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.updateMatrix();mesh.updateMatrixWorld(true);delete mesh.userData.warpSource;mesh.userData.noWarpTopo=visualTopo(visual)
 }
 function refreshMesh(mesh,k,visual){
  if(!mesh.userData.warpSource)return !k&&mesh.userData.noWarpTopo===visualTopo(visual);
  for(const m of [mesh,...mesh.children]){const source=m.userData.warpSource;if(!source||!updateBentGeometry(m.geometry,source.geometry,source.matrix,k,visual))return false}return true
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
 function refreshTemplate(t,k,visual){
  if(!t.sources.every(mesh=>refreshMesh(mesh,k,visual)))return false;
  for(const part of t.parts)if(part.mergeSources){
   let positionChanged=false;
   for(const name of ['position','normal']){
    const attr=part.geometry.getAttribute(name),versions=part.mergeVersions[name];let offset=0,changed=false;
    for(let i=0;i<part.mergeSources.length;i++){
     const entry=part.mergeSources[i],src=entry.geometry.getAttribute(name),a=src.array;
     if(versions[i]!==src.version){copyBatchAttribute(attr.array,offset,entry,name);versions[i]=src.version;attr.addUpdateRange(offset,a.length);changed=true}offset+=a.length
    }
    if(changed){if(attr.updateRanges.length>64){attr.clearUpdateRanges();attr.addUpdateRange(0,attr.array.length)}attr.needsUpdate=true;if(name==='position')positionChanged=true}
   }
   if(positionChanged){part.geometry.boundingBox.makeEmpty();for(const e of part.mergeSources)part.geometry.boundingBox.union(batchBounds(e));boundsFromBox(part.geometry)}
  }t.visualKey=visualKey(visual);return true
 }
 function mergeBentParts(parts,owned){
  const by=new Map(),out=[];for(const part of parts){const k=[part.material.uuid,part.cast,part.order].join(':'),list=by.get(k)??[];list.push(part);by.set(k,list)}
  for(const list of by.values()){
   if(list.length===1){out.push(list[0]);continue}
   const g=new THREE.BufferGeometry(),attrs=['position','normal','uv'];
   for(const name of attrs){
    const n=list[0].geometry.getAttribute(name).itemSize,total=list.reduce((sum,p)=>sum+p.geometry.getAttribute(name).array.length,0),array=new Float32Array(total);let offset=0;
    for(const e of list){copyBatchAttribute(array,offset,e,name);offset+=e.geometry.getAttribute(name).array.length}
    g.setAttribute(name,new THREE.BufferAttribute(array,n).setUsage(name==='uv'?THREE.StaticDrawUsage:THREE.DynamicDrawUsage))
   }
   const vertexCount=g.getAttribute('position').count,indexCount=list.reduce((sum,p)=>sum+(p.geometry.index?.count??p.geometry.getAttribute('position').count),0),indices=new (vertexCount>65535?Uint32Array:Uint16Array)(indexCount);let vertexBase=0,indexOffset=0;
   for(const p of list){
    const source=p.geometry.index?.array,n=source?.length??p.geometry.getAttribute('position').count;
    for(let i=0;i<n;i++)indices[indexOffset+i]=(source?source[i]:i)+vertexBase;indexOffset+=n;vertexBase+=p.geometry.getAttribute('position').count
   }
   g.setIndex(new THREE.BufferAttribute(indices,1));
   g.boundingBox=new THREE.Box3();for(const p of list)g.boundingBox.union(batchBounds(p));boundsFromBox(g);owned.push(g);
   out.push({...list[0],geometry:g,matrix:new THREE.Matrix4(),mergeSources:list,mergeVersions:Object.fromEntries(['position','normal'].map(name=>[name,list.map(p=>p.geometry.getAttribute(name).version)]))});
  }return out
 }
 // A changed room count does not invalidate every local piece. Match
 // exact source geometry, finish, transform and paint (never the mutable
 // piece ID). Exclusive active meshes can transfer to the next template.
 const sourceKey=p=>JSON.stringify([p.shape,p.size,p.position,p.rotation,p.tilt,p.color,p.material,p.tint,p.joinMask,p.joinHull?.key??null,p.art]);
 function sourcePool(meshes){const pool=new Map();for(const m of meshes){const key=m.userData.directSourceKey,list=pool.get(key)??[];list.push(m);pool.set(key,list)}return pool}
 function reusableMesh(pool,key,k,visual,owned,transferred){
  const list=pool?.get(key);if(!list?.length)return null;
  const mesh=list.pop(),isWarped=!!mesh.userData.warpSource,wantsWarp=needsWarp(mesh,k,visual);
  if(isWarped){
   if(!wantsWarp)unwarpMesh(mesh,visual);
   else{if(!refreshMesh(mesh,k,visual))return null;
    for(const m of [mesh,...mesh.children]){owned.push(m.geometry);transferred.add(m.geometry)}}
  }else warpMesh(mesh,k,owned,visual);
  return mesh
 }
 function freshMesh(renderPiece,piece,k,visual,owned,key){
  const mesh=library.meshFor(renderPiece);mesh.updateMatrix();mesh.updateMatrixWorld(true);painter.update(mesh,piece.art);warpMesh(mesh,k,owned,visual);mesh.userData.directSourceKey=key;return mesh
 }
 const templateKey=(p,visual)=>directAssetKey(p)+':bend:'+bendOf(p)+':flex:'+flexKey(p)+':elastic:'+visualTopo(visual);
 function acquire(p,visual=null,reuse=null){
  const key=templateKey(p,visual);visual=warpVisual(p,visual);let t=templates.get(key);
  if(!t){const details=buildDirectAssetDetails(p,{exterior:true}),model=details.model,joins=deriveJoinState(model),parts=[],sources=[],warped=[],geometryKeys=new Set(),pool=reuse?.refs===1?sourcePool(reuse.sources):null,transferred=new Set(),retained=new Set(),k=bendOf(p);
   for(const piece of model.pieces){
    const renderPiece=joinGeometry(piece,joins);if(renderPiece.joinHull)geometryKeys.add(renderPiece.joinHull.key);const signature=sourceKey(renderPiece);let mesh=reusableMesh(pool,signature,k,visual,warped,transferred);
    if(mesh)retained.add(mesh);else mesh=freshMesh(renderPiece,piece,k,visual,warped,signature);
    mesh.userData.directPieceOwner=details.owners?.[piece.id];sources.push(mesh);parts.push({...entry(mesh.geometry,mesh.material,mesh.matrix.clone()),warped:!!mesh.userData.warpSource});
    if(mesh.children.length){const overlay=mesh.children[0];parts.push({...entry(overlay.geometry,overlay.material,mesh.matrix.clone(),false,1),warped:!!overlay.userData.warpSource})}}
   if(pool){reuse.sources=reuse.sources.filter(m=>!retained.has(m));reuse.warped=reuse.warped.filter(g=>!transferred.has(g));profile.reusedSources=(profile.reusedSources??0)+retained.size}
   t={key,parts:k||visual?mergeBentParts(parts,warped):parts,sources,warped,geometryKeys,visualKey:visualKey(visual),refs:0};templates.set(key,t);
  }else if(visual&&t.visualKey!==visualKey(visual)){if(!refreshTemplate(t,bendOf(p),visual))throw Error('Elastic template topology changed unexpectedly.')}t.refs++;return t;
 }
 function release(t){if(!t)return;if(--t.refs>0)return;for(const mesh of t.sources)painter.remove(mesh);for(const g of t.warped)g.dispose();templates.delete(t.key);geometryDirty=true}
 function ownerFor(p,visual=null,reuse=null,deferExterior=false){
  const path=p.id[0]==='r';let t,parts,origin,yaw=0,scale=1,center,pivot=[0,0];
  if(path){center=origin=[(p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2];parts=pathEntries(p,center)}
  else{const place=directPlacement(p);t=deferExterior?null:acquire(p,visual,reuse);parts=t?.parts??[];origin=place.origin;center=place.center;yaw=place.yaw;scale=place.scale;pivot=place.localCenter??[0,0]}
  const world=compose(origin,yaw,scale),staticEntries=parts.map(v=>({...v,matrix:new THREE.Matrix4().multiplyMatrices(world,v.matrix)}));
  worldRadius=Math.max(worldRadius,Math.abs(center[0]),Math.abs(center[1]));return {id:p.id,record:p,signature:JSON.stringify(p),visual,visualKey:visualKey(visual),path,center,pivot,origin,yaw,scale,parts,staticEntries,template:t,chunk:chunk(center),animation:null,static:false};
 }
 function ensureExterior(o){
  if(o.path||o.template)return;
  const t=acquire(o.record,o.visual),world=compose(o.origin,o.yaw,o.scale);o.template=t;o.parts=t.parts;o.staticEntries=t.parts.map(v=>({...v,matrix:new THREE.Matrix4().multiplyMatrices(world,v.matrix)}));total+=o.parts.length
 }
 function releaseOwner(o){
  if(!o.path)shadowDirty=true;dropShapeGroup(o);
  if(focuses.has(o.id))closeFocus(focuses.get(o.id),false);
  if(o.animation){animationRoot.remove(o.animation.group);disposeGroup(o.animation.group);moving.delete(o.id);o.animation=null}
  if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  total-=o.parts.length;release(o.template);
 }
 function settle(o){
  ensureExterior(o);if(!o.path)shadowDirty=true;
  if(o.animation){animationRoot.remove(o.animation.group);disposeGroup(o.animation.group);moving.delete(o.id);o.animation=null;settled++}
  let ch=chunks.get(o.chunk);if(!ch){ch={owners:new Set(),group:null};chunks.set(o.chunk,ch)}ch.owners.add(o.id);o.static=true;dirty.add(o.chunk);
 }
 // Keep the grabbed owner out of static chunks for the duration of a
 // Shape gesture. Neighbors' instance buffers remain unchanged. The
 // temporary group uses exactly the same geometry and owner transform.
 function dropShapeGroup(o){if(!o?.shapeGroup)return;shapeRoot.remove(o.shapeGroup);disposeGroup(o.shapeGroup);o.shapeGroup=null}
 function updateShapeGroup(o,deform=false){
  const g=o.shapeGroup;if(!g)return;
  g.position.set(o.origin[0],0,o.origin[1]);g.rotation.y=o.yaw;g.scale.setScalar(o.scale);
  if(deform)for(const m of g.children)m.computeBoundingSphere()
 }
 function attachShapeGroup(o){
  if(!o||o.animation||focuses.has(o.id)||o.shapeGroup)return;
  ensureExterior(o);if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  o.shapeGroup=batches(o.parts);shapeRoot.add(o.shapeGroup);updateShapeGroup(o)
 }
 function changeShapeOwner(id){
  if(activeShape===id)return;
  if(id)cancelInteriorJob();
  const old=owners.get(activeShape);if(old?.shapeGroup){dropShapeGroup(old);settle(old)}
  activeShape=id;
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
  if(o.path||o.animation||!t&&!f||directAssetKey(old)!==directAssetKey(p)||!!oldK!==!!k||visualTopo(oldWarp)!==visualTopo(warp))return false;
  const key=templateKey(p,v),deform=oldK!==k||flexKey(old)!==flexKey(p)||o.visualKey!==visualKey(v);
  if(deform&&t&&(t.refs!==1||(templates.has(key)&&templates.get(key)!==t)))return false;
  if(deform){
   if(t&&!refreshTemplate(t,k,warp))throw Error('Shape template topology changed unexpectedly.');
   if(f&&!f.meshes.every(({mesh})=>refreshMesh(mesh,k,warp)))throw Error('Shape cutaway topology changed unexpectedly.');
   if(t&&key!==t.key){templates.delete(t.key);t.key=key;templates.set(key,t)}
  }
  const place=directPlacement(p),oldChunk=o.chunk;
  Object.assign(o,{record:p,signature:JSON.stringify(p),visual:v,visualKey:visualKey(v),origin:place.origin,center:place.center,pivot:place.localCenter??[0,0],yaw:place.yaw,scale:place.scale,chunk:chunk(place.center)});
  const world=compose(o.origin,o.yaw,o.scale);
  for(let i=0;i<o.parts.length;i++)o.staticEntries[i].matrix.multiplyMatrices(world,o.parts[i].matrix);
  if(o.static){
   if(oldChunk!==o.chunk){chunks.get(oldChunk)?.owners.delete(o.id);dirty.add(oldChunk);let ch=chunks.get(o.chunk);if(!ch){ch={owners:new Set(),group:null};chunks.set(o.chunk,ch)}ch.owners.add(o.id)}
   dirty.add(o.chunk)
  }
  if(f){f.group.position.set(p.anchor[0],0,p.anchor[1]);f.group.rotation.y=p.yaw}
  updateShapeGroup(o,deform);
  shadowDirty=overviewDirty=true;return true
 }
 function reconcile(plan,animateEdits,now,visual=null,shapeOwner=null){
  changedOwners=0;const vk=visualKey(visual);if(previous===plan&&previousVisual===vk)return;
  // Exact immutable collection identity certifies that its owners did
  // not change. Path strokes do not walk the entire house list, garden
  // strokes do not walk the entire road network, and visual-only samples
  // touch just the formerly/currently deformed owner.
  const roadsChanged=previous?.roads!==plan.roads,placesChanged=previous?.places!==plan.places,
   next=new Map([...(roadsChanged?plan.roads:[]),...(placesChanged?plan.places:[])].map(p=>[p.id,p]));
  if(!placesChanged&&previousVisual!==vk)for(const id of new Set([previousVisualOwner,visual?.id]))if(id){const p=plan.places.find(v=>v.id===id);if(p)next.set(id,p)}
  for(const p of [...(roadsChanged?previous?.roads??[]:[]),...(placesChanged?previous?.places??[]:[])])if(!next.has(p.id)){const o=owners.get(p.id);if(o){releaseOwner(o);owners.delete(p.id);changedOwners++}}
  for(const [id,p] of next){
   const old=owners.get(id),v=visual?.id===id?visual:null,same=old&&(old.record===p||old.signature===JSON.stringify(p));
   if(same&&old.visualKey===visualKey(v)){old.record=p;continue}
   if(same&&v&&old.visual&&visualTopo(v)===visualTopo(old.visual)&&old.template?.refs===1&&refreshTemplate(old.template,bendOf(p),warpVisual(p,v))){
    const f=focuses.get(id);if(!f||f.meshes.every(({mesh})=>refreshMesh(mesh,bendOf(p),warpVisual(p,v)))){old.record=p;old.visual=v;old.visualKey=visualKey(v);updateShapeGroup(old,true);if(old.static)dirty.add(old.chunk);changedOwners++;shadowDirty=overviewDirty=true;continue}
   }
   if(old&&(id===shapeOwner||id===visual?.id&&old.visual)&&refreshOwner(old,p,v)){changedOwners++;continue}
   // Acquire new shared paint/template before releasing old resources.
   const priorFocus=focuses.get(id),localShape=!!old&&id===shapeOwner&&!animateEdits,
    keepFocus=!!priorFocus&&!animateEdits&&(localShape||!old?.template),deferExterior=keepFocus&&(priorFocus.alpha>.25||!old?.template),
    o=ownerFor(p,v,localShape&&!deferExterior?old.template:null,deferExterior);
   if(priorFocus)o.focusSeed={alpha:priorFocus.alpha,level:priorFocus.level};
   if(keepFocus)focuses.delete(id);
   if(old)releaseOwner(old);owners.set(id,o);total+=o.parts.length;changedOwners++;if(!o.path)shadowDirty=true;
   if(animations&&animateEdits)animate(o,!!old,now,old);else if(!deferExterior)settle(o);
   if(keepFocus)openFocus(o,now,priorFocus.level,priorFocus);

  }
  worldRadius=0;for(const o of owners.values())worldRadius=Math.max(worldRadius,Math.abs(o.center[0]),Math.abs(o.center[1]));
  previous=plan;previousVisual=vk;previousVisualOwner=visual?.id??null;overviewDirty=true;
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
 const broadKey=k=>{const [x,z]=k.split(':').map(Number);return Math.floor(x/2)+':'+Math.floor(z/2)};
 function invalidateBroad(k){
  const parent=broadKey(k),old=broadGroups.get(parent);if(old){broadRoot.remove(old);disposeGroup(old);broadGroups.delete(parent)}broadDirty.add(parent)
 }
 function flush(){
  rebuiltChunks=dirty.size;
  for(const k of dirty){
   invalidateBroad(k);const ch=chunks.get(k);if(!ch)continue;
   if(ch.group){staticRoot.remove(ch.group);disposeGroup(ch.group)}
   if(!ch.owners.size){chunks.delete(k);continue}
   const entries=[];for(const id of ch.owners){const o=owners.get(id);if(o)entries.push(...o.staticEntries)}
   ch.group=batches(entries);staticRoot.add(ch.group);
  }dirty.clear();if(rebuiltChunks)overviewDirty=true
 }
 // A single exact 32-unit hierarchy serves middle-distance live views
 // AND overview captures. A changed fine chunk invalidates only its own
 // parent group. No second, stale whole-world 64-unit instance cache.
 function clearBroad(){for(const g of broadGroups.values()){broadRoot.remove(g);disposeGroup(g)}broadGroups.clear();broadDirty.clear()}
 function prepareBroad(){
  broadRebuilt=broadDirty.size;if(!broadRebuilt)return;const start=performance.now();
  for(const k of broadDirty){
   const [x,z]=k.split(':').map(Number),entries=[];
   for(let dx=0;dx<2;dx++)for(let dz=0;dz<2;dz++){
    const ch=chunks.get((2*x+dx)+':'+(2*z+dz));if(ch)for(const id of ch.owners){const o=owners.get(id);if(o)entries.push(...o.staticEntries)}
   }
   if(entries.length){const group=batches(entries);broadGroups.set(k,group);broadRoot.add(group)}
  }broadDirty.clear();lastCoarseBuildMs=performance.now()-start
 }
 // The measured cold capture benefits from wider 64-unit buckets,
 // but keeping a second whole-world cache is unnecessary. Build one
 // transient capture group only when the shared hierarchy is cold;
 // dispose immediately. A warm 32-unit hierarchy is reused directly.
 function coldCapture(){
  const start=performance.now(),cells=new Map(),root=new THREE.Group();
  for(const o of owners.values())if(o.static){const k=Math.floor(o.center[0]/64)+':'+Math.floor(o.center[1]/64),list=cells.get(k)??[];list.push(...o.staticEntries);cells.set(k,list)}
  for(const list of cells.values())root.add(batches(list));lastCaptureBuildMs=performance.now()-start;captureBucket='transient64';captureGroups=cells.size;return root
 }
 function releaseCapture(root){scene.remove(root);for(const g of [...root.children]){root.remove(g);disposeGroup(g)}}
 // Continuous interior reveal: replace just the selected static owner
 // with its actual furnished shell at the SAME world transform, and
 // gradually blend the occluding parts. Other chunks remain untouched.
 function focusCandidate(view,plan,hint,level,ownerId=null){
  if(view.zoom<=DIRECT_REVEAL.start)return null;
  const locked=ownerId&&plan.places.find(p=>p.id===ownerId&&p.kind==='house');if(locked)return {p:locked,level:Math.max(0,Math.min(directLevels(locked)-1,level??directLevels(locked)-1)),alpha:directRevealProgress(view.zoom)};
  const point=hint??view.target;
  let best=null,bestCell=null,score=Infinity;
  for(const p of plan.places){
   if(p.kind!=='house')continue;
   const local=directLocal(p,point);for(const cell of p.cells){const d=Math.hypot(local[0]-cell[0]*DIRECT_LIMITS.room,local[1]-cell[1]*DIRECT_LIMITS.room);if(d>2.7)continue;if(d<score){score=d;best=p;bestCell=cell}}
  }
  // If a zoom anchor lies on empty grass, a house actually centered in
  // the camera still deserves the normal interior reveal.
  if(!best&&hint)return focusCandidate(view,plan,null,level);
  return best?{p:best,level:Math.max(0,Math.min(directLevels(best)-1,level??directTop(best,bestCell))),alpha:directRevealProgress(view.zoom)}:null;
 }
 // Only visible inspection asks for a detailed checked interior.
 // Worker results cannot commit or change a town; they are keyed by the
 // exact immutable source recipe and discarded when no longer relevant.
 function cancelInteriorJob(){
  if(!interiorJob)return;if(interiorJob.timer!==undefined)clearTimeout(interiorJob.timer);
  interiorJob=null;interiorWorker?.terminate();interiorWorker=null
 }
 function rememberInterior(key,town){
  interiorCache.delete(key);interiorCache.set(key,town);
  if(interiorCache.size>8)interiorCache.delete(interiorCache.keys().next().value)
 }
 function finishInterior(job,town,ms=0,worker=false){
  if(interiorJob!==job)return;interiorJob=null;lastInteriorBuildMs=ms;lastInteriorWorker=worker;rememberInterior(job.key,town);
  const f=focuses.get(job.owner);if(f?.assetKey===job.key&&f.deferred){f.ready=town;invalidate()}
 }
 function localInterior(job){
  job.timer=setTimeout(()=>{if(interiorJob!==job)return;const start=performance.now();let town;
   try{town=buildDirectAssetDetails(job.house,{furnished:true})}catch{try{town=buildDirectAssetDetails(job.house)}catch{town=buildDirectAssetDetails(job.house,{exterior:true})}}
   finishInterior(job,town,performance.now()-start,false)
  },80)
 }
 function requestInterior(f){
  const key=f.assetKey;if(interiorCache.has(key)){f.ready=interiorCache.get(key);return}
  if(interiorJob?.key===key&&interiorJob.owner===f.o.id)return;
  cancelInteriorJob();const job={id:++interiorSerial,key,owner:f.o.id,house:f.o.record,timer:undefined};interiorJob=job;
  try{
   if(!interiorWorker){
    interiorWorker=new Worker(new URL('./direct-interior-worker.js?v=0.15.6',import.meta.url),{type:'module'});
    interiorWorker.onmessage=({data})=>{const j=interiorJob;if(!j||data.id!==j.id)return;if(data.town)finishInterior(j,data.town,data.ms,true);else localInterior(j)};
    interiorWorker.onerror=event=>{event.preventDefault();const j=interiorJob;interiorWorker?.terminate();interiorWorker=null;if(j)localInterior(j)};
   }
   interiorWorker.postMessage({id:job.id,house:job.house})
  }catch{interiorWorker?.terminate();interiorWorker=null;localInterior(job)}
 }
 function openFocus(o,now,level,reuse=null,ready=null){
  if(o.animation)return null;
  const p=o.record,assetKey=directAssetKey(p);let d,deferred=false;
  if(ready)d=ready;
  else if(reuse?.assetKey===assetKey){d=reuse.details;deferred=reuse.deferred}
  else if(interiorCache.has(assetKey)&&!activeShape&&!o.visual){d=interiorCache.get(assetKey)}
  else if(reuse){d=buildDirectPreviewDetails(p,reuse.details);deferred=true}
  else{d=buildDirectAssetDetails(p,{exterior:true});deferred=true}
  dropShapeGroup(o);if(o.static){chunks.get(o.chunk)?.owners.delete(o.id);dirty.add(o.chunk);o.static=false}
  const joins=d.joins??deriveJoinState(d.model),group=reuse?.group??new THREE.Group(),meshes=[],materials=reuse?.materials??new Map(),warped=[],geometryKeys=new Set(),pool=reuse?sourcePool(reuse.meshes.map(v=>v.mesh)):null,retained=new Set(),transferred=new Set(),usedMaterials=new Set(),k=bendOf(p);
  if(reuse)group.clear();else focusRoot.add(group);group.position.set(p.anchor[0],0,p.anchor[1]);group.rotation.y=p.yaw;
  function clone(material,mask){const key=material.uuid+':'+mask;let v=materials.get(key);if(!v){v={material:material.clone(),base:material.opacity,depth:material.depthWrite,mask};v.material.transparent=true;if(Object.hasOwn(material.userData,'textureOrigin'))configureContinuousMaterial(v.material,material.userData.textureOrigin?.toArray()??null);materials.set(key,v)}usedMaterials.add(key);return v.material}
  for(const piece of d.model.pieces){
   const owner=d.owners[piece.id];if(!owner)continue;
   const renderPiece=joinGeometry(piece,joins);if(renderPiece.joinHull)geometryKeys.add(renderPiece.joinHull.key);
   const signature=sourceKey(renderPiece);let mesh=reusableMesh(pool,signature,k,warpVisual(p,o.visual),warped,transferred);
   if(mesh)retained.add(mesh);else{mesh=freshMesh(renderPiece,piece,k,warpVisual(p,o.visual),warped,signature);for(const m of [mesh,...mesh.children])m.userData.directBaseMaterial=m.material}
   mesh.userData.directPieceOwner=owner;mesh.castShadow=true;mesh.receiveShadow=true;
   const part=owner.part==='roof'||owner.part==='divider-upper'?'roof':owner.face&&owner.part!=='step'?owner.face.axis+':'+owner.face.sign:'solid',newDetail=!!ready&&!retained.has(mesh)&&(owner.part.startsWith('furniture-')||owner.part.startsWith('divider-')),mask=owner.y+'|'+part+'|'+(p.flexNodes?owner.x+','+owner.z:k?owner.x*DIRECT_LIMITS.room:0)+'|'+(newDetail?'fresh':'');
   for(const m of [mesh,...mesh.children])m.material=clone(m.userData.directBaseMaterial,mask);
   group.add(mesh);meshes.push({mesh,mask});
  }
  if(reuse){
   for(const {mesh} of reuse.meshes)if(!retained.has(mesh))painter.remove(mesh);
   for(const g of reuse.warped)if(!transferred.has(g))g.dispose();
   for(const [key,v] of materials)if(!usedMaterials.has(key)){v.material.dispose();materials.delete(key)}
   geometryDirty=true;profile.reusedFocusSources=(profile.reusedFocusSources??0)+retained.size
  }
  const f={o,group,meshes,materials,warped,geometryKeys,assetKey,details:d,deferred,detailStart:ready?now:null,alpha:reuse?.alpha??o.focusSeed?.alpha??0,level:Math.min(directLevels(p)-1,reuse?.level??o.focusSeed?.level??level),last:now};focuses.set(o.id,f);shadowDirty=overviewDirty=true;return f
 }
 function closeFocus(f,restore=true){
  if(interiorJob?.owner===f.o.id)cancelInteriorJob();
  focusRoot.remove(f.group);for(const {mesh} of f.meshes)painter.remove(mesh);
  f.group.clear();for(const g of f.warped)g.dispose();for(const v of f.materials.values())v.material.dispose();focuses.delete(f.o.id);geometryDirty=true;
  if(restore&&owners.get(f.o.id)===f.o){if(activeShape===f.o.id)attachShapeGroup(f.o);else settle(f.o)}shadowDirty=overviewDirty=true;
 }
 function updateFocus(view,plan,hint,level,now,enabled=true,focusOwner=null){
  const desired=enabled?focusCandidate(view,plan,hint,level,focusOwner):null;let needsFrame=false;
  if(desired&&desired.alpha>0.002&&!focuses.has(desired.p.id)){
   const o=owners.get(desired.p.id);if(o)openFocus(o,now,desired.level);
  }
  for(let f of [...focuses.values()]){
   const target=desired?.p.id===f.o.id?desired.alpha:0;
   if(target>0&&f.deferred&&!activeShape&&!f.o.visual){
    if(!f.ready)requestInterior(f);if(f.ready)f=openFocus(f.o,now,f.level,f,f.ready)
   }
   const dt=Math.max(16,Math.min(50,now-f.last));f.last=now;
   const before=f.alpha,beforeLevel=f.level,targetLevel=desired?.p.id===f.o.id?desired.level:f.level;f.alpha+=(target-f.alpha)*Math.min(1,dt/100);f.level+=(targetLevel-f.level)*Math.min(1,dt/100);if(Math.abs(targetLevel-f.level)<.008)f.level=targetLevel;else needsFrame=true;
   if(Math.abs(target-f.alpha)<.008)f.alpha=target;else needsFrame=true;
   if(!target&&f.alpha===0){closeFocus(f);continue}
   const k=bendOf(f.o.record),flex=flexKey(f.o.record),detail=f.detailStart===null?1:Math.min(1,(now-f.detailStart)/200);if(detail<1)needsFrame=true;
   const sameMask=f.renderDetail===detail&&f.renderAlpha===f.alpha&&f.renderLevel===f.level&&f.renderYaw===view.yaw&&f.renderOwnerYaw===f.o.yaw&&f.renderK===k&&f.renderFlex===flex;
   if(sameMask)continue;
   const yaw=view.yaw-f.o.yaw,opacities=new Map();
   const strength=mask=>{
    const [layer,part,turn]=mask.split('|'),y=Number(layer),localYaw=flex?view.yaw-directCellYaw(f.o.record,turn.split(',').map(Number)):yaw-k*Number(turn??0);
    const above=Math.max(0,Math.min(1,y-f.level)),near=Math.max(0,1-Math.abs(y-f.level));
    if(part==='roof')return Math.max(above,near);
    if(part==='solid')return above;
    const [axis,sign]=part.split(':').map(Number),front=sign*(axis===0?Math.sin(localYaw):Math.cos(localYaw))>0;
    return Math.max(above,front?near:0)
   };
   for(const v of f.materials.values()){
    const opacity=(1-f.alpha*strength(v.mask))*(v.mask.endsWith('|fresh')?detail:1);opacities.set(v.mask,opacity);v.material.opacity=v.base*opacity;v.material.depthWrite=v.depth&&opacity>.995;
   }
   for(const {mesh,mask} of f.meshes)if(mask){const opacity=opacities.get(mask)??1-f.alpha*strength(mask);mesh.visible=opacity>.012;mesh.castShadow=opacity>.25}
   if(before!==f.alpha||beforeLevel!==f.level||f.yaw!==view.yaw||f.renderOwnerYaw!==f.o.yaw||f.renderK!==k||f.renderFlex!==flex||f.renderDetail!==detail)shadowDirty=true;f.yaw=view.yaw;Object.assign(f,{renderDetail:detail,renderAlpha:f.alpha,renderLevel:f.level,renderYaw:view.yaw,renderOwnerYaw:f.o.yaw,renderK:k,renderFlex:flex});
  }
  if(needsFrame)invalidate();
 }
 function setupCamera(view){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);if(lastCameraView===view&&width===w&&height===h)return lastCameraFrame;const fr=cameraFrame(view,w/h);
  if(width!==w||height!==h){width=w;height=h;renderer.setSize(w,h,false)}
  camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.far=Math.max(220,fr.distance+fr.verticalSpan*1.4+100);camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();camera.updateMatrixWorld();lastCameraView=view;lastCameraFrame=fr;return fr}
 function draw(view,plan,{animateEdits=false,allowOverview=true,allowCapture=true,focusHint=null,focusLevel=null,allowInterior=true,focusOwner=null,shapeOwner=null,visual=null,skipRender=false}={}){
  const now=performance.now(),wasSkipped=renderSkipped;profile={reusedSources:0,reusedFocusSources:0};broadRebuilt=0;
  renderSkipped=!!skipRender;
  if(renderSkipped){
   if(!wasSkipped){changeShapeOwner(null);for(const f of [...focuses.values()])closeFocus(f);for(const o of [...moving.values()])settle(o)}
   // A changed authored map cannot reuse the old captured texture.
   // Keep a valid unchanged capture for zooming back; otherwise free it.
   if(overview&&previous!==plan){overview.dispose();overview=null;overviewDirty=true}
   changedOwners=rebuiltChunks=0;overviewActive=coarseActive=false;Object.assign(profile,{reconcile:0,focus:0,flush:0});return
  }
  const fr=setupCamera(view);changeShapeOwner(shapeOwner);reconcile(plan,animateEdits&&!wasSkipped,now,visual,shapeOwner);const afterReconcile=performance.now();tick(now);updateFocus(view,plan,focusHint,focusLevel,now,allowInterior,focusOwner);if(activeShape)attachShapeGroup(owners.get(activeShape));const afterFocus=performance.now();flush();const afterFlush=performance.now();Object.assign(profile,{reconcile:afterReconcile-now,focus:afterFocus-afterReconcile,flush:afterFlush-afterFocus});
  if(geometryDirty){const used=new Set();for(const t of templates.values())for(const k of t.geometryKeys)used.add(k);for(const f of focuses.values())for(const k of f.geometryKeys)used.add(k);library.pruneGeometry(used);geometryDirty=false}
  const span=worldRadius>125?2000:width<height?480:320,distant=total>=1000&&view.zoom<=.2&&overviewSharpEnough(canvas.width,fr,renderer.capabilities.maxTextureSize,span)&&overviewCovers(view,fr,span);
  if(distant!==wideShadow||!distant&&Math.hypot(view.target[0]-lightTarget[0],view.target[1]-lightTarget[1])>12){
   wideShadow=distant;lightTarget=distant?[0,0]:[...view.target];const size=distant?Math.max(104,worldRadius*1.5):32,scale=distant?Math.max(6,size/20):1;light.position.set(lightTarget[0]-12*scale,23*scale,lightTarget[1]+12*scale);light.target.position.set(lightTarget[0],0,lightTarget[1]+0);
   Object.assign(light.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:distant?scale*90:100});light.shadow.camera.updateProjectionMatrix();overviewDirty=shadowDirty=true;
  }
  if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false;shadowUpdates++}
  const ready=overview&&overviewSpan===span&&!overviewDirty&&overview.matches(view,plan);
  overviewActive=!!(cacheOverview&&allowOverview&&!moving.size&&!focuses.size&&distant&&(ready||allowCapture));
  if(overviewActive){
   coarseActive=false;
   if(!overview||overviewSpan!==span){overview?.dispose();overview=createOverviewCache(renderer,{partial:false,span});overviewSpan=span;overviewDirty=true}
   if(overviewDirty||!overview.matches(view,plan)){
    let temporary=null;
    if(!broadGroups.size&&broadDirty.size>16){temporary=coldCapture();scene.add(temporary)}
    else{const start=performance.now();prepareBroad();lastCaptureBuildMs=performance.now()-start;captureBucket='shared32';captureGroups=broadGroups.size;broadRoot.visible=true}
    staticRoot.visible=false;
    const bakeStart=performance.now();try{lastBakeCalls=overview.capture(scene,view,plan,[],true).calls;lastBakeMs=performance.now()-bakeStart}
    finally{if(temporary)releaseCapture(temporary);broadRoot.visible=false;staticRoot.visible=true}
    overviewBakes++;overviewDirty=false
   }overview.render(view,fr)
  }else{
   // The shared hierarchy works during path/garden/build animations too:
   // moving and grabbed owners have independent exact render groups.
   coarseActive=!!(coarseLive&&!focuses.size&&total>=600&&Math.min(fr.verticalSpan,fr.verticalSpan*fr.aspect)>=46);
   if(coarseActive){prepareBroad();staticRoot.visible=false;broadRoot.visible=true;try{renderer.render(scene,camera)}finally{broadRoot.visible=false;staticRoot.visible=true}}
   else renderer.render(scene,camera);
  }
 }
 function screenRay(x,y){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.x)/r.width*2-1,1-(y-r.y)/r.height*2),camera)}
 function planePoint(x,y){screenRay(x,y);const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());return hit?[hit.x,hit.z]:null}
 // Broad phase uses the reserved envelope; the actual shared geometry
 // then decides what the player touched (not empty air around a roof).
 const localPicker=new THREE.Raycaster();
 function pickPlaceHit(x,y,plan,includeGarden=false,preferVisible=false){if(renderSkipped)return null;screenRay(x,y);let best=null,nearest=Infinity;
  for(const p of plan.places){if(p.kind!=='house'&&!includeGarden)continue;
   const o=owners.get(p.id);if(!o)continue;
   const transform=compose(p.anchor,p.yaw,p.kind==='garden'?p.scale:1),local=ray.ray.clone().applyMatrix4(transform.clone().invert());
   const t=directPlacement(p),room=DIRECT_LIMITS.room;
   if(p.kind==='house'&&(bendOf(p)||p.flexNodes)&&!local.intersectsBox(new THREE.Box3(new THREE.Vector3(t.localCenter[0]-t.half[0],0,t.localCenter[1]-t.half[1]),new THREE.Vector3(t.localCenter[0]+t.half[0],t.height,t.localCenter[1]+t.half[1]))))continue;
   if(p.kind==='house'&&!bendOf(p)&&!p.flexNodes&&!p.cells.some(([cx,cz])=>local.intersectsBox(new THREE.Box3(new THREE.Vector3(cx*room-1.5,0,cz*room-1.72),new THREE.Vector3(cx*room+1.5,3.6+2*directTop(p,[cx,cz]),cz*room+1.72)))))continue;
   if(p.kind==='garden'&&!local.intersectsBox(new THREE.Box3(new THREE.Vector3(-t.half[0]/p.scale,0,-t.half[1]/p.scale),new THREE.Vector3(t.half[0]/p.scale,t.height/p.scale,t.half[1]/p.scale))))continue;
   const f=(preferVisible||!o.template)&&focuses.get(p.id);let hit,real,localPoint;
   if(f&&(f.alpha>.25||!o.template)){hit=ray.intersectObjects(f.meshes.filter(m=>m.mesh.visible&&m.mesh.material.opacity>.18).map(m=>m.mesh),false)[0];if(!hit)continue;real=hit.point.clone();localPoint=real.clone().applyMatrix4(transform.clone().invert())}
   else{if(!o.template)continue;localPicker.ray.copy(local);hit=localPicker.intersectObjects(o.template.sources,false)[0];if(!hit)continue;localPoint=hit.point;real=hit.point.clone().applyMatrix4(transform)}
   const d=real.distanceTo(ray.ray.origin);if(d>=nearest)continue;
   if(p.kind==='garden'){best={place:p,point:p.anchor};nearest=d;continue}
   const meta=hit.object.userData.directPieceOwner,flat=p.flexNodes?directLocal(p,[real.x,real.z]):arcInverse(bendOf(p),localPoint.x,localPoint.z),cell=meta?.part==='roof'?directRoofCellAt(p,flat,meta.y):meta?[meta.x,meta.z]:p.cells.reduce((a,b)=>Math.hypot(flat[0]-a[0]*room,flat[1]-a[1]*room)<Math.hypot(flat[0]-b[0]*room,flat[1]-b[1]*room)?a:b);
   const level=directTop(p,cell);best={place:p,point:[real.x,real.z],cell,level,face:meta?.face??null,part:meta?.part??null,roof:meta?.part==='roof'&&meta.y===level};nearest=d;
  }return best
 }
 const pickHouseHit=(x,y,p)=>pickPlaceHit(x,y,p);
 const pickShapeHit=(x,y,p)=>pickPlaceHit(x,y,p,false,true);
 const pickHouse=(x,y,p)=>pickHouseHit(x,y,p)?.place??null;
 return Object.freeze({draw,warmShape,cancelShapeWarmup,planePoint,pickHouse,pickHouseHit,pickPlaceHit,pickShapeHit,stats:()=>({profile,interiorReady:[...focuses.values()].some(f=>!f.deferred&&f.alpha>.1),interiorZones:[...focuses.values()].reduce((n,f)=>n+f.details.cells.reduce((a,c)=>a+(c.zones?.length??0),0),0),interiorBusy:!!interiorJob,lastInteriorBuildMs,lastInteriorWorker,focus:[...focuses.values()].sort((a,b)=>b.alpha-a.alpha)[0]?.o.id??'',interiorFade:Math.max(0,...[...focuses.values()].map(f=>f.alpha)),interiorLevel:[...focuses.values()].sort((a,b)=>b.alpha-a.alpha)[0]?.level??0,instances:total,drawCalls:renderSkipped?0:renderer.info.render.calls,triangles:renderSkipped?0:renderer.info.render.triangles,renderSkipped,animations:moving.size,settled,changedOwners,rebuiltChunks,chunks:chunks.size,cachedOverview:overviewActive,overviewBakes,shadowUpdates,lastBakeCalls,lastBakeMs,lastCoarseBuildMs,lastCaptureBuildMs,captureGroups,captureBucket,coarseChunks:broadGroups.size,broadRebuilt,coarseActive,dynamicGeometries:library.stats().dynamicGeometries,templates:templates.size}),dispose(){cancelShapeWarmup();cancelInteriorJob();interiorWorker?.terminate();interiorCache.clear();for(const f of [...focuses.values()])closeFocus(f,false);overview?.dispose();clearBroad();for(const o of owners.values())releaseOwner(o);flush();painter.dispose();library.dispose();ground.geometry.dispose();groundMaterial.dispose();roadStrip.dispose();roadCap.dispose();edge.dispose();paving.dispose();renderer.dispose()}})
}
