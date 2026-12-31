import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDirectAssetDetails,buildDirectPreviewDetails,loadDirectPlan,createDirectEditor,DIRECT_LIMITS,directDoor,MODEL_LIMITS} from '../packages/model/index.js';
const house=(w,h)=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',variant:2,color:'sage',cells:Array.from({length:w*h},(_,i)=>[i%w-Math.floor(w/2),Math.floor(i/w)-Math.floor(h/2)])});
const plan=p=>loadDirectPlan({type:'direct-town',version:3,seed:9,nextRoad:0,nextPlace:1,roads:[],places:[p]});
const exteriorSignature=d=>d.model.pieces.flatMap(p=>{const o=d.owners[p.id];if(o.part==='floor'||o.part.startsWith('divider-')||o.part.startsWith('furniture-'))return [];const {id,...body}=p;return [JSON.stringify([o,body])]}).sort();
test('the checked exterior-only recipe matches actual doors, facades and roofs of the detailed model',()=>{
 for(const shape of [[1,1],[3,2],[6,6]]){const p=house(...shape),shell=buildDirectAssetDetails(p,{exterior:true}),detailed=buildDirectAssetDetails(p,{furnished:true});assert.deepEqual(exteriorSignature(shell),exteriorSignature(detailed));assert.ok(shell.model.pieces.every(v=>!shell.owners[v.id].part.startsWith('furniture-')&&!shell.owners[v.id].part.startsWith('divider-')))}
});
test('128 rooms and the actual ordinary-model height envelope are valid',()=>{
 const p=house(8,16);assert.equal(p.cells.length,128);assert.equal(DIRECT_LIMITS.maxRooms,DIRECT_LIMITS.maxRecords);const large=plan(p);assert.deepEqual(loadDirectPlan(large),large);
 const shell=buildDirectAssetDetails(p,{exterior:true}),furnished=buildDirectAssetDetails(p,{furnished:true});assert.ok(shell.model.pieces.length<3000&&furnished.model.pieces.length<3000);assert.ok(furnished.cells.some(c=>c.zones?.length));
 const tower={...house(1,1),upper:Array.from({length:DIRECT_LIMITS.maxFloors-1},(_,i)=>[0,0,i+1])};assert.equal(tower.upper.length,DIRECT_LIMITS.maxFloors-1);assert.deepEqual(plan(tower).places[0].upper,tower.upper);
 assert.throws(()=>plan({...tower,upper:[...tower.upper,[0,0,DIRECT_LIMITS.maxFloors]]}),/Invalid or overlapping town house/);
});
test('visible growth keeps compatible old furniture programs without generating new furniture until requested',()=>{
 const p=house(3,2),old=buildDirectAssetDetails(p,{furnished:true}),newPlace={...p,cells:[...p.cells,[2,0]]},preview=buildDirectPreviewDetails(newPlace,old),full=buildDirectAssetDetails(newPlace,{furnished:true});
 const oldZones=new Set(old.cells.flatMap(c=>(c.zones??[]).map(v=>JSON.stringify([c.x,c.y,c.z,v])))),previewZones=preview.cells.flatMap(c=>(c.zones??[]).map(v=>JSON.stringify([c.x,c.y,c.z,v])));
 assert.ok(previewZones.length>0);for(const zone of previewZones)assert.ok(oldZones.has(zone));assert.equal(preview.cells.length,7);assert.equal(full.cells.length,7);
 assert.deepEqual(directDoor(newPlace).entry,preview.cells.filter(c=>typeof c.entry==='string').map(c=>({cell:[c.x,c.z],face:c.entry}))[0]);
});

test('room count is limited by actual checked geometry and town records, not an inherited 128-room cap',()=>{
 const p=house(20,20),doc=plan(p);assert.equal(doc.places[0].cells.length,400);
 const shell=buildDirectAssetDetails(p,{exterior:true}),interior=buildDirectAssetDetails(p,{furnished:true});assert.ok(shell.model.pieces.length<=MODEL_LIMITS.maxPieces&&interior.model.pieces.length>3000&&interior.model.pieces.length<=MODEL_LIMITS.maxPieces);assert.ok(interior.cells.some(c=>c.zones?.length));
 const long={...house(1,1),cells:Array.from({length:DIRECT_LIMITS.localCell+1},(_,i)=>[i,0])};assert.deepEqual(plan(long).places[0].cells,long.cells);
 assert.throws(()=>plan({...long,cells:[...long.cells,[DIRECT_LIMITS.localCell+1,0]]}),/Invalid or overlapping town house/)
});
