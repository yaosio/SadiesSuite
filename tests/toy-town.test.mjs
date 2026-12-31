import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildToyTown,createToyTownBuilder,toyAssembly,toyDrop,deriveJoinState,loadDocument,createEditor,emptyDocument,applyCommand,decodeProjectFile,encodeProjectFile,MAX_TOWN_CELLS} from '../packages/model/index.js';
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
test('gardens choose four editable varieties and cannot support a room',()=>{
 const signatures=new Set();
 for(let seed=0;seed<4;seed++){
  const g={...cell(0,0,0,seed),kind:'garden'},t=buildToyTown([g]);
  signatures.add(t.model.pieces.map(p=>p.shape+':'+p.size.join(',')).join('|'));
  assert.equal(t.model.groups.length,1);assert.ok(Object.values(t.owners).every(o=>o.kind==='garden'));
  assert.deepEqual(decodeProjectFile(encodeProjectFile('Garden',t.model)).model,t.model);
  assert.throws(()=>buildToyTown([g,cell(0,1)]),/another room/);
 }
 assert.equal(signatures.size,4);
});
test('fence segments connect at straight and corner boundaries, not through houses',()=>{
 const f=(x,z)=>({...cell(x,0,z,1),kind:'fence',house:'f'+x+'_'+z});
 const isolated=buildToyTown([f(0,0)]),joined=buildToyTown([f(0,0),f(1,0),f(1,1)]);
 assert.equal(isolated.model.groups.length,1);assert.equal(joined.model.groups.length,3);
 const rails=joined.model.pieces.filter(p=>joined.owners[p.id].part==='fence-rail');
 assert.ok(rails.some(p=>Math.abs(p.position[0]+p.size[0]/2-1.25)<1e-8));
 assert.ok(rails.some(p=>Math.abs(p.position[0]-p.size[0]/2-1.25)<1e-8));
 const home=buildToyTown([cell()]),withOutdoor=buildToyTown([cell(),f(1,0),{...f(0,1),kind:'garden',seed:3}]);
 const houseParts=t=>t.model.pieces.filter(p=>!t.owners[p.id].kind).map(({id,...p})=>p);
 assert.deepEqual(houseParts(home),houseParts(withOutdoor));
 assert.equal(withOutdoor.model.groups.length,3);
});
test('new kit makes multiple window counts and preserves old layout data',()=>{
 const counts=new Set();
 for(const seed of [0,8192,16384,24576,32768,40960]){
  const a=buildToyTown([{...cell(0,0,0,seed),kit:2}]);
  counts.add(Object.values(a.owners).filter(o=>o.part==='window'&&o.face.axis===0&&o.face.sign===1).length);
 }
 assert.deepEqual([...counts].sort(),[1,2,3]);
 assert.equal(buildToyTown([cell()]).cells[0].kit,undefined);
});
test('256 mixed plots and 128 multi-story rooms fit the larger detail budget',()=>{
 const cells=Array.from({length:256},(_,i)=>({...cell((i%16)-7,0,Math.floor(i/16)-7,i*17731),kind:['room','garden','fence','path'][i%4],kit:2,house:'h'+i}));
 const t=buildToyTown(cells);assert.equal(t.cells.length,256);assert.ok(t.model.pieces.length>1800);
 const dense=Array.from({length:128},(_,i)=>({...cell(i%8,Math.floor(i/32),Math.floor(i/8)%4,16384+i*7),kit:2,house:'h'+i}));
 assert.equal(buildToyTown(dense).cells.length,128);
 assert.throws(()=>buildToyTown(Array(MAX_TOWN_CELLS+1).fill(cell())),/full/);
 const veryDetailed=Array.from({length:120},(_,i)=>({...cell((i%12)*2-11,0,Math.floor(i/12)*2-11,16384),kit:2,house:'h'+i}));
 assert.throws(()=>buildToyTown(veryDetailed),/very detailed/,'detail budgets still enforced without replay');
});
test('path stones connect on the common boundary and leave neighboring doors clear',()=>{
 const p=(x,z)=>({...cell(x,0,z,2),kind:'path',house:'p'+x+'_'+z});
 const t=buildToyTown([p(0,0),p(1,0),p(1,1),cell(-1,0,0)]);
 const arms=t.model.pieces.filter(q=>t.owners[q.id].kind==='path'&&q.size[0]<.9&&q.size[2]===.92);
 assert.equal(arms.length,2);assert.ok(arms.some(q=>Math.abs(q.position[0]+q.size[0]/2-1.25)<1e-8));assert.ok(arms.some(q=>Math.abs(q.position[0]-q.size[0]/2-1.25)<1e-8));
 assert.equal(t.model.groups.length,4);
});

