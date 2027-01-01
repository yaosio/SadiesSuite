import * as THREE from '../../vendor/three.module.min.js';
import {surfaceProjection} from '../model/index.js?v=0.17.10';

// Separate paint atlas: six non-overlapping directional islands. The base
// mesh keeps its original repeated wood/stone/plaster UVs and material.
const tile=128,inset=3,inner=tile-2*inset,atlasW=tile*3,atlasH=tile*2;
function island(face){return {x:(face%3)*tile+inset,y:atlasH-(Math.floor(face/3)+1)*tile+inset}}
function uvOf(sample){
 const p=island(sample.face);
 return [(p.x+sample.u/1024*inner)/atlasW,1-(p.y+(1-sample.v/1024)*inner)/atlasH]
}
export function paintGeometryFrom(base,mask=63){
 const geo=base.index?base.toNonIndexed():base.clone(),pos=geo.attributes.position,uv=new Float32Array(pos.count*2),keep=[];
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
 for(let i=0;i<pos.count;i+=3){
  a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
  n.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a));
  if(n.lengthSq()<1e-16)n.set(0,1,0);else n.normalize();
  const normal=n.toArray(),points=[a,b,c],first=surfaceProjection(a.toArray(),normal);
  if(!(mask&(1<<first.face)))continue;if(mask!==63)keep.push(i,i+1,i+2);
  for(let j=0;j<3;j++){const sample=j===0?first:surfaceProjection(points[j].toArray(),normal),[u,v]=uvOf(sample);uv[(i+j)*2]=u;uv[(i+j)*2+1]=v}
 }
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));if(mask===63)return geo;if(!keep.length){geo.dispose();return paintGeometryFrom(base,63)}
 // Transparent atlas islands never contribute a pixel. Do not send
 // their triangles through the deformation and depth pipelines.
 const out=new THREE.BufferGeometry();for(const [name,attr] of Object.entries(geo.attributes)){const values=new attr.array.constructor(keep.length*attr.itemSize);for(let i=0;i<keep.length;i++)for(let j=0;j<attr.itemSize;j++)values[i*attr.itemSize+j]=attr.array[keep[i]*attr.itemSize+j];out.setAttribute(name,new THREE.BufferAttribute(values,attr.itemSize,attr.normalized))}
 geo.dispose();out.computeBoundingBox();out.computeBoundingSphere();return out
}
function paintAtlas(canvas,art){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,atlasW,atlasH);
 for(const stroke of art){
  if(!stroke.points.length)continue;
  const rect=island(stroke.face),r=stroke.width/1024*inner/2;
  const points=stroke.points.map(([u,v])=>[rect.x+u/1024*inner,rect.y+(1-v/1024)*inner]);
  ctx.save();ctx.beginPath();ctx.rect(rect.x-1,rect.y-1,inner+2,inner+2);ctx.clip();
  ctx.lineWidth=r*2;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;
  ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
  if(points.length===1){ctx.beginPath();ctx.arc(points[0][0],points[0][1],r,0,Math.PI*2);ctx.fill()}else ctx.stroke();
  ctx.restore();
 }
}
// Share painted atlas content and overlay geometry across live instances.
// No additional painting resources are allocated for unpainted pieces.
export function createSurfacePainter(){
 const geometries=new Map(),layers=new Map(),atlases=new Map();
 // The art content, not the mesh ID, defines a texture. Identical window
 // strokes and copied objects share one immutable atlas until edited.
 function acquire(key,art){
  let entry=atlases.get(key);
  if(!entry){
   const canvas=document.createElement('canvas');canvas.width=atlasW;canvas.height=atlasH;
   paintAtlas(canvas,art);
   const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
   const material=new THREE.MeshStandardMaterial({map:texture,color:0xffffff,roughness:.86,metalness:0,transparent:true,opacity:.96,depthWrite:false,alphaTest:.01,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
   entry={key,texture,material,refs:0};atlases.set(key,entry);
  }
  entry.refs++;return entry;
 }
 function release(entry){
  if(--entry.refs===0){entry.texture.dispose();entry.material.dispose();atlases.delete(entry.key)}
 }
 // Joined render hulls can be replaced frequently while a town grows.
 // Do not retain a paint overlay geometry for a base mesh nobody uses.
 function acquireGeometry(base,mask){
  let map=geometries.get(base);if(!map){map=new Map();geometries.set(base,map)}let entry=map.get(mask);
  if(!entry){entry={base,mask,geometry:paintGeometryFrom(base,mask),refs:0};map.set(mask,entry)}
  entry.refs++;return entry;
 }
 function releaseGeometry(entry){
  if(--entry.refs===0){entry.geometry.dispose();const map=geometries.get(entry.base);map.delete(entry.mask);if(!map.size)geometries.delete(entry.base)}
 }
 function remove(mesh){
  const layer=layers.get(mesh);if(!layer)return;
  mesh.remove(layer.overlay);release(layer.entry);releaseGeometry(layer.geometryEntry);layers.delete(mesh)
 }
 function update(mesh,art=[]){
  if(!art.length){remove(mesh);return}
  if(typeof document==='undefined')return;
  let layer=layers.get(mesh);
  if(layer&&layer.art===art&&Object.isFrozen(art))return;
  const key=JSON.stringify(art),mask=art.reduce((n,s)=>n|(1<<s.face),0);
  if(layer?.entry.key===key){layer.art=art;return;}
  const entry=acquire(key,art);
  if(layer){
   layer.overlay.material=entry.material;release(layer.entry);layer.entry=entry;layer.art=art;if(layer.geometryEntry.mask!==mask){const old=layer.geometryEntry;layer.geometryEntry=acquireGeometry(old.base,mask);layer.overlay.geometry=layer.geometryEntry.geometry;releaseGeometry(old)}
  }else{
   const geometryEntry=acquireGeometry(mesh.geometry,mask);
   const overlay=new THREE.Mesh(geometryEntry.geometry,entry.material);overlay.receiveShadow=true;overlay.castShadow=false;overlay.renderOrder=1;mesh.add(overlay);
   layers.set(mesh,{overlay,entry,geometryEntry,art});
  }
 }
 function dispose(){for(const mesh of [...layers.keys()])remove(mesh)}
 return Object.freeze({update,remove,dispose});
}
