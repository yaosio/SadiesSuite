import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/three-r180/GLTFLoader.js';
// Animation is isolated from the static town renderer, and loads only here.
export async function createSadieAnimationView(canvas,{assetURL,metaURL}){
 const [g,meta]=await Promise.all([new GLTFLoader().loadAsync(String(assetURL)),fetch(metaURL).then(r=>{if(!r.ok)throw Error('Sadie metadata unavailable');return r.json()})]);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();scene.background=new T.Color('#e4ebd2');scene.add(new T.HemisphereLight(0xfff8e9,0x8eaa87,1.8));
 const key=new T.DirectionalLight(0xfff1d9,2.1);key.position.set(3,6,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:15});key.shadow.normalBias=.018;scene.add(key);
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0xbdcfad,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;floor.receiveShadow=true;scene.add(floor);
 
 const animal=g.scene;scene.add(animal);let skin=null,triangles=0,meshCount=0;animal.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;meshCount++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.isSkinnedMesh)skin=o}});if(!skin||g.animations.length<1)throw Error('Sadie rig or walk clip missing');
 const mixer=new T.AnimationMixer(animal),walkClip=g.animations.find(c=>c.name==='Sadie Walk'),idleClip=g.animations.find(c=>c.name==='Sadie Idle');if(!walkClip||!idleClip)throw Error('Sadie walk/idle clips missing');const actions=new Map([[walkClip,mixer.clipAction(walkClip)],[idleClip,mixer.clipAction(idleClip)]]);let clip=walkClip,action=actions.get(clip);action.setLoop(T.LoopRepeat,Infinity).play();
 // The footprint trail is calculated from the actual exported toe joints at
 // forepaw touchdown. Hind paws should land on these same marks.
 const pebble=new T.SphereGeometry(1,12,6),mat=new T.MeshStandardMaterial({color:0xcdb995,roughness:.9}),trail=new T.InstancedMesh(pebble,mat,42),m=new T.Matrix4(),toe=new T.Vector3(),stride=meta.strideM,wrap=Math.ceil(2.6/stride)*stride;let at=0;
 for(const [joint,phase] of [['paw_FR',.205],['paw_FL',.705]]){action.time=phase*walkClip.duration;mixer.update(0);animal.updateMatrixWorld(true);const b=skin.skeleton.getBoneByName(joint);if(!b)throw Error('Missing footprint joint '+joint);b.getWorldPosition(toe);for(let i=-10;i<=10;i++){m.makeScale(.042,.006,.024);m.setPosition(toe.x+(i+phase)*stride,-.008,toe.z);trail.setMatrixAt(at++,m)}}trail.receiveShadow=true;scene.add(trail);action.time=0;mixer.update(0);
 const camera=new T.OrthographicCamera(),target=new T.Vector3();let yaw=.76,pitch=.47,span=2.35,lastW=0,lastH=0,lastTime=0;
 function draw(time,{moving=true,idle=false,travelTime=time,angle=yaw,elevation=pitch,zoom=span}={}){
  lastTime=time;const selected=idle?idleClip:walkClip;if(selected!==clip){action.stop();clip=selected;action=actions.get(clip);action.reset().setLoop(T.LoopRepeat,Infinity).play()}const duration=clip.duration,phase=((time%duration)+duration)%duration;action.time=phase;mixer.update(0);
  // Actual root advancement matches the authored stance speed. Reset only
  // after leaving the little inspection area, not each gait cycle.
  const distance=meta.speedMps*travelTime,travel=((distance+wrap/2)%wrap+wrap)%wrap-wrap/2;
  animal.position.x=moving?travel:0;target.set(animal.position.x+.03,.48,0);
  const w=canvas.clientWidth,h=canvas.clientHeight;if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}
  const a=w/Math.max(1,h),vertical=zoom/Math.min(1,a);Object.assign(camera,{left:-vertical*a/2,right:vertical*a/2,top:vertical/2,bottom:-vertical/2,near:.1,far:40});camera.position.set(target.x+5*Math.sin(angle)*Math.cos(elevation),target.y+5*Math.sin(elevation),target.z+5*Math.cos(angle)*Math.cos(elevation));camera.lookAt(target);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  return {time,phase,clip:clip.name,duration,bones:skin.skeleton.bones.length,triangles,meshCount,calls:renderer.info.render.calls,speed:idle?0:meta.speedMps,x:animal.position.x,skin:true};
 }
 function setCamera(a,e,z){yaw=a;pitch=e;span=z}
 return {draw,setCamera,stats:()=>({time:lastTime,duration:clip.duration,triangles,bones:skin.skeleton.bones.length})}
}
