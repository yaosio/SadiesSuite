import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const base=new URL('../content/hero-assets/',import.meta.url),soft=['flower-stall','garden-bench','garden-fountain','park-gazebo','storybook-cottage','storybook-shop'],simple=['garden-bench','storybook-cottage'];
async function glb(file){const b=await readFile(new URL(file,base));assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n));let triangles=0;for(const m of g.meshes){for(const p of m.primitives){const a=g.accessors[p.attributes.POSITION],normal=g.accessors[p.attributes.NORMAL],ix=g.accessors[p.indices];assert.equal(a.count,normal.count);assert.equal(ix.count%3,0);assert.ok(ix.count>0);assert.equal(a.componentType,5126);assert.equal(normal.componentType,5126);assert.equal(ix.componentType,5123)}}for(const n of g.nodes){assert.ok(g.meshes[n.mesh]);triangles+=g.accessors[g.meshes[n.mesh].primitives[0].indices].count/3}return {triangles,parts:g.nodes.length,meshes:g.meshes.length}}
test('each storybook design is an independently loadable static mesh assembly',async()=>{for(const asset of soft){const a=await glb('soft/'+asset+'.glb');assert.ok(a.triangles>0&&a.parts>5&&a.meshes<=a.parts)}});
test('simpler detail studies are distinct authored assets and use less geometry',async()=>{for(const asset of simple){const a=await glb('soft/'+asset+'.glb'),b=await glb('simple/'+asset+'.glb');assert.ok(b.triangles<a.triangles);assert.ok(b.parts<a.parts)}});

test('fountain jet triangles clear the actual ceramic bowl cross-sections',async()=>{
 const T=await import('../vendor/three.module.min.js'),b=await readFile(new URL('soft/garden-fountain.glb',base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n;
 // These are the lathe sections used by the authored fountain. Compare
 // actual exported GLB jet surface samples, not just the intended curve.
 const upper=[[0,0],[.29,0],[.39,.07],[.53,.16],[.67,.22],[.74,.26],[.77,.32],[.74,.37],[.66,.39],[.58,.34],[.55,.28],[.36,.14],[0,.14]].map(([r,z])=>[r,z+1.16]);
 const spire=[[0,0],[.17,0],[.19,.05],[.13,.14],[.12,.31],[.18,.37],[0,.37]].map(([r,z])=>[r,z+1.45]);
 const basin=[[0,0],[1.45,0],[1.50,.04],[1.52,.12],[1.48,.22],[1.47,.36],[1.55,.43],[1.65,.46],[1.70,.51],[1.68,.57],[1.61,.61],[1.49,.61],[1.42,.56],[1.37,.44],[1.30,.14],[0,.14]].map(([r,z])=>[r,z+.16]);
 const inside=(r,z,poly)=>{let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&r<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes};
 function clear(p,name){const r=Math.hypot(p.x,p.z),z=p.y;for(const poly of [upper,spire,basin])assert.ok(!inside(r,z,poly),name+' enters ceramic at '+r+','+z)}
 let upperCount=0,lowerCount=0;
 for(const node of g.nodes){if(!/^(upper|lower)_water_jet_/.test(node.name))continue;if(node.name.startsWith('upper'))upperCount++;else lowerCount++;
  const m=new T.Matrix4().compose(new T.Vector3().fromArray(node.translation??[0,0,0]),new T.Quaternion().fromArray(node.rotation??[0,0,0,1]),new T.Vector3().fromArray(node.scale??[1,1,1])),p=g.meshes[node.mesh].primitives[0],pos=g.accessors[p.attributes.POSITION],ix=g.accessors[p.indices],pv=g.bufferViews[pos.bufferView],iv=g.bufferViews[ix.bufferView],po=bin+(pv.byteOffset??0)+(pos.byteOffset??0),io=bin+(iv.byteOffset??0)+(ix.byteOffset??0),verts=[];
  for(let i=0;i<pos.count;i++){const v=new T.Vector3(b.readFloatLE(po+i*12),b.readFloatLE(po+i*12+4),b.readFloatLE(po+i*12+8)).applyMatrix4(m);clear(v,node.name);verts.push(v)}
  for(let i=0;i<ix.count;i+=3){const aa=verts[b.readUInt16LE(io+i*2)],bb=verts[b.readUInt16LE(io+(i+1)*2)],cc=verts[b.readUInt16LE(io+(i+2)*2)];for(const q of [aa.clone().lerp(bb,.5),bb.clone().lerp(cc,.5),cc.clone().lerp(aa,.5),aa.clone().add(bb).add(cc).multiplyScalar(1/3)])clear(q,node.name)}
 }
 assert.equal(upperCount,5);assert.equal(lowerCount,6)
});
test('rear facade details and cake trim are real authored parts',async()=>{
 const read=async p=>{const b=await readFile(new URL(p,base));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))};
 const names=async p=>(await read(p)).nodes.map(n=>n.name);
 for(const p of ['soft/storybook-cottage.glb','soft/storybook-shop.glb']){const n=await names(p);assert.equal(n.filter(x=>x.startsWith('arched_door_frame_')).length,2);assert.ok(n.some(x=>x.startsWith('lantern_mount_')))}
 assert.equal((await names('soft/flower-stall.glb')).filter(x=>x.startsWith('counter_rear_panel_')).length,2);
 const n=await names('soft/park-gazebo.glb');assert.ok(n.includes('gazebo_cake_roof_001'));assert.ok(n.includes('gazebo_icing_roof_001'));assert.ok(n.includes('finial_001'));assert.ok(!n.some(x=>x.startsWith('gazebo_icing_swags_')||x.startsWith('gazebo_dome_')));
})
