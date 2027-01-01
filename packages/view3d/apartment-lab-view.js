// Separate prototype: real checked tower shell recipes, alternate facades,
// and slow per-room morphs. Authored plans are never changed by recognition.
import * as THREE from '../../vendor/three.module.min.js';
import {buildDirectAssetDetails,buildHouseholdObject,directAssetKey,directWorld,directTop,towerKey} from '../model/index.js?v=0.17.5-apartment1';
import {cameraFrame} from '../camera/index.js?v=0.17.5';
import {createPieceLibrary} from './pieces.js?v=0.17.5-race1';
import {createSurfacePainter} from './surface-paint.js?v=0.17.5';
const CELL=2.5,STORY=2,STEP=355,DURATION=560;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t);
const blockKey=(x,z,y)=>x+','+z+','+y;
const tr=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
export function createApartmentLabView(canvas,invalidate=()=>{}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true}),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(),ray=new THREE.Raycaster();
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene.background=new THREE.Color('#c7d7aa');scene.add(new THREE.HemisphereLight(0xfff7e9,0xa9b79d,2.35));
 const sun=new THREE.DirectionalLight(0xffedcf,2.3);sun.position.set(-22,38,26);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:95});sun.shadow.mapSize.set(1024,1024);scene.add(sun);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshStandardMaterial({color:'#b7cd97',roughness:.94}));ground.rotation.x=-Math.PI/2;ground.position.y=-.04;ground.receiveShadow=true;scene.add(ground);
 const library=createPieceLibrary({onMaterialReady:()=>{renderer.shadowMap.needsUpdate=true;invalidate()}}),painter=createSurfacePainter();
 const cache=new Map(),records=new Map(),batches=new Map(),roots=new Map(),tmp=new THREE.Matrix4(),floorMatrix=new THREE.Matrix4(),centerMatrix=new THREE.Matrix4(),scaleMatrix=new THREE.Matrix4(),backMatrix=new THREE.Matrix4(),usedKeys=new Set();
 let plan=null,lastView=null,draws=0,serial=0,transitions=0,swaps=[],batchDirty=true,waveOrder=[];
 function source(piece,owned=null){
  const small=piece.size.every(x=>x<=.75),m=library.meshFor({...piece,smallFacade:small,smallDetail:small});m.updateMatrix();painter.update(m,piece.art);if(owned)owned.push(m);
  const out=[{geometry:m.geometry,material:m.material,local:m.matrix.clone(),overlay:false}];
  for(const child of m.children){child.updateMatrix();out.push({geometry:child.geometry,material:child.material,local:m.matrix.clone().multiply(child.matrix),overlay:true})}return out;
 }
 function getShell(p,apartment){
  const recipe=apartment?{...p,style:'townhouse',variant:0,color:p.color}:p,key=(apartment?'apartment:':'house:')+directAssetKey(recipe);
  usedKeys.add(key);if(cache.has(key))return cache.get(key).groups;
  const d=buildDirectAssetDetails(recipe,{exterior:true}),groups=new Map(),owned=[];
  for(const piece of d.model.pieces){const o=d.owners[piece.id];if(!o)continue;const id=blockKey(o.x,o.z,o.y);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(...source(piece,owned))}
  cache.set(key,{groups,owned});return groups;
 }
 const balcony=buildHouseholdObject('apartment-balcony',{blue:{color:'azure',material:'paint',tint:'#5c969c'}}).model.pieces.flatMap(p=>source(p));
 const mailbox=buildHouseholdObject('apartment-mailboxes').model.pieces.flatMap(p=>source(p));
 function offsetParts(list,m){return list.map(p=>({...p,local:m.clone().multiply(p.local)}))}
 function target(record,desired,at,origin){
  if(record.target===desired)return;
  record.from=record.progress;record.target=desired;record.start=at+Math.min(1200,Math.hypot(record.center[0]-origin[0],record.center[1]-origin[1])*135)+record.y*STEP;record.end=record.start+DURATION;record.changed=false
 }
 function sync(next,recognizer,origin,now,preview=true){
  const old=new Map(records);records.clear();roots.clear();usedKeys.clear();plan=next;
  for(const p of next.places){
   if(p.kind!=='house')continue;
   const root=tr(p.anchor[0],0,p.anchor[1]).multiply(new THREE.Matrix4().makeRotationY(p.yaw));roots.set(p.id,root);
   const normal=getShell(p,false),apt=getShell(p,true),base=new Set(p.cells.map(c=>c.join(',')));
   for(const cell of p.cells){
    const [cx,cz]=cell,center=directWorld(p,cx*CELL,cz*CELL),status=recognizer.get(towerKey(p.id,cell)),isApt=preview&&!!status?.apartment;
    const neighbors=recognizer.neighbors(towerKey(p.id,cell)),clear=(dx,dz)=>!neighbors.some(n=>{if(n.key===towerKey(p.id,cell))return false;const a=n.center[0]-center[0],b=n.center[1]-center[1],front=a*dx+b*dz,side=Math.abs(a*dz-b*dx);return front>0&&front<3.25&&side<2.15});const front=clear(Math.sin(p.yaw),Math.cos(p.yaw)),right=clear(Math.cos(p.yaw),-Math.sin(p.yaw));
    for(let y=0;y<=directTop(p,cell);y++){
     const local=blockKey(cx,cz,y),key=p.id+':'+local,r=old.get(key)??{key,progress:0,target:0,from:0,start:0,end:0,changed:true};r.center=center;r.y=y;r.place=p.id;r.cx=cx;r.cz=cz;r.normal=normal.get(local)??[];r.apt=[...(apt.get(local)??[])];
     // Facade ornaments are independent catalog assets. A neighboring
     // local room blocks that facade; omit external trim on occupied sides.
     if(y>0&&front&&!base.has(cx+','+(cz+1)))r.apt.push(...offsetParts(balcony,tr(cx*CELL,y*STORY+.23,cz*CELL+1.58)));
     if(y>0&&right&&!base.has((cx+1)+','+cz))r.apt.push(...offsetParts(balcony,tr(cx*CELL+1.58,y*STORY+.23,cz*CELL).multiply(new THREE.Matrix4().makeRotationY(Math.PI/2))));
     if(y===0&&front&&!base.has(cx+','+(cz+1)))r.apt.push(...offsetParts(mailbox,tr(cx*CELL-.9,.05,cz*CELL+1.48).multiply(new THREE.Matrix4().makeScale(.7,.7,.7))));
     target(r,isApt?1:0,now,origin);records.set(key,r);
    }
   }
  }
  // Retire use-specific paint geometry after the existing instance batches
  // are replaced on the next draw; shared primitives and assets persist.
  for(const [k,c] of cache)if(!usedKeys.has(k)){for(const m of c.owned)painter.remove(m);cache.delete(k)}
  waveOrder=[...records.values()].sort((a,b)=>a.start-b.start||a.y-b.y);batchDirty=true;renderer.shadowMap.needsUpdate=true;
 }
 function batchKey(p){return p.geometry.id+':'+p.material.id}
 function allocate(){
  for(const b of batches.values()){scene.remove(b.mesh);b.mesh.dispose()}batches.clear();
  // Allocate once for both possible representations. Every animation frame
  // uses bounded existing buffers; no new geometry or material is built.
  const caps=new Map();for(const r of records.values())for(const p of [...r.normal,...r.apt]){const k=batchKey(p);let b=caps.get(k);if(!b){b={...p,cap:0};caps.set(k,b)}b.cap++}
  for(const [k,b] of caps){const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.cap);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=!b.overlay;mesh.receiveShadow=true;if(b.overlay)mesh.renderOrder=1;mesh.count=0;scene.add(mesh);batches.set(k,{mesh,count:0})}
  batchDirty=false;
 }
 function cameraSetup(view){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(view===lastView&&canvas.width===Math.round(w*renderer.getPixelRatio())&&canvas.height===Math.round(h*renderer.getPixelRatio()))return;
  renderer.setSize(w,h,false);const fr=cameraFrame(view,w/h);camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.near=.1;camera.far=fr.far??400;camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateMatrixWorld();camera.updateProjectionMatrix();lastView=view;
 }
 function draw(view,now){
  cameraSetup(view);let active=false,changed=false,swapped=false;
  if(batchDirty){allocate();changed=true}
  for(const r of waveOrder){
   if(r.progress===r.target)continue;active=true;if(now<r.start)continue;
   const t=clamp((now-r.start)/(r.end-r.start)),before=r.progress,desired=r.from+(r.target-r.from)*ease(t);
   // Even a slow frame may reveal only one changed room; never jump
   // over the visible wave because the renderer was busy.
   let next=before+clamp(desired-before,-.34,.34);
   if((before>=.5)!==(next>=.5)&&swapped)next=before>=.5?.501:.499;
   r.progress=next;changed||=next!==before;
   if((before>=.5)!==(next>=.5)){swaps.push({key:r.key,apartment:next>=.5,t:Math.round(now)});if(swaps.length>100)swaps.shift();serial++;swapped=true}
   if(Math.abs(r.target-r.progress)<1e-9)r.progress=r.target;
  }
  if(changed||draws===0){
   for(const b of batches.values())b.count=0;
   for(const r of records.values()){
    const shown=r.progress>=.5?r.apt:r.normal,bulge=Math.sin(Math.PI*r.progress),sy=1-.095*bulge,sx=1+.045*bulge,centerY=r.y*STORY+1;
    floorMatrix.copy(roots.get(r.place)).multiply(centerMatrix.makeTranslation(r.cx*CELL,centerY,r.cz*CELL)).multiply(scaleMatrix.makeScale(sx,sy,sx)).multiply(backMatrix.makeTranslation(-r.cx*CELL,-centerY,-r.cz*CELL));
    for(const p of shown){const b=batches.get(batchKey(p));b.mesh.setMatrixAt(b.count++,tmp.multiplyMatrices(floorMatrix,p.local))}
   }
   for(const b of batches.values()){b.mesh.count=b.count;b.mesh.instanceMatrix.needsUpdate=true}
  }
  if(!active&&transitions){renderer.shadowMap.needsUpdate=true}
  transitions=active?1:0;renderer.render(scene,camera);draws++;return active;
 }
 function pick(x,y,view){
  cameraSetup(view);const rect=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera);
  let best=null,dist=Infinity;for(const p of plan?.places??[])if(p.kind==='house')for(const cell of p.cells){const [cx,cz]=directWorld(p,cell[0]*CELL,cell[1]*CELL),h=(directTop(p,cell)+1)*STORY+.3,b=new THREE.Box3(new THREE.Vector3(cx-1.28,0,cz-1.28),new THREE.Vector3(cx+1.28,h,cz+1.28)),pt=ray.ray.intersectBox(b,new THREE.Vector3());if(pt){const d=pt.distanceTo(ray.ray.origin);if(d<dist){dist=d;best={place:p,cell,point:[cx,cz]}}}}
  return best
 }
 return Object.freeze({sync,draw,pick,stats:()=>({draws,serial,swaps:[...swaps],blocks:[...records.values()].map(r=>({key:r.key,place:r.place,y:r.y,progress:r.progress,target:r.target})),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,batches:batches.size})})
}