test('whole-toy drop snaps a connected house and all upper stories without changing its recipe',()=>{
 const base=cell(),upper=cell(0,1),wing=cell(1),garden={...cell(3,0,0,2),kind:'garden',house:'garden'};
 const cells=buildToyTown([base,upper,wing,garden]).cells;
 assert.equal(toyAssembly(cells,base).length,3);assert.equal(toyAssembly(cells,garden).length,1);
 const drop=toyDrop(cells,base,2.05,.08);
 assert.ok(drop);assert.notDeepEqual(drop.offset,[2,0],'occupied desired footprint must not be used');
 assert.ok(Math.abs(drop.offset[0]-2)<=1&&Math.abs(drop.offset[1])<=1);
 assert.ok(!drop.cells.some((c,i)=>drop.cells.some((b,j)=>j!==i&&c.x===b.x&&c.y===b.y&&c.z===b.z)));
 const moved=buildToyTown(drop.cells);assert.equal(moved.cells.length,4);
 assert.deepEqual(moved.cells.find(c=>c.kind==='garden'),garden);
 assert.ok(moved.cells.some(c=>c.y===1&&c.x===drop.offset[0]&&c.z===drop.offset[1]));
 assert.equal(toyDrop(cells,base,1e40,0),null);assert.throws(()=>toyDrop(cells,base,NaN,0));
});
test('decor moves as a single editable toy and path/fence neighbors reconnect',()=>{
 const f=(x)=>({...cell(x,0,0,0),kind:'fence',house:'f'+x});
 const t=buildToyTown([f(0),f(1),f(2)]),drop=toyDrop(t.cells,f(1),0,2);
 assert.deepEqual(drop.offset,[0,2]);assert.equal(drop.cells.find(c=>c.house==='f1').z,2);
 const next=buildToyTown(drop.cells);assert.equal(next.model.groups.length,3);
 assert.ok(next.model.pieces.length>t.model.pieces.length,'disconnected fence sections have end posts');
 assert.equal(drop.cells.find(c=>c.house==='f1').seed,0);
});

test('incremental town builder reuses only exact successful command checkpoints',()=>{
 const b=createToyTownBuilder({certificate:false}),base=Array.from({length:18},(_,i)=>({...cell(i%6,0,Math.floor(i/6),i*12345),house:'h'+i,kind:i%3===1?'garden':i%3===2?'path':undefined,kit:2}));
 const initial=b.build(base);assert.deepEqual(initial,buildToyTown(base));assert.equal(b.stats().total,b.stats().replayed);
 assert.deepEqual(b.build(base),initial);assert.equal(b.stats().replayed,0);
 const adapted=base.map((c,i)=>i===base.length-1?{...c,seed:54321}:c);
 assert.deepEqual(b.build(adapted),buildToyTown(adapted));assert.ok(b.stats().replayed<b.stats().total,'unchanged prefix reused');
 const stats=b.stats();assert.throws(()=>b.build([...adapted,adapted[0]]));assert.deepEqual(b.stats(),stats,'bad build cannot poison cache');
 const moved=toyDrop(adapted,adapted[1],0,-1).cells;
 for(const c of [moved,base.slice(0,-1),[],base,adapted])assert.deepEqual(b.build(c),buildToyTown(c));
});
test('coherent furniture fits hollow rooms and preserves existing unfurnished rooms',()=>{
 const base={...cell(),kit:2},neighbors=[[0,1],[-1,0],[1,0],[0,-1]];
 for(const seed of [0,1,2])for(let mask=0;mask<16;mask++){
  const ns=neighbors.filter((p,i)=>mask&(1<<i)),cells=[{...base,furnishSeed:seed},...ns.map(([x,z],i)=>({...base,x,z,house:'neighbor'+i}))];
  const t=buildToyTown(cells);assert.ok(Object.values(t.owners).some(o=>o.part.startsWith('furniture-')));
  const original=buildToyTown(cells.map(({furnishSeed,...c})=>c));
  const structural=m=>m.model.pieces.filter(p=>!m.owners[p.id].part.startsWith('furniture-')).map(({id,...p})=>p);
  assert.deepEqual(structural(t),structural(original),'furnishing does not replace exterior');
 }
 const upper=buildToyTown([base,{...cell(0,1),furnishSeed:1}]);assert.ok(Object.values(upper.owners).some(o=>o.y===1&&o.part.startsWith('furniture-')));
 assert.throws(()=>buildToyTown([{...base,kind:'garden',furnishSeed:2}]));
 assert.throws(()=>buildToyTown([{...base,furnishSeed:-1}]));
});

