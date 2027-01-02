// Ambient attractions consume derived semantic activity descriptors. A
// renderer registry makes future activities independent of the rule engine.
import * as THREE from '../../vendor/three.module.min.js';
import {buildHouseholdObject,racePose} from '../model/index.js?v=0.17.39';
const COLORS=['#d57060','#609cad','#c3a75b','#84a66d'];
const tint=(color,tint)=>({color,material:'paint',tint});
export function createDirectAmbient(scene,library,painter){
 const root=new THREE.Group();root.visible=false;scene.add(root);
 const prototypes=[],batches=new Map(),surfaces=new Map(),surfaceMaterials=new Map(),pos=new THREE.Vector3(),quat=new THREE.Quaternion(),scale=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),world=new THREE.Matrix4(),tmp=new THREE.Matrix4();
 let active=false,count=0,activeCount=0,frames=0,positions=[],stripes=null,surfaceCount=0,raceMaster=null,raceMasterPart=null,releaseMaster=null;const teamColors=COLORS.map(c=>new THREE.Color(c));
 function sources(){
  if(!stripes){const g=new THREE.PlaneGeometry(.16,.14);g.rotateX(-Math.PI/2);stripes={geometry:g,material:new THREE.MeshBasicMaterial({color:'#fff4d8',side:THREE.DoubleSide}),local:new THREE.Matrix4(),overlay:false}}
  if(raceMaster||prototypes.length)return;
  for(const color of COLORS){
   const pieces=buildHouseholdObject('storybook-racer',{coral:tint('coral',color),metal:tint('stone','#465256')}).model.pieces,parts=[];
   for(const p of pieces){const m=library.meshFor({...p,smallFacade:true,smallDetail:true});m.updateMatrix();painter.update(m,p.art);parts.push({geometry:m.geometry,material:m.material,local:m.matrix.clone(),overlay:false});
    for(const c of m.children){c.updateMatrix();parts.push({geometry:c.geometry,material:c.material,local:m.matrix.clone().multiply(c.matrix),overlay:true})}
   }prototypes.push(parts)
  }
 }
 function batch(part){
  const key=part.geometry.id+':'+part.material.id;let b=batches.get(key);if(!b){b={part,items:[],used:0,mesh:null,cap:0};batches.set(key,b)}return b
 }
 function record(part,matrix,team=null){const b=batch(part),i=b.used++;if(!b.items[i])b.items[i]=new THREE.Matrix4();b.items[i].multiplyMatrices(matrix,part.local);if(team!==null)(b.colors??=[])[i]=teamColors[team]}
 function setMaster(source,store){
  if(raceMaster===source)return;
  if(raceMasterPart){const k=raceMasterPart.geometry.id+':'+raceMasterPart.material.id,b=batches.get(k);if(b?.mesh){root.remove(b.mesh);b.mesh.dispose()}batches.delete(k);raceMasterPart.material.dispose();releaseMaster?.();raceMasterPart=null}
  raceMaster=source??null;releaseMaster=null;if(!source)return;
  store.retain(source);releaseMaster=()=>store.release(source);
  // Four distinct car colors with ONE geometry and one instanced draw.
  // Only the two authored body pigments change; tires, frosting, lamps
  // and glass preserve their approved vertex colors.
  const material=source.material.clone();material.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
 #ifdef USE_COLOR
 vec3 pigment=color.rgb;
 if(distance(pigment,vec3(206.,59.,73.)/255.)<.005)vColor.rgb=instanceColor.rgb;
 else if(distance(pigment,vec3(125.,17.,32.)/255.)<.005)vColor.rgb=instanceColor.rgb*.47;
 else vColor.rgb=pigment;
 #endif
#endif`)
  };material.customProgramCacheKey=()=> 'storybook-racer-team-pigments-v1';raceMasterPart={geometry:source.geometry,material,local:new THREE.Matrix4(),overlay:false,team:true}
 }
 // Explicit renderer registered under the same activity type as the recipe.
 // The activity facts do not know about three.js, objects, or animation time.
 const handlers=new Map([['race',(route,time)=>{
  const colors=prototypes,carScale=route.carScale??.42;
  for(let i=0;i<4;i++){
   const lane=(i<2?-1:1)*(route.laneWidth??.235),phase=i<2?.02+i*.5:.26+(i-2)*.5,speed=i<2?2.4:2.98,p=racePose(route,route.length*phase+time*speed,lane);
   world.compose(pos.set(p.x,.044,p.z),quat.setFromAxisAngle(up,p.yaw),scale.setScalar(carScale));positions.push([p.x,p.z]);if(raceMasterPart)record(raceMasterPart,world,i);else for(const part of colors[i])record(part,world);count++;
  }
  const mark=racePose(route,1.4);for(let row=0;row<2;row++)for(let col=0;col<6;col++)if((row+col)%2===0){const p=racePose(route,1.4+row*.14,-.4+col*.16);world.compose(pos.set(p.x,.043,p.z),quat.setFromAxisAngle(up,mark.yaw),scale.setScalar(1));record(stripes,world)}
 }]]);
 // Enclosed ground is a shared semantic surface, not more authored
 // objects or a special-purpose handcrafted park. Triangulate only when
 // its actual graph region changes. The underlying town remains editable.
 const groundStyles={park:{color:'sage',material:'grass',tint:'#98bc7e'},courtyard:{color:'cream',material:'paving',tint:'#d4c5a9'}};
 function surface(a){
  let m=surfaces.get(a.id);if(m&&m.userData.regionGeometry===(a.geometryId??a.id))return m;if(m){root.remove(m);m.geometry.dispose();surfaces.delete(a.id)}
  const p=a.samples.slice(0,-1),points=p.map(([x,z])=>new THREE.Vector2(x,z)),faces=THREE.ShapeUtils.triangulateShape(points,[]),vertices=[],uv=[];
  for(const face of faces){const v=face.map(i=>p[i]);const cross=(v[1][0]-v[0][0])*(v[2][1]-v[0][1])-(v[1][1]-v[0][1])*(v[2][0]-v[0][0]);if(cross>0)[v[1],v[2]]=[v[2],v[1]];for(const [x,z] of v){vertices.push(x,-.011,z);uv.push(x,z)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  let mat=surfaceMaterials.get(a.type);if(!mat){mat=library.meshFor({shape:'slab',size:[1,1,1],position:[0,0,0],...groundStyles[a.type]}).material;surfaceMaterials.set(a.type,mat)}
  m=new THREE.Mesh(g,mat);m.userData.regionGeometry=a.geometryId??a.id;m.receiveShadow=true;root.add(m);surfaces.set(a.id,m);return m
 }
 function hide(){setMaster(null);root.visible=false;active=false;count=activeCount=surfaceCount=0;positions=[]}
 function update(activities,now,visible,enabled=true,allowMoving=true,store=null){
  if(!enabled||!activities?.length){if(!activities?.length){for(const m of surfaces.values()){root.remove(m);m.geometry.dispose()}surfaces.clear()}hide();return false}
  const routes=activities.filter(a=>(groundStyles[a.type]||allowMoving&&handlers.has(a.type))&&visible([a.bounds[0],a.bounds[2],a.bounds[1],a.bounds[3],.8])).slice(0,16);
  if(!routes.length){hide();return false}
  setMaster(routes.some(a=>a.type==='race')?store?.selection('storybook-racer')??null:null,store);
  for(const b of batches.values())b.used=0;positions=[];count=0;activeCount=surfaceCount=0;const keep=new Set();
  for(const a of routes){if(groundStyles[a.type]){surface(a);keep.add(a.id);surfaceCount++}else{sources();handlers.get(a.type)(a,now/1000)}activeCount++}
  for(const [id,m] of surfaces)if(!keep.has(id)){root.remove(m);m.geometry.dispose();surfaces.delete(id)}
  for(const b of batches.values()){
   const n=b.used;if(!n){if(b.mesh)b.mesh.count=0;continue}
   if(!b.mesh||b.cap<n){
    if(b.mesh){root.remove(b.mesh);b.mesh.dispose()}b.cap=Math.max(8,2**Math.ceil(Math.log2(n)));
    const m=b.mesh=new THREE.InstancedMesh(b.part.geometry,b.part.material,b.cap);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=false;m.receiveShadow=true;if(b.part.overlay)m.renderOrder=1;root.add(m)
   }
   b.mesh.count=n;for(let i=0;i<n;i++){b.mesh.setMatrixAt(i,b.items[i]);if(b.part.team)b.mesh.setColorAt(i,b.colors[i])}b.mesh.instanceMatrix.needsUpdate=true;if(b.mesh.instanceColor)b.mesh.instanceColor.needsUpdate=true;
  }
  root.visible=true;active=count>0;frames++;return active
 }
 return Object.freeze({root,hide,update,stats:()=>({ambientCars:count,ambientMasterCars:raceMaster?count:0,ambientActivities:activeCount,ambientSurfaces:surfaceCount,ambientFrames:frames,ambientPositions:positions,ambientActive:active}),dispose(){hide();for(const b of batches.values())if(b.mesh){root.remove(b.mesh);b.mesh.dispose()}batches.clear();for(const m of surfaces.values()){root.remove(m);m.geometry.dispose()}surfaces.clear();stripes?.geometry.dispose();stripes?.material.dispose();scene.remove(root)}})
}
