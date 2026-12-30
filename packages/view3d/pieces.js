import * as THREE from '../../vendor/three.module.min.js';
import {primitiveHull} from '../model/index.js?v=0.7.0';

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

// Canonical convex triangulation for rounded blocks and the wedge.
// It removes tiny inward tessellation diagonals while retaining the original
// visible edge vertices. Block normals remain smoothly rounded; wedge facets
// have flat normals. Model collision uses these very same supporting planes.
function hullGeometry(shape,smooth){
 const {vertices,triangles}=primitiveHull(shape),positions=[],normals=[],uvs=[];
 const vec=i=>new THREE.Vector3(...vertices[i]);
 const core=.425;
 for(let i=0;i<triangles.length;i+=3){
  const points=[vec(triangles[i]),vec(triangles[i+1]),vec(triangles[i+2])];
  const face=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
  const abs=[Math.abs(face.x),Math.abs(face.y),Math.abs(face.z)],axis=abs.indexOf(Math.max(...abs));
  for(const p of points){
   positions.push(p.x,p.y,p.z);
   const norm=smooth?p.clone().sub(p.clone().clampScalar(-core,core)).normalize():face;
   normals.push(norm.x,norm.y,norm.z);
   if(axis===0)uvs.push(p.z+.5,p.y+.5);
   else if(axis===1)uvs.push(p.x+.5,p.z+.5);
   else uvs.push(p.x+.5,p.y+.5);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}
function roundedBlock(){return hullGeometry('block',true)}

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

function roundedWedge(){return hullGeometry('wedge',false)}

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