test('precomputed stress layout reaches the exact current piece budget through ordinary model validation',()=>{
 const fixture=JSON.parse(readFileSync(new URL('../content/examples/toy-stress-plan.json',import.meta.url),'utf8'));
 assert.equal(fixture.version,1);const town=buildToyTown(fixture.cells);assert.equal(town.model.pieces.length,3000);assert.ok(town.cells.length>128);
});

test('globally separated town certifies the same exact document, eliminating sequential overlap replays',()=>{
 const fixture=JSON.parse(readFileSync(new URL('../content/examples/toy-stress-plan.json',import.meta.url),'utf8'));const reference=buildToyTown(fixture.cells,{certificate:false});
 const builder=createToyTownBuilder();assert.deepEqual(builder.build(fixture.cells),reference);assert.equal(builder.stats().certified,true);assert.equal(builder.stats().replayed,0);
 const original=reference.cells,early=original.find(c=>c.kind),late=original.findLast(c=>c.kind);
 for(const target of [early,late]){const reduced=original.filter(c=>c!==target);assert.deepEqual(builder.build(reduced),buildToyTown(reduced,{certificate:false}));assert.equal(builder.stats().certified,true);assert.deepEqual(builder.build(original),reference);assert.equal(builder.stats().replayed,0)}
});
test('a valid but AABB-overlapping curved arrangement falls back to original exact commands',()=>{
 const base=cell(),accents=[{kind:'plant',anchor:'floor',x:-.9,z:.4,seed:1},{kind:'plant',anchor:'floor',x:-.6,z:.7,seed:2}];
 const rooms=[base,{...base,y:1,furnishSeed:0,accents}],b=createToyTownBuilder(),result=b.build(rooms);assert.deepEqual(result,buildToyTown(rooms,{certificate:false}));assert.equal(b.stats().certified,undefined);assert.equal(b.stats().replayed,b.stats().total);
 const bad=[base,{...rooms[1],accents:[accents[0],accents[0]]}],before=b.stats();assert.throws(()=>b.build(bad),/overlap|enclose/);assert.deepEqual(b.stats(),before);
});

test('distinct house families have characteristic editable roof and window geometry',async()=>{
 const {HOUSE_STYLES,houseFootprint}=await import('../packages/model/index.js');
 const signature=new Set();
 for(const style of HOUSE_STYLES){
  for(let seed=0;seed<12;seed++){
   const plan=houseFootprint(style,seed).map(([x,y,z])=>({...cell(x,y,z,seed),style,kit:2}));
   const town=buildToyTown(plan);assert.deepEqual(buildToyTown(town.cells),town);
   assert.ok(town.cells.every(c=>c.style===style));
   if(style==='cottage')assert.ok(Object.values(town.owners).some(o=>o.part==='shutter'));
   if(style==='townhouse')assert.ok(Object.values(town.owners).some(o=>o.part==='window-cap'));
   if(style==='villa')assert.ok(town.model.pieces.some(p=>p.shape==='sphere'&&town.owners[p.id].part==='roof'));
   if(seed===0)signature.add(town.model.pieces.filter(p=>town.owners[p.id].part==='roof').map(p=>p.shape+':'+p.size.join('/')).join('|'));
  }
  // Style changes are constrained to the outer recipe, not the interior.
  const old=buildToyTown([{...cell(),furnishSeed:1}]),styled=buildToyTown([{...cell(),furnishSeed:1,style,kit:2}]);
  const interior=t=>t.model.pieces.filter(p=>t.owners[p.id].part.startsWith('furniture-')).map(({id,...p})=>p);
  assert.deepEqual(interior(styled),interior(old));
  for(const other of HOUSE_STYLES){
   assert.doesNotThrow(()=>buildToyTown([{...cell(),style},{...cell(1),style:other},{...cell(0,1),style}]));
   assert.doesNotThrow(()=>buildToyTown([{...cell(),style},{...cell(0,0,1),style:other},{...cell(0,1),style}]));
  }
 }
 assert.equal(signature.size,3);
 assert.throws(()=>buildToyTown([{...cell(),style:'unknown'}]),/style/);
 assert.throws(()=>buildToyTown([{...cell(),kind:'garden',style:'villa'}]),/style/);
});

