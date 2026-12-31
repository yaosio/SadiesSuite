import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDirectAssetDetails,loadDirectPlan,MAX_ART_SEGMENTS,MAX_ART_SAMPLES} from '../packages/model/index.js';
import {directExteriorRooms} from '../packages/model/direct-room-layout.js';
import {townRecipe} from '../packages/model/toy-town.js';
const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'cream',variant:1,
 cells:Array.from({length:34},(_,i)=>[i-17,0]),
 upper:[-13,-6,0,7,13].flatMap(x=>Array.from({length:20},(_,i)=>[x,0,i+1]))};
const doc=p=>loadDirectPlan({type:'direct-town',version:3,seed:13,nextPlace:1,nextRoad:0,roads:[],places:[p]});
const strokes=model=>model.pieces.flatMap(p=>p.art);
test('a decorative tower can grow past the generated paint budget without losing any solid or rejecting growth',()=>{
 const p=doc(house).places[0],expanded={...p,upper:[...p.upper,[0,0,21]],cells:[...p.cells,[3,1]]};
 const checked=doc(expanded).places[0],shell=directExteriorRooms(checked),recipe=townRecipe(shell);
 const authored=recipe.commands.filter(c=>c.type==='draw-stroke').flatMap(c=>c.segments);
 assert.ok(authored.length>MAX_ART_SEGMENTS);
 const details=buildDirectAssetDetails(checked,{exterior:true}),art=strokes(details.model);
 assert.ok(details.cells.every(c=>c.appearance===1));
 assert.equal(details.model.pieces.length,recipe.commands.filter(c=>c.type==='add').length);
 assert.ok(art.length<=MAX_ART_SEGMENTS&&art.reduce((n,s)=>n+s.points.length,0)<=MAX_ART_SAMPLES);
 assert.deepEqual(buildDirectAssetDetails(checked,{exterior:true,cacheResult:false}),details);
});

test('Garden Walk uses independently checked catalog assets and is exactly reloadable',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {buildGrowthAsset,householdSpecs,directPlacement}=await import('../packages/model/index.js');
 const p=loadDirectPlan(JSON.parse(await readFile(new URL('../content/examples/garden-walk-v1.json',import.meta.url),'utf8')));
 assert.deepEqual(loadDirectPlan(p),p);
 for(const asset of ['garden-lantern','birdbath','blossom-tree','flower-barrel','mushroom-patch','wishing-well']){
  const place=p.places.find(v=>v.asset===asset);assert.ok(place&&householdSpecs[asset]);
  assert.ok(buildGrowthAsset(place).pieces.length>2);
  const placement=directPlacement(place);assert.ok(placement.half.every((r,i)=>r>=householdSpecs[asset].foot[i]/2));
 }
});
