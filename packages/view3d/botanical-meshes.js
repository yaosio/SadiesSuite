// Static reusable detail companions. Their whole envelope is checked against
// the ordinary catalog. This is a rendering asset, not a new editable shape.
import * as THREE from '../../vendor/three.module.min.js';
import {householdSpecs} from '../model/index.js?v=0.17.36';
export const BOTANICAL_IDS=Object.freeze(['orchard-apple','garden-cypress','daisy-meadow','cosmos-border','lavender-bunch','hydrangea-shrub','clipped-hedge','rose-hedge','lily-pond','garden-stone-wall','garden-trellis','garden-birdhouse','woodland-fern','creeping-thyme','garden-stepping-stones']);
const invalid=()=>{throw Error('Invalid botanical mesh')};
const bytes=(s,n)=>{
 if(typeof s!=='string'||s.length>Math.ceil(n/3)*4)invalid();
 const raw=atob(s);if(raw.length!==n)invalid();return Uint8Array.from(raw,x=>x.charCodeAt(0))
};
export function decodeBotanicalMesh(doc,id,level){
 const bounds=householdSpecs[id];if(!bounds||doc?.format!=='sadies-botanical-mesh-v1'||doc.id!==id||!['close','town'].includes(level))invalid();
 const q=doc.levels?.[level];if(!q||!Array.isArray(q.size)||q.size.length!==3||
  !q.size.every((v,k)=>Number.isFinite(v)&&v>0&&v<=[bounds.foot[0],bounds.height,bounds.foot[1]][k]+1e-6)||
  !Number.isInteger(q.vertices)||q.vertices<3||q.vertices>65535||!Number.isInteger(q.triangles)||q.triangles<1||q.triangles>100000)invalid();
 const packed=bytes(q.p,q.vertices*6),p=new Float32Array(q.vertices*3),c=bytes(q.c,q.vertices*3),packedIndices=bytes(q.i,q.triangles*6);
 const pv=new DataView(packed.buffer),iv=new DataView(packedIndices.buffer),indices=new Uint16Array(q.triangles*3);
 for(let j=0;j<p.length;j++)p[j]=(pv.getUint16(j*2,true)/65535-(j%3===1?0:.5))*q.size[j%3];
 for(let j=0;j<indices.length;j++){indices[j]=iv.getUint16(j*2,true);if(indices[j]>=q.vertices)invalid()}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3,true));g.setIndex(new THREE.BufferAttribute(indices,1));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export async function loadBotanicalMeshes({full=false}={}){
 const request=async file=>{const res=await fetch(new URL('../../content/nature-meshes/'+file+'.json?v=2',import.meta.url));if(!res.ok)throw Error('Missing nature mesh: '+file);return res.json()};
 const town=await request('town');if(town?.format!=='sadies-botanical-town-v1'||BOTANICAL_IDS.some(id=>!town.assets?.[id]))invalid();
 const data=new Map(BOTANICAL_IDS.map(id=>[id,{format:'sadies-botanical-mesh-v1',id,levels:{town:town.assets[id]}}])),cache=new Map(),loading=new Map(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide});
 material.shadowSide=THREE.DoubleSide;let loadedClose=0;
 function prepare(id,level){
  if(level==='town'||data.get(id)?.levels.close)return Promise.resolve();
  if(!loading.has(id))loading.set(id,request(id).then(doc=>{if(doc.id!==id||doc.format!=='sadies-botanical-mesh-v1'||!doc.levels?.close)invalid();data.get(id).levels.close=doc.levels.close;loadedClose++}).finally(()=>loading.delete(id)));
  return loading.get(id);
 }
 if(full)await Promise.all(BOTANICAL_IDS.map(id=>prepare(id,'close')));
 function get(id,level){const key=id+':'+level;if(!cache.has(key)){cache.set(key,{geometry:decodeBotanicalMesh(data.get(id),id,level),material});delete data.get(id).levels[level]}return cache.get(key)}
 // Discard base64 strings after decode, retaining only decoded shared
 // typed arrays. Closing a single inspector never fetches unrelated detail.
 return Object.freeze({has:id=>data.has(id),prepare:(id,level)=>cache.has(id+':'+level)?Promise.resolve():prepare(id,level),get,stats:()=>({meshAssets:data.size,meshLevels:cache.size,loadedClose})})
}
