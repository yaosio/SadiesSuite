import test from 'node:test';
import assert from 'node:assert/strict';
import {buildToyTown,planInteriorZone,zoneAtPoint,pruneUnsupportedZones} from '../packages/model/index.js';
import {zoneBlueprint,ZONE_KINDS} from '../packages/model/toy-zones.js';
const cells=(n=6)=>Array.from({length:n},(_,x)=>({x,y:0,z:0,color:'cream',seed:1,house:'long'}));
test('coherent continuous groups in a long floor choose complementary functions instead of random piles',()=>{
 let town=buildToyTown(cells()),types=[];
 for(let i=0;i<4;i++){
  const c=town.cells[i],zone=planInteriorZone(town,c,{point:[i*2.5,.16,0]},123+i);assert.ok(zone);
  town=buildToyTown(town.cells.map(p=>p.x===c.x?{...p,zones:[...(p.zones??[]),zone]}:p));types.push(zone.kind);
  const center=[c.x*2.5+zone.x,.16,zone.z],existing=zoneAtPoint(town.cells,c,center);assert.equal(existing.zone.kind,zone.kind);
 }
 assert.deepEqual(types,['living','dining','kitchen','bedroom']);assert.ok(town.model.pieces.some(p=>town.owners[p.id].part.endsWith('-cup')),'living group includes a cup on its table without a precision tap');
 assert.equal(town.cells.filter(c=>c.furnishSeed!==undefined).length,0,'no invisible individual square-room presets');
 assert.equal(town.cells.flatMap(c=>c.zones??[]).length,4);
 assert.ok(town.model.pieces.filter(p=>town.owners[p.id].part.startsWith('furniture-zone-')).length>30);
});
test('group supports, collision, movement and pruning use the actual continuous floor',()=>{
 const base=buildToyTown(cells()),c=base.cells[1],zone=planInteriorZone(base,c,{point:[1.25,.16,-.5]},123);
 assert.ok(zone);const added=base.cells.map(p=>p.x===c.x?{...p,zones:[zone]}:p);assert.doesNotThrow(()=>buildToyTown(added));
 assert.throws(()=>buildToyTown(base.cells.map(p=>p.x===c.x?{...p,zones:[zone,zone]}:p)),/overlap|enclose/);
 assert.throws(()=>buildToyTown(base.cells.map(p=>p.x===c.x?{...p,zones:[{...zone,x:60}]}:p)),/supported floor/);
 const shifted=added.map(p=>({...p,z:3}));assert.deepEqual(buildToyTown(shifted).cells[1].zones,[zone]);
 const reduced=pruneUnsupportedZones(added.filter(p=>p.x===1));assert.doesNotThrow(()=>buildToyTown(reduced));
 for(const k of ZONE_KINDS){const bp=zoneBlueprint(k,123);assert.ok(bp.pieces.length>=(k==='reading-nook'?5:7));assert.throws(()=>{bp.pieces[0].size[0]=999},TypeError)}
});

test('connected floor shares one palette across different furniture groups, preserving all geometry',async()=>{
 const {DECOR_THEMES,floorDecorTheme,floorRoomCells}=await import('../packages/model/index.js');
 let town=buildToyTown(cells());
 for(let i=0;i<4;i++){
  const c=town.cells[i],zone=planInteriorZone(town,c,{point:[i*2.5,.16,0]},123+i);assert.ok(zone);
  town=buildToyTown(town.cells.map(p=>p.x===c.x?{...p,decorTheme:1,zones:[zone]}:p));
 }
 const rugs=t=>t.model.pieces.filter(p=>t.owners[p.id].part.endsWith('-rug'));
 assert.ok(rugs(town).length>=3);
 assert.ok(rugs(town).every(p=>p.tint===DECOR_THEMES[1].primary.tint));
 const visible=t=>t.model.pieces.map(({color,tint,material,...p})=>p);
 const newTheme=buildToyTown(town.cells.map(c=>({...c,decorTheme:3})));
 assert.deepEqual(visible(newTheme),visible(town),'redecorating must never move or replace furniture or its paint');
 assert.ok(rugs(newTheme).every(p=>p.tint===DECOR_THEMES[3].primary.tint));
 assert.equal(floorDecorTheme(floorRoomCells(newTheme.cells,newTheme.cells[2])),3);
 const separate=buildToyTown([...newTheme.cells,{...cells(1)[0],z:5,furnishSeed:1,decorTheme:0}]);
 const other=separate.model.pieces.find(p=>separate.owners[p.id].z===5&&separate.owners[p.id].part.endsWith('-rug'));
 assert.equal(other.tint,DECOR_THEMES[0].primary.tint);
 assert.deepEqual(buildToyTown(JSON.parse(JSON.stringify(newTheme.cells))).model,newTheme.model);
 assert.throws(()=>buildToyTown([{...cells(1)[0],decorTheme:9}]),/theme/);
 assert.throws(()=>buildToyTown([{...cells(1)[0],kind:'garden',decorTheme:0}]),/theme/);
});

