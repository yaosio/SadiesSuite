import * as THREE from '../../vendor/three.module.min.js';

// Five normalized, reusable building shapes. All are centered at the origin,
// so the editor can scale them independently without changing their pivot.
const PALETTE = Object.freeze({
 wood:  {color:0xb37e50, surface:'timber', roughness:.74, bump:.023},
 cream: {color:0xf0dbb7, surface:'plaster',roughness:.86, bump:.014},
 sage:  {color:0x92a671, surface:'paint', roughness:.72, bump:.008},
 coral: {color:0xd57f6b, surface:'paint', roughness:.68, bump:.008},
 azure: {color:0x609caf, surface:'paint', roughness:.65, bump:.008},
 plum:  {color:0x9d7797, surface:'paint', roughness:.73, bump:.008},
 stone: {color:0xaaa09c, surface:'stone', roughness:.84, bump:.018},
 ochre: {color:0xe6b757, surface:'paint', roughness:.72, bump:.008},
});

// Surface and pigment are independent: a child can paint timber azure, or
// apply stone texture while retaining coral pigment. Original palette presets
// keep their original roughness wherever their default surface is selected.
const SURFACES = Object.freeze({
 timber:{roughness:.74,bump:.023},
 plaster:{roughness:.86,bump:.014},
 stone:{roughness:.84,bump:.018},
 paint:{roughness:.72,bump:.008},
});

// Eight-point rounded edges are represented directly in the mesh, not merely
// faked with lighting. Analytical normals are consistent across the face seams.
function roundedBlock(){
 const radius=.075,core=.5-radius,steps=6;
 const geometry=new THREE.BoxGeometry(1,1,1,steps,steps,steps);
 const p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv;
 const point=new THREE.Vector3(),center=new THREE.Vector3(),normal=new THREE.Vector3();
 // Concentrate vertices near each curved edge and leave broad planar surfaces.
 // The two intermediate samples create continuous-looking highlight bands.
 const sample=[-.5,-.477,-core,0,core,.477,.5];
 const map=x=>sample[Math.max(0,Math.min(steps,Math.round((x+.5)*steps)))];
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i);
  point.set(map(point.x),map(point.y),map(point.z));
  center.set(THREE.MathUtils.clamp(point.x,-core,core),
             THREE.MathUtils.clamp(point.y,-core,core),
             THREE.MathUtils.clamp(point.z,-core,core));
  normal.copy(point).sub(center).normalize();
  point.copy(center).addScaledVector(normal,radius);
  p.setXYZ(i,point.x,point.y,point.z);
  n.setXYZ(i,normal.x,normal.y,normal.z);
  // Use the nonuniform sample positions for UVs as well, avoiding stretched
  // texture strips on the large flat part of each face.
  uv.setXY(i,map(uv.getX(i)-.5)+.5,map(uv.getY(i)-.5)+.5);
 }
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}

function roundedCylinder(){
 // Flat caps with shallow, softened lips. A lathe keeps the two cap rims
 // perfectly continuous with the sides and avoids geometry per placed piece.
 const profile=[
  [0,-.5],[.40,-.5],[.449,-.49],[.483,-.465],
  [.5,-.427],[.5,.427],[.483,.465],[.449,.49],
  [.40,.5],[0,.5],
 ].map(([r,y])=>new THREE.Vector2(r,y));
 const geometry=new THREE.LatheGeometry(profile,24);
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}

function roundedWedge(){
 // An isosceles cross-section is roof-like, but remains a generic piece.
 // Beveled edges make it read as a wooden toy rather than a sharp roof mesh.
 const shape=new THREE.Shape();
 shape.moveTo(-.405,-.4);shape.lineTo(.405,-.4);
 shape.lineTo(0,.395);shape.closePath();
 const geometry=new THREE.ExtrudeGeometry(shape,{
  depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.065,
  bevelSegments:3,curveSegments:1,steps:1,
 });
 geometry.computeBoundingBox();
 const center=geometry.boundingBox.getCenter(new THREE.Vector3());
 const size=geometry.boundingBox.getSize(new THREE.Vector3());
 geometry.translate(-center.x,-center.y,-center.z);
 geometry.scale(1/size.x,1/size.y,1/size.z);
 // ExtrudeGeometry's original UVs encode unscaled model dimensions. Retain
 // them so the material grain is believable while sharing the same texture.
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}

export function createPieceLibrary({onMaterialReady=()=>{}}={}){
 const block=roundedBlock();
 const geometries={block,slab:block,cylinder:roundedCylinder(),
  sphere:new THREE.SphereGeometry(.5,24,16),wedge:roundedWedge()};
 const materials=new Map(),textures=new Map();
 const loader=typeof document!=='undefined'?new THREE.TextureLoader():null;
 const textureFor=key=>{
  if(!loader)return null;
  if(!textures.has(key)){
   const texture=loader.load(new URL('../../content/materials/'+key+'.jpg',import.meta.url).href,()=>onMaterialReady());
   texture.colorSpace=THREE.SRGBColorSpace;
   texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
   texture.anisotropy=4;
   textures.set(key,texture);
  }
  return textures.get(key);
 };
 function materialFor(key,surfaceOverride,tintOverride){
  if(!Object.hasOwn(PALETTE,key))throw Error('Unknown piece color: '+key);
  const preset=PALETTE[key],surface=surfaceOverride??preset.surface;
  if(!Object.hasOwn(SURFACES,surface))throw Error('Unknown piece material: '+surface);
  if(tintOverride!=null&&(typeof tintOverride!=='string'||!/^#[0-9a-f]{6}$/i.test(tintOverride)))
   throw Error('Piece tint must be #rrggbb or null');
  const tint=tintOverride?.toLowerCase()??null;
  const cacheKey=[key,surface,tint??'preset'].join(':');
  if(!materials.has(cacheKey)){
   const style=surface===preset.surface?preset:SURFACES[surface];
   const texture=textureFor(surface);
   materials.set(cacheKey,new THREE.MeshStandardMaterial({
    color:tint??preset.color,roughness:style.roughness,metalness:0,
    map:texture,bumpMap:texture,bumpScale:style.bump,
   }));
  }
  return materials.get(cacheKey);
 }
 function meshFor(piece){
  const geometry=geometries[piece.shape];
  if(!geometry)throw Error('Unknown piece shape: '+piece.shape);
  const mesh=new THREE.Mesh(geometry,materialFor(piece.color,piece.material,piece.tint));
  mesh.position.set(...piece.position);
  mesh.scale.set(...piece.size);
  mesh.rotation.order="YXZ";mesh.rotation.y=(piece.rotation??0)*Math.PI/2;mesh.rotation.x=(piece.tilt??0)*Math.PI/2;
  mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
 }
 function setColor(mesh,paletteKey,material,tint){
  mesh.material=materialFor(paletteKey,material,tint);
  return mesh;
 }
 function dispose(){
  for(const geometry of new Set(Object.values(geometries)))geometry.dispose();
  for(const material of materials.values())material.dispose();
  for(const texture of textures.values())texture.dispose();
  materials.clear();textures.clear();
 }
 return Object.freeze({meshFor,setColor,dispose});
}
