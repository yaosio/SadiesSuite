import test from 'node:test';
import assert from 'node:assert/strict';
import {changedOverviewRecords,dirtyOverviewRegion} from '../packages/view3d/overview-dirty.js';
import {initialView,viewCommand} from '../packages/camera/index.js';
const record=(signature,position=[0,1,0],half=[.5,.5,.5])=>({signature,position,half});
test('visual diff ignores IDs and ordering but preserves multiplicity and changed visual records',()=>{
 const a=record('a'),b=record('b',[1,1,0]),moved=record('b2',[2,1,0]);
 assert.deepEqual(changedOverviewRecords([a,b],[b,a]),[]);
 assert.deepEqual(changedOverviewRecords([a,b],[a,moved]),[b,moved]);
 assert.deepEqual(changedOverviewRecords([a,a],[a]),[a]);
});
test('dirty region covers original and full projected shadow bounds at every isometric turn',()=>{
 const p=record('tower',[8,8,-6],[1,3,1]),span=136,tiles=32;
 for(let turn=0;turn<4;turn++){
  const view=viewCommand(initialView(),{type:'turn',steps:turn}),r=dirtyOverviewRegion([p],view,{span,tiles}),sx=Math.sin(view.yaw),cx=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
  const screen=([x,y,z])=>[(x*cx-z*sx)/span+.5,(-x*sx*sp+y*cp-z*cx*sp)/span+.5];
  for(const dx of [-1,1])for(const dy of [-3,3])for(const dz of [-1,1]){
   const point=[8+dx,8+dy,-6+dz],shadow=[point[0]+.5*point[1],0,point[2]-9*point[1]/14];
   for(const q of [point,shadow]){const [x,y]=screen(q).map(a=>a*tiles);assert.ok(x>=r.x0&&x<=r.x1&&y>=r.y0&&y<=r.y1)}
  }
  assert.ok(r.tiles<tiles*tiles/4,'local changed tower does not dirty the whole atlas');
 }
 assert.equal(dirtyOverviewRegion([],initialView(),{span,tiles}),null);
});