test('a reusable cup fits multiple declared support surfaces and the study uses shared assets',async()=>{
 const {householdSpecs,householdSurface,assetOnSurface,emitHousehold}=await import('../packages/model/household-objects.js');
 const table=householdSurface([2,.57,3],[.65,.65],['cup','book']),counter=householdSurface([0,.9,1],[1,.45],['cup','book']);
 assert.deepEqual(assetOnSurface('cup',table,[.225,.23]),[2.225,.57,3.23]);
 assert.deepEqual(assetOnSurface('cup',counter),[0,.9,1]);
 assert.equal(assetOnSurface('cup',table,[.3,0]),null);
 assert.throws(()=>householdSurface([0,0,0],[NaN,1],['cup']),/support/);
 assert.equal(assetOnSurface('cup',{center:[0,0,0],foot:[NaN,1],allows:['cup']}),null);
 assert.equal(assetOnSurface('cup',householdSurface([0,0,0],[1,1],['book'])),null);
 assert.equal(assetOnSurface('book',householdSurface([0,0,0],[.2,.2],['book'])),null);
 const hue={color:'sage',material:'paint'},pieces=[],strokes=[];
 for(const s of [table,counter])emitHousehold('cup',assetOnSurface('cup',s),(part,shape,size,x,y,z,finish)=>{pieces.push({part,shape,size,position:[x,y,z],finish});return pieces.length},(id,face,points,color,width)=>strokes.push({face,points,color,width}),{hue});
 assert.deepEqual(pieces[0].size,pieces[1].size);assert.deepEqual(strokes[0],strokes[1]);assert.deepEqual(pieces[0].size.filter((_,i)=>i!==1),householdSpecs.cup.foot);
 let town=buildToyTown(cells());
 for(let i=0;i<5;i++){
  const c=town.cells[i],zone=planInteriorZone(town,c,{point:[i*2.5,.16,0]},123+i);assert.ok(zone);
  town=buildToyTown(town.cells.map(p=>p===c?{...p,zones:[zone]}:p));
 }
 assert.ok(town.cells.some(c=>c.zones?.some(z=>z.kind==='study')));
 for(const k of ['living','kitchen'])assert.ok(zoneBlueprint(k,123).pieces.some(p=>p.part==='cup'),'same cup on '+k+' surface');
 const parts=Object.values(town.owners).map(o=>o.part);
 for(const name of ['desk-top','chair-seat','bookcase-shelf','desk-cup','shelf-top-preserve-jar'])assert.ok(parts.some(p=>p.endsWith(name)),name);
 assert.deepEqual(buildToyTown(town.cells),town);
});

