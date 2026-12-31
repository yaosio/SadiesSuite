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
 for(const k of ZONE_KINDS){const bp=zoneBlueprint(k,123);assert.ok(bp.pieces.length>=7);assert.throws(()=>{bp.pieces[0].size[0]=999},TypeError)}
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
