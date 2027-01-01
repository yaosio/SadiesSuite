import * as T from '../../vendor/three.module.min.js';
import {hierarchyCut,residentHierarchyCut,translatedBoundsVisible} from './geometry-hierarchy-cut.js?v=0.17.6';
const IDENTITY=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const bytes=g=>Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)+(g.index?.array.byteLength??0);
export async function createGeometryHierarchyView(canvas,{manifestURL,onReady=()=>{}}){
 const meta=await fetch(manifestURL).then(r=>{if(!r.ok)throw Error('hierarchy manifest unavailable');return r.json()}),nodes=meta.nodes;
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),camera=new T.OrthographicCamera();scene.background=new T.Color('#e4e9d9');scene.add(new T.HemisphereLight(0xfff9e9,0x8eaa91,1.85));
 const light=new T.DirectionalLight(0xfff0cf,2.2);light.position.set(20,40,16);light.castShadow=true;scene.add(light);light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.02;
 const ground=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:'#b6caa0',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.025;ground.receiveShadow=true;scene.add(ground);
 const common=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});const packs=new Map(),promises=new Map(),known=new Map(),batches=new Map();let partMap=null,prev=null,lastStats={},lastKey='',lastShadowKey='',generation=0,loaded=0,streamedBytes=0,loadError=null,lastW=0,lastH=0;
 const root=nodes[meta.root],frustum=new T.Frustum(),clip=new T.Matrix4();
 function packedGeometry(desc,buffer){const o=desc.offsets,b=desc.bounds,n=desc.vertices*3,q=new Uint16Array(buffer,o[0],n),p=new Float32Array(n);for(let i=0;i<n;i++){const k=i%3;p[i]=b[k]+q[i]/65535*(b[k+3]-b[k])}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(new Int8Array(new Int8Array(buffer,o[1],n)),3,true));geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(new Uint8Array(buffer,o[2],n)),3,true));geo.setIndex(new T.BufferAttribute(desc.index32?new Uint32Array(new Uint32Array(buffer,o[3],desc.indices)):new Uint16Array(new Uint16Array(buffer,o[3],desc.indices)),1));geo.computeBoundingSphere();return geo}
 function requestPack(id){if(packs.has(id)||promises.has(id))return;const p=meta.packs[id];const task=fetch(new URL(p.file,manifestURL)).then(r=>{if(!r.ok)throw Error('detail pack unavailable');return r.arrayBuffer()}).then(async packed=>{let buffer=packed;if(new Uint8Array(packed,0,2)[0]===31&&new Uint8Array(packed,0,2)[1]===139){if(typeof DecompressionStream!=='function')throw Error('This browser does not support compressed geometry streaming');buffer=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}streamedBytes+=packed.byteLength;if(buffer.byteLength!==p.bytes)throw Error('invalid detail pack length');packs.set(id,{buffer,used:generation});loaded++;promises.delete(id);onReady()}).catch(e=>{loadError=e.message;promises.delete(id);onReady()});promises.set(id,task);return task}
 function proxy(id){const key='p'+id;if(known.has(key))return known.get(key);const n=nodes[id],pack=packs.get(n.geometry.pack);if(!pack)throw Error('unresident proxy');const o={geo:packedGeometry({...n.geometry,bounds:n.bounds},pack.buffer),material:common,pack:n.geometry.pack,triangles:n.triangles,used:generation};known.set(key,o);return o}
 function glass(i){const key='g'+i;if(known.has(key))return known.get(key);const a=meta.glass[i],m=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,transparent:true,opacity:a.alpha,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});const o={geo:packedGeometry(a,packs.get(0).buffer),material:m,pack:0,triangles:a.triangles,glass:true};known.set(key,o);return o}
 function fine(id){const key='s'+id;if(known.has(key))return known.get(key);const a=meta.fine[id],pack=packs.get(a.pack);if(!pack)throw Error('unresident detail mesh');const o={geo:packedGeometry(a,pack.buffer),material:common,pack:a.pack,triangles:a.triangles,used:generation};known.set(key,o);return o}
 await requestPack(0);if(!packs.has(0))throw Error(loadError??'root pack unavailable');
 proxy(meta.root);for(let i=0;i<meta.glass.length;i++)glass(i);packs.delete(0);
 const fullFrontier=nodes.filter(n=>!n.children.length).map(n=>({id:n.id,kind:'full'}));
 function removeBatch(key){const b=batches.get(key);if(b){scene.remove(b.mesh);b.mesh.dispose();batches.delete(key)}}
 function dropGeometry(key){const d=known.get(key);if(!d)return;removeBatch(key);d.geo.dispose();known.delete(key)}
 const has=(pack,id)=>pack==='master'?!!partMap&&nodes[id].fineMeshes.every(m=>known.has('s'+m)):known.has('p'+id);
 function prepare(target){
  const wanted=new Set(['p'+meta.root]);for(let i=0;i<meta.glass.length;i++)wanted.add('g'+i);
  let needMap=false;for(const f of target){if(f.kind==='proxy'){const key='p'+f.id,desc=nodes[f.id].geometry;wanted.add(key);if(!known.has(key)){if(packs.has(desc.pack))proxy(f.id);else requestPack(desc.pack)}}else{
   needMap=true;for(const mesh of nodes[f.id].fineMeshes){const key='s'+mesh,desc=meta.fine[mesh];wanted.add(key);if(!known.has(key)){if(packs.has(desc.pack))fine(mesh);else requestPack(desc.pack)}}
  }}
  if(needMap&&!partMap){const id=meta.sourceMapPack;if(packs.has(id)){const b=packs.get(id).buffer,off=meta.partCount*16*4;const matrices=new Float32Array(b,0,meta.partCount*16);partMap={buffer:b,matrices,views:Array.from({length:meta.partCount},(_,i)=>matrices.subarray(i*16,i*16+16)),ids:new Uint16Array(b,off,meta.partCount)}}else requestPack(id)}
  // All geometry views own only their exact decoded arrays. Once requested
  // records are decoded, drop raw pack buffers; HTTP cache handles revisits.
  packs.clear();
  return {wanted,needMap};
 }
 function sync(groups){for(const [key,b] of batches)if(!groups.has(key))removeBatch(key);let tris=0,instances=0;
  for(const [key,record] of groups){let b=batches.get(key);const count=record.transforms.length;
   if(!b||b.capacity<count||count*4<b.capacity){removeBatch(key);const cap=count<4?count:2**Math.ceil(Math.log2(count)),mesh=new T.InstancedMesh(record.data.geo,record.data.material,cap);mesh.frustumCulled=false;mesh.castShadow=!record.data.glass;mesh.receiveShadow=!record.data.glass;scene.add(mesh);b={mesh,capacity:cap,data:record.data};batches.set(key,b)}
   b.mesh.count=count;const a=b.mesh.instanceMatrix.array;
   for(let i=0;i<count;i++){const t=record.transforms[i],m=t[3]??IDENTITY;a.set(m,16*i);a[16*i+12]+=t[0];a[16*i+13]+=t[1];a[16*i+14]+=t[2]}b.mesh.instanceMatrix.needsUpdate=true;tris+=record.data.triangles*count;instances+=count;
  }
  return {triangles:tris,batches:groups.size,instances}
 }
 function draw({yaw=.65,pitch=.64,span=100,mode='adaptive',side=9,glassOn=true,shadows=true,tolerance=2.5}={}){
  const start=performance.now();generation++;const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(1,h),vertical=span/Math.min(1,aspect);
  if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}camera.top=vertical/2;camera.bottom=-camera.top;camera.left=-camera.top*aspect;camera.right=-camera.left;camera.near=.2;camera.far=600;
  camera.position.set(Math.sin(yaw)*Math.cos(pitch)*180,1.9+Math.sin(pitch)*180,Math.cos(yaw)*Math.cos(pitch)*180);camera.lookAt(0,1.9,0);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip);
  const planes=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant]),px=h/vertical,cut=hierarchyCut(nodes,meta.root,px,{threshold:tolerance,previous:prev});prev=cut.split;
  const exactClose=px>=160,ideal=mode==='full'||exactClose?fullFrontier:cut.out,{wanted,needMap}=prepare(ideal),actual=residentHierarchyCut(nodes,meta.root,ideal,has);
  const visible=[],planning=[],groups=new Map(),counts={proxy:0,full:0,culled:0},active=new Set(['p'+meta.root,...meta.glass.map((_,i)=>'g'+i)]);let usedNodes=0;
  const add=(key,data,x,y,z,m)=>{let b=groups.get(key);if(!b){b={data,transforms:[]};groups.set(key,b)}b.transforms.push([x,y,z,m]);active.add(key)};
  for(let z=0;z<side;z++)for(let x=0;x<side;x++){const a=(x-(side-1)/2)*9.0,c=(z-(side-1)/2)*10.0;if(!translatedBoundsVisible(root.bounds,a,0,c,planes))continue;visible.push([a,0,c]);const fids=[],gids=[];
   for(let i=0;i<actual.length;i++){const f=actual[i],n=nodes[f.id];if(!translatedBoundsVisible(n.bounds,a,0,c,planes)){counts.culled++;continue}usedNodes++;fids.push(i);
    if(f.kind==='proxy'){counts.proxy++;active.add('p'+f.id)}else if(partMap){counts.full++;for(const mesh of n.fineMeshes)active.add('s'+mesh)}
   }
   if(glassOn)for(let i=0;i<meta.glass.length;i++)if(translatedBoundsVisible(meta.glass[i].bounds,a,0,c,planes))gids.push(i);
   planning.push({a,c,fids,gids,index:z*side+x})
  }
  // Expand source instances and upload only when the visible cluster cut
  // changes. Repeated camera draws with the same cut do not scan 693 parts.
  const key=side+'|'+actual.map(f=>f.id+f.kind).join(',')+'|'+planning.map(p=>p.index+':'+p.fids.join(',')+'/'+p.gids.join(',')).join(';');
  let result;if(key===lastKey){result={triangles:lastStats.triangles,batches:lastStats.batches,instances:lastStats.instances}}else{
   for(const {a,c,fids,gids} of planning){
    for(const i of fids){const f=actual[i],n=nodes[f.id];if(f.kind==='proxy')add('p'+f.id,proxy(f.id),a,0,c);
     else if(partMap){for(const p of n.parts){const mesh=partMap.ids[p],matrix=partMap.views[p];add('s'+mesh,fine(mesh),a,0,c,matrix)}}
    }
    for(const i of gids)add('g'+i,glass(i),a,0,c)
   }result=sync(groups);lastKey=key;
  }
  const used=performance.now()-start;
  for(const id of active){const p=known.get(id);if(p)p.used=generation}
  if(partMap&&!needMap)partMap=null;
  // The active cut plus root fallback is protected. Drop all fine meshes when
  // no detailed leaf needs them, and bound unneeded cached geometry.
  for(const [key] of known)if((key.startsWith('s')&&!needMap||key.startsWith('p')&&(mode==='full'||exactClose||actual.length===1&&actual[0].id===meta.root))&&!active.has(key)&&!wanted.has(key))dropGeometry(key);
  let retained=[...known.values()].reduce((s,d)=>s+bytes(d.geo),0);
  for(const [key,d] of [...known.entries()].sort((a,b)=>(a[1].used??0)-(b[1].used??0))){if(retained<=320000)break;if(!active.has(key)&&!wanted.has(key)){retained-=bytes(d.geo);dropGeometry(key)}}
  renderer.shadowMap.enabled=shadows;light.castShadow=shadows;
  const shadowSpan=2**Math.ceil(Math.log2(Math.max(10,Math.min(span*.9,side*10)))),sk=key+'|'+shadowSpan+'|'+shadows;
  if(sk!==lastShadowKey){Object.assign(light.shadow.camera,{left:-shadowSpan,right:shadowSpan,top:shadowSpan,bottom:-shadowSpan,near:.1,far:170});light.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;lastShadowKey=sk}
  const submit=performance.now();renderer.render(scene,camera);const end=performance.now();
  const decoded=[...known.values()].reduce((s,g)=>s+bytes(g.geo),0),raw=[...packs.values()].reduce((s,p)=>s+p.buffer.byteLength,0)+(partMap?.buffer.byteLength??0),fineLoaded=[...known.keys()].filter(k=>k.startsWith('s')).length;
  const instanceBytes=[...batches.values()].reduce((s,b)=>s+b.mesh.instanceMatrix.array.byteLength,0);
  lastStats={...result,mode,span,pixelsPerUnit:px,visible:visible.length,objects:side*side,rootTests:side*side,frontier:actual.map(f=>({id:f.id,kind:f.kind,depth:nodes[f.id].geometry.pack})),usedNodes,...counts,sourceTriangles:meta.sourceTriangles,fullEquivalent:visible.length*meta.sourceTriangles,rawBytes:raw,decodedBytes:decoded,residentBytes:raw+decoded+instanceBytes,activeGeometryBytes:[...active].reduce((s,id)=>s+(known.has(id)?bytes(known.get(id).geo):0),0)+(partMap?.buffer.byteLength??0),instanceBytes,fineLoaded,fineTotal:meta.fine.filter(Boolean).length,masterLoaded:fineLoaded>0,packLevels:[...new Set([...known.values()].map(g=>g.pack))].sort(),pending:promises.size,loaded,streamedBytes,loadError,selectionMs:used,submitMs:end-submit,cpuMs:end-start,calls:renderer.info.render.calls,submittedTriangles:renderer.info.render.triangles,settled:ideal.length===actual.length&&ideal.every((f,i)=>f.id===actual[i].id&&f.kind===actual[i].kind)};
  return lastStats;
 }
 return {draw,stats:()=>lastStats};
}
