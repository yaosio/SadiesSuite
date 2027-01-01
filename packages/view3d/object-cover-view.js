// Experimental independent object LOD renderer. Every placed object has
// a persistent coarse mesh, not a fragment rescued from a merged district.
// Exact/medium sources shared by asset and replaced atomically per object.
import * as T from '../../vendor/three.module.min.js';
import {createObjectCoverMask} from './object-cover-mask.js?v=0.17.19';
import {compactGeometry} from './hierarchy-compact.js?v=0.17.19';
import {translatedBoundsClass,translatedBoundsVisible} from './geometry-hierarchy-cut.js?v=0.17.19';
const PAGE_LIMIT=6,PACKED_LIMIT=1024*1024,SOURCE_LIMIT=4*1024*1024+768*1024;
const gz=async buf=>new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const get=async(url,signal)=>{const r=await fetch(url,{signal});if(!r.ok)throw Error('object cover unavailable');return r.arrayBuffer()};
const bytes=g=>Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.index.array.byteLength;
function material(bounds,depth=false){
 const mat=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 const lo={value:new T.Vector3(...bounds.slice(0,3))},span={value:new T.Vector3(...bounds.slice(0,3).map((x,i)=>bounds[i+3]-x))};
 mat.onBeforeCompile=shader=>{shader.uniforms.ocLo=lo;shader.uniforms.ocSpan=span;shader.vertexShader='uniform vec3 ocLo;\nuniform vec3 ocSpan;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=ocLo+transformed*ocSpan;')};
 mat.customProgramCacheKey=()=>depth?'object-cover-depth':'object-cover-color';return mat
}
const boxFor=(bounds,m)=>{const box=new T.Box3(new T.Vector3(...bounds.slice(0,3)),new T.Vector3(...bounds.slice(3))).applyMatrix4(m);return [...box.min.toArray(),...box.max.toArray()]};
export async function createObjectCoverView(canvas,{manifestURL,sceneKey,onReady=()=>{},onStats=()=>{},farProxy=true,objectMask=false}={}){
 const url=new URL('../../content/object-cover-study/'+sceneKey+'/manifest.json?revision=1',import.meta.url),[meta,hierarchy]=await Promise.all([get(url).then(b=>JSON.parse(new TextDecoder().decode(b))),get(manifestURL).then(b=>JSON.parse(new TextDecoder().decode(b)))]);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(),frustum=new T.Frustum(),clip=new T.Matrix4();scene.background=new T.Color('#e4e9d9');scene.add(new T.HemisphereLight(0xfff9e9,0x8eaa91,1.85));
 const light=new T.DirectionalLight(0xfff0cf,2.2);light.position.set(20,40,16);light.castShadow=true;scene.add(light);light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.02;
 const ground=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:'#b6caa0',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.025;ground.receiveShadow=true;scene.add(ground);
 const known=new Map(),batches=new Map(),jobs=new Map(),packed=new Map(),levels=new Uint8Array(meta.assets.length),pose=meta.placements.map(p=>{const matrix=new T.Matrix4().makeRotationY(p.yaw);matrix.setPosition(...p.at);return {...p,matrix,bounds:boxFor(meta.assets[p.asset].bounds,matrix)}}),priority=[];
 const rootId=farProxy?hierarchy.root:(hierarchy.detailRoot??hierarchy.root),shadowId=hierarchy.detailRoot??hierarchy.root,root=hierarchy.nodes[rootId];
 let lastStats={},loaded=0,streamedBytes=0,packedBytes=0,generation=0,active=0,desired=new Map(),cancelled=0,peakPending=0,error=null,lastW=0,lastH=0,lastRatio=renderer.getPixelRatio(),shadowBatch=null,shadowKey='',farActive=false,shadowBytes=0,shadowRefreshes=0,pendingCacheTimer=null;
 const key=(id,lod)=>id+':'+lod;
 function data(d,b){const geo=compactGeometry(d,b),mat=material(d.bounds);return {geo,mat,d,bytes:bytes(geo),used:generation}}
 const [coverPacked,rootPacked]=await Promise.all([get(new URL(meta.packs[0].file+'?source='+meta.sourceHash,url)),get(new URL(hierarchy.packs[0].file,manifestURL))]);streamedBytes=coverPacked.byteLength+rootPacked.byteLength;
 const [coverBuffer,rootBuffer]=await Promise.all([gz(coverPacked),gzipMagic(rootPacked)?gz(rootPacked):rootPacked]);
 function gzipMagic(b){const v=new Uint8Array(b);return v[0]===31&&v[1]===139}
 for(const [id,a] of meta.assets.entries())known.set(key(id,0),data(a.lod[0],coverBuffer));
 const rootData=data({...root.geometry,bounds:root.bounds,triangles:root.triangles},rootBuffer),shadowNode=hierarchy.nodes[shadowId],shadowData=rootId===shadowId?rootData:data({...shadowNode.geometry,bounds:shadowNode.bounds,triangles:shadowNode.triangles},rootBuffer);shadowData.depth=material(shadowNode.bounds,true);
 const maskCover=objectMask?createObjectCoverMask(scene,meta,pose,id=>known.get(key(id,0))):null;
 if(maskCover)for(const [k,d] of known)if(k.endsWith(':0')){d.geo.dispose();d.mat.dispose();d.geo=null;d.mat=null;d.bytes=0}
 const fixedBytes=[...known.values()].reduce((s,d)=>s+d.bytes,0)+rootData.bytes+(shadowData===rootData?0:shadowData.bytes)+(maskCover?.geometryBytes??0);
 const [stepX,stepZ]=meta.spacing,mat=new T.Matrix4();
 function removeBatch(k){const b=batches.get(k);if(b){scene.remove(b.mesh);b.mesh.dispose();batches.delete(k)}}
 function drop(k){const d=known.get(k);removeBatch(k);d.geo.dispose();d.mat.dispose();known.delete(k)}
 function sync(groups,side){
  for(const [k,b] of batches)if(!groups.has(k)){scene.remove(b.mesh);b.active=false}
  let triangles=0,instances=0,instanceUploadBytes=0,instanceUploadRanges=0,instanceNewBatches=0,instanceReactivatedBatches=0;
  for(const [k,g] of groups){let b=batches.get(k);const n=g.items.length;
   if(!b||b.cap<n||b.cap>n*4){removeBatch(k);const cap=n<4?n:2**Math.ceil(Math.log2(n)),mesh=new T.InstancedMesh(g.data.geo,g.data.mat,cap);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);b={mesh,cap,sig:'',active:false};batches.set(k,b);instanceNewBatches++}
   if(!b.active){scene.add(b.mesh);b.active=true;instanceReactivatedBatches++}
   const sig=side+'|'+g.items.map(x=>x.id).join(',');if(sig!==b.sig){for(let i=0;i<n;i++){const q=g.items[i];if(q.p){mat.copy(q.p.matrix);mat.elements[12]+=q.x;mat.elements[14]+=q.z}else mat.makeTranslation(q.x,0,q.z);b.mesh.setMatrixAt(i,mat)}b.mesh.count=n;b.mesh.instanceMatrix.needsUpdate=true;b.sig=sig;instanceUploadBytes+=b.mesh.instanceMatrix.array.byteLength;instanceUploadRanges++}
   triangles+=g.data.d.triangles*n;instances+=n
  }return {triangles,batches:groups.size,instances,instanceUploadBytes,instanceUploadRanges,instanceNewBatches,instanceReactivatedBatches}
 }
 function refreshShadow(side,shadows){
  const k=side+'|'+shadows;if(k===shadowKey)return;shadowKey=k;
  if(shadowBatch){scene.remove(shadowBatch);shadowBatch.geometry.dispose();shadowBatch.dispose();shadowBatch=null}
  if(!shadows){shadowBytes=0;return}
  const span=Math.max(12,side*Math.max(stepX,stepZ)*.8),ld=Math.max(1,span/40);light.position.set(20*ld,40*ld,16*ld);Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:170*ld});light.shadow.camera.updateProjectionMatrix();
  // Same immutable hierarchy shadow proxy as the original lab, not
  // a second optical representation of the objects themselves.
  const g=shadowData.geo.clone(),mesh=new T.InstancedMesh(g,shadowData.mat,side*side);mesh.customDepthMaterial=shadowData.depth;mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;let i=0;for(let z=0;z<side;z++)for(let x=0;x<side;x++)mesh.setMatrixAt(i++,mat.makeTranslation((x-(side-1)/2)*stepX,0,(z-(side-1)/2)*stepZ));g.setDrawRange(0,0);mesh.onBeforeShadow=()=>g.setDrawRange(0,g.index.count);mesh.onAfterShadow=()=>g.setDrawRange(0,0);scene.add(mesh);shadowBatch=mesh;shadowBytes=bytes(g)+mesh.instanceMatrix.array.byteLength;renderer.shadowMap.needsUpdate=true;shadowRefreshes++;
 }
 function schedule(){
  while(active<PAGE_LIMIT){let job;for(const page of priority){const j=jobs.get(page);if(j&&!j.started){job=j;break}}if(!job)break;
   job.started=true;active++;const id=job.page,own=()=>jobs.get(id)===job&&!job.abort.signal.aborted;
   void(async()=>{try{
    let compressed=packed.get(id);if(compressed){packed.delete(id);packed.set(id,compressed)}else{compressed=await get(new URL(meta.packs[id].file+'?source='+meta.sourceHash,url),job.abort.signal);if(!own())return;streamedBytes+=compressed.byteLength;if(compressed.byteLength<=PACKED_LIMIT){packed.set(id,compressed);packedBytes+=compressed.byteLength;while(packedBytes>PACKED_LIMIT){const [k,b]=packed.entries().next().value;packed.delete(k);packedBytes-=b.byteLength}}}
    const raw=await gz(compressed);if(!own())return;if(raw.byteLength!==meta.packs[id].bytes)throw Error('object page bytes differ');
    // Decode only currently wanted records. Coarse geometry is never
    // evicted or overwritten, and the packet buffer can be released.
    for(const [k,d] of desired)if(d.pack===id&&!known.has(k))known.set(k,data(d,raw));
    loaded++;jobs.delete(id);onReady()
   }catch(e){if(own()){jobs.delete(id);error=e.message;onReady()}}finally{active--;schedule();if(lastStats.activeFetches!==undefined&&lastStats.activeFetches!==active){lastStats={...lastStats,activeFetches:active};onStats(lastStats)}}})();
  }
 }
 function reconcile(next){
  desired=next;const pages=new Set([...desired].filter(([k])=>!known.has(k)).map(([,d])=>d.pack));
  for(const [id,j] of jobs)if(!pages.has(id)){jobs.delete(id);j.abort.abort();cancelled++}
  priority.splice(0,priority.length,...pages);for(const page of pages)if(!jobs.has(page))jobs.set(page,{page,abort:new AbortController(),started:false});peakPending=Math.max(peakPending,jobs.size);schedule();
 }
 function draw({yaw=.65,pitch=.64,span=100,side=meta.side,mode='adaptive',shadows=true,tolerance=2.5,pixelRatioCap=1.35}={}){
  const start=performance.now();generation++;const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(1,h),vertical=span/Math.min(1,aspect),px=h/vertical,ratio=Math.min(devicePixelRatio||1,pixelRatioCap);
  if(Math.abs(lastRatio-ratio)>1e-5){renderer.setPixelRatio(ratio);lastRatio=ratio}if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}
  camera.top=vertical/2;camera.bottom=-camera.top;camera.left=-camera.top*aspect;camera.right=camera.top*aspect;camera.near=.2;camera.far=600;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*180,meta.focusY+Math.sin(pitch)*180,Math.cos(yaw)*Math.cos(pitch)*180);camera.lookAt(0,meta.focusY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip);
  const planes=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]),visible=[],groups=new Map(),byAsset=new Map(),wanted=new Map(),inUse=new Set(),counts=[0,0,0];let objectTests=0;
  farActive=mode!=='full'&&farProxy&&px<=(farActive?4.1:3.6)*tolerance/2.5;
  const add=(k,data,item)=>{let g=groups.get(k);if(!g)groups.set(k,g={data,items:[]});g.items.push(item);inUse.add(k)};
  for(let z=0;z<side;z++)for(let x=0;x<side;x++){const a=(x-(side-1)/2)*stepX,c=(z-(side-1)/2)*stepZ,cls=translatedBoundsClass(root.bounds,a,0,c,planes),owner=z*side+x;if(!cls)continue;visible.push(owner);
   if(farActive){add('root',rootData,{x:a,z:c,id:owner});continue}
   for(const [id,p] of pose.entries()){if(cls!==2){objectTests++;if(!translatedBoundsVisible(p.bounds,a,0,c,planes))continue}let list=byAsset.get(p.asset);if(!list)byAsset.set(p.asset,list=[]);list.push({p,x:a,z:c,id:owner*pose.length+id})}
  }
  // Desired level depends only on this asset's projected geometric
  // error, with hysteresis; newly visible unrelated owners cannot flip it.
  const needs=[...byAsset].map(([id,items])=>{
   const a=meta.assets[id],previous=levels[id];let level=0;while(level<2&&(mode==='full'||a.lod[level].error*px>tolerance*(previous>level?.85:1.15)))level++;
   levels[id]=level;return {id,items,level,priority:a.diam*px*Math.sqrt(items.length)}
  }).sort((a,b)=>b.priority-a.priority||a.id-b.id);
  let requested=fixedBytes;
  for(const v of needs){const a=meta.assets[v.id];let level=v.level;
   if(mode!=='full')while(level>0&&requested+a.lod[level].bytes>SOURCE_LIMIT)level--;
   if(level>0){const d=a.lod[level];requested+=d.bytes;wanted.set(key(v.id,level),d)}
   // Keep a finer resident object while its medium representation
   // streams on zoom-out. Never remove its existing visible silhouette.
   let shown=level;if(!known.has(key(v.id,shown))){if(shown===1&&known.has(key(v.id,2))&&requested+a.lod[2].bytes<=SOURCE_LIMIT){shown=2;requested+=a.lod[2].bytes}else{while(shown>0&&!known.has(key(v.id,shown)))shown--}}
   const k=key(v.id,shown),d=known.get(k);d.used=generation;counts[shown]+=v.items.length;for(const item of v.items)add(k,d,item)
  }
  // No stale packet work is allowed to replace a newly selected level.
  reconcile(wanted);
  let retained=fixedBytes;for(const [k,d] of known)if(!k.endsWith(':0'))retained+=d.bytes;
  const expired=[...known].filter(([k])=>!k.endsWith(':0')&&!inUse.has(k)&&!wanted.has(k)).sort((a,b)=>a[1].used-b[1].used);let inactive=expired.reduce((s,[,d])=>s+d.bytes,0);for(const [k,d] of expired)if(farActive||retained>SOURCE_LIMIT||inactive>768*1024){drop(k);retained-=d.bytes;inactive-=d.bytes}
  if(farActive&&packedBytes&&!pendingCacheTimer){pendingCacheTimer=setTimeout(()=>{pendingCacheTimer=null;packed.clear();packedBytes=0;lastStats={...lastStats,packedCacheBytes:0,residentBytes:lastStats.decodedBytes+lastStats.instanceBytes};onStats(lastStats)},1500)}else if(!farActive&&pendingCacheTimer){clearTimeout(pendingCacheTimer);pendingCacheTimer=null}
  const masked=maskCover?.sync(groups,side),result=sync(maskCover?new Map([...groups].filter(([k])=>!k.endsWith(':0'))):groups,side);if(masked){result.triangles+=masked.logical;result.instances+=masked.instances;result.batches+=masked.draws;result.instanceUploadBytes+=masked.uploadBytes;result.instanceUploadRanges+=masked.uploadRanges;result.instanceNewBatches+=masked.newBatches;result.instanceReactivatedBatches+=masked.reactivated}const selection=performance.now()-start;renderer.shadowMap.enabled=shadows;light.castShadow=shadows;refreshShadow(side,shadows);const submit=performance.now();renderer.render(scene,camera);if(shadowBatch)shadowBatch.visible=false;const end=performance.now();
  const instanceBytes=[...batches.values()].reduce((s,b)=>s+b.mesh.instanceMatrix.array.byteLength,0)+shadowBytes+(masked?.instanceBytes??0),frontier=farActive?[{id:'root',kind:'proxy'}]:[...groups.keys()].map(k=>({id:k,kind:k.endsWith(':2')?'full':'proxy',depth:Number(k.split(':')[1])})),pending=jobs.size;
  lastStats={...result,generation,objectCover:true,fineRepresentation:'per-object',farProxyAvailable:farProxy,farProxyEnabled:farProxy,rootTests:side*side,activeGeometryBytes:fixedBytes+[...inUse].filter(k=>k!=='root'&&!k.endsWith(':0')).reduce((s,k)=>s+known.get(k).bytes,0),objectMask:!!maskCover,maskDraws:masked?.draws??0,maskSubmitted:masked?.submitted??0,maskLogical:masked?.logical??0,maskGeometryBytes:masked?.geometryBytes??0,maskShards:masked?.shards??0,farProxyActive:farActive,span,mode,visible:visible.length,objects:side*side,objectsPerPlacement:meta.placements.length,assetTypes:meta.assets.length,counts,objectTests,visibleObjects:[...byAsset.values()].reduce((s,l)=>s+l.length,0),frontier,sourceTriangles:hierarchy.sourceTriangles,fullEquivalent:visible.length*hierarchy.sourceTriangles,rawBytes:0,decodedBytes:retained,residentBytes:retained+instanceBytes+packedBytes,instanceBytes,packedCacheBytes:packedBytes,warmBytes:inactive,completeCutBudget:SOURCE_LIMIT,completeCut:false,fineLoaded:[...known.keys()].filter(k=>k.endsWith(':2')).length,fineTotal:meta.assets.length,masterLoaded:counts[2]>0,codecActive:false,codecPacks:loaded,loaded,streamedBytes,pending,visiblePending:pending,activeFetches:active,cancelledPacks:cancelled,peakPending,loadError:error,selectionMs:selection,submitMs:end-submit,cpuMs:end-start,totalDrawMs:end-start,calls:renderer.info.render.calls,submittedTriangles:renderer.info.render.triangles,settled:pending===0,gpuSupported:false,gpuResults:[],shadowRefreshes,shadowMs:0};
  lastStats.statsMs=performance.now()-end;lastStats.totalDrawMs=performance.now()-start;return lastStats
 }
 return {draw,stats:()=>lastStats,gpuPoll:()=>[]}
}
