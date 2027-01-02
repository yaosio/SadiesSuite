import * as T from '../../vendor/three.module.min.js';
import {compactGeometry,materialFor,compactBatch,setCompactBatch,disposeCompactBatch,compactBatchBytes,encodePosePalette} from './hierarchy-compact.js?v=0.17.32';
import {createOwnerBVH} from './hierarchy-spatial.js?v=0.17.32';
import {decodeHierarchyPack} from './hierarchy-codec.js?v=0.17.32';
import {createDirectGpuProfile} from './direct-gpu-profile.js?v=0.17.32';
import {createMaskBatch} from './hierarchy-mask-batch.js?v=0.17.32';
import {createPortableBatch} from './hierarchy-portable-batch.js?v=0.17.32';
import {createSharedDraw} from './hierarchy-multidraw.js?v=0.17.32';
import {hierarchyCut,residentHierarchyCut,translatedBoundsVisible,translatedBoundsClass} from './geometry-hierarchy-cut.js?v=0.17.32';
const IDENTITY=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const bytes=g=>Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)+(g.index?.array.byteLength??0);
export async function createGeometryHierarchyView(canvas,{manifestURL,onReady=()=>{},compact=true,staticShadows=true,streamVisible=true,exactLeaves=true,multiDraw=false,portable=false,mask=false,codec=false,spatial=false,singleShadow=false,farProxy=true,completeCutPrefetch=true,onStats=()=>{}}){
 const meta=await fetch(manifestURL).then(r=>{if(!r.ok)throw Error('hierarchy manifest unavailable');return r.json()}),nodes=meta.nodes,rootId=farProxy?meta.root:(meta.detailRoot??meta.root),shadowRoot=meta.detailRoot??meta.root;
 // An offscreen target is not a reason to discard a just-decoded neighbor.
 // Keep a bounded warm cut and compressed packet LRU, independently of
 // the active visible geometry budget. Wide views release both again.
 const warmBudget=768*1024,packedBudget=meta.leafExact?1024*1024:96000,firstCacheablePack=meta.leafExact?1:6;let completeCutBudget=4*1024*1024;
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const gpuProfile=createDirectGpuProfile(renderer.getContext());
 const multiDrawSupported=renderer.extensions.has('WEBGL_multi_draw'),multiDrawAvailable=multiDrawSupported&&T.REVISION==='180';const vertexColoredFine=meta.fine.some(d=>d?.vertexColors);let maskOn=compact&&mask&&exactLeaves&&!!meta.leafExact,portableOn=compact&&portable&&!maskOn&&!vertexColoredFine,sharedOn=maskOn||portableOn||compact&&multiDraw&&multiDrawAvailable&&!vertexColoredFine,multiDrawError=multiDraw&&vertexColoredFine&&!maskOn?'vertex-colored fine meshes use exact-leaf fallback':null,portableError=portable&&vertexColoredFine&&!maskOn?'vertex-colored fine meshes use exact-leaf fallback':null,maskError=null;const leafBatch=(maskOn||!sharedOn)&&exactLeaves&&!!meta.leafExact;
 let codecManifest=null,codecDecoder=null,codecError=null,codecDecodeMs=0,codecPacks=0;
 if(codec){try{const url=new URL(manifestURL);url.pathname=url.pathname.replace(/-hierarchy\.json$/,'-codec.json');const [spec,mod]=await Promise.all([fetch(url).then(r=>{if(!r.ok)throw Error('codec variant unavailable');return r.json()}),import('../../vendor/meshopt_decoder.mjs')]);if(spec.sourceHash!==meta.sourceHash||spec.format!=='meshopt-hierarchy-v1')throw Error('codec source mismatch');await mod.MeshoptDecoder.ready;if(!mod.MeshoptDecoder.supported)throw Error('codec unsupported');codecManifest=spec;codecDecoder=mod.MeshoptDecoder}catch(e){codecError=e.message}}
 const singleShadowOn=singleShadow&&compact&&staticShadows;
 const scene=new T.Scene(),camera=new T.OrthographicCamera();scene.background=new T.Color('#e4e9d9');scene.add(new T.HemisphereLight(0xfff9e9,0x8eaa91,1.85));
 const light=new T.DirectionalLight(0xfff0cf,2.2);light.position.set(20,40,16);light.castShadow=true;scene.add(light);light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.02;
 const ground=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:'#b6caa0',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.025;ground.receiveShadow=true;scene.add(ground);
 const palette={poses:{value:null},owners:{value:null}};let ownersSide=0,ownersBytes=0,shadowBatch=null,shadowRefreshes=0,shadowBytes=0,shadowMs=0,packedCacheBytes=0,cacheHits=0,packedCache=new Map(),cacheTimer=0;
 const common=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});const packs=new Map(),promises=new Map(),known=new Map(),batches=new Map();let targetCache=null,scaleCache=null,costExact=false,exactScale=false,farCut=false,committedCut=null,committedPx=0,lastPx=0,zoomDirection=0,partMap=null,prev=null,lastStats={},lastKey='',lastShadowKey='',generation=0,loaded=0,streamedBytes=0,loadError=null,lastW=0,lastH=0,lastRatio=renderer.getPixelRatio();
 let shared=sharedOn?(maskOn?createMaskBatch:portableOn?createPortableBatch:createSharedDraw)(scene,palette,renderer,{castShadow:!staticShadows}):null;
 const failShared=reason=>{if(maskOn)maskError=reason;else if(portableOn)portableError=reason;else multiDrawError=reason;portableOn=false;maskOn=false;shared?.clear(known.values());shared=null;sharedOn=false;for(const d of known.values())delete d.sourceBytes;lastKey='';renderer.debug.onShaderError=null};
 if(shared)renderer.debug.onShaderError=(gl,program,vs,fs)=>{if(gl.getShaderSource(vs)?.includes('hMaskBounds'))maskError='mask shader compilation failed: '+gl.getProgramInfoLog(program);else if(gl.getShaderSource(vs)?.includes('hPage'))portableError='portable shader compilation failed: '+gl.getProgramInfoLog(program);else if(gl.getShaderSource(vs)?.includes('hDraw'))multiDrawError='shared shader compilation failed: '+gl.getProgramInfoLog(program);else console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs))};

 const residentGeometryBytes=records=>{if(!shared){let total=0;for(const d of records)total+=d.sourceBytes??=bytes(d.geo);return total}const buffers=new Set();for(const d of records){for(const a of Object.values(d.geo.attributes))buffers.add(a.array.buffer);if(d.geo.index)buffers.add(d.geo.index.array.buffer)}return [...buffers].reduce((s,b)=>s+b.byteLength,0)};
 let glassRecords=[],ownerTree=null,treeSide=0;
 const [stepX,stepZ]=meta.spacing??[9,10],placementCount=meta.objectsPerPlacement??1;
 const focusY=meta.focusY??1.9;
 const root=nodes[rootId],frustum=new T.Frustum(),clip=new T.Matrix4();
 function packedGeometry(desc,buffer,fine=false){if(compact)return compactGeometry(desc,buffer,{uniformColor:fine});const o=desc.offsets,b=desc.bounds,n=desc.vertices*3,q=new Uint16Array(buffer,o[0],n),p=new Float32Array(n);for(let i=0;i<n;i++){const k=i%3;p[i]=b[k]+q[i]/65535*(b[k+3]-b[k])}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(new Int8Array(new Int8Array(buffer,o[1],n)),3,true));geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(new Uint8Array(buffer,o[2],n)),3,true));geo.setIndex(new T.BufferAttribute(desc.index32?new Uint32Array(new Uint32Array(buffer,o[3],desc.indices)):new Uint16Array(new Uint16Array(buffer,o[3],desc.indices)),1));geo.computeBoundingSphere();return geo}
 // A rapid pinch can supersede dozens of leaf requests. Queue a bounded
 // number of active fetch/decode jobs, and cancel work that no longer
 // contributes to the current visible cut. Late completions cannot
 // publish stale records or disable the codec after cancellation.
 const fetchLimit=6;let activeFetches=0,requestPriority=[],cancelledPacks=0,peakPending=0;
 function requestPack(id){
  if(packs.has(id))return Promise.resolve();
  if(promises.has(id))return promises.get(id).promise;
  const controller=new AbortController();let finish;const promise=new Promise(r=>finish=r),job={id,controller,promise,finish,started:false};
  promises.set(id,job);peakPending=Math.max(peakPending,promises.size);return promise;
 }
 function pumpPacks(){
  while(activeFetches<fetchLimit){
   let job;for(const id of requestPriority){const q=promises.get(id);if(q&&!q.started){job=q;break}}if(!job)break;
   const id=job.id,p=meta.packs[id],alt=codecManifest?.packs[id],cached=packedCache.get(id),current=()=>promises.get(id)===job&&!job.controller.signal.aborted;
   job.started=true;activeFetches++;
   if(cached){packedCache.delete(id);packedCache.set(id,cached);cacheHits++}
   void (async()=>{try{
    const packed=cached??await fetch(new URL(alt?.file??p.file,manifestURL),{signal:job.controller.signal}).then(r=>{if(!r.ok)throw Error('detail pack unavailable');return r.arrayBuffer()});
    if(!current())return;let buffer=packed;
    if(!cached){streamedBytes+=packed.byteLength;if(id>=firstCacheablePack&&compact&&packed.byteLength<=packedBudget&&(!alt||codecManifest)){packedCache.set(id,packed);packedCacheBytes+=packed.byteLength;while(packedCacheBytes>packedBudget){const [key,b]=packedCache.entries().next().value;packedCache.delete(key);packedCacheBytes-=b.byteLength}}}
    if(new Uint8Array(packed,0,2)[0]===31&&new Uint8Array(packed,0,2)[1]===139){if(typeof DecompressionStream!=='function')throw Error('This browser does not support compressed geometry streaming');buffer=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
    if(!current())return;
    if(alt){const start=performance.now();buffer=decodeHierarchyPack(buffer,alt,codecDecoder);codecDecodeMs+=performance.now()-start;codecPacks++}
    if(buffer.byteLength!==p.bytes)throw Error('invalid detail pack length');
    packs.set(id,{buffer,used:generation});loaded++;promises.delete(id);onReady();
   }catch(e){
    if(!current())return;promises.delete(id);
    if(alt){codecError=e.message;codecManifest=null;packedCache.clear();packedCacheBytes=0;loaded++;requestPack(id)}
    else{loadError=e.message;onReady()}
   }finally{activeFetches--;job.finish();pumpPacks();if(lastStats.activeFetches!==undefined&&lastStats.activeFetches!==activeFetches){lastStats={...lastStats,activeFetches};onStats(lastStats)}}})();
  }
 }
 function reconcilePackets(ids){
  for(const [id,job] of promises)if(!ids.has(id)){promises.delete(id);job.controller.abort();cancelledPacks++;if(!job.started)job.finish()}
  requestPriority=[...ids];for(const id of requestPriority)requestPack(id);pumpPacks();
 }
 function makeData(desc,buffer,{fine=false,alpha=1,pack,triangles}){
  let color=null;if(compact&&fine&&!desc.vertexColors){const c=new Uint8Array(buffer,desc.offsets[2],desc.vertices*3);if(c.some((v,i)=>v!==c[i%3]))throw Error('fine mesh is not uniform-color');color=[c[0]/255,c[1]/255,c[2]/255]}
  const o={geo:packedGeometry(desc,buffer,fine&&!!color),material:compact?materialFor(desc.bounds,palette,{fine,alpha,color}):alpha<1?new T.MeshStandardMaterial({vertexColors:true,roughness:.68,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}):common,pack,triangles,glass:alpha<1,fine,bounds:desc.bounds,color,used:generation};
  if(compact&&alpha===1)o.depthMaterial=materialFor(desc.bounds,palette,{fine,depth:true});return o
 }
 function proxy(id){const key='p'+id;if(known.has(key))return known.get(key);const n=nodes[id],pack=packs.get(n.geometry.pack);if(!pack)throw Error('unresident proxy');const o=makeData({...n.geometry,bounds:n.bounds},pack.buffer,{pack:n.geometry.pack,triangles:n.triangles});known.set(key,o);return o}
 // Equal tint alpha layers commute when blending over opaque depth. Store
 // per-vertex opacity and batch these panes together; different tints stay
 // separate. This is intentionally not a general transparent compositor.
 function combineGlass(buffer){
  const groups=new Map();for(const d of meta.glass){const c=new Uint8Array(buffer,d.offsets[2],d.vertices*3),tint=[...c.slice(0,3)];if(c.some((v,i)=>v!==tint[i%3]))throw Error('glass requires constant tint');const key=tint.join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d)}
  for(const ds of groups.values()){const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];let count=0,indices=0;for(const d of ds){for(let k=0;k<3;k++){b[k]=Math.min(b[k],d.bounds[k]);b[k+3]=Math.max(b[k+3],d.bounds[k+3])}count+=d.vertices;indices+=d.indices}
   const p=compact?new Uint16Array(count*3):new Float32Array(count*3),n=new Int8Array(count*3),c=new Uint8Array(count*4),ix=count<65536?new Uint16Array(indices):new Uint32Array(indices);
   let vo=0,io=0;for(const d of ds){const q=new Uint16Array(buffer,d.offsets[0],d.vertices*3),nc=new Int8Array(buffer,d.offsets[1],d.vertices*3),cl=new Uint8Array(buffer,d.offsets[2],d.vertices*3),ids=d.index32?new Uint32Array(buffer,d.offsets[3],d.indices):new Uint16Array(buffer,d.offsets[3],d.indices);n.set(nc,vo*3);for(let i=0;i<q.length;i++){const k=i%3,v=d.bounds[k]+q[i]/65535*(d.bounds[k+3]-d.bounds[k]);p[vo*3+i]=compact?Math.round(65535*(v-b[k])/Math.max(1e-9,b[k+3]-b[k])):v}for(let i=0;i<d.vertices;i++)c.set([cl[3*i],cl[3*i+1],cl[3*i+2],Math.round(d.alpha*255)],4*(vo+i));for(let i=0;i<ids.length;i++)ix[io+i]=vo+ids[i];vo+=d.vertices;io+=ids.length}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3,compact));geo.setAttribute('normal',new T.BufferAttribute(n,3,true));geo.setAttribute('color',new T.BufferAttribute(c,4,true));geo.setIndex(new T.BufferAttribute(ix,1));const material=compact?materialFor(b,palette,{translucent:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.68,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
   const id=glassRecords.length;glassRecords.push({bounds:b,triangles:indices/3});known.set('g'+id,{geo,material,pack:0,triangles:indices/3,glass:true,used:generation})
  }
 }
 function glass(i){return known.get('g'+i)}
 function exactLeaf(id){const key='e'+id;if(known.has(key))return known.get(key);const a=meta.leafExact[id],pack=packs.get(a.pack);if(!pack)throw Error('unresident exact leaf');const o=makeData(a,pack.buffer,{pack:a.pack,triangles:a.triangles});o.exact=true;known.set(key,o);return o}
 function fine(id){const key='s'+id;if(known.has(key))return known.get(key);const a=meta.fine[id],pack=packs.get(a.pack);if(!pack)throw Error('unresident detail mesh');const o=makeData(a,pack.buffer,{fine:true,pack:a.pack,triangles:a.triangles});o.sourceId=id;known.set(key,o);return o}
 const rootReady=requestPack(0);requestPriority=[0];pumpPacks();await rootReady;if(!packs.has(0))throw Error(loadError??'root pack unavailable');
 proxy(rootId);if(shadowRoot!==rootId)proxy(shadowRoot);combineGlass(packs.get(0).buffer);packs.delete(0);
 const pinnedSourceBytes=residentGeometryBytes(known.values());
 const fullFrontier=nodes.filter(n=>!n.children.length).map(n=>({id:n.id,kind:'full'}));
 const fineData=leafBatch?meta.leafExact:meta.fine,detailBytes=d=>d?d.vertices*(leafBatch||d.vertexColors?12:9)+d.indices*(d.index32?4:2):0,allFineBytes=Object.values(fineData).reduce((s,d)=>s+detailBytes(d),0);
 // All districts share one immutable exact source. Let a slightly larger
 // catalog retain its whole near cut when its total still fits a hard
 // 6 MiB source cap; never increase the budget for arbitrary large worlds.
 if(compact&&leafBatch&&!shared&&allFineBytes+pinnedSourceBytes<=6*1024*1024)completeCutBudget=Math.max(completeCutBudget,allFineBytes+pinnedSourceBytes);
 function removeBatch(key,preserveSource=false){const b=batches.get(key);if(b){scene.remove(b.mesh);if(compact)disposeCompactBatch(b,{preserveSource});else b.mesh.dispose();batches.delete(key)}}
 function dropGeometry(key){const d=known.get(key);if(!d)return;removeBatch(key);d.geo.dispose();if(compact){d.material.dispose();d.depthMaterial?.dispose()}known.delete(key)}
 const has=(pack,id)=>pack==='master'?(leafBatch?known.has('e'+id):!!partMap&&nodes[id].fineMeshes.every(m=>known.has('s'+m))):known.has('p'+id);
 // A shallow coherent fallback is shared by every district. Keep it in
 // the existing warm budget; no per-instance or full-detail copy.
 const standbySize=ids=>ids.reduce((sum,id)=>sum+detailBytes(nodes[id].geometry),0);
 let standbyNodes=[];
 if(compact&&leafBatch&&!shared&&nodes[shadowRoot].objectCount===placementCount){
  // Prefer the deepest complete shallow cover that fits one bounded
  // warm allocation. At most four clusters; no unbounded tree warmup.
  const children=nodes[shadowRoot].children,grandchildren=children.flatMap(id=>nodes[id].children.length?nodes[id].children:[id]);
  for(const ids of [children,grandchildren])if(ids.length&&ids.length<=4&&ids.every(id=>nodes[id].objectCount!==undefined)&&standbySize(ids)<=warmBudget)standbyNodes=ids
 }
 const standbyBytes=standbySize(standbyNodes);
 const standbyKeys=new Set(standbyNodes.map(id=>'p'+id));
 function prepare(target,visibleIds,completeCut=false,standby=false){
  const wanted=new Set(['p'+rootId,'p'+shadowRoot]),warm=new Set(),neededPackets=new Set(),visiblePackets=new Set();for(let i=0;i<glassRecords.length;i++)wanted.add('g'+i);
  const needPacket=(id,visible)=>{neededPackets.add(id);if(visible)visiblePackets.add(id)};
  let needMap=false;
  // Small deep cuts are shared across every placed district. Warm the
  // whole cut (visible first) when its immutable sources fit the budget;
  // offscreen leaves still never produce draw calls.
  const ordered=completeCut?[...target.filter(f=>visibleIds.has(f.id)),...target.filter(f=>!visibleIds.has(f.id))]:target;
  for(const f of ordered){
   const visible=completeCut||visibleIds.has(f.id);
   if(f.kind==='proxy'){
    const key='p'+f.id,desc=nodes[f.id].geometry;warm.add(key);if(visible)wanted.add(key);
    // A depth packet contains many target proxies, not just the visible
    // one which requested it. Decode its target peers now, without
    // fetching an entirely offscreen packet or retaining the raw pack.
    if(!known.has(key)){if(packs.has(desc.pack))proxy(f.id);else if(visible)needPacket(desc.pack,visibleIds.has(f.id))}
   }else if(leafBatch){
    const key='e'+f.id,desc=meta.leafExact[f.id];warm.add(key);if(visible)wanted.add(key);
    // Grouped exact pages contain spatial target peers; decode them while
    // the page is available, and retain only within the existing warm LRU.
    // Never request a page solely for an offscreen peer.
    if(!known.has(key)){if(packs.has(desc.pack))exactLeaf(f.id);else if(visible)needPacket(desc.pack,visibleIds.has(f.id))}
   }else{
    if(!visible)continue;needMap=true;
    for(const mesh of nodes[f.id].fineMeshes){const key='s'+mesh,desc=meta.fine[mesh];wanted.add(key);if(!known.has(key)){if(packs.has(desc.pack))fine(mesh);else needPacket(desc.pack,visibleIds.has(f.id))}}
   }
  }
  if(needMap&&!partMap){const id=meta.sourceMapPack;if(packs.has(id)){const b=packs.get(id).buffer,trs=meta.poseFormat==='trs12',stride=trs?12:16,off=meta.partCount*stride*4,source=new Float32Array(b,0,meta.partCount*stride);
   let matrices=source;if(trs&&!compact){matrices=new Float32Array(meta.partCount*16);const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),m=new T.Matrix4();for(let i=0;i<meta.partCount;i++){const j=i*12;m.compose(p.fromArray(source,j+4),q.fromArray(source,j),s.fromArray(source,j+7)).toArray(matrices,i*16)}}
   if(compact){const encoded=trs?new Float32Array(source):encodePosePalette(matrices),ids=new Uint16Array(new Uint16Array(b,off,meta.partCount));partMap={buffer:encoded.buffer,ids};const tex=new T.DataTexture(encoded,3,meta.partCount,T.RGBAFormat,T.FloatType);tex.needsUpdate=true;palette.poses.value=tex}else partMap={buffer:trs?matrices.buffer:b,matrices,views:Array.from({length:meta.partCount},(_,i)=>matrices.subarray(i*16,i*16+16)),ids:new Uint16Array(b,off,meta.partCount)};
   const groupIds=ids=>{const map=new Map();for(const p of ids){const mesh=partMap.ids[p];let group=map.get(mesh);if(!group)map.set(mesh,group=[]);group.push(p)}return [...map.entries()]};
   partMap.groups=new Map(nodes.filter(n=>n.parts).map(n=>[n.id,groupIds(n.parts)]));partMap.allGroups=groupIds(meta.opaqueParts);
  }else needPacket(id,true)}
  // Request standby after visible and complete-cut peers. Existing
  // target records are decoded first; never block the visible cut.
  const standbyPackets=new Set();
  if(standby)for(const id of standbyNodes){const key='p'+id;if(!standbyKeys.has(key))continue;warm.add(key);const d=nodes[id].geometry;if(!known.has(key)){if(packs.has(d.pack))proxy(id);else {needPacket(d.pack,false);standbyPackets.add(d.pack)}}}
  // All geometry views own only their exact decoded arrays. Once requested
  // records are decoded, drop raw pack buffers; HTTP cache handles revisits.
  packs.clear();reconcilePackets(new Set([...visiblePackets,...standbyPackets,...neededPackets]));
  return {wanted,needMap,warm,visiblePackets};
 }
 function matrixBatch(data,cap){const mesh=new T.InstancedMesh(data.geo,data.material,cap);mesh.frustumCulled=false;mesh.castShadow=!staticShadows&&!data.glass;mesh.receiveShadow=!data.glass;return {mesh,capacity:cap,data}}
 function sync(groups){for(const [key,b] of batches)if(!groups.has(key)&&b.active){scene.remove(b.mesh);b.active=false}let tris=0,instances=0,instanceUploadBytes=0,instanceUploadRanges=0,instanceNewBatches=0,instanceReactivatedBatches=0;
  if(shared)try{shared.sync(groups,known.values(),partMap)}catch(e){failShared(e.message)}
  for(const [key,record] of groups){if(shared&&(maskOn?record.data.exact:record.data.fine)){tris+=record.data.triangles*record.count;instances+=record.count;continue}let b=batches.get(key);const count=record.count;
   if(!b||b.capacity<count||count*4<b.capacity){removeBatch(key,true);const cap=count<4?count:2**Math.ceil(Math.log2(count));b=compact?compactBatch(record.data,cap):matrixBatch(record.data,cap);b.mesh.castShadow=!staticShadows&&!record.data.glass;scene.add(b.mesh);b.active=true;batches.set(key,b);instanceNewBatches++}else if(!b.active){scene.add(b.mesh);b.active=true;instanceReactivatedBatches++}
   if(compact){const uploaded=setCompactBatch(b,record.spans,count);instanceUploadBytes+=uploaded.bytes;instanceUploadRanges+=uploaded.ranges}else{b.mesh.count=count;const a=b.mesh.instanceMatrix.array;let i=0;for(const t of record.spans){if(t.parts){for(const id of t.parts){a.set(partMap.views[id],16*i);a[16*i+12]+=t.x;a[16*i+13]+=t.y;a[16*i+14]+=t.z;i++}}else{a.set(IDENTITY,16*i);a[16*i+12]=t.x;a[16*i+13]=t.y;a[16*i+14]=t.z;i++}}b.mesh.instanceMatrix.needsUpdate=true}
   tris+=record.data.triangles*count;instances+=count;
  }return {triangles:tris,batches:groups.size,instances,instanceUploadBytes,instanceUploadRanges,instanceNewBatches,instanceReactivatedBatches}
 }
 function staticShadow(side){
  if(shadowBatch){scene.remove(shadowBatch.mesh);if(compact)disposeCompactBatch(shadowBatch,{preserveSource:true});else shadowBatch.mesh.dispose()}
  const data=proxy(shadowRoot),transforms=[];for(let z=0;z<side;z++)for(let x=0;x<side;x++)transforms.push({x:(x-(side-1)/2)*stepX,y:0,z:(z-(side-1)/2)*stepZ});
  shadowBatch=compact?compactBatch(data,transforms.length):matrixBatch(data,transforms.length);
  if(compact)setCompactBatch(shadowBatch,transforms,transforms.length);else{for(let i=0;i<transforms.length;i++)shadowBatch.mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(transforms[i].x,transforms[i].y,transforms[i].z));shadowBatch.mesh.instanceMatrix.needsUpdate=true}
  shadowBatch.mesh.castShadow=true;shadowBatch.mesh.receiveShadow=false;scene.add(shadowBatch.mesh);shadowBatch.mesh.visible=singleShadowOn;
  if(singleShadowOn){const g=shadowBatch.mesh.geometry;g.setDrawRange(0,0);shadowBatch.mesh.onBeforeShadow=()=>g.setDrawRange(0,g.index.count);shadowBatch.mesh.onAfterShadow=()=>g.setDrawRange(0,0)}
  shadowBytes=compact?compactBatchBytes(shadowBatch):shadowBatch.mesh.instanceMatrix.array.byteLength;
 }
 function frontierVisibility(frontier,owners,planes){
  if(owners.some(o=>o.cls===2))return new Set(frontier.map(f=>f.id));const pending=new Set(frontier.map(f=>f.id)),seen=new Set();for(const {a,c} of owners){for(const id of pending){if(translatedBoundsVisible(nodes[id].bounds,a,0,c,planes)){seen.add(id);pending.delete(id)}}if(!pending.size)break}return seen
 }
 function draw({yaw=.65,pitch=.64,span=100,mode='adaptive',side=9,glassOn=true,shadows=true,tolerance=2.5,pixelRatioCap=1.35,gpuMeasure=false}={}){
  const start=performance.now();generation++;const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(1,h),vertical=span/Math.min(1,aspect);
  const ratio=Math.min(devicePixelRatio||1,pixelRatioCap);if(Math.abs(lastRatio-ratio)>1e-5){renderer.setPixelRatio(ratio);lastRatio=ratio}
  if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}camera.top=vertical/2;camera.bottom=-camera.top;camera.left=-camera.top*aspect;camera.right=-camera.left;camera.near=.2;camera.far=600;
  camera.position.set(Math.sin(yaw)*Math.cos(pitch)*180,focusY+Math.sin(pitch)*180,Math.cos(yaw)*Math.cos(pitch)*180);camera.lookAt(0,focusY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip);
  const planes=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]),px=h/vertical;if(lastPx&&Math.abs(px-lastPx)>1e-8)zoomDirection=Math.sign(lastPx-px);lastPx=px;let owners=[],spatialNodes=0,spatialPlanes=0;
  if(spatial){if(treeSide!==side){const records=[];for(let z=0;z<side;z++)for(let x=0;x<side;x++){const a=(x-(side-1)/2)*stepX,c=(z-(side-1)/2)*stepZ;records.push({a,c,index:z*side+x,bounds:root.bounds.map((v,k)=>v+(k%3===0?a:k%3===2?c:0))})}ownerTree=createOwnerBVH(records);treeSide=side}const q=ownerTree.query(planes);owners=q.visible;spatialNodes=q.nodes;spatialPlanes=q.planes}
  else for(let z=0;z<side;z++)for(let x=0;x<side;x++){const a=(x-(side-1)/2)*stepX,c=(z-(side-1)/2)*stepZ,cls=translatedBoundsClass(root.bounds,a,0,c,planes);if(cls)owners.push({a,c,index:z*side+x,cls})}
  const scaleKey=px+'|'+tolerance;
  if(scaleCache?.key!==scaleKey){// Screen-space map tier: require genuinely tiny objects. A prior
   // split at 100 m must not prevent entering the cheaper representation
   // at 130 m. Outside this tier use the ordinary unchanged detailed root.
   farCut=rootId!==shadowRoot&&px<=(farCut?4.1:3.6)*tolerance/2.5;
   const cut=farCut?{out:[{id:rootId,kind:'proxy'}],split:prev??new Set()}:hierarchyCut(nodes,shadowRoot,px,{threshold:tolerance,previous:prev});prev=cut.split;const fineIds=new Set();let proxyBytes=0;
   for(const f of cut.out){const n=nodes[f.id];if(f.kind==='proxy')proxyBytes+=n.geometry.vertices*12+n.geometry.indices*(n.geometry.index32?4:2);else if(leafBatch)fineIds.add(n.id);else for(const m of n.fineMeshes)fineIds.add(m)}
   const fineBytes=[...fineIds].reduce((s,id)=>s+detailBytes(fineData[id]),0);
   scaleCache={key:scaleKey,cut,proxyBytes,fineBytes,allFineBytes};
  }
  // On small near views, exact reusable meshes may cost less memory than
  // a mixture of many proxy levels. Only choose exact when the unculled
  // source triangle budget is conservative; hysteresis prevents bouncing.
  const mixedBytes=scaleCache.proxyBytes+scaleCache.fineBytes,sourceBudget=owners.length*meta.sourceTriangles;
  costExact=tolerance<=2.5&&px>=35&&sourceBudget<=(costExact?470000:390000)&&mixedBytes>scaleCache.allFineBytes*(costExact?1.05:1.15);
  // A pinch reversing just around the exact-detail boundary must not
  // alternate the whole cut on each event.
  exactScale=px>=(exactScale?96:110)*tolerance/2.5;
  const exactClose=exactScale||costExact,full=mode==='full'||exactClose,targetKey=full?'full':scaleKey;
  if(targetCache?.key!==targetKey){targetCache={key:targetKey,ideal:full?fullFrontier:scaleCache.cut.out,loaded:-1}}
  // Only request leaves that can contribute to the current image. A target
  // outside every instance frustum is logically covered but needs no bytes.
  // On camera movement recalculate before choosing the resident frontier;
  // a newly-visible, missing child falls back to a resident ancestor.
  const targetVisible=streamVisible?frontierVisibility(targetCache.ideal,owners,planes):new Set(targetCache.ideal.map(f=>f.id)),visibilityKey=[...targetVisible].sort((a,b)=>a-b).join(',');
  // Avoid whole-subtree popping on a near orbit when a never-before-seen
  // exact leaf enters the edge. A small complete shared cut costs no more
  // than the same source geometry in an ordinary full-detail overview.
  // Larger cuts retain the independent bounded offscreen LRU above.
  const completeCutBytes=pinnedSourceBytes+(full?scaleCache.allFineBytes:mixedBytes),completeCut=completeCutPrefetch&&compact&&leafBatch&&!shared&&px>=35&&completeCutBytes<=completeCutBudget&&targetCache.ideal.some(f=>f.kind==='full');
  const standby=standbyKeys.size>0&&targetCache.ideal.some(f=>!standbyKeys.has('p'+f.id)&&f.id!==rootId&&f.id!==shadowRoot);
  const coarsening=standbyKeys.size>0&&zoomDirection>0;
  if(targetCache.loaded!==loaded||targetCache.visibilityKey!==visibilityKey||targetCache.completeCut!==completeCut||targetCache.coarsening!==!!coarsening||targetCache.standby!==standby){
   const {wanted,needMap,warm,visiblePackets}=prepare(targetCache.ideal,targetVisible,completeCut,standby),idealIds=new Set(targetCache.ideal.map(f=>f.id)),available=(pack,id)=>!targetVisible.has(id)&&idealIds.has(id)||has(pack,id);
   const actual=residentHierarchyCut(nodes,rootId,targetCache.ideal,available);
   Object.assign(targetCache,{wanted,needMap,warm,visiblePackets,actual,loaded,visibilityKey,completeCut,coarsening:!!coarsening,standby})
  }
  const {ideal,wanted,needMap,warm,visiblePackets}=targetCache;
  let actual=targetCache.actual,transitionHeld=false,transitionBytes=0,holdKeys=null,warmLimit=warmBudget;
  if(coarsening){
   // The camera may expose a formerly hidden descendant without
   // changing visibility of its target ancestor. Recompute finer
   // availability on every transition frame, not only a target change.
   const ids=new Set(ideal.map(f=>f.id)),available=(pack,id)=>!targetVisible.has(id)&&ids.has(id)||has(pack,id),memo=new Map(),visible=id=>{if(!memo.has(id))memo.set(id,owners.some(o=>o.cls===2||translatedBoundsVisible(nodes[id].bounds,o.a,0,o.c,planes)));return memo.get(id)};
   actual=residentHierarchyCut(nodes,rootId,ideal,available,{preferFiner:true,visible});
  }
  const sameCut=(a,b)=>a.length===b.length&&a.every((f,i)=>f.id===b[i].id&&f.kind===b[i].kind);
  const targetSettled=sameCut(ideal,actual),stableTransition=compact&&leafBatch&&!shared,stableNear=stableTransition&&px>=35;
  if(targetSettled){committedCut=actual;committedPx=px}
  // A very large zoom-out should not drag an entire near-detail cut
  // across the map. At wide scales use a resident object-preserving
  // proxy on such a jump; incremental and near zooms retain continuity.
  else if(stableTransition&&committedCut&&!coarsening&&(stableNear||px>=committedPx*.5)){
   // Render the last coherent cut at the NEW camera until the desired
   // one is ready, but only when every currently visible old record
   // exists. Incomplete or over-budget transitions keep the ordinary
   // resident ancestor fallback rather than silently punching holes.
   const oldVisible=frontierVisibility(committedCut,owners,planes),keyFor=f=>(f.kind==='proxy'?'p':'e')+f.id;
   if(committedCut.every(f=>!oldVisible.has(f.id)||known.has(keyFor(f)))){
    const keep=new Set(committedCut.filter(f=>oldVisible.has(f.id)).map(keyFor).filter(k=>known.has(k))),union=new Set([...wanted,...keep]);
    let size=0;for(const key of union){
     const d=known.get(key);
     if(d)size+=d.sourceBytes??bytes(d.geo);
     else {const id=Number(key.slice(1));size+=detailBytes(key[0]==='e'?meta.leafExact[id]:nodes[id]?.geometry)}
    }
    // The union uses the existing complete-cut + warm headroom, not
    // an unbounded second copy. Reserve its bytes before any extra LRU.
    if(size<=completeCutBudget+warmBudget-(standby?standbyBytes:0)){actual=committedCut;holdKeys=keep;transitionHeld=true;transitionBytes=size;warmLimit=Math.min(warmBudget,completeCutBudget+warmBudget-size)}
   }
  }
  // If a new viewport exposes a missing descendant, use the resident
  // shallow object-preserving cover rather than the very coarse map root.
  // Also avoid drawing every exact leaf of every district on huge jumps.
  if(coarsening&&!targetSettled&&!transitionHeld&&standbyKeys.size&&standbyNodes.every(id=>known.has('p'+id))){
   const projected=actual.reduce((sum,f)=>sum+(f.kind==='full'?nodes[f.id].rawTriangles:nodes[f.id].triangles),0)*owners.length;
   if(actual.length===1||projected>Math.max(1500000,targetCache.ideal.reduce((sum,f)=>sum+(f.kind==='full'?nodes[f.id].rawTriangles:nodes[f.id].triangles),0)*owners.length*2))actual=standbyNodes.map(id=>({id,kind:'proxy'}))
  }
  if(!targetSettled&&!transitionHeld&&rootId!==shadowRoot&&actual.length===1&&actual[0].id===shadowRoot&&nodes[shadowRoot].objectCount!==placementCount)actual=[{id:rootId,kind:'proxy'}];
  if(compact&&partMap&&ownersSide!==side){if(palette.owners.value)palette.owners.value.dispose();const offsets=new Float32Array(side*side*4);for(let z=0;z<side;z++)for(let x=0;x<side;x++)offsets.set([(x-(side-1)/2)*stepX,0,(z-(side-1)/2)*stepZ,0],(z*side+x)*4);const tex=new T.DataTexture(offsets,1,side*side,T.RGBAFormat,T.FloatType);tex.needsUpdate=true;palette.owners.value=tex;ownersSide=side;ownersBytes=offsets.byteLength}
  const visible=[],planning=[],groups=new Map(),counts={proxy:0,full:0,culled:0},active=new Set(['p'+rootId,'p'+shadowRoot,...glassRecords.map((_,i)=>'g'+i)]),seen=new Set();
  const allFids=actual.map((_,i)=>i),allGids=glassOn?glassRecords.map((_,i)=>i):[],allProxy=actual.filter(f=>f.kind==='proxy').length;let usedNodes=0,rootInside=0,childTests=0;
  const add=(key,data,x,y,z,parts,owner)=>{let b=groups.get(key);if(!b){b={data,spans:[],count:0};groups.set(key,b)}b.spans.push({x,y,z,parts,owner});b.count+=parts?.length??1;active.add(key)};
  for(const {a,c,index,cls} of owners){visible.push([a,0,c]);let fids,gids;
   if(cls===2){rootInside++;fids=allFids;gids=allGids;counts.proxy+=allProxy;counts.full+=actual.length-allProxy;usedNodes+=actual.length;for(const i of fids)seen.add(i)}else{
    fids=[];gids=[];for(let i=0;i<actual.length;i++){const f=actual[i],n=nodes[f.id];childTests++;if(!translatedBoundsVisible(n.bounds,a,0,c,planes)){counts.culled++;continue}usedNodes++;fids.push(i);seen.add(i);if(f.kind==='proxy')counts.proxy++;else counts.full++}
    if(glassOn)for(let i=0;i<glassRecords.length;i++)if(translatedBoundsVisible(glassRecords[i].bounds,a,0,c,planes))gids.push(i)
   }planning.push({a,c,fids,gids,index,contained:cls===2})
  }
  for(const i of seen){const f=actual[i],n=nodes[f.id];if(f.kind==='proxy')active.add('p'+f.id);else if(leafBatch)active.add('e'+f.id);else for(const mesh of n.fineMeshes)active.add('s'+mesh)}
  // Expand source instances and upload only when the visible cluster cut
  // changes. Repeated camera draws with the same cut do not scan 693 parts.
  const key=side+'|'+actual.map(f=>f.id+f.kind).join(',')+'|'+planning.map(p=>p.index+(p.contained?'*'+Number(glassOn):':'+p.fids.join(',')+'/'+p.gids.join(','))).join(';');
  let result;if(key===lastKey){result={triangles:lastStats.triangles,batches:lastStats.batches,instances:lastStats.instances,instanceUploadBytes:0,instanceUploadRanges:0,instanceNewBatches:0,instanceReactivatedBatches:0}}else{
   const allFull=partMap&&actual.length===fullFrontier.length&&actual.every(f=>f.kind==='full');
   for(const {a,c,fids,gids,index} of planning){
    if(allFull&&fids.length===fullFrontier.length){
     for(const [mesh,ids] of partMap.allGroups)add('s'+mesh,fine(mesh),a,0,c,ids,index)
    }else for(const i of fids){const f=actual[i];if(f.kind==='proxy')add('p'+f.id,proxy(f.id),a,0,c);
     else if(leafBatch)add('e'+f.id,exactLeaf(f.id),a,0,c,null,index);else if(partMap)for(const [mesh,ids] of partMap.groups.get(f.id))add('s'+mesh,fine(mesh),a,0,c,ids,index)
    }
    for(const i of gids)add('g'+i,glass(i),a,0,c)
   }result=sync(groups);lastKey=key;
  }
  const used=performance.now()-start;
  for(const id of active){const p=known.get(id);if(p)p.used=generation}
  const needDetail=needMap||ideal.some(f=>f.kind==='full'||f.id!==rootId&&f.id!==shadowRoot);
  // A settled complete cut already has all its immutable source arrays.
  // Keep compressed copies through nearby interactive zooms, but release
  // them after idle as well as after returning to the map tier.
  const completeReady=completeCut&&promises.size===0&&ideal.every(f=>has(f.kind==='full'?'master':nodes[f.id].geometry.pack,f.id));
  if(needDetail&&cacheTimer){clearTimeout(cacheTimer);cacheTimer=0}
  if((!needDetail||completeReady)&&packedCacheBytes&&!cacheTimer){cacheTimer=setTimeout(()=>{cacheTimer=0;const freed=packedCacheBytes;packedCache.clear();packedCacheBytes=0;if(lastStats.residentBytes!==undefined){lastStats={...lastStats,residentBytes:lastStats.residentBytes-freed,packedCacheBytes:0};onStats(lastStats)}},1500)}
  if(partMap&&!needMap){partMap=null;if(palette.poses.value){palette.poses.value.dispose();palette.poses.value=null;if(palette.owners.value)palette.owners.value.dispose();palette.owners.value=null;ownersSide=0;ownersBytes=0}}
  // Keep prefetched and recently visible desired-cut peers while panning.
  // Visibility controls draw lists, not immediate source eviction. Bound
  // offscreen bytes independently so a large active cut cannot force each
  // camera edge to reload a complete packet. A different scale releases
  // old fine targets, especially on return to the wide root.
  let warmBytes=0;const warmInactive=[];
  // Near adjacent scales often differ by only a handful of leaves. Keep
  // recent alternative records inside the SAME offscreen budget instead
  // of decoding them again on every reversal. Wide maps still release.
  const warmCandidate=key=>warm.has(key)||stableNear&&(key.startsWith('p')||key.startsWith('e'));
  for(const [key,d] of known){
   if(active.has(key)||wanted.has(key)||holdKeys?.has(key))continue;
   if(warmCandidate(key)&&!shared?.keepSource?.(d)){const size=d.sourceBytes??bytes(d.geo);warmBytes+=size;warmInactive.push([key,d,size]);continue}
   if(key.startsWith('s')&&!needMap||key.startsWith('e')&&!wanted.has(key)||key.startsWith('p')&&(mode==='full'||exactClose||actual.length===1&&actual[0].id===rootId))dropGeometry(key);
  }
  if(stableTransition&&coarsening){
   const current=new Set([...active,...wanted,...(holdKeys??[])]);let live=0;for(const k of current){const d=known.get(k);if(d)live+=d.sourceBytes??bytes(d.geo)}
   warmLimit=Math.min(warmLimit,Math.max(0,completeCutBudget+warmBudget-live))
  }
  if(warmBytes>warmLimit){
   warmInactive.sort((a,b)=>Number(standby&&standbyKeys.has(a[0]))-Number(standby&&standbyKeys.has(b[0]))||(a[1].used??0)-(b[1].used??0));
   for(const [key,,size] of warmInactive){if(warmBytes<=warmLimit)break;dropGeometry(key);warmBytes-=size}
  }
  let retained=residentGeometryBytes(known.values());
  if(retained-warmBytes>320000){const expired=[];for(const [key,d] of known)if(!active.has(key)&&!wanted.has(key)&&!holdKeys?.has(key)&&!warmCandidate(key)&&!shared?.keepSource?.(d))expired.push([key,d]);expired.sort((a,b)=>(a[1].used??0)-(b[1].used??0));for(const [key,d] of expired){if(retained-warmBytes<=320000)break;dropGeometry(key);retained=shared?residentGeometryBytes(known.values()):retained-(d.sourceBytes??bytes(d.geo))}}
  renderer.shadowMap.enabled=shadows;light.castShadow=shadows;shadowMs=0;let singleRefresh=false;
  const shadowSpan=staticShadows?Math.max(12,side*Math.max(stepX,stepZ)*.8):2**Math.ceil(Math.log2(Math.max(10,Math.min(span*.9,side*Math.max(stepX,stepZ))))),sk=staticShadows?side+'|'+shadows:key+'|'+shadowSpan+'|'+shadows;
  if(sk!==lastShadowKey){const ld=placementCount>1?Math.max(1,shadowSpan/40):1;light.position.set(20*ld,40*ld,16*ld);Object.assign(light.shadow.camera,{left:-shadowSpan,right:shadowSpan,top:shadowSpan,bottom:-shadowSpan,near:.1,far:170*ld});light.shadow.camera.updateProjectionMatrix();lastShadowKey=sk;
   if(staticShadows&&shadows){const st=performance.now();staticShadow(side);renderer.shadowMap.needsUpdate=true;shadowRefreshes++;if(singleShadowOn){singleRefresh=true;shadowMs=performance.now()-st}else{for(const b of batches.values())b.mesh.visible=false;if(shared)shared.visible=false;shadowBatch.mesh.visible=true;renderer.render(scene,camera);shadowBatch.mesh.visible=false;if(shared)shared.visible=true;for(const b of batches.values())b.mesh.visible=true;shadowMs=performance.now()-st}}
   else if(!staticShadows&&shadows){renderer.shadowMap.needsUpdate=true;shadowRefreshes++}
  }
  const gpuResults=gpuMeasure||gpuProfile.stats().pending?gpuProfile.poll():[];if(gpuMeasure)gpuProfile.start({generation,span,mode,shadow:singleRefresh});
  const submit=performance.now();try{renderer.render(scene,camera)}finally{if(gpuMeasure)gpuProfile.end()}const end=performance.now();if(singleRefresh){shadowMs+=end-submit;shadowBatch.mesh.visible=false;}if(shared&&(multiDrawError||portableError||maskError)){failShared(multiDrawError||portableError||maskError);onReady()}
  const decoded=residentGeometryBytes(known.values()),raw=[...packs.values()].reduce((s,p)=>s+p.buffer.byteLength,0)+(partMap?.buffer.byteLength??0)+(compact?(partMap?.ids.byteLength??0)+ownersBytes:0),fineLoaded=[...known.keys()].filter(k=>k.startsWith(leafBatch?'e':'s')).length;
  const instanceBytes=[...batches.values()].reduce((s,b)=>s+(compact?compactBatchBytes(b):b.mesh.instanceMatrix.array.byteLength),0)+shadowBytes+(shared?.stats().sharedTableBytes??0);
  lastStats={...result,generation,farProxyActive:rootId!==shadowRoot&&actual.length===1&&actual[0].id===rootId,farProxyAvailable:meta.detailRoot!==undefined,farProxyEnabled:rootId!==shadowRoot,gpuSupported:gpuProfile.supported,gpuResults,gpuTimerState:gpuProfile.stats(),mode,span,pixelsPerUnit:px,tolerance,pixelRatio:ratio,visible:visible.length,objects:side*side,objectsPerPlacement:placementCount,assetTypes:meta.assetTypes??1,visibleTargetNodes:targetVisible.size,rootTests:spatial?spatialNodes:side*side,spatial,spatialPlanes,rootInside,childTests,frontier:actual.map(f=>({id:f.id,kind:f.kind,depth:nodes[f.id].geometry.pack})),usedNodes,...counts,sourceTriangles:meta.sourceTriangles,fullEquivalent:visible.length*meta.sourceTriangles,rawBytes:raw,decodedBytes:decoded,residentBytes:raw+decoded+instanceBytes+packedCacheBytes,packedCacheBytes,warmBytes,completeCut,completeCutBytes:completeCut?completeCutBytes:0,completeCutBudget,transitionHeld,transitionBytes,targetFrontier:ideal.length,cacheHits,compact,staticShadows,singleShadow:singleShadowOn,shadowPasses:singleRefresh?1:shadowMs>0?2:0,streamVisible,costExact,shadowRefreshes,shadowMs,activeGeometryBytes:residentGeometryBytes([...active].map(id=>known.get(id)).filter(Boolean))+(partMap?.buffer.byteLength??0)+(compact?(partMap?.ids.byteLength??0)+ownersBytes:0),instanceBytes,fineLoaded,fineTotal:leafBatch?Object.keys(meta.leafExact).length:meta.fine.filter(Boolean).length,fineRepresentation:maskOn?'mask-instanced':portableOn?'portable-paged':sharedOn?'shared-multidraw':leafBatch?'exact-leaves':'reusable-parts',multiDrawRequested:multiDraw,multiDrawSupported,multiDrawAvailable,multiDrawError,portableRequested:portable,portableError,maskRequested:mask,maskError,...shared?.stats(),codecRequested:codec,codecActive:!!codecManifest,codecError,codecDecodeMs,codecPacks,masterLoaded:fineLoaded>0,packLevels:[...new Set([...known.values()].map(g=>g.pack))].sort(),pending:promises.size,visiblePending:[...visiblePackets].filter(id=>promises.has(id)).length,activeFetches,cancelledPacks,peakPending,loaded,streamedBytes,loadError,selectionMs:used,submitMs:end-submit,cpuMs:end-start,calls:renderer.info.render.calls,submittedTriangles:renderer.info.render.triangles,settled:targetSettled};
  lastStats.statsMs=performance.now()-end;lastStats.totalDrawMs=performance.now()-start;
  return lastStats;
 }
 return {draw,stats:()=>lastStats,gpuPoll:()=>gpuProfile.poll()};
}
