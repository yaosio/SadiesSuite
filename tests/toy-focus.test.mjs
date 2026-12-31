import test from 'node:test';
import assert from 'node:assert/strict';
import {initialView,viewCommand,centralRoom,foregroundOccluders,floorFrame} from '../packages/camera/index.js';
import {buildToyTown,halfExtents} from '../packages/model/index.js';
const cell=(x,y,z,house='h')=>({x,y,z,color:'cream',seed:1,house});
const view=(x,z,zoom,height=0)=>viewCommand(initialView(),{type:'focus',x,z,height,zoom,range:'toy'});
test('zoom reveals a stable central ground room, then restores on zoom out; upper floor is selectable by focus height',()=>{
 const cells=[cell(0,0,0,'a'),cell(1,0,0,'b'),cell(1,1,0,'b')];
 assert.equal(centralRoom(cells,view(0,0,3)),null);
 const a=centralRoom(cells,view(0,0,4));assert.equal(a.house,'a');
 assert.equal(centralRoom(cells,view(1.3,0,4),a).house,'a','small center drift does not flicker');
 assert.equal(centralRoom(cells,view(1.6,0,4),a).house,'b');
 assert.equal(centralRoom(cells,view(2.5,0,4,2.8)).y,1);
 assert.equal(centralRoom(cells,view(0,0,2.9),a),a);
 assert.equal(centralRoom(cells,view(0,0,2.5),a),null);
});
test('short house surrounded by four towers is chosen without seeing it first; only foreground tower pieces obstruct',()=>{
 const cells=[{...cell(0,0,0,'short'),furnishSeed:1},...[[1,0],[-1,0],[0,1],[0,-1]].flatMap(([x,z])=>Array.from({length:4},(_,y)=>cell(x,y,z,'tower'+x+'_'+z)))];
 const town=buildToyTown(cells),original=JSON.stringify(town.model);
 for(let i=0;i<4;i++){
  const v=viewCommand(view(0,0,4),{type:'turn',steps:i}),focus=centralRoom(town.cells,v);
  assert.equal(focus.house,'short');
  const blocked=foregroundOccluders(town.model.pieces,town.owners,focus,v,halfExtents);
  const houses=new Set(blocked.map(id=>town.owners[id].house));assert.equal(houses.size,2);assert.ok(!houses.has('short'));
  for(const id of blocked){const o=town.owners[id];assert.ok(Math.sin(v.yaw)*o.x+Math.cos(v.yaw)*o.z>0)}
 }
 assert.equal(JSON.stringify(town.model),original);
});
test('panning to the projected upper room reveals it even if the ground center is elsewhere',()=>{
 const cells=[cell(0,0,0),cell(0,1,0),cell(0,2,0)],v=view(-4.8,-4.8,4);
 // At isometric 45°, an upper room center y=4.8 projects to this
 // screen center even though the ground anchor is outside this house.
 assert.equal(centralRoom(cells,v).y,2);
});

test('long floor fits the view and its contiguous furniture is protected from foreground removal',()=>{
 const cells=Array.from({length:8},(_,i)=>({...cell(i,0,0,'long'),furnishSeed:i===0?1:undefined})),town=buildToyTown(cells),v=view(0,0,4),fit=floorFrame(town.cells,v,390/844);
 assert.ok(fit.zoom<2.2);assert.equal(fit.x,8.75);
 const protectedCells=new Set(town.cells.map(c=>[c.x,c.y,c.z].join(',')));assert.deepEqual(foregroundOccluders(town.model.pieces,town.owners,town.cells[0],v,halfExtents,{protectedCells}),[]);
});
