import * as THREE from '../../vendor/three.module.min.js';
import {PRIMITIVE_PROFILES,primitiveHull} from '../model/index.js?v=0.17.36';

// Normalized, reusable building shapes. All are centered at the origin,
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
 ceramic:{roughness:.34,bump:.003},
 fabric:{roughness:.94,bump:.012},
 grass:{roughness:.94,bump:.016},
 paving:{roughness:.83,bump:.024},
 tile:{roughness:.79,bump:.021},
 mosaic:{roughness:.51,bump:.007},
 'storybook-roof':{roughness:.78,bump:.006},
 'storybook-plaster':{roughness:.88,bump:.003},
 'storybook-biscuit':{roughness:.88,bump:.004},
 'storybook-cobble':{roughness:.86,bump:.006},
 'storybook-paving':{roughness:.84,bump:.004},
});

// Canonical convex triangulation for rounded blocks and the wedge.
// It removes tiny inward tessellation diagonals while retaining the original
// visible edge vertices. Block normals remain smoothly rounded; wedge facets
// have flat normals. Model collision uses these very same supporting planes.
function hullGeometry(shape,smooth,joinMask=0,hullOverride=null){
 const {vertices,triangles}=hullOverride??primitiveHull(shape,joinMask),positions=[],normals=[],uvs=[];
 const vec=i=>new THREE.Vector3(...vertices[i]);
 const core=.425;
 for(let i=0;i<triangles.length;i+=3){
  const points=[vec(triangles[i]),vec(triangles[i+1]),vec(triangles[i+2])];
  const face=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
  const abs=[Math.abs(face.x),Math.abs(face.y),Math.abs(face.z)],axis=abs.indexOf(Math.max(...abs));
  for(const p of points){
   positions.push(p.x,p.y,p.z);
   let norm=smooth?(shape==='sphere'?p.clone():p.clone().sub(p.clone().clampScalar(-core,core))):face.clone();
   if(smooth&&(joinMask||hullOverride?.joinMask)){
    // On an unrounded joined end, side normals must continue along the
    // longitudinal cross-section, while the interior cap retains its own
    // outward face normal. The actual geometry is the model's convex hull.
    for(let k=0;k<3;k++){
     const coord=p.getComponent(k),bit=1<<(2*k+(coord>0?1:0));
     const expanded=(joinMask&bit)||((hullOverride?.joinMask??0)&bit)&&[0,1,2].some(i=>i!==k&&Math.abs(p.getComponent(i))>core+1e-6);
     if(expanded&&Math.abs(coord)>.499999){
      if(axis===k&&Math.abs(face.getComponent(k))>.99999){norm.copy(face);break}
      norm.setComponent(k,0);
     }
    }
   }
   // Blend radial sphere normals tangentially at the actual contact disk.
   for(const plane of hullOverride?.joinPlanes??[]){
    const n=new THREE.Vector3(plane[0],plane[1],plane[2]).normalize();
    if(Math.abs(n.dot(p)-plane[3])>1e-6)continue;
    if(Math.abs(face.dot(n))>.99999){norm.copy(face);break}
    norm.addScaledVector(n,-norm.dot(n));
   }
   if(norm.lengthSq()<1e-12)norm.copy(face);norm.normalize();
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
// A small architectural detail needs the impression of a rounded
// block, not the full 300-triangle convex hull. The vertices lie on the
// same original rounded hull, with 6 flat faces, 12 bevels and 8 corner
// triangles (44 total). Smooth normals preserve soft highlights.
export function smallRoundedBlock(){
 const core=.425,faces=[];
 const vertex=(axis,signs)=>{const p=signs.map(x=>x*core);p[axis]=signs[axis]*.5;return p};
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const other=[0,1,2].filter(i=>i!==axis),corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  faces.push(corners.map(([a,b])=>{const x=[1,1,1];x[axis]=sign;x[other[0]]=a;x[other[1]]=b;return vertex(axis,x)}))
 }
 for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)for(const sa of [-1,1])for(const sb of [-1,1]){
  const c=3-a-b,x=s=>{const v=[1,1,1];v[a]=sa;v[b]=sb;v[c]=s;return v};
  faces.push([vertex(a,x(-1)),vertex(b,x(-1)),vertex(b,x(1)),vertex(a,x(1))])
 }
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])faces.push([0,1,2].map(axis=>vertex(axis,[x,y,z])));
 const pos=[],norm=[],uv=[],v=p=>new THREE.Vector3(...p);
 for(const polygon of faces){let [a,b,c]=polygon.map(v),normal=b.clone().sub(a).cross(c.clone().sub(a));if(normal.dot(a)<0)polygon.reverse();[a,b,c]=polygon.map(v);normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();const abs=normal.toArray().map(Math.abs),axis=abs.indexOf(Math.max(...abs));
  for(let j=1;j<polygon.length-1;j++)for(const p of [polygon[0],polygon[j],polygon[j+1]]){pos.push(...p);const n=v(p);n.sub(n.clone().clampScalar(-core,core)).normalize();norm.push(...n.toArray());uv.push(...(axis===0?[p[2]+.5,p[1]+.5]:axis===1?[p[0]+.5,p[2]+.5]:[p[0]+.5,p[1]+.5]))}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeBoundingBox();g.computeBoundingSphere();return g
}