test('versioned room recipes preserve legacy saves; new reusable details use checked surfaces',async()=>{
 const {createHash}=await import('node:crypto'),{householdSurface,assetOnSurface}=await import('../packages/model/household-objects.js');
 const legacy={},version2={};
 for(const kind of ZONE_KINDS.filter(k=>k!=='play-nook'))for(const seed of [0,1,2,123,4294967295]){
  legacy[kind+':'+seed]=zoneBlueprint(kind,seed);
  version2[kind+':'+seed]=zoneBlueprint(kind,seed,2);
  assert.deepEqual(legacy[kind+':'+seed],zoneBlueprint(kind,seed,1));
 }
 assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'),'e3e8f7c83e9d3b97867c5f38faa38b2afada492e1075564478880d56aaba1747');
 assert.equal(createHash('sha256').update(JSON.stringify(version2)).digest('hex'),'3a50f25178c27bf1267d6fa101f67e43414a9ac21a4494885b639255858f905a');
 assert.throws(()=>zoneBlueprint('living',0,4),/version/);
 let town=buildToyTown(cells());
 for(let i=0;i<5;i++){
  const cell=town.cells[i],zone=planInteriorZone(town,cell,{point:[i*2.5,.16,0]},123+i);
  assert.ok(zone);assert.equal(zone.version,3);
  town=buildToyTown(town.cells.map(c=>c===cell?{...c,zones:[zone]}:c));
 }
 const names=Object.values(town.owners).map(o=>o.part);
 for(const name of ['toaster','serving-plate','fruit','shelf-top-preserve-jar','basin-side-sink','faucet-mouth-tap'])assert.ok(names.some(n=>n.endsWith(name)),name);
 assert.equal(names.filter(n=>n.endsWith('-fruit')).length,3);
 assert.deepEqual(buildToyTown(JSON.parse(JSON.stringify(town.cells))),town);
 const legacyCells=town.cells.map(c=>c.zones?{...c,zones:c.zones.map(({version,...z})=>z)}:c);
 assert.ok(!Object.values(buildToyTown(legacyCells).owners).some(o=>o.part.endsWith('toaster')));
 assert.throws(()=>buildToyTown(town.cells.map(c=>c.zones?{...c,zones:c.zones.map(z=>({...z,version:4}))}:c)),/Invalid interior group/);
 const plate=householdSurface([0,.125,0],[.35,.34],['fruit']);
 assert.deepEqual(assetOnSurface('fruit',plate,[.09,-.07]),[.09,.125,-.07]);
 assert.equal(assetOnSurface('fruit',plate,[.15,0]),null);
});

test('new kitchen uses real supported sink and faucet with seeded cooking or toast appliances',()=>{
 for(let seed=0;seed<20;seed++){
  const bp=zoneBlueprint('kitchen',seed,3);
  assert.equal(bp.pieces.filter(p=>p.part.endsWith('sink')).length,5);
  assert.equal(bp.pieces.filter(p=>p.part.endsWith('tap')).length,3);
  assert.ok(bp.pieces.some(p=>p.part===(seed%2?'toaster':'cooktop')));
  const base=buildToyTown(cells(3)),cell=base.cells[1];
  // The shared exact planner checks the complete assembled model, rather
  // than relying on the asset footprints alone to establish no overlap.
  const zone=planInteriorZone(base,cell,{point:[2.5,.16,0]},seed,{kinds:['kitchen']});assert.ok(zone);
  const built=buildToyTown(base.cells.map(c=>c===cell?{...c,zones:[zone]}:c));
  assert.deepEqual(built,buildToyTown(built.cells,{certificate:false}));
 }
});

test('play nook uses independent toys on real surfaces and composes into a spacious family room',async()=>{
 const {planNewHome,furnishPlannedFloor,buildHouseholdObject}=await import('../packages/model/index.js');
 const {assetOnSurface}=await import('../packages/model/household-objects.js');
 for(const id of ['toy-chest','play-mat']){
  const {surfaces}=buildHouseholdObject(id);
  for(const toy of ['toy-rocket','stacking-toy'])assert.ok(assetOnSurface(toy,surfaces.top));
 }
 const original=planNewHome(Array.from({length:8},(_,i)=>({x:i%4,y:0,z:i/4|0,color:'cream',seed:1,style:'villa',kit:5,house:'home'})));
 for(const seed of [1,3,5,7]){
  const cells=furnishPlannedFloor(original,original[0],seed),town=buildToyTown(cells);
  const placed=cells.find(c=>c.zones?.some(z=>z.kind==='play-nook'));
  assert.equal(placed?.roomUse,'common');
  const names=Object.values(town.owners).map(o=>o.part);
  for(const id of ['play-rug','toy-chest-lid','rocket-nose','stack-cap'])assert.ok(names.some(n=>n.endsWith(id)),id);
  assert.deepEqual(town,buildToyTown(town.cells,{certificate:false}));
  assert.deepEqual(town,buildToyTown(JSON.parse(JSON.stringify(town.cells))));
 }
 const b=zoneBlueprint('play-nook',123,3);
 assert.ok(b.pieces.some(p=>p.part==='play-rug'&&p.art.length===3));
 assert.ok(b.pieces.some(p=>p.part==='rocket-nose'&&p.shape==='cone'));
});
