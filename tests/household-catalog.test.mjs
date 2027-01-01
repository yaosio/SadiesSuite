import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {HOUSEHOLD_CATALOG} from '../packages/model/household-catalog.js';
import {validateHouseholdCatalog,householdSpecs} from '../packages/model/household-objects.js';
import {buildHouseholdObject,encodeProjectFile,decodeProjectFile,applyCommand} from '../packages/model/index.js';

test('individual household data files exactly match the generated catalog and instantiate as editable assets',()=>{
 const dir=new URL('../content/household/',import.meta.url),files=readdirSync(dir).filter(f=>f.endsWith('.json')).sort();
 assert.ok(files.length>=19);
 assert.deepEqual(Object.keys(HOUSEHOLD_CATALOG).sort(),files.map(f=>f.slice(0,-5)).sort());
 for(const file of files){
  const asset=JSON.parse(readFileSync(new URL(file,dir),'utf8'));
  assert.deepEqual(HOUSEHOLD_CATALOG[asset.id],asset);
  const {model,surfaces}=buildHouseholdObject(asset.id);
  assert.equal(model.pieces.length,asset.parts.length);
  assert.equal(model.groups.length,asset.parts.length>1?1:0);
  assert.deepEqual(decodeProjectFile(encodeProjectFile(asset.id,model)).model,model);
  assert.deepEqual(Object.keys(surfaces),Object.keys(asset.spots));
  assert.equal(householdSpecs[asset.id].height,asset.height);
 }
});
test('invalid data cannot bypass the common asset/geometry validation boundary',()=>{
 const variants=[
  c=>c.cup.parts[0].shape='execute',
  c=>c.cup.parts[0].size[0]=0,
  c=>c.cup.parts[0].position[1]=-1,
  c=>c.desk.spots.top.part=99,
  c=>c.desk.spots.top.allows=['unregistered-object'],
  c=>c.cup.strokes[0].points[0][0]=-1
 ];
 for(const change of variants){const c=structuredClone(HOUSEHOLD_CATALOG);change(c);assert.throws(()=>validateHouseholdCatalog(c),/Invalid household asset/)}
 assert.throws(()=>buildHouseholdObject('missing'),/Invalid household object/);
 assert.throws(()=>buildHouseholdObject('cup',{hue:{color:'not-a-color'}}),/Unknown color/);
});

test('new convex primitives and independent materials are real editable asset parts',()=>{
 const lamp=buildHouseholdObject('mushroom-lamp').model,tree=buildHouseholdObject('pine-tree').model;
 assert.ok(lamp.pieces.some(p=>p.shape==='dome'&&p.material==='ceramic'));
 assert.ok(tree.pieces.some(p=>p.shape==='cone'));
 const chair=buildHouseholdObject('chair',{hue:{color:'azure',material:'fabric'}}).model;
 assert.ok(chair.pieces.some(p=>p.color==='azure'&&p.material==='fabric'));
});

test('bathroom example uses individually reusable ceramic fixtures and a truly hollow tub',()=>{
 const bath=decodeProjectFile(readFileSync(new URL('../content/examples/sadies-bathroom.sadie.txt',import.meta.url),'utf8')).model;
 assert.ok(bath.groups.length>=4);assert.ok(bath.pieces.some(p=>p.material==='ceramic'));assert.ok(bath.pieces.some(p=>p.material==='fabric'));
 const tub=buildHouseholdObject('bathtub').model;
 assert.equal(tub.pieces.length,6);
 // The basin is an actual empty cavity in the middle, not a painted solid.
 assert.doesNotThrow(()=>applyCommand(tub,{type:'add',shape:'block',size:[.3,.2,.2],position:[0,.225,0],color:'azure'}));
});

test('counter fixtures are independent editable assets; basin has a real open cavity',async()=>{
 const {assetOnSurface}=await import('../packages/model/household-objects.js');
 const {surfaces}=buildHouseholdObject('kitchen-cabinet');
 for(const id of ['counter-basin','counter-faucet','cooktop'])assert.ok(assetOnSurface(id,surfaces.top));
 const basin=buildHouseholdObject('counter-basin').model;
 assert.equal(basin.pieces.length,5);
 assert.doesNotThrow(()=>applyCommand(basin,{type:'add',shape:'block',size:[.125,.125,.125],position:[0,.1875,0],color:'azure'}));
 assert.throws(()=>applyCommand(basin,{type:'add',shape:'block',size:[.125,.125,.125],position:[.18,.1875,0],color:'azure'}),/overlap|enclose/);
 const faucet=buildHouseholdObject('counter-faucet').model;
 assert.equal(faucet.groups.length,1);assert.equal(faucet.pieces.length,3);
});

test('asset-local tint is validated, caller override stays authoritative and cached models are immutable',()=>{
 const original=buildHouseholdObject('orchard-apple'),same=buildHouseholdObject('orchard-apple');assert.equal(original,same);
 assert.ok(original.model.pieces.some(p=>p.tint==='#bc5750'));
 const edited=buildHouseholdObject('orchard-apple',{coral:{color:'coral',material:'paint',tint:'#c05090'}});
 assert.ok(edited.model.pieces.some(p=>p.tint==='#c05090'));assert.equal(buildHouseholdObject('orchard-apple'),original);
 const bad=structuredClone(HOUSEHOLD_CATALOG);bad['orchard-apple'].tints.coral='url(elsewhere)';assert.throws(()=>validateHouseholdCatalog(bad),/Invalid household asset/);
});
