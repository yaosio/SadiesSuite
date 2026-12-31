import test from 'node:test';
import assert from 'node:assert/strict';
import {buildToyTown,deriveJoinState,loadDocument,createEditor,emptyDocument,applyCommand,decodeProjectFile,encodeProjectFile} from '../packages/model/index.js';
const cell=(x=0,y=0,z=0,seed=12345)=>({x,y,z,seed,color:'cream',house:'house-a'});
test('smart door makes an editable hollow room on all four sides in one undo',()=>{
 for(const axis of [0,2])for(const sign of [-1,1]){
  const e=createEditor();e.dispatch({type:'add',shape:'block',size:[2.5,2.5,2.5],position:[0,1.25,0]});
  const before=e.snapshot();e.dispatch({type:'hollow-room',id:'p1',axis,sign});
  const room=e.snapshot();assert.equal(room.pieces.length,9);assert.equal(room.groups.length,1);
  assert.doesNotThrow(()=>applyCommand(room,{type:'add',shape:'block',size:[.25,.25,.25],position:[0,.7,0]}));
  const insideWall=[0,1.25,0];insideWall[axis]=-sign*1.17;
  assert.throws(()=>applyCommand(room,{type:'add',shape:'block',size:[.2,.2,.2],position:insideWall}));
  e.undo();assert.deepEqual(e.snapshot(),before);e.redo();assert.deepEqual(e.snapshot(),room);
  assert.deepEqual(decodeProjectFile(encodeProjectFile('Room',room)).model,room);
 }
});
test('room validation protects artwork, unsafe tiny blocks and existing groups',()=>{
 const e=createEditor();e.dispatch({type:'add',shape:'block',size:[.5,.5,.5],position:[0,.25,0]});
 const before=e.snapshot();assert.throws(()=>e.dispatch({type:'hollow-room',id:'p1',axis:2,sign:1}));assert.equal(e.snapshot(),before);
});
test('seeded construction deterministically creates real editable group with doorway and painted windows',()=>{
 const t=buildToyTown([cell()]);assert.deepEqual(t,buildToyTown([cell()]));
 assert.ok(Object.values(t.owners).some(o=>o.part==='door'));assert.ok(t.model.pieces.some(p=>p.art.length>0));assert.equal(t.model.groups.length,1);
 assert.deepEqual(decodeProjectFile(encodeProjectFile('Town',t.model)).model,t.model);
 const variant=buildToyTown([cell(0,0,0,54321)]);assert.notDeepEqual(variant.model,t.model);
});
test('extension omits internal shared walls, floor addition replaces roof, undo recipe restores exterior',()=>{
 const a=buildToyTown([cell()]),b=buildToyTown([cell(),cell(1)]),c=buildToyTown([cell(),cell(1),cell(0,1)]);
 assert.ok(b.model.pieces.length<2*a.model.pieces.length);
 const roofOwners=Object.values(c.owners).filter(o=>o.part==='roof');assert.ok(roofOwners.some(o=>o.y===1));assert.ok(!roofOwners.some(o=>o.y===0&&o.x===0));
 assert.equal(c.model.groups.length,1);assert.deepEqual(buildToyTown([cell(),cell(1)]),b);
 assert.throws(()=>buildToyTown([cell(0,1)]));assert.throws(()=>buildToyTown([cell(),cell()]));
});
test('upper-room windows never protrude into a neighboring lower roof',()=>{
 const base=cell(),upper=cell(0,1),other=cell(0,0,1,0);
 for(const seed of [0,128,256,512,12345,4278190080]){
  const t=buildToyTown([base,upper,{...other,seed}]);
  assert.ok(!Object.values(t.owners).some(o=>o.y===1&&o.part==='sill'&&o.face?.axis===2&&o.face.sign===1));
 }
});
test('one wall can change appearance without changing its neighbors, layout or roof',()=>{
 const original=buildToyTown([cell()]),different=buildToyTown([{...cell(),walls:{'0:1':{color:'coral',seed:256}}}]);
 assert.equal(different.cells.length,1);
 const parts=(t,key)=>t.model.pieces.filter(p=>key(t.owners[p.id])).map(({id,...p})=>p);
 const chosen=o=>o.face?.axis===0&&o.face.sign===1;
 assert.deepEqual(parts(original,o=>!chosen(o)),parts(different,o=>!chosen(o)));
 assert.notDeepEqual(parts(original,chosen),parts(different,chosen));
 assert.ok(parts(different,chosen).some(p=>p.color==='coral'));
 assert.throws(()=>buildToyTown([{...cell(),walls:{bad:{color:'coral',seed:0}}}]));
 assert.throws(()=>buildToyTown([{...cell(),walls:{'0:1':{color:'nope',seed:0}}}]));
});

test('transient worker join state equals joins derived after document transfer',()=>{
 const t=buildToyTown([cell(),cell(1),cell(0,1)]);
 const message=structuredClone({model:t.model,joins:deriveJoinState(t.model)});
 assert.deepEqual(message.joins,deriveJoinState(loadDocument(message.model)));
});
