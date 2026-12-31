import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,buildDirectAssetDetails,directWorld,directTop,primitiveHull,halfExtents} from '../packages/model/index.js';
import {straightJoints} from '../packages/model/direct-joints.js';
test('irregular articulated facade walls and roof plates meet on exact checked physical faces',()=>{
 const cells=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[3,1],[4,1],[5,1]],h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells,upper:[[1,0,1],[2,0,1],[2,0,2]]};h.joints=straightJoints(h,0,1.25,.12);
 const p=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}).places[0],d=buildDirectAssetDetails(p,{exterior:true}),hull=primitiveHull('panel');assert.equal(hull.vertices.length,8);assert.equal(hull.triangles.length/3,12);
 const panels=d.model.pieces.filter(v=>v.shape==='panel'&&d.owners[v.id].part==='roof');assert.ok(panels.length>0);
 let contacts=0;for(const wall of d.model.pieces){const o=d.owners[wall.id];if(!['wall','lintel'].includes(o.part)||directTop(p,[o.x,o.z])!==o.y)continue;const hs=halfExtents(wall),top=wall.position[1]+hs[1];if(Math.abs(top-(o.y+1)*2)>1e-6)continue;
  assert.equal(wall.shape,'panel');const plate=panels.find(r=>{const s=halfExtents(r);return Math.abs(r.position[1]-s[1]-top)<1e-6&&Math.abs(wall.position[0]-r.position[0])+hs[0]<=s[0]+1e-6&&Math.abs(wall.position[2]-r.position[2])+hs[2]<=s[2]+1e-6});assert.ok(plate,'missing plate over '+wall.id);
  for(const dx of [-hs[0],hs[0]])for(const dz of [-hs[2],hs[2]]){const x=wall.position[0]+dx,z=wall.position[2]+dz,u=(x-plate.position[0])/plate.size[0],v=(z-plate.position[2])/plate.size[2],a=directWorld(p,x,z),b=directWorld(p,plate.position[0]+u*plate.size[0],plate.position[2]+v*plate.size[2]);assert.ok(Math.abs(u)<=.5+1e-6&&Math.abs(v)<=.5+1e-6);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)}
  contacts++
 }assert.ok(contacts>=10)
})
