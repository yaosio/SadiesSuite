import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildHouseholdObject,householdSpecs,GARDEN_ART_ASSETS,GARDEN_ART_LAYOUT} from '../packages/model/index.js';
import {BOTANICAL_IDS,decodeBotanicalMesh} from '../packages/view3d/botanical-meshes.js';
const read=id=>JSON.parse(readFileSync(new URL('../content/nature-meshes/'+id+'.json',import.meta.url),'utf8'));
test('every botanical mesh has a checked independent editable proxy and a compact bounded static mesh',()=>{
 const town=read('town');assert.equal(town.format,'sadies-botanical-town-v1');assert.equal(BOTANICAL_IDS.length,15);assert.deepEqual(new Set(BOTANICAL_IDS),new Set(GARDEN_ART_ASSETS.map(a=>a.id)));
 let close=0,broad=0;
 for(const id of BOTANICAL_IDS){
  const proxy=buildHouseholdObject(id),spec=householdSpecs[id];assert.equal(proxy.model.pieces.length,spec.partCount);
  for(const level of ['close','town']){
   const doc=level==='close'?read(id):{format:'sadies-botanical-mesh-v1',id,levels:{town:town.assets[id]}};
   const g=decodeBotanicalMesh(doc,id,level),b=g.boundingBox;
   assert.ok(b.min.y>=0&&b.max.y<=spec.height+1e-6&&b.max.x<=spec.foot[0]/2+1e-6&&b.min.x>=-spec.foot[0]/2-1e-6&&b.max.z<=spec.foot[1]/2+1e-6&&b.min.z>=-spec.foot[1]/2-1e-6);
   assert.ok(g.attributes.normal.array.every(Number.isFinite));assert.equal(g.index.count/3,doc.levels[level].triangles);assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
   if(level==='close')close+=g.index.count/3;else broad+=g.index.count/3;g.dispose()
  }
 }
 assert.ok(broad<close*.48);assert.ok(GARDEN_ART_LAYOUT.every(p=>householdSpecs[p.id]));
});
test('bad mesh metadata and corrupt packed geometry are rejected',()=>{
 const id='orchard-apple',doc=read(id);
 for(const mutate of [d=>d.levels.close.size[0]=100,d=>d.levels.close.p='bad',d=>d.levels.close.triangles=999999,d=>d.id='not-the-asset']){
  const bad=structuredClone(doc);mutate(bad);assert.throws(()=>decodeBotanicalMesh(bad,id,'close'),/Invalid botanical mesh/)
 }
});
