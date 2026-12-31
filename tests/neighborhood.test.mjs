import test from 'node:test';import assert from 'node:assert/strict';
import {buildToyTown,planToyNeighborhood} from '../packages/model/index.js';
import {exteriorEntrances} from '../packages/model/room-layout.js';
const key=c=>[c.x,c.y,c.z].join(',');
test('seeded street composes entrances, path, complementary houses and gardens without overwriting neighbors',()=>{
 const unrelated={x:9,y:0,z:9,color:'cream',kind:'garden',house:'unrelated',seed:12},existing=[unrelated];
 for(const seed of [0,1,2,3,256,257,512,513,4294967295]){
  const plan=planToyNeighborhood(existing,{x:0,z:0},seed,'sage');assert.ok(plan);
  assert.deepEqual(planToyNeighborhood(existing,{x:0,z:0},seed,'sage'),plan);
  const rooms=plan.filter(c=>!c.kind&&c.y===0),paths=plan.filter(c=>c.kind==='path');
  assert.equal(rooms.length,2);assert.notEqual(rooms[0].style,rooms[1].style);assert.equal(paths.length,3);assert.equal(plan.filter(c=>c.kind==='garden').length,2);
  const entrances=exteriorEntrances(plan),pathKeys=new Set(paths.map(key));
  for(const c of rooms){
   const f=entrances.get(key(c));assert.ok(f);
   assert.ok(pathKeys.has(key({x:c.x+(f.axis===0?f.sign:0),y:0,z:c.z+(f.axis===2?f.sign:0)})),'each home faces the shared street');
  }
  const t=buildToyTown([...existing,...plan]);
  assert.deepEqual(t.cells.find(c=>c.house==='unrelated'),unrelated);
  assert.ok(t.model.pieces.some(p=>['cone','sphere'].includes(p.shape)&&t.owners[p.id].kind==='garden'),'reused garden tree object');
  assert.equal(t.cells.filter(c=>c.kind==='path'&&c.kit===4).length,3);
 }
 assert.equal(planToyNeighborhood([unrelated],{x:9,z:9},1,'sage'),null);
 assert.equal(planToyNeighborhood([],{x:12,z:12},1,'sage'),null);
});

test('new landscape uses reusable assets and lawn patches leave space for actual house entrances',()=>{
 const near={x:0,y:0,z:0,color:'cream',style:'villa',kit:2,seed:12,house:'home',entry:'0:1'};
 for(const seed of [0,1,2,3,65]){
  const garden={x:1,y:0,z:0,color:'sage',seed,house:'garden',kind:'garden',kit:4};
  const other={...garden,x:2,house:'other',seed:3};
  const t=buildToyTown([near,garden,other]);
  const lawn=t.model.pieces.find(p=>t.owners[p.id].house==='garden'&&t.owners[p.id].part==='garden');
  const next=t.model.pieces.find(p=>t.owners[p.id].house==='other'&&t.owners[p.id].part==='garden');
  assert.equal(lawn.material,'grass');assert.equal(next.material,'grass');
  assert.ok(Math.abs(lawn.position[0]+lawn.size[0]/2-next.position[0]+next.size[0]/2)<1e-7);
  assert.ok(lawn.position[0]-lawn.size[0]/2>=1.25+.40-1e-8);
  const legacy=buildToyTown([{...garden,kit:3}]);
  assert.ok(legacy.model.pieces.every(p=>p.material!=='grass'));
 }
 const path={x:1,y:0,z:0,color:'cream',seed:0,house:'path',kind:'path',kit:4};
 const paving=buildToyTown([near,path]);
 assert.ok(paving.model.pieces.filter(p=>paving.owners[p.id].kind==='path').every(p=>p.material==='paving'));
});
