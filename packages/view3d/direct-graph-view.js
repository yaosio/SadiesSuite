// Standalone experimental cage viewer. Rendering lives on the ordinary
// view layer; the app owns input, presets and private local imports.
import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame} from '../camera/index.js?v=0.17.39';
import {cagePoint} from '../model/index.js?v=0.17.39';
export function createGraphLabView(canvas){
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false}),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(),ray=new THREE.Raycaster();
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;scene.background=new THREE.Color('#bed1a5');
scene.add(new THREE.HemisphereLight(0xffffff,0xa2b398,2.35));const sun=new THREE.DirectionalLight(0xffefd9,2.5);sun.castShadow=true;sun.position.set(-30,55,20);Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:1,far:170});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({color:'#b8ce9b',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.045;ground.receiveShadow=true;scene.add(ground);
const pinMark=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.12,24),new THREE.MeshStandardMaterial({color:'#dcaa64',roughness:.75}));pinMark.position.y=.06;pinMark.visible=false;scene.add(pinMark);
const gripMark=new THREE.Mesh(new THREE.SphereGeometry(.115,16,12),new THREE.MeshStandardMaterial({color:'#efb765',emissive:'#785115',emissiveIntensity:.2}));gripMark.visible=false;scene.add(gripMark);

let cage,positions,levels,mesh,vertices=[],faceOwners=[],pin=false,pinGrip=null;
const colors={wall:new THREE.Color('#eddfc7'),trim:new THREE.Color('#f3e9d5'),roof:new THREE.Color('#5d9a94'),roofLight:new THREE.Color('#77b3aa'),glass:new THREE.Color('#76b6cb'),base:new THREE.Color('#b6a18a')};
function mark(){if(!pinGrip||!positions){pinMark.visible=false;return}const q=cagePoint(positions,pinGrip);pinMark.position.set(q[0],.06,q[1]);pinMark.visible=pin}
function localVertex(cell,u,v,y,color,offset=null){return {cell,u,v,y,color:colors[color],offset}}
function triangle(a,b,c){vertices.push(a,b,c);faceOwners.push(a.cell)}
function quad(a,b,c,d){triangle(a,b,c);triangle(a,c,d)}
function facade(cell,side,level){
 const y=level*2,next=y+2,pts=[[0,0],[1,0],[1,1],[0,1]],a=pts[side],b=pts[(side+1)%4],v=(t,height,c,offset=0)=>localVertex(cell,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,height,c,offset?{side,d:offset}:null);
 quad(v(0,y,'wall'),v(1,y,'wall'),v(1,next,'wall'),v(0,next,'wall'));
 for(const f of [.26,.74]){const l=f-.15,r=f+.15;quad(v(l,y+.68,'glass',.025),v(r,y+.68,'glass',.025),v(r,y+1.48,'glass',.025),v(l,y+1.48,'glass',.025));
  for(const [x0,x1,z0,z1] of [[l-.02,l+.02,.64,1.52],[r-.02,r+.02,.64,1.52],[l,r,.64,.70],[l,r,1.46,1.52],[f-.012,f+.012,.66,1.50],[l,r,1.06,1.10]])quad(v(x0,y+z0,'trim',.041),v(x1,y+z0,'trim',.041),v(x1,y+z1,'trim',.041),v(x0,y+z1,'trim',.041));
 }
 quad(v(0,y+.10,'base',.012),v(1,y+.10,'base',.012),v(1,y+.20,'trim',.013),v(0,y+.20,'trim',.013));
}
function makeMesh(){
 if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
 vertices=[];faceOwners=[];const by=new Map(cage.cells.map((c,i)=>[c.join(','),i]));const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
 for(let i=0;i<cage.cells.length;i++){
  const c=cage.cells[i],top=levels[i]*2+.07,v=(u,w,y,m)=>localVertex(i,u,w,y,m),a=v(0,0,top,'roof'),b=v(1,0,top,'roof'),d=v(0,1,top,'roofLight'),e=v(1,1,top,'roofLight');
  // Same shared roof vertices on all adjacent cells.
  triangle(a,e,b);triangle(a,d,e);
  for(let side=0;side<4;side++){const n=[c[0]+dirs[side][0],c[1]+dirs[side][1]],neighbor=by.get(n.join(',')),height=neighbor===undefined?0:levels[neighbor];for(let level=height;level<levels[i];level++)facade(i,side,level)}
 }
 const g=new THREE.BufferGeometry(),pos=new Float32Array(vertices.length*3),rgb=new Float32Array(pos.length),uv=new Float32Array(vertices.length*2);
 vertices.forEach((v,i)=>{v.color.toArray(rgb,i*3);uv[i*2]=v.u;uv[i*2+1]=v.v});g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(rgb,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}));mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);updateMesh()
}
function updateMesh(){if(!mesh)return;const attr=mesh.geometry.attributes.position,p=attr.array;
 for(let i=0;i<vertices.length;i++){const v=vertices[i],ids=cage.quads[v.cell],u=v.u,w=v.v,weights=[(1-u)*(1-w),u*(1-w),u*w,(1-u)*w];let x=0,z=0;for(let j=0;j<4;j++){x+=positions[ids[j]*2]*weights[j];z+=positions[ids[j]*2+1]*weights[j]}
  if(v.offset){const a=ids[v.offset.side]*2,b=ids[(v.offset.side+1)%4]*2,dx=positions[b]-positions[a],dz=positions[b+1]-positions[a+1],n=Math.hypot(dx,dz)||1;x+=dz/n*v.offset.d;z-=dx/n*v.offset.d}
  p[i*3]=x;p[i*3+1]=v.y;p[i*3+2]=z
 }attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();mark()
}
function cameraSetup(view){const w=canvas.clientWidth,h=canvas.clientHeight,fr=cameraFrame(view,w/h);if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);camera.left=-fr.verticalSpan*w/h/2;camera.right=-camera.left;camera.top=fr.verticalSpan/2;camera.bottom=-camera.top;camera.near=.1;camera.far=fr.far??400;camera.position.set(...fr.position);camera.lookAt(...fr.target);camera.updateProjectionMatrix();camera.updateMatrixWorld()}
function screenRay(x,y){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),camera);return ray}

return Object.freeze({
 setCage(next,pose,stories){cage=next;positions=pose;levels=stories;makeMesh()},
 update(pose){positions=pose;updateMesh()},
 pin(grip,on){pinGrip=grip;pin=on;mark()},
 grip(at,height=0){gripMark.visible=!!at;if(at)gripMark.position.set(at[0],height,at[1])},
 pick(x,y){const hit=screenRay(x,y).intersectObject(mesh,false)[0];return hit?{cell:faceOwners[hit.faceIndex],u:hit.uv.x,v:hit.uv.y,height:hit.point.y}:null},
 draw(view){cameraSetup(view);renderer.render(scene,camera)}
})
}
