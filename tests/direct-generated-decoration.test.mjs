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

test('Village Fair assembles reusable assets without introducing rules or special save data',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {buildGrowthAsset,householdSpecs,directPlacement}=await import('../packages/model/index.js');
 const p=loadDirectPlan(JSON.parse(await readFile(new URL('../content/examples/village-fair-v1.json',import.meta.url),'utf8')));
 assert.deepEqual(loadDirectPlan(p),p);assert.equal(p.places.length,23);
 for(const asset of ['town-postbox','picnic-table','planter-trough','street-clock','market-stall','ticket-kiosk','spectator-stand','race-barrier','race-start-totem','storybook-racer','apartment-mailboxes','parcel-crate']){
  const place=p.places.find(v=>v.asset===asset);assert.ok(place&&householdSpecs[asset]);
  assert.ok(buildGrowthAsset(place).pieces.length>0,asset);
  assert.ok(directPlacement(place).half.every((r,i)=>r>=householdSpecs[asset].foot[i]/2));
 }
});
test('large modern facade retains its style and structural geometry across the detail budget',()=>{
 const huge={...house,upper:[-15,-10,-5,0,5,10,15].flatMap(x=>Array.from({length:30},(_,i)=>[x,0,i+1]))},shell=directExteriorRooms(huge),raw=townRecipe(shell),parts=r=>Object.values(r.owners).reduce((m,o)=>(m[o.part]=(m[o.part]??0)+1,m),{});
 assert.ok(raw.commands.filter(c=>c.type==='add').length>6000);
 const p=doc(huge).places[0],a=buildDirectAssetDetails(p,{exterior:true}),b=buildDirectAssetDetails({...p,upper:[...p.upper,[0,0,31]]},{exterior:true});assert.ok(a.cells.every(c=>c.appearance===huge.variant)&&b.cells.every(c=>c.appearance===huge.variant));assert.equal(a.model.pieces.length,6000);assert.equal(b.model.pieces.length,6000);
 for(const k of ['floor','wall','roof','window','sill','door','lintel'])assert.equal(parts(a)[k],parts(raw)[k],k+' must not be dropped to fit decoration');
 const visualKey=(r,p)=>JSON.stringify([p.shape,p.position,p.size,p.color,p.material,p.tint,p.art,r.owners[p.id]]),keys=new Set(a.model.pieces.map(p=>visualKey(a,p)));const reused=b.model.pieces.filter(p=>keys.has(visualKey(b,p))).length;assert.ok(reused>5900,'one storey should not restyle the entire house: '+reused)
});
