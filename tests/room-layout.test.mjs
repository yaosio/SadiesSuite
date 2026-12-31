import test from 'node:test';import assert from 'node:assert/strict';
import {buildToyTown,planNewHome,interiorRoomCells,floorRoomCells,planInteriorZone,pruneInteriorDividers,toyDrop,HOUSE_STYLES,houseFootprint} from '../packages/model/index.js';
import {floorSpace,footprintOnFloor} from '../packages/model/floor-space.js';
const cell=(x,z,y=0)=>({x,y,z,color:'cream',style:'villa',kit:2,house:'home',seed:1});
test('new multi-cell home gets two connected real rooms, one exterior entrance and a privacy doorway',()=>{
 const cells=planNewHome([cell(0,0),cell(1,0)]);
 const t=buildToyTown(cells),bed=t.cells.find(c=>c.roomUse==='bedroom'),common=t.cells.find(c=>c.roomUse==='common');
 assert.equal(floorRoomCells(t.cells,bed).length,2);
 assert.equal(interiorRoomCells(t.cells,bed).length,1);assert.equal(interiorRoomCells(t.cells,common).length,1);
 assert.equal(t.cells.flatMap(c=>Object.values(c.dividers??{})).filter(v=>v==='door').length,1);
 assert.equal(Object.values(t.owners).filter(o=>o.part==='door').length,1);
 assert.ok(Object.values(t.owners).some(o=>o.part==='divider-low'));
 assert.ok(Object.values(t.owners).some(o=>o.part==='divider-upper'));
 assert.equal(floorSpace(t.cells,bed).doors.length,1,'private room has internal door, no exterior entrance');
 assert.equal(floorSpace(t.cells,common).doors.length,2,'public room has exterior and internal connection');
 assert.equal(footprintOnFloor(floorSpace(t.cells,bed).rects,common.x*2.5,common.z*2.5,.15,.15),false);
 assert.deepEqual(buildToyTown(t.cells),t);
 const moved=toyDrop(t.cells,bed,3,4);assert.ok(moved);assert.doesNotThrow(()=>buildToyTown(moved.cells));
 const cut=pruneInteriorDividers(t.cells.filter(c=>!(c.x===1&&c.z===0)));
 assert.doesNotThrow(()=>buildToyTown(cut));
 assert.throws(()=>buildToyTown([{...cell(0,0),dividers:{x:'door'}}]),/both sides/);
});
test('purpose-aware placements never cross walls or use the wrong room category',()=>{
 let t=buildToyTown(planNewHome([cell(0,0),cell(1,0),cell(0,1),cell(1,1)]));
 for(const use of ['bedroom','common','bathroom']){
  const c=t.cells.find(c=>c.roomUse===use);
  const v=planInteriorZone(t,c,{point:[c.x*2.5,.16,c.z*2.5]},123);assert.ok(v);
  assert.ok((use==='bathroom'?['bathroom','washroom']:use==='bedroom'?['bedroom','study']:['living','dining','kitchen','study','reading-nook']).includes(v.kind));
  t=buildToyTown(t.cells.map(p=>p===c?{...p,zones:[v]}:p));
 }
 assert.equal(t.cells.flatMap(c=>c.zones??[]).length,3);
});
test('all seeded architecture footprints get deterministic valid divisions; old unplanned saves unchanged',()=>{
 for(const style of HOUSE_STYLES)for(let i=0;i<12;i++){
  const cells=houseFootprint(style,i).map(([x,y,z])=>({...cell(x,z,y),style,seed:i}));
  const old=buildToyTown(cells);assert.ok(!Object.values(old.owners).some(o=>o.part.startsWith('divider-')));
  const planned=planNewHome(cells),t=buildToyTown(planned);assert.deepEqual(buildToyTown(planned),t);
  assert.equal(Object.values(t.owners).filter(o=>o.part==='door').length,1);
 }
});

test('one automatic furnishing pass fills logical rooms, preserves other storeys, and never replaces existing contents',async()=>{
 const {furnishPlannedFloor}=await import('../packages/model/index.js');
 const home=planNewHome([cell(0,0),cell(1,0),cell(0,1),cell(1,1),cell(0,0,1)]),unrelated={...cell(8,8),house:'neighbor'};
 const input=[...home,unrelated],original=JSON.stringify(input);
 const result=furnishPlannedFloor(input,home[0],123);
 assert.equal(JSON.stringify(input),original);
 assert.deepEqual(result.find(c=>c.house==='neighbor'),unrelated);
 assert.deepEqual(result.find(c=>c.y===1),home.find(c=>c.y===1));
 for(const use of ['bedroom','common','bathroom'])assert.ok(result.filter(c=>c.y===0&&c.roomUse===use).some(c=>c.zones?.length),use);
 assert.deepEqual(furnishPlannedFloor(result,home[0],456),result,'automatic planner preserves previously furnished rooms');
 assert.doesNotThrow(()=>buildToyTown(result));
 // A compact two-cell house has two doorways in its common room. The
 // smaller reading nook is an actual fallback, not a failed full-size sofa.
 const compact=planNewHome([cell(0,0),cell(1,0)]),filled=furnishPlannedFloor(compact,compact[0],123);
 assert.ok(filled.flatMap(c=>c.zones??[]).some(z=>z.kind==='reading-nook'));
 assert.ok(filled.flatMap(c=>c.zones??[]).some(z=>z.kind==='bedroom'));
 assert.doesNotThrow(()=>buildToyTown(filled));
});

test('larger new house plans a truly private bathroom with a connected door network and T-junction',async()=>{
 const {furnishPlannedFloor}=await import('../packages/model/index.js');
 const cells=planNewHome([cell(0,0),cell(1,0),cell(0,1),cell(1,1)]);
 const t=buildToyTown(cells),bath=t.cells.find(c=>c.roomUse==='bathroom');
 assert.ok(bath);assert.equal(interiorRoomCells(t.cells,bath).length,1);assert.equal(floorRoomCells(t.cells,bath).length,4);
 assert.equal(t.cells.flatMap(c=>Object.values(c.dividers??{})).filter(v=>v==='door').length,2);
 assert.equal(Object.values(t.owners).filter(o=>o.part==='door').length,1);
 assert.equal(floorSpace(t.cells,bath).doors.length,1,'bathroom has a private interior doorway');
 const p=furnishPlannedFloor(t.cells,bath,123),f=buildToyTown(p);
 const zone=f.cells.find(c=>c.roomUse==='bathroom').zones[0];
 assert.ok(['bathroom','washroom'].includes(zone.kind));
 assert.ok(Object.values(f.owners).some(o=>o.part.endsWith('toilet-bowl')));
 assert.ok(f.model.pieces.some(p=>p.material==='ceramic'&&f.owners[p.id].part.includes('furniture-zone')));
 const samePlan=buildToyTown(f.cells);assert.deepEqual(samePlan,f);
});
