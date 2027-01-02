// Experimental interior representation: same checked household placements,
// independent portable masters. Start with the resident authored cover;
// finer packets never reintroduce primitive fallback or change save state.
import * as T from '../../vendor/three.module.min.js';
import {directStorybookPlacements,directFurnitureSupports} from '../model/index.js?v=0.17.39';
import {cageFurniturePose,settledFurniturePose} from './direct-warp.js?v=0.17.39';
const near=(a,b)=>Math.abs(a-b)<1e-6;
function placedBounds(origin,turn,bounds,scale=1){
 const [x,y,z]=origin,[sx,sy,sz]=Array.isArray(scale)?scale:[scale,scale,scale],cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn],box=[Infinity,y+bounds[1]*sy,Infinity,-Infinity,y+bounds[4]*sy,-Infinity];
 for(const a of [bounds[0],bounds[3]])for(const b of [bounds[2],bounds[5]]){const u=x+a*sx*cos+b*sz*sin,v=z-a*sx*sin+b*sz*cos;box[0]=Math.min(box[0],u);box[2]=Math.min(box[2],v);box[3]=Math.max(box[3],u);box[5]=Math.max(box[5],v)}
 return box;
}
const fits=(box,bounds)=>box.every((v,i)=>near(v,bounds[i])||(i<3?v>=bounds[i]:v<=bounds[i]));
export function storybookBoundsFit(placement,bounds){return fits(placedBounds(placement.origin,placement.turn,bounds),placement.bounds)}
// A master without child attachment surfaces may be uniformly reduced
// and shifted horizontally by the smallest amount to fit its OLD checked
// aggregate envelope. Do not distort authored shapes, alter floor/support
// height, or move any declared cup/book/cushion support spots.
export function storybookFit(placement,bounds){
 // A rug has deliberately variable rectangular dimensions. Fit the
 // shared sculpted design to exactly the old slab, including thickness
 // so a table on the checked slab doesn't float over a thinner master.
 if(placement.fitMode==='rug'){
  const b=placement.bounds,turn=placement.turn,local=turn%2?[b[5]-b[2],b[4]-b[1],b[3]-b[0]]:[b[3]-b[0],b[4]-b[1],b[5]-b[2]],scale3=local.map((v,i)=>v/(bounds[i+3]-bounds[i]));
  if(!scale3.every(v=>Number.isFinite(v)&&v>0))return null;
  const q=placedBounds([0,0,0],turn,bounds,scale3),origin=[b[0]-q[0],b[1]-q[1],b[2]-q[2]];
  return fits(placedBounds(origin,turn,bounds,scale3),b)?{origin,scale:1,scale3}:null;
 }
 if(storybookBoundsFit(placement,bounds))return {origin:placement.origin,scale:1};
 if(placement.hasSpots!==false)return null;
 const b=placement.bounds,at=placement.origin,q=placedBounds([0,0,0],placement.turn,bounds),scale=Math.min(1,(b[3]-b[0])/(q[3]-q[0]),(b[5]-b[2])/(q[5]-q[2]),(b[4]-at[1])/Math.max(1e-8,q[4]));
 if(!Number.isFinite(scale)||scale<.85||Math.abs(q[1])>1e-4)return null;
 const x=Math.max(b[0]-q[0]*scale,Math.min(b[3]-q[3]*scale,at[0])),z=Math.max(b[2]-q[2]*scale,Math.min(b[5]-q[5]*scale,at[2])),origin=[x,at[1],z];
 return fits(placedBounds(origin,placement.turn,bounds,scale),b)?{origin,scale}:null;
}
export function createStorybookFurniture({store,invalidate=()=>{},onChange=()=>{}}={}){
 if(!store)throw Error('Shared storybook source store required');
 let last=null,disposed=false,instances=0,replaced=0,eligible=0,streamedBefore=null;
 const states=new Map(),idsUsed=new Set(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 function maskSource(source,hide){if(!!source.mesh.userData.storybookHidden===hide)return;if(hide)source.mesh.userData.storybookHidden=true;else delete source.mesh.userData.storybookHidden;for(const link of source.item.links??[])if(link.batch)link.batch.storyDirty=true}
 function restore(item){for(const source of item.sources){maskSource(source,false);source.mesh.visible=source.visible;source.mesh.castShadow=source.cast}}
 function removeItem(state,key,item){restore(item);state.group.remove(item.mesh);item.mesh.material.dispose();store.release(item.data);state.items.delete(key);state.batchDirty=true;onChange()}
 function disposeBatch(state,b){state.group.remove(b.mesh);b.mesh.dispose();b.mesh.material.dispose()}
 function clearBatches(state){for(const b of state.batches.values())disposeBatch(state,b);state.batches.clear()}
 function clear(f){const state=states.get(f);if(!state)return;last=null;for(const v of state.partial??[]){maskSource({mesh:v.mesh,item:v},false);v.mesh.visible=v.mesh.material.opacity>.012;v.mesh.castShadow=v.mesh.material.opacity>.25}clearBatches(state);for(const [key,item] of state.items)removeItem(state,key,item);f.group.remove(state.group);states.delete(f)}
 function syncBatches(state){
  if(!state.large)return;
  if(state.batchDirty){
   const groups=new Map(),next=new Map();
   for(const item of state.items.values()){
    const o=item.sources[0].mesh.userData.directPieceOwner,k=[item.data.geometry.uuid,item.sources[0].item.mask,Math.floor(o.x/2),Math.floor(o.z/2)].join(':'),list=groups.get(k)??[];list.push(item);groups.set(k,list)
   }
   for(const [key,list] of groups){
    const prior=state.batches.get(key);if(prior&&prior.list.length===list.length&&list.every((item,i)=>item===prior.list[i]&&item.poseRevision===prior.revisions[i])){next.set(key,prior);continue}
    if(prior)disposeBatch(state,prior);
    const first=list[0].mesh,m=new T.InstancedMesh(first.geometry,first.material.clone(),list.length);m.receiveShadow=true;
    for(let i=0;i<list.length;i++)m.setMatrixAt(i,list[i].mesh.matrix);
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();state.group.add(m);next.set(key,{mesh:m,ref:first,list,revisions:list.map(item=>item.poseRevision)})
   }
   for(const [key,b] of state.batches)if(!next.has(key))disposeBatch(state,b);state.batches=next;state.batchDirty=false;onChange()
  }
  for(const {mesh,ref} of state.batches.values()){mesh.visible=ref.visible;mesh.castShadow=ref.castShadow;mesh.material.opacity=ref.material.opacity;mesh.material.depthWrite=ref.material.depthWrite;if(mesh.material.transparent!==ref.material.transparent){mesh.material.transparent=ref.material.transparent;mesh.material.needsUpdate=true}}
 }
 function sync(focuses,shapeOwner,px=100){
  if(disposed)return;const fsAll=[...focuses],stamps=fsAll.flatMap(f=>[f,f.o.record,f.storybookCageField,f.details,f.storybookPreviewDetails,f.alpha,f.level,f.deferred,f.pending?.cursor??-1,f.meshes.length,f.compactPending,f.renderDetail,f.renderWaveActive]);
  if(last&&last.px===px&&last.shapeOwner===shapeOwner&&last.revision===store.revision()&&last.stamps.length===stamps.length&&stamps.every((v,i)=>v===last.stamps[i]))return;
  instances=0;replaced=0;eligible=0;idsUsed.clear();const desired=new Map(),prepared=[];
  const fs=fsAll.filter(f=>f.alpha>.03);
  const alive=new Set(fs);for(const f of states.keys())if(!alive.has(f))clear(f);
  for(const f of fs){
   const p=f.o.record,details=f.pending?.d??f.storybookPreviewDetails??f.details,poses=directStorybookPlacements(details);if(!poses.length)continue;
   let state=states.get(f);
   if(state&&state.details!==details){clear(f);state=null}
   if(!state){state={group:new T.Group(),items:new Map(),details,poses:new Map(),record:null,fitCache:new Map(),large:f.large,batchDirty:true,batches:new Map(),source:new Map(),partial:new Set(),sourceStamp:null,poseByPiece:null,activePoses:new Set(),seenStoryIds:0};f.group.add(state.group);states.set(f,state)}
   const stamp=f.pending?.cursor??f.meshes;
   if(stamp!==state.sourceStamp){const j=f.pending;
    state.source=j?j.storySources:new Map(f.meshes.filter(v=>!v.removed&&v.mesh.userData.directPieceId&&v.mesh.userData.directPieceOwner?.part.startsWith('furniture-')).map(v=>[v.mesh.userData.directPieceId,v]));
    if(j){state.poseByPiece??=new Map(poses.flatMap(q=>q.ids.map(id=>[id,q])));for(;state.seenStoryIds<j.storyIds.length;state.seenStoryIds++){const q=state.poseByPiece.get(j.storyIds[state.seenStoryIds]);if(q)state.activePoses.add(q)}}
    state.sourceStamp=stamp}
   const deformed=p.cage||p.bend||p.joints||p.flexNodes,supports=deformed?directFurnitureSupports(details):null,field=p.cage?f.storybookCageField:null;
   if(state.record!==p||state.field!==field){state.poses.clear();state.record=p;state.field=field}
   // The ordinary focus mask is authoritative. It has already been
   // applied to primitive materials; follow its exact opacity/level.
   const wantedKeys=new Set(),candidates=[],partial=new Set();
   for(const q of f.pending?state.activePoses:poses){const key=q.ids[0],sourceItems=q.ids.map(id=>state.source.get(id)),available=sourceItems.filter(Boolean);if(!available.length)continue;
    const first=available[0].mesh,owner=first.userData.directPieceOwner;
    if(!owner||supports&&!supports.has(q.ids[0])||p.cage&&!field)continue;
    const spec=store.spec(q.kind);let fit=state.fitCache.get(q);if(fit===undefined&&spec){fit=storybookFit(q,spec.bounds);state.fitCache.set(q,fit)}
    if(!fit||!store.selection(q.kind))continue;
    eligible++;
    // Upper/lower floors keep the authored cover too, but only the
    // inspected floor drives expensive fine packet demand.
    const near=Math.abs(owner.y-f.level)<=1.01,exact=q.hasSpots||q.kind==='dining-rug';
    desired.set(q.kind,Math.max(desired.get(q.kind)??0,near?(exact?1000:px*1.4):.1));idsUsed.add(q.kind);
    if(available.length!==sourceItems.length){for(const v of available)partial.add(v);continue}
    wantedKeys.add(key);candidates.push({q,key,sourceItems,first,fit})
   }
   prepared.push({f,state,p,supports,field,candidates,wantedKeys,partial})
  }
  if(desired.size&&streamedBefore===null)streamedBefore=store.stats().natureMasterStreamedBytes;
  store.sync(desired,'furniture');
  for(const {state,p,supports,field,candidates,wantedKeys,partial} of prepared){
   for(const v of state.partial)if(!partial.has(v)){maskSource({mesh:v.mesh,item:v},false);v.mesh.visible=v.mesh.material.opacity>.012;v.mesh.castShadow=v.mesh.material.opacity>.25}
   for(const v of partial){maskSource({mesh:v.mesh,item:v},true);v.mesh.visible=false;v.mesh.castShadow=false}
   state.partial=partial;
   for(const {q,key,sourceItems,first,fit} of candidates){
    const data=store.selection(q.kind);if(!data)continue;let item=state.items.get(key);
    if(item&&item.data!==data){removeItem(state,key,item);item=null}
    if(!item){const mesh=new T.Mesh(data.geometry,material.clone());mesh.receiveShadow=true;if(!state.large)state.group.add(mesh);store.retain(data);item={mesh,data,sources:sourceItems.map(item=>({item,mesh:item.mesh,visible:item.mesh.visible,cast:item.mesh.castShadow})),record:null};state.items.set(key,item);state.batchDirty=true;onChange()}
    const mesh=item.mesh,alpha=first.material.opacity;mesh.material.opacity=alpha;if(mesh.material.transparent!==first.material.transparent){mesh.material.transparent=first.material.transparent;mesh.material.needsUpdate=true}mesh.material.depthWrite=first.material.depthWrite;
    const visible=alpha>.012,cast=visible&&alpha>.25;if(mesh.castShadow!==cast)onChange();mesh.visible=visible;mesh.castShadow=cast;
    if(item.record!==p||item.field!==field){mesh.position.fromArray(fit.origin);mesh.rotation.y=q.turn*Math.PI/2;if(fit.scale3)mesh.scale.fromArray(fit.scale3);else mesh.scale.setScalar(fit.scale);
     if(supports){const support=supports.get(q.ids[0]);if(!support)continue;let pose=state.poses.get(support);if(!pose){pose=field?cageFurniturePose(field,support):settledFurniturePose(p,support);state.poses.set(support,pose)}const [x,y,z]=fit.origin,dx=x-pose.x,dz=z-pose.z;
      mesh.position.set(pose.a+pose.scale*(dx*pose.c-dz*pose.s),pose.y+(y-pose.y)*pose.scale,pose.b+pose.scale*(dx*pose.s+dz*pose.c));mesh.rotation.y=q.turn*Math.PI/2-Math.atan2(pose.s,pose.c);if(fit.scale3)mesh.scale.fromArray(fit.scale3).multiplyScalar(pose.scale);else mesh.scale.setScalar(pose.scale*fit.scale)}
     item.record=p;item.field=field;item.poseRevision=(item.poseRevision??0)+1;mesh.updateMatrix();state.batchDirty=true;onChange()}
    // On a frame where focus opacity was not recalculated, remember the
    // original flags from the previous frame rather than the hidden values.
    for(const source of item.sources){source.visible=source.mesh.material.opacity>.012;source.cast=source.visible&&source.mesh.material.opacity>.25;maskSource(source,true);source.mesh.visible=false;source.mesh.castShadow=false}
    instances++;replaced+=sourceItems.length;
   }
   for(const [key,item] of state.items)if(!wantedKeys.has(key))removeItem(state,key,item);syncBatches(state)
  }
  last={px,shapeOwner,revision:store.revision(),stamps};
 }
 return {sync,clear,stats:()=>({storybookObjects:instances,storybookReplacedParts:replaced,storybookEligible:eligible,storybookSourceBytes:store.bytesFor(idsUsed),storybookStreamedBytes:streamedBefore===null?0:store.stats().natureMasterStreamedBytes-streamedBefore,storybookPending:store.stats().natureMasterPending,storybookFailures:store.stats().natureMasterFailures}),geometries:()=>store.geometriesFor(idsUsed),dispose(){disposed=true;for(const f of [...states.keys()])clear(f);store.sync(new Map(),'furniture');material.dispose()}}
}