test('new paving reaches actual doorsteps on all four faces without overlapping or changing legacy paths',()=>{
 for(const [axis,sign] of [[0,1],[0,-1],[2,1],[2,-1]]){
  const room={...cell(),roomUse:'common',entry:axis+':'+sign};
  const path={...cell(axis===0?sign:0,0,axis===2?sign:0),house:'walk',kind:'path',kit:3};
  const t=buildToyTown([room,path]),steps=t.model.pieces.filter(p=>t.owners[p.id].part==='step'),paving=t.model.pieces.filter(p=>t.owners[p.id].kind==='path');
  assert.equal(steps.length,1);assert.equal(paving.length,2);
  const end=steps[0].position[axis]+sign*steps[0].size[axis]/2;
  assert.ok(paving.some(p=>Math.abs(p.position[axis]-sign*p.size[axis]/2-end)<1e-8),'path flush with doorstep');
  const legacy=buildToyTown([room,{...path,kit:2}]);assert.equal(legacy.model.pieces.filter(p=>legacy.owners[p.id].kind==='path').length,1);
  const wall=buildToyTown([{...room,entry:axis+':'+(-sign)},path]);assert.equal(wall.model.pieces.filter(p=>wall.owners[p.id].kind==='path').length,1,'never connects to a blank wall');
  const extended=buildToyTown([room,path,{...path,x:path.x*2,z:path.z*2,house:'second'}]);
  assert.ok(extended.model.pieces.filter(p=>extended.owners[p.id].kind==='path').length>2);
 }
 assert.throws(()=>buildToyTown([{...cell(),kit:3}]),/category or style/);
});

test('new cottage roof kit uses actual shared pyramid geometry and roof tile finish while legacy plans retain the wedge',()=>{
 for(const seed of [0,32,64,96]){
  const base={...cell(0,0,0,seed),style:'cottage'};
  const legacy=buildToyTown([{...base,kit:2}]),next=buildToyTown([{...base,kit:4}]);
  const roofs=t=>t.model.pieces.filter(p=>t.owners[p.id].part==='roof');
  assert.ok(roofs(legacy).some(p=>p.shape==='wedge'));assert.ok(roofs(legacy).every(p=>p.material!=='tile'));
  assert.ok(roofs(next).some(p=>p.shape===((seed>>>5)%2?'wedge':'pyramid')&&p.material==='tile'));
  const other=t=>t.model.pieces.filter(p=>t.owners[p.id].part!=='roof').map(({id,...p})=>p);
  assert.deepEqual(other(next),other(legacy));
  const larger=buildToyTown([{...base,kit:4},{...base,x:1,kit:4}]);
  assert.ok(roofs(larger).some(p=>p.shape==='wedge'&&p.material==='tile'));
 }
 for(const style of ['cottage','townhouse','villa'])for(const seed of [0,32,96]) {
  assert.doesNotThrow(()=>buildToyTown([{...cell(0,0,0,seed),style,kit:4},{...cell(1),style:'townhouse',kit:2},{...cell(0,0,1),style,kit:4}]));
 }
});

test('new planned floors express room purpose with reusable finishes but preserve legacy solids',async()=>{
 const {planNewHome}=await import('../packages/model/index.js');
 const old=planNewHome(Array.from({length:4},(_,i)=>({...cell(i%2,0,i>>1,1),style:'villa',kit:4})));
 const updated=old.map(c=>({...c,kit:5})),a=buildToyTown(old),b=buildToyTown(updated);
 const pieces=t=>t.model.pieces.map(p=>{const {color,material,tint,...geometry}=p;return t.owners[p.id].part==='floor'?geometry:p});
 assert.deepEqual(pieces(a),pieces(b),'the art change must not replace or move any solid');
 for(const p of b.model.pieces.filter(p=>b.owners[p.id].part==='floor')){
  const o=b.owners[p.id],room=b.cells.find(c=>c.x===o.x&&c.z===o.z&&c.y===o.y);
  assert.equal(p.material,room.roomUse==='bathroom'?'mosaic':'timber');
  if(room.roomUse==='bathroom')assert.equal(p.tint,'#c3dce0');
 }
 assert.ok(a.model.pieces.filter(p=>a.owners[p.id].part==='floor').every(p=>p.material==='timber'&&p.tint==='#b88d60'));
 assert.deepEqual(buildToyTown(JSON.parse(JSON.stringify(b.cells))),b);
 assert.throws(()=>buildToyTown([{...cell(),kind:'garden',kit:5}]),/category or style/);
});