function roundedLathe(name,segments=24){
 const geometry=new THREE.LatheGeometry(PRIMITIVE_PROFILES[name].map(([r,y])=>new THREE.Vector2(r,y)),segments);
 geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
function roundedWedge(){return hullGeometry('wedge',false)}
// Smooth the existing exact roof hull's bevels, without moving any
// vertex or shrinking the rectangular eave/structural shell. Flat base
// normals are never mixed into its top surface.
export function fondantRoofGeometry(shape){
 const g=hullGeometry(shape,false),p=g.attributes.position,n=g.attributes.normal,by=new Map();
 const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
 for(let i=0;i<n.count;i++){
  const v=new THREE.Vector3().fromBufferAttribute(n,i);if(v.y<-.8)continue;
  const k=key(i),list=by.get(k)??[];
  if(!list.some(w=>w.dot(v)>.999999))list.push(v);
  by.set(k,list)
 }
 for(let i=0;i<n.count;i++){
  const v=new THREE.Vector3().fromBufferAttribute(n,i);if(v.y<-.8)continue;
  const sum=new THREE.Vector3();for(const w of by.get(key(i))??[])if(w.dot(v)>.05)sum.add(w);
  if(sum.lengthSq()>1e-8){sum.normalize();n.setXYZ(i,sum.x,sum.y,sum.z)}
 }
 return g
}

// One reusable arched relief for both facade axes. A shallow bevel is
// carved inward from the same bounding cuboid, never outside a validated
// opening. The atlas is projected from the same geometry as the base.
export function archedFacadeGeometry(axis){
 const shape=new THREE.Shape();shape.moveTo(-.46,-.46);shape.lineTo(.46,-.46);shape.lineTo(.46,.04);
 for(let i=1;i<=12;i++){const a=i*Math.PI/12;shape.lineTo(.46*Math.cos(a),.04+.42*Math.sin(a))}
 shape.lineTo(-.46,-.46);shape.closePath();
 const g=new THREE.ExtrudeGeometry(shape,{depth:.92,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:1,steps:1});
 g.translate(0,0,-.46);g.scale(1,.999,1);if(axis===0)g.rotateY(-Math.PI/2);g.clearGroups();g.computeBoundingBox();g.computeBoundingSphere();return g
}


// Three texture samples in a common physical frame. Mirrored repetition
// makes even the original bitmap tiles continuous at repeat boundaries.
// Reuse the sampled height for bump derivatives (no additional texture reads).
export function configureContinuousMaterial(material,componentOrigin=null){
 const origin=componentOrigin?new THREE.Vector3(...componentOrigin):null;
 material.customProgramCacheKey=()=>origin?'sadie-triplanar-component-v2':'sadie-triplanar-local-v2';
 material.userData.textureOrigin=origin;
 material.onBeforeCompile=shader=>{
  if(origin)shader.uniforms.sadieTextureAnchor={value:origin};
  shader.vertexShader=('varying vec3 vSadieTexturePosition;\n'+(origin?'uniform vec3 sadieTextureAnchor;\n':'')+shader.vertexShader).replace(
   '#include <worldpos_vertex>', '#include <worldpos_vertex>\n #ifdef USE_INSTANCING\n vSadieTexturePosition=(modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz - '+(origin?'sadieTextureAnchor':'(modelMatrix * instanceMatrix[3]).xyz')+';\n #else\n vSadieTexturePosition=(modelMatrix * vec4(transformed, 1.0)).xyz - '+(origin?'sadieTextureAnchor':'modelMatrix[3].xyz')+';\n #endif');
  shader.fragmentShader=('varying vec3 vSadieTexturePosition;\n'+shader.fragmentShader).replace('#include <map_fragment>',`
   #ifdef USE_MAP
    vec3 sadieCoord = vSadieTexturePosition * 0.85;
    vec3 sadieN = abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
    vec3 sadieWeights = pow(sadieN,vec3(4.0));
    sadieWeights /= max(0.0001,dot(sadieWeights,vec3(1.0)));
    // The large, exactly planar faces do not need three texture reads.
    // Compute gradients outside the coherent branch to preserve mip levels.
    vec3 sadieDx=dFdx(sadieCoord),sadieDy=dFdy(sadieCoord);
    vec4 sampledDiffuseColor;
    if(sadieWeights.x>.999999) sampledDiffuseColor=textureGrad(map,sadieCoord.zy,sadieDx.zy,sadieDy.zy);
    else if(sadieWeights.y>.999999) sampledDiffuseColor=textureGrad(map,sadieCoord.xz,sadieDx.xz,sadieDy.xz);
    else if(sadieWeights.z>.999999) sampledDiffuseColor=textureGrad(map,sadieCoord.xy,sadieDx.xy,sadieDy.xy);
    else sampledDiffuseColor=textureGrad(map,sadieCoord.zy,sadieDx.zy,sadieDy.zy)*sadieWeights.x
      + textureGrad(map,sadieCoord.xz,sadieDx.xz,sadieDy.xz)*sadieWeights.y
      + textureGrad(map,sadieCoord.xy,sadieDx.xy,sadieDy.xy)*sadieWeights.z;
    diffuseColor *= sampledDiffuseColor;
    #ifdef USE_BUMPMAP
     float sadieHeight = bumpScale * sampledDiffuseColor.r;
    #endif
   #endif
  `).replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace(
   'normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );',
   '#ifdef USE_MAP\n normal = perturbNormalArb( -vViewPosition,normal,vec2(dFdx(sadieHeight),dFdy(sadieHeight)),faceDirection );\n #else\n normal = perturbNormalArb( -vViewPosition,normal,dHdxy_fwd(),faceDirection );\n #endif'));
 };
 return material;
}

