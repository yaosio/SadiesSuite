// A bounded living diorama. Geometry and catalog materials are reused; only
// existing car transforms and contact shadows change during animation.
import * as THREE from '../../vendor/three.module.min.js';
import {buildHouseholdObject,buildGrowthAsset,createRaceLoop,racePose,raceCarPose,RACE_CARS} from '../model/index.js?v=0.17.5-race1';
import {cameraFrame} from '../camera/index.js?v=0.17.5';
import {createPieceLibrary} from './pieces.js?v=0.17.5-race1';
import {createSurfacePainter} from './surface-paint.js?v=0.17.5';
const tint=(color,tint)=>({color,material:'paint',tint});
const matrix=(x,y,z,angle=0,scale=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),angle),new THREE.Vector3(scale,scale,scale));
export function createRaceLabView(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false}),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera();
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 scene.background=new THREE.Color('#bfd2a8');scene.add(new THREE.HemisphereLight(0xfff7e5,0xa3b89c,2.35));
 const sun=new THREE.DirectionalLight(0xffedcf,2.3);sun.position.set(-18,30,22);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:80});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.028;scene.add(sun);
 const library=createPieceLibrary({onMaterialReady:()=>{renderer.shadowMap.needsUpdate=true;dirty=true}}),painter=createSurfacePainter(),loop=createRaceLoop(),batches=new Map(),templates=new Map(),cars=[],sources=[];
 let dirty=true,frames=0,lastView=null,renderStats={calls:0,triangles:0};
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.88,...extra});
 function ground(){const m=new THREE.Mesh(new THREE.PlaneGeometry(500,500),mat('#adc790'));m.rotation.x=-Math.PI/2;m.receiveShadow=true;m.position.y=-.025;scene.add(m)}
 ground();
 function strip(low,high,y,colors,split=0){
  const positions=[],rgb=[],indices=[],segments=Math.ceil(loop.length/.15),cols=colors.map(c=>new THREE.Color(c));
  // Quads share the exact same centerline and normal: no gaps at the seam.
  for(let i=0;i<segments;i++){
   const a=i*loop.length/segments,b=(i+1)*loop.length/segments,c=cols[split?Math.floor(a/split)%cols.length:0];
   const vertices=[racePose(loop,a,low),racePose(loop,a,high),racePose(loop,b,high),racePose(loop,b,low)];
   for(const p of vertices){positions.push(p.x,y,p.z);rgb.push(c.r,c.g,c.b)}
   const k=i*4;indices.push(k,k+2,k+1,k,k+3,k+2)
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals();
  // Explicit top normals: all of the track is a horizontal ribbon.
  const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);
  const m=new THREE.Mesh(g,mat(0xffffff,{vertexColors:true,side:THREE.DoubleSide}));m.receiveShadow=true;scene.add(m)
 }
 strip(-1.7,1.7,.005,['#d9c4a1']);strip(-1.34,1.34,.035,['#687b79']);
 strip(-1.51,-1.3,.06,['#f6e7cd','#d77e6d'],.56);strip(1.3,1.51,.06,['#f6e7cd','#d77e6d'],.56);
 // The center line has dashes, not a solid barrier. Use exact strip poses.
 const dash=[],start=[];
 function roadQuad(s0,s1,a,b,output){const p=[racePose(loop,s0,a),racePose(loop,s0,b),racePose(loop,s1,b),racePose(loop,s1,a)];for(const i of [0,1,2,0,2,3])output.push(p[i].x,.045,p[i].z)}
 for(let s=0;s<loop.length-.5;s+=1.65)roadQuad(s,s+.72,-.027,.027,dash);
 for(let r=0;r<2;r++)for(let c=0;c<10;c++)if((r+c)%2===0)roadQuad(3+r*.22,3+(r+1)*.22,-1.3+c*.26,-1.3+(c+1)*.26,start);
 function markings(coords,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));scene.add(m)}
 markings(dash,'#ede2c7');markings(start,'#fff4da');
 function source(key,model){
  if(templates.has(key))return templates.get(key);
  const out=[];for(const piece of model.pieces){const small=piece.size.every(n=>n<=.8),mesh=library.meshFor({...piece,smallFacade:small,smallDetail:small});mesh.updateMatrix();painter.update(mesh,piece.art);sources.push(mesh);
   out.push({geometry:mesh.geometry,material:mesh.material,matrix:mesh.matrix.clone(),overlay:false});
   for(const child of mesh.children){child.updateMatrix();out.push({geometry:child.geometry,material:child.material,matrix:mesh.matrix.clone().multiply(child.matrix),overlay:true})}
  }templates.set(key,out);return out
 }
 function catalog(id,finishes={}){const key=id+':'+JSON.stringify(finishes);return templates.get(key)??source(key,buildHouseholdObject(id,finishes).model)}
 function record(parts,root){
  for(const p of parts){const key=p.geometry.id+'-'+p.material.id;let batch=batches.get(key);if(!batch){batch={...p,matrices:[]};batches.set(key,batch)}batch.matrices.push(root.clone().multiply(p.matrix))}
 }
 function prop(id,x,z,scale=1,yaw=0,y=0,finishes={}){record(catalog(id,finishes),matrix(x,y,z,yaw,scale))}
 function house(x,z,yaw,color,style='cottage'){const place={kind:'house',style,color,variant:0},key='home:'+style+':'+color;record(templates.get(key)??source(key,buildGrowthAsset(place)),matrix(x,0,z,yaw,.83))}
 // Grandstands are part of the ordinary catalog, as are each of the audience
 // figures. Seat heights are from the authored stand's three terrace rows.
 const crowdColors=['#d49684','#84aab8','#a8bc7c','#dfb567','#a685ae','#88b9ad'];
 for(let b=0;b<3;b++){
  const x=-4.8+b*3.5,z=-7.15,s=1.9;prop('spectator-stand',x,z,s);
  for(let row=0;row<3;row++)for(let j=0;j<5;j++){
   const shirt=crowdColors[(b*3+row*2+j)%crowdColors.length],cx=x+(j-2)*.49,cz=z+[.4,0,-.4][row]*s,cy=[.505,.745,.985][row]*s;
   prop('race-spectator',cx,cz,.68,((j%3)-1)*.11,cy,{hue:tint('sage',shirt),light:tint('cream',['#f2dec0','#e1b59b','#bca78e'][(j+row+b)%3])})
  }
 }
 // Pits and the little fair behind the circuit.
 prop('ticket-kiosk',7.9,-6.7,1.35,-.2);prop('street-clock',-9.3,-6.5,1.2);prop('market-stall',-1.9,6.9,1.23,Math.PI);prop('market-stall',1,6.6,1.23,Math.PI);prop('picnic-table',3.7,6,1.0,.18);
 prop('town-postbox',-5,6.2,1.1);prop('planter-trough',-3.5,6.3,1.05);prop('planter-trough',2.55,6.7,1.1);
 prop('parcel-crate',8.8,5.1,1.15);prop('race-barrier',9.4,3.4,1.2,Math.PI/2);prop('race-barrier',9.9,-.4,1.2,Math.PI/2);
 const startAt=racePose(loop,3.4,2.1);prop('race-start-totem',startAt.x,startAt.z,1.5,startAt.yaw+Math.PI/2);
 // Infield like a little garden, deliberately set back from the racing lanes.
 prop('garden-fountain',0,-.55,1.65);prop('garden-bench',-2.1,.6,1.1,Math.PI/2);prop('garden-bench',2.2,.4,1.1,-Math.PI/2);
 prop('flower-barrel',-3,-.4,1.15);prop('flower-barrel',3,-.6,1.15);
 for(const [x,z,s] of [[-5,.05,1.15],[5,.15,1.15],[-9.8,-4.6,1.6],[9.6,2.1,1.45],[-7,6.6,1.4],[6.4,6.4,1.4],[-8.8,-9.5,1.5],[7.4,-9.2,1.3]])prop('blossom-tree',x,z,s);
 for(const [x,z,s] of [[-10.5,2,1.5],[10.9,-2.9,1.5],[-5.8,-10,1.4],[4.8,-10,1.25]])prop('oak-tree',x,z,s);
 house(-8.5,-10.5,0,'cream','cottage');house(1.5,-10.5,.02,'sage','villa');house(9,-10.2,0,'coral','cottage');
 // Tiny standing spectators around the fair (not on the road).
 for(let i=0;i<8;i++)prop('race-spectator',-3.5+i*.91,7.85,.9,Math.PI+(i%3-.9)*.16,0,{hue:tint('sage',crowdColors[i%crowdColors.length])});
 for(const b of batches.values()){
  const mesh=new THREE.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=!b.overlay;mesh.receiveShadow=true;if(b.overlay)mesh.renderOrder=1;scene.add(mesh)
 }
 // Repeated cars share the same geometry and painted markings. Group the
 // actual moving parts into dynamic instance batches, not one draw per wheel.
 const carBatches=new Map();
 for(const car of RACE_CARS){
  const parts=catalog('storybook-racer',{coral:tint('coral',car.color),metal:tint('stone','#4f5657')}),index=cars.length;
  cars.push({car,pose:null,root:new THREE.Matrix4()});
  for(const part of parts){const key=part.geometry.id+'-'+part.material.id;let b=carBatches.get(key);if(!b){b={...part,slots:[]};carBatches.set(key,b)}b.slots.push({index,local:part.matrix})}
 }
 for(const b of carBatches.values()){
  b.mesh=new THREE.InstancedMesh(b.geometry,b.material,b.slots.length);b.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);b.mesh.frustumCulled=false;b.mesh.receiveShadow=true;if(b.overlay)b.mesh.renderOrder=1;scene.add(b.mesh);
 }
 // Small soft contact shadows move with the cars, not the full town shadow.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const ctx=shadowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,2,32,32,31);gradient.addColorStop(0,'rgba(31,42,37,.53)');gradient.addColorStop(1,'rgba(31,42,37,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const shadowTex=new THREE.CanvasTexture(shadowCanvas),shadow=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.28,1.48),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),cars.length);shadow.frustumCulled=false;scene.add(shadow);
 const carQ=new THREE.Quaternion(),carScale=new THREE.Vector3(.82,.82,.82),shadowQ=new THREE.Quaternion(),flatQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2),up=new THREE.Vector3(0,1,0),tempMatrix=new THREE.Matrix4(),tempPos=new THREE.Vector3(),tempScale=new THREE.Vector3(1,1,1);
 function draw(view,time){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(lastView!==view||dirty||canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio())){
   renderer.setSize(w,h,false);const fr=cameraFrame(view,w/h);camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.near=.1;camera.far=fr.far??400;camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();lastView=view;dirty=false;
  }
  cars.forEach((entry,i)=>{const p=entry.pose=raceCarPose(loop,entry.car,time);carQ.setFromAxisAngle(up,p.yaw);entry.root.compose(tempPos.set(p.x,.055,p.z),carQ,carScale);shadowQ.copy(carQ).multiply(flatQ);tempMatrix.compose(tempPos.set(p.x,.049,p.z),shadowQ,tempScale);shadow.setMatrixAt(i,tempMatrix)});shadow.instanceMatrix.needsUpdate=true;
  for(const b of carBatches.values()){b.slots.forEach(({index,local},i)=>b.mesh.setMatrixAt(i,tempMatrix.multiplyMatrices(cars[index].root,local)));b.mesh.instanceMatrix.needsUpdate=true;}
  renderer.render(scene,camera);frames++;renderStats={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
 }
 return Object.freeze({draw,stats:()=>({frames,...renderStats,staticBatches:batches.size,staticPieces:[...batches.values()].reduce((n,b)=>n+b.matrices.length,0),movingBatches:carBatches.size,cars:cars.map(({pose})=>pose?[pose.x,pose.z,pose.yaw]:null),loopLength:loop.length,geometry:renderer.info.memory.geometries,textures:renderer.info.memory.textures})})
}
