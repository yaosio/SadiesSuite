import * as T from '../../vendor/three.module.min.js';
// This lab deliberately handles the verified static Sculta export format only.
// No modeling kernel or third party loader is needed at runtime.
export async function createGreenhouseLabView(canvas,{assetURL,placements=null,stage='yard',fit=false}){
const renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
const scene=new T.Scene();scene.background=new T.Color(stage==='room'?'#f3e8d7':'#e7ebdb');scene.add(new T.HemisphereLight(0xfff9e9,0x8eaa91,2.1));
const sun=new T.DirectionalLight(0xfff0cf,2.5);sun.position.set(placements&&stage!=='room'?16:8,placements&&stage!=='room'?24:12,placements&&stage!=='room'?12:6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:stage==='room'?-4:placements?-14:-7,right:stage==='room'?4:placements?14:7,top:stage==='room'?4:placements?14:7,bottom:stage==='room'?-4:placements?-14:-7,near:.5,far:placements&&stage!=='room'?65:30});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.019;sun.shadow.bias=-.0003;scene.add(sun);
const fill=new T.DirectionalLight(0xdaf0ff,.65);fill.position.set(-4,6,-5);scene.add(fill);
const ground=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:stage==='room'?'#d8c2a4':'#b7caa3',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.03;ground.receiveShadow=true;scene.add(ground);
if(placements&&stage!=='room'){
 const walkMat=new T.MeshStandardMaterial({color:'#e3d4b6',roughness:.88});
 const disk=new T.Mesh(new T.CircleGeometry(2.75,48),walkMat);disk.rotation.x=-Math.PI/2;disk.position.y=.022;disk.receiveShadow=true;scene.add(disk);
 const path=(a,b,w)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);const mesh=new T.Mesh(new T.PlaneGeometry(w,len+.13),walkMat);mesh.rotation.set(-Math.PI/2,0,Math.atan2(dx,dz));mesh.position.set((a[0]+b[0])/2,.012,(a[1]+b[1])/2);mesh.receiveShadow=true;scene.add(mesh)};
 for(const [a,b,w] of [[[0,1.8],[0,6],1.35],[[0,-1.9],[0,-4],1.3],[[-1.7,-1.1],[-4.8,-2.0],1.15],[[1.7,-1.1],[4.8,-1.9],1.15],[[-1.8,1.3],[-5.3,1.1],1.2],[[1.8,1.2],[4.0,1.5],1.1]])path(a,b,w)
}
const camera=new T.OrthographicCamera(),glass=[];
let meshCount=0,sourceParts=0,triangleCount=0,fitSpan=9.8,focusY=1.85;const bounds=new T.Box3();
function draw({yaw,pitch,zoom,townScale=false}){const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(h,1),span=(townScale?(stage==='room'?6:28):fit?fitSpan:aspect>1?9.8:8.9)/zoom;renderer.setSize(w,h,false);camera.left=-span/2*Math.max(1,aspect);camera.right=-camera.left;camera.top=span/2*Math.max(1,1/aspect);camera.bottom=-camera.top;camera.near=.1;camera.far=150;camera.position.set(Math.sin(yaw)*Math.cos(pitch)*(placements?32:17),focusY+Math.sin(pitch)*(placements?32:17),Math.cos(yaw)*Math.cos(pitch)*(placements?32:17));camera.lookAt(0,focusY,0);camera.updateProjectionMatrix();renderer.render(scene,camera)}
function mat(d){const p=d.pbrMetallicRoughness,c=p.baseColorFactor??[1,1,1,1],alpha=c[3];return new T.MeshStandardMaterial({color:new T.Color().setRGB(c[0],c[1],c[2]),metalness:p.metallicFactor??0,roughness:p.roughnessFactor??.6,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,side:alpha<1?T.DoubleSide:T.FrontSide})}
async function parse(url){
 const buf=await fetch(url).then(r=>{if(!r.ok)throw Error('model unavailable');return r.arrayBuffer()});
 const v=new DataView(buf);if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2)throw Error('unsupported GLB');
 const len=v.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),bin=28+len;
 const read=i=>{const a=g.accessors[i],b=g.bufferViews[a.bufferView],off=bin+(a.byteOffset??0)+(b.byteOffset??0),n=a.count*(a.type==='VEC3'?3:1);if(a.componentType===5126)return new Float32Array(buf,off,n);if(a.componentType===5123)return new Uint16Array(buf,off,n);if(a.componentType===5121)return new Uint8Array(buf,off,n);throw Error('unsupported component')};
 const mats=g.materials.map(mat),geos=g.meshes.map(m=>{const p=m.primitives[0],geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(read(p.attributes.POSITION),3));geo.setAttribute('normal',new T.BufferAttribute(read(p.attributes.NORMAL),3));geo.setIndex(new T.BufferAttribute(read(p.indices),1));let material=mats[p.material];if(p.attributes.COLOR_0!==undefined){const attr=g.accessors[p.attributes.COLOR_0];geo.setAttribute('color',new T.BufferAttribute(read(p.attributes.COLOR_0),3,!!attr.normalized));material=material.clone();material.vertexColors=true;if(g.materials[p.material].doubleSided)material.side=T.DoubleSide;}geo.computeBoundingSphere();return {geo,material,count:geo.index.count/3}});
 return {g,geos}
}
async function load(){
 const entries=placements??[{assetURL,x:0,z:0,yaw:0}],cache=new Map(),groups=new Map(),pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3();
 for(const entry of entries){const key=String(entry.assetURL);if(!cache.has(key))cache.set(key,parse(entry.assetURL))}
 await Promise.all(cache.values());
 for(const entry of entries){
  const key=String(entry.assetURL),{g,geos}=await cache.get(key);
  const outer=new T.Matrix4().makeRotationY(entry.yaw??0);outer.setPosition(entry.x??0,entry.y??0,entry.z??0);
  for(const n of g.nodes){if(n.mesh===undefined)continue;const data=geos[n.mesh],{geo,material,count}=data,m=new T.Matrix4().compose(pos.fromArray(n.translation??[0,0,0]),quat.fromArray(n.rotation??[0,0,0,1]),scale.fromArray(n.scale??[1,1,1]));m.premultiply(outer);sourceParts++;triangleCount+=count;
   if(material.transparent){const o=new T.Mesh(geo,material);o.matrix.copy(m);o.matrixAutoUpdate=false;scene.add(o);bounds.expandByObject(o);glass.push(o);meshCount++;continue}
   if(!groups.has(data))groups.set(data,[]);groups.get(data).push(m);
  }
 }
 for(const [data,matrices] of groups){const {geo,material}=data,o=new T.InstancedMesh(geo,material,matrices.length);matrices.forEach((m,i)=>o.setMatrixAt(i,m));o.instanceMatrix.needsUpdate=true;o.castShadow=true;o.receiveShadow=true;o.computeBoundingSphere();scene.add(o);bounds.expandByObject(o);meshCount++}
 if(fit&&!bounds.isEmpty()){const size=bounds.getSize(new T.Vector3());focusY=bounds.getCenter(new T.Vector3()).y;fitSpan=Math.max(size.x,size.y,size.z)*1.7;}
 renderer.shadowMap.needsUpdate=true;
}
await load();
return Object.freeze({draw, toggleGlass(){const show=!glass.some(o=>o.visible);for(const o of glass)o.visible=show;return show},stats:()=>({sourceParts,triangleCount,meshCount,calls:renderer.info.render.calls,glass:glass.every(m=>m.visible)})});
}
