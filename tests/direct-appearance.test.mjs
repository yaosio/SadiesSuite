import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDirectAssetDetails,buildToyTown,directPlacement,createDirectEditor,emptyDirectPlan,directDoor,loadDirectPlan} from '../packages/model/index.js';
const styles=['cottage','townhouse','villa'];
const base=(style,variant,foot={cells:[[0,0]]})=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style,color:'cream',variant,...foot});
const roofSig=d=>d.model.pieces.filter(p=>d.owners[p.id].part==='roof').map(p=>[p.shape,p.size,p.rotation]);
test('all 18 direct appearances are distinct real checked roof silhouettes, not only different colors',()=>{
 const signatures=new Set(),forms=new Set(),details=new Set(),materials=new Set();
 for(const style of styles)for(let variant=0;variant<6;variant++){
  const p=base(style,variant),d=buildDirectAssetDetails(p);
  assert.ok(d.cells.every(c=>c.appearance===variant));
  signatures.add(JSON.stringify(roofSig(d)));
  for(const piece of d.model.pieces){const owner=d.owners[piece.id];if(owner.part==='roof')forms.add(piece.shape);if(owner.face)details.add(owner.part);if(owner.part==='wall')materials.add(piece.material);}
  assert.deepEqual(buildToyTown(d.cells),d);
 }
 assert.equal(signatures.size,18);
 for(const form of ['wedge','pyramid','dome','slab','cylinder'])assert.ok(forms.has(form));
 for(const detail of ['shutter','window-cap','window-box','base-trim','awning','porch-post','entry-lantern','pilaster','arched-transom','flower','outside-seat'])assert.ok(details.has(detail));
 for(const material of ['plaster','timber','stone'])assert.ok(materials.has(material));
});
test('appearance survives extending, supported storeys, connected curved homes, and furnished variants',()=>{
 const footprints=[{cells:[[0,0],[1,0],[2,0]]},{cells:[[0,0],[1,0],[0,1],[1,1]],upper:[[0,0,1],[1,0,1],[0,0,2]]}];
 for(const style of styles)for(let variant=0;variant<6;variant++){
  for(const foot of footprints){
   const p=base(style,variant,foot),d=buildDirectAssetDetails(p);
   assert.ok(d.cells.every(c=>c.appearance===variant),'valid appearance must not silently fall back');
   assert.ok(roofSig(d).length>0);assert.equal(d.cells.length,p.cells.length+(p.upper?.length??0));
   const door=Object.values(d.owners).find(o=>o.part==='door'),entry=directDoor(p).entry;assert.deepEqual(entry.cell,[door.x,door.z]);assert.equal(entry.face,door.face.axis+':'+door.face.sign);
   if(style==='townhouse'&&[1,4].includes(variant)&&foot.upper)assert.ok(Object.values(d.owners).some(o=>o.part==='balcony-rail'));
  }
  const p=base(style,variant,footprints[0]),d=buildDirectAssetDetails(p,{furnished:true});assert.ok(d.cells.every(c=>c.appearance===variant));assert.ok(d.model.pieces.some(piece=>d.owners[piece.id].part.startsWith('furniture-')));
  const curved={...p,bend:.055};const doc=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[curved]});assert.deepEqual(doc.places[0],curved);
  assert.ok(directPlacement(curved).height>0);
  // The same retained plan variant can use any exposed doorway direction.
  for(const face of ['0:-1','0:1','2:-1','2:1']){
   const linked={...base(style,variant),entry:{cell:[0,0],face},link:'r0'},shell=buildDirectAssetDetails(linked);assert.ok(shell.cells.every(c=>c.appearance===variant));assert.equal(directDoor(linked).entry.face,face);
  }
 }
 assert.throws(()=>buildToyTown([{x:0,y:0,z:0,color:'cream',style:'cottage',kit:5,appearance:6}]),/appearance/);
});
