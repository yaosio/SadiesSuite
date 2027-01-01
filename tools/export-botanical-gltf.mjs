// Portable, standard GLB output for a future first-person app or Blender.
// No executable or private town data is embedded. Example:
// node tools/export-botanical-gltf.mjs /tmp/botanical-glb
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {BOTANICAL_IDS,decodeBotanicalMesh} from '../packages/view3d/botanical-meshes.js';
const dest=process.argv[2];if(!dest)throw Error('Provide an output directory');
const destination=resolve(dest),town=JSON.parse(await readFile(new URL('../content/nature-meshes/town.json',import.meta.url),'utf8'));
await mkdir(destination,{recursive:true});
for(const id of BOTANICAL_IDS)for(const level of ['close','town']){
 const doc=level==='close'?JSON.parse(await readFile(new URL('../content/nature-meshes/'+id+'.json',import.meta.url),'utf8')):{format:'sadies-botanical-mesh-v1',id,levels:{town:town.assets[id]}};
 const g=decodeBotanicalMesh(doc,id,level),bufferViews=[],accessors=[],chunks=[];let offset=0;
 const add=(attr,componentType,type,target,normalized=false,limits=null)=>{
  const data=Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength);bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target});chunks.push(data);
  const pad=(4-data.length%4)%4;if(pad)chunks.push(Buffer.alloc(pad));offset+=data.length+pad;
  accessors.push({bufferView:bufferViews.length-1,componentType,count:attr.count,type,...(normalized?{normalized:true}:{}),...limits});return accessors.length-1
 };
 const position=add(g.attributes.position,5126,'VEC3',34962,false,{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}),normal=add(g.attributes.normal,5126,'VEC3',34962),color=add(g.attributes.color,5121,'VEC3',34962,true),index=add(g.index,5123,'SCALAR',34963);
 const meta={asset:{version:'2.0',generator:'Sadies Suite Botanical'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:id,mesh:0}],meshes:[{name:id,primitives:[{attributes:{POSITION:position,NORMAL:normal,COLOR_0:color},indices:index,material:0}]}],materials:[{name:'Handcrafted botanical',doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.87,metallicFactor:0}}],buffers:[{byteLength:offset}],bufferViews,accessors};
 const text=Buffer.from(JSON.stringify(meta)),json=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,0x20)]),bin=Buffer.concat(chunks),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
 header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+bin.length,8);jh.writeUInt32LE(json.length,0);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
 await writeFile(resolve(destination,id+'-'+level+'.glb'),Buffer.concat([header,jh,json,bh,bin]));g.dispose()
}
console.log('Exported',BOTANICAL_IDS.length*2,'GLB meshes');
