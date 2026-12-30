import * as THREE from '../../vendor/three.module.min.js';
import {cameraFrame} from '../camera/index.js';

// The adapter owns all Three.js objects. Its input is a read-only view description.
export function createWorkbench(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',alpha:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.setClearColor(0xe5eaf0);
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 const scene=new THREE.Scene();
 scene.fog=new THREE.Fog(0xe5eaf0,30,110);
 const orthographic=new THREE.OrthographicCamera(-8,8,8,-8,.1,190);
 const perspective=new THREE.PerspectiveCamera(42,1,.1,190);
 const world=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshBasicMaterial({color:0xe5eaf0}));
 world.rotation.x=-Math.PI/2;world.position.y=-.14;scene.add(world);
 // The empty platform is just an editing surface, not an authored object.
 const platform=new THREE.Mesh(new THREE.BoxGeometry(20,.24,20),new THREE.MeshStandardMaterial({color:0xe5eef8,roughness:1}));
 platform.position.y=-.13;scene.add(platform);
 scene.add(new THREE.HemisphereLight(0xffffff,0xb5c3d2,2.55));
 const light=new THREE.DirectionalLight(0xf7fbff,2.4);light.position.set(-6,14,7);scene.add(light);
 const grid=new THREE.GridHelper(20,20,0x7e92a8,0xa9b6c5);grid.position.y=.003;grid.material.transparent=true;grid.material.opacity=.65;scene.add(grid);
 const major=new THREE.GridHelper(20,4,0x67819f,0x8ba2b9);major.position.y=.006;major.material.transparent=true;major.material.opacity=.65;scene.add(major);
 const frameGeo=new THREE.EdgesGeometry(new THREE.BoxGeometry(20,.24,20));
 const frame=new THREE.LineSegments(frameGeo,new THREE.LineBasicMaterial({color:0x9eafc2}));frame.position.y=-.13;scene.add(frame);
 function line(points,color){let geo=new THREE.BufferGeometry().setFromPoints(points.map(a=>new THREE.Vector3(...a)));const mesh=new THREE.Line(geo,new THREE.LineBasicMaterial({color}));scene.add(mesh)}
 line([[-.32,.018,0],[.32,.018,0]],0xc75a62); line([[0,.018,-.32],[0,.018,.32]],0x578cbd);
 const center=new THREE.Mesh(new THREE.RingGeometry(.08,.11,32),new THREE.MeshBasicMaterial({color:0x637a90,side:THREE.DoubleSide}));center.rotation.x=-Math.PI/2;center.position.y=.025;scene.add(center);
 let oldWidth=0,oldHeight=0;
 function draw(state){
  const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
  if(w!==oldWidth||h!==oldHeight){renderer.setSize(w,h,false);oldWidth=w;oldHeight=h}
  const f=cameraFrame(state,w/h);let camera;
  if(f.projection==='perspective'){camera=perspective;camera.aspect=f.aspect;camera.fov=f.fov}
  else{camera=orthographic;camera.top=f.verticalSpan/2;camera.bottom=-camera.top;camera.right=camera.top*f.aspect;camera.left=-camera.right}
  camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateProjectionMatrix();renderer.render(scene,camera);
 }
 return Object.freeze({draw,dispose(){renderer.dispose()}});
}