export function createPieceLibrary({onMaterialReady=()=>{}}={}){
 const geometries={};
 const factories={block:roundedBlock,panel:()=>hullGeometry('panel',false),cylinder:()=>roundedLathe('cylinder'),cone:()=>roundedLathe('cone'),dome:()=>roundedLathe('dome'),sphere:()=>new THREE.SphereGeometry(.5,24,16),wedge:roundedWedge,pyramid:()=>hullGeometry('pyramid',false)};
 const materials=new Map(),componentMaterials=new Map(),textures=new Map(),joined=new Map(),dynamicGeometries=new Map(),localTintKeys=new WeakMap();
 function geometryFor(piece){
  if(piece.joinHull){
   const h=piece.joinHull;if(!dynamicGeometries.has(h.key))dynamicGeometries.set(h.key,hullGeometry(piece.shape==='sphere'?'sphere':'block',true,piece.joinMask,h));
   return dynamicGeometries.get(h.key);
  }
  if(piece.joinMask&&(piece.shape==='block'||piece.shape==='slab')){
   if(!joined.has(piece.joinMask))joined.set(piece.joinMask,hullGeometry('block',true,piece.joinMask));
   return joined.get(piece.joinMask);
  }
  if(piece.softRoof&&['pyramid','wedge'].includes(piece.shape))return geometries['fondant-'+piece.shape]??=fondantRoofGeometry(piece.shape);
  if(piece.archAxis!==undefined)return geometries['arch-'+piece.archAxis]??=archedFacadeGeometry(piece.archAxis);
  if(piece.smallFacade&&(piece.shape==="slab"||piece.shape==="block"))return geometries.smallFacade??=smallRoundedBlock();
  if(piece.smallDetail){
   const small=piece.shape;
   if(small==='sphere')return geometries.smallSphere??=new THREE.SphereGeometry(.5,12,8);
   if(['cylinder','cone','dome'].includes(small))return geometries['small-'+small]??=roundedLathe(small,12);
  }
  const key=piece.shape==='slab'?'block':piece.shape;
  if(!geometries[key]&&Object.hasOwn(factories,key))geometries[key]=factories[key]();
  return geometries[key];
 }
 const loader=typeof document!=='undefined'?new THREE.TextureLoader():null;
 // An unfinished image must not shade a whole town black. Display a
 // neutral solid color until the real shared texture arrives.
 const fallback=loader?document.createElement('canvas'):null;if(fallback){fallback.width=fallback.height=1;const ctx=fallback.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1,1)}
 let pendingTextures=0,failedTextures=0,disposed=false;

 const textureFor=key=>{
  if(!loader)return null;
  if(!textures.has(key)){
   pendingTextures++;
   const done=(failed=false)=>{pendingTextures--;if(failed)failedTextures++;if(!disposed)onMaterialReady()};
   const texture=loader.load(new URL('../../content/materials/'+key+'.jpg',import.meta.url).href,loaded=>{
    // Three allocates immutable WebGL storage on the first upload. A
    // 1px neutral placeholder cannot be sub-uploaded with a larger
    // decoded image. Drop its obsolete GPU allocation before redraw.
    loaded.dispose();loaded.needsUpdate=true;done()
   },undefined,()=>done(true));
   texture.image=fallback;texture.needsUpdate=true;

   texture.colorSpace=THREE.SRGBColorSpace;
   texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
   texture.anisotropy=4;
   textures.set(key,texture);
  }
  return textures.get(key);
 };
 function materialFor(key,surfaceOverride,tintOverride,component=null){
  if(!Object.hasOwn(PALETTE,key))throw Error('Unknown piece color: '+key);
  const preset=PALETTE[key],surface=surfaceOverride??preset.surface;
  if(!Object.hasOwn(SURFACES,surface))throw Error('Unknown piece material: '+surface);
  if(tintOverride!=null&&(typeof tintOverride!=='string'||!/^#[0-9a-f]{6}$/i.test(tintOverride)))
   throw Error('Piece tint must be #rrggbb or null');
  const tint=tintOverride?.toLowerCase()??null;
  const cacheKey=[key,surface,tint??'preset',component?.id??'local'].join(':');
  const cache=component?componentMaterials:materials;
  if(!cache.has(cacheKey)){
   const style=surface===preset.surface?preset:SURFACES[surface];
   const texture=textureFor(surface);
   cache.set(cacheKey,configureContinuousMaterial(new THREE.MeshStandardMaterial({
    color:tint??preset.color,roughness:style.roughness,metalness:0,
    map:texture,bumpMap:texture,bumpScale:style.bump,
   }),component?.origin));
  }
  const mat=cache.get(cacheKey);mat.userData.cacheKey=cacheKey;
  // Only library-owned, local opaque pigment materials are certified
  // equivalent except for color. Clones/paint layers/GPU warp materials
  // never enter this WeakMap.
  if(!component&&mat.map&&!localTintKeys.has(mat))localTintKeys.set(mat,[mat.map.uuid,mat.roughness,mat.bumpScale].join(':'));
  if(component){mat.userData.textureOrigin.set(...component.origin);mat.userData.joinMaterialKey=cacheKey}
  return mat;
 }
 function meshFor(piece){
  const geometry=geometryFor(piece);
  if(!geometry)throw Error('Unknown piece shape: '+piece.shape);
  const mesh=new THREE.Mesh(geometry,materialFor(piece.color,piece.material,piece.tint));
  mesh.position.set(...piece.position);
  mesh.scale.set(...piece.size);
  mesh.rotation.order="YXZ";mesh.rotation.y=(piece.rotation??0)*Math.PI/2;mesh.rotation.x=(piece.tilt??0)*Math.PI/2;
  mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
 }
 function setColor(mesh,paletteKey,material,tint,component=null){
  mesh.material=materialFor(paletteKey,material,tint,component);
  return mesh;
 }
 function pruneComponents(used){for(const [key,material] of componentMaterials)if(!used.has(key)){material.dispose();componentMaterials.delete(key)}}
 function pruneMaterials(used){pruneComponents(used);for(const [key,material] of materials)if(!used.has(key)){material.dispose();materials.delete(key)}}
 function pruneGeometry(used){for(const [key,geometry] of dynamicGeometries)if(!used.has(key)){geometry.dispose();dynamicGeometries.delete(key)}}
 function dispose(){
  disposed=true;for(const geometry of new Set([...Object.values(geometries),...joined.values(),...dynamicGeometries.values()]))geometry.dispose();
  for(const material of [...materials.values(),...componentMaterials.values()])material.dispose();
  for(const texture of textures.values())texture.dispose();
  materials.clear();componentMaterials.clear();textures.clear();joined.clear();dynamicGeometries.clear();
 }
 return Object.freeze({meshFor,geometryFor,setColor,pruneComponents,pruneMaterials,pruneGeometry,tintBatchKey:m=>localTintKeys.get(m),stats:()=>({dynamicGeometries:dynamicGeometries.size,joinedGeometries:joined.size,baseGeometries:Object.keys(geometries).length,pendingTextures,failedTextures}),dispose});
}
