// The showcase uses the ordinary checked asset catalog and shared primitives.
// A single detail level changes small primitive tessellation, not authored parts.
import * as THREE from '../../vendor/three.module.min.js';
import {buildHouseholdObject,householdSpecs,GARDEN_ART_LAYOUT} from '../model/index.js?v=0.17.32';
import {cameraFrame} from '../camera/index.js?v=0.17.32';
import {createPieceLibrary} from './pieces.js?v=0.17.32';
import {loadBotanicalMeshes} from './botanical-meshes.js?v=0.17.32';
import {createSurfacePainter} from './surface-paint.js?v=0.17.32';
const matrix=(x,y,z,angle=0,scale=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle),new THREE.Vector3(scale,scale,scale));
export async function createGardenArtView(canvas,{onReady=()=>{},compact=true,primitive=false}={}){
 const sculpted=primitive?null:await loadBotanicalMeshes({full:!compact});
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true}),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera();
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 scene.background=new THREE.Color('#e9e5d9');scene.add(new THREE.HemisphereLight(0xf6f9e7,0x95a58c,1.75));
 const light=new THREE.DirectionalLight(0xfff4e4,2.1);light.position.set(-12,20,13);light.castShadow=true;
 Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:55});light.shadow.mapSize.set(2048,2048);light.shadow.normalBias=.026;light.shadow.bias=-.00025;light.shadow.radius=3;scene.add(light);
 const library=createPieceLibrary({onMaterialReady:()=>{renderer.shadowMap.needsUpdate=true;onReady()}}),painter=createSurfacePainter(),templates=new Map(),models=new Map(),groups=new Map();
 let selection='garden',selectionEpoch=0,active=null,frames=0,calls=0,triangles=0,pieces=0,batches=0;
 const modelFor=id=>{if(!models.has(id))models.set(id,buildHouseholdObject(id).model);return models.get(id)};
 function template(id,low){
  const key=id+':'+low;if(templates.has(key))return templates.get(key);
  const out=[];
  if(sculpted?.has(id)){const source=sculpted.get(id,low?'town':'close');out.push({...source,local:new THREE.Matrix4(),overlay:false});templates.set(key,out);return out}
  for(const part of modelFor(id).pieces){
   const small=low&&Math.max(...part.size)<=.82,mesh=library.meshFor({...part,smallFacade:small,smallDetail:small});
   mesh.updateMatrix();painter.update(mesh,part.art);out.push({geometry:mesh.geometry,material:mesh.material,local:mesh.matrix.clone(),overlay:false});
   for(const child of mesh.children){child.updateMatrix();out.push({geometry:child.geometry,material:child.material,local:mesh.matrix.clone().multiply(child.matrix),overlay:true})}
  }templates.set(key,out);return out
 }
 const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.95});
 const materials={grass:mat('#a7bf88'),soil:mat('#a99a74'),path:mat('#e0cfad'),trim:mat('#c4b391'),base:mat('#c5d1b4'),pond:mat('#bac3aa')};
 function surface(group,geometry,material,x,y,z){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.receiveShadow=true;group.add(m);return m}
 function rect(group,x,z,w,d,y,material){const m=surface(group,new THREE.PlaneGeometry(w,d),material,x,y,z);m.rotation.x=-Math.PI/2;return m}
 function disc(group,x,z,w,d,y,material){const g=new THREE.CircleGeometry(1,48);const m=surface(group,g,material,x,y,z);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);return m}
 const floor=rect(scene,0,0,200,200,-.27,materials.base);
 function makeGroup(id,low){
  const group=new THREE.Group(),batch=new Map(),layout=id==='garden'?GARDEN_ART_LAYOUT:[{id,x:0,z:0,scale:1,yaw:0}];let pieceCount=0;
  function record(q){const root=matrix(q.x,0,q.z,q.yaw,q.scale);pieceCount+=householdSpecs[q.id].partCount;
   for(const part of template(q.id,low)){const k=part.geometry.id+':'+part.material.id;let b=batch.get(k);if(!b){b={...part,transforms:[]};batch.set(k,b)}b.transforms.push(root.clone().multiply(part.local))}
  }
  if(id==='garden'){
   // Continuous soil beds, lawn, a broad approach and a ring around the pond.
   const slab=surface(group,new THREE.BoxGeometry(11.65,.25,10.2),materials.grass,0,-.15,-.55);slab.castShadow=true;
   rect(group,0,0,11.60,10.16,-.017,materials.grass);
   rect(group,0,3.3,1.74,2.9,-.009,materials.path);
   disc(group,0,-.1,3.15,2.14,-.008,materials.trim);disc(group,0,-.1,2.97,1.96,-.006,materials.path);
   disc(group,0,-.12,1.87,1.36,-.004,materials.grass);
   rect(group,0,-2.22,1.46,1.0,-.009,materials.path);
   rect(group,-3.23,2.64,3.6,.96,-.006,materials.soil);rect(group,3.23,2.64,3.6,.96,-.006,materials.soil);
   rect(group,-3.23,-3.51,3.92,2.8,-.008,materials.soil);rect(group,3.23,-3.51,3.92,2.8,-.008,materials.soil);
   // Tapered pebble paving in the orchard, not a separate scatter of objects.
   // The actual stepping-stone assets now provide this walk.
  }else{
   const spec=householdSpecs[id],w=Math.max(spec.foot[0],spec.foot[1])+.75;
   const plinth=surface(group,new THREE.CylinderGeometry(w*.59,w*.62,.18,64),materials.grass,0,-.095,0);plinth.castShadow=true;
  }
  for(const q of layout)record(q);
  for(const b of batch.values()){
   const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.transforms.length);b.transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=!b.overlay;mesh.receiveShadow=true;mesh.renderOrder=b.overlay?1:0;group.add(mesh);
  }
  return {group,pieces:pieceCount,batches:batch.size};
 }
 function show(id,low){if(active)scene.remove(active.group);const key=id+':'+low;if(!groups.has(key))groups.set(key,makeGroup(id,low));active=groups.get(key);scene.add(active.group);pieces=active.pieces;batches=active.batches;renderer.shadowMap.needsUpdate=true;onReady()}
 let detailReady=true;
 function select(id){if(!householdSpecs[id]&&id!=='garden')throw Error('Unknown garden object');selection=id;const epoch=++selectionEpoch;detailReady=id==='garden'||!sculpted?.has(id);
  show(id,id==='garden'?compact:!!sculpted?.has(id));
  if(!detailReady)sculpted.prepare(id,'close').then(()=>{if(epoch!==selectionEpoch)return;show(id,false);detailReady=true;onReady()}).catch(error=>{console.error(error);detailReady=false});
 }
 function draw(view){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  const f=cameraFrame(view,w/h);camera.left=-f.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=f.verticalSpan/2;camera.bottom=-camera.top;camera.near=.1;camera.far=400;camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateProjectionMatrix();
  renderer.render(scene,camera);frames++;calls=renderer.info.render.calls;triangles=renderer.info.render.triangles;
 }
 select('garden');return Object.freeze({select,draw,stats:()=>({selection,detailReady,frames,calls,triangles,pieces,batches,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,...library.stats(),...sculpted?.stats()})})
}
