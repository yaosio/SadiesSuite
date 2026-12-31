import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectEditor,loadDirectPlan,directDoor,directWorld,buildDirectAssetDetails} from '../packages/model/index.js';
const house=(cells,extra={})=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells,...extra});
const plan=(p,roads=[])=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:roads.length,roads,places:[p]});
const draw=(e,a,b)=>{assert.ok(e.begin('path',a));e.extend(b);return e.end()};
const sameEntry=(a,b)=>assert.deepEqual(a,b);
test('a path beside the distant end of a long house can choose its real nearest exposed entrance without rotating the house',()=>{
 const p=house(Array.from({length:6},(_,i)=>[i,0])),initial=plan(p),e=createDirectEditor(initial),old=directDoor(p);
 const end=old.entry.cell[0]<3?5:0,x=end*2.5;
 // The original door is much farther away than the newly drawn road.
 const z=old.entry.face==='2:1'?-3.1:3.1;
 const result=draw(e,[x-2,z],[x+2,z]),h=result.places[0];
 assert.ok(h.link,'path close to far end should connect');assert.deepEqual(h.anchor,p.anchor);assert.equal(h.yaw,p.yaw);assert.deepEqual(h.cells,p.cells);
 assert.notDeepEqual(h.entry,old.entry);assert.ok(Math.abs(h.entry.cell[0]-end)<=1);
 assert.deepEqual(loadDirectPlan(result),result);const d=buildDirectAssetDetails(h,{furnished:true}),door=Object.values(d.owners).find(o=>o.part==='door');
 assert.deepEqual(h.entry.cell,[door.x,door.z]);assert.equal(h.entry.face,door.face.axis+':'+door.face.sign);
});
test('direct door drag moves and pins the entrance, a distant road cannot override it, and a nearby road can reconnect',()=>{
 const p=house(Array.from({length:6},(_,i)=>[i,0])),initial=plan(p),e=createDirectEditor(initial),start=directDoor(p).step;
 const targetEntry={cell:[0,0],face:'2:-1'},target=directDoor({...p,entry:targetEntry}).step;
 assert.ok(e.begin('shape',start,{houseId:p.id,shapeMode:'door'}));e.extend(target);const moved=e.end(),h=moved.places[0];
 sameEntry(h.entry,targetEntry);assert.equal(h.entryPinned,true);assert.equal(h.link,undefined);assert.deepEqual(loadDirectPlan(moved),moved);
 const far=draw(e,[10,3.2],[14,3.2]);sameEntry(far.places[0].entry,targetEntry);assert.equal(far.places[0].link,undefined);
 const connected=draw(e,[-2,-3.1],[2,-3.1]);assert.ok(connected.places[0].link);sameEntry(connected.places[0].entry,targetEntry);assert.equal(connected.places[0].entryPinned,true);
 assert.deepEqual(loadDirectPlan(connected),connected);assert.deepEqual(e.replace(moved),moved)
});
test('a linked door stays pinned until the player explicitly unlinks; old paving survives',()=>{
 const p=house([[0,0],[1,0],[2,0]]),e=createDirectEditor(plan(p));const linked=draw(e,[-2,3.4],[7,3.4]),h=linked.places[0];assert.ok(h.link);
 const entry={cell:[2,0],face:'2:-1'},target=directDoor({...h,entry}).step;assert.ok(e.begin('shape',directDoor(h).step,{houseId:h.id,shapeMode:'door'}));e.extend(target);
 const held=e.end();assert.deepEqual(held,linked);assert.match(e.outcome(),/Unlink/);
 const detached=e.toggleAnchor(h.id);assert.equal(detached.places[0].anchorDetached,true);assert.ok(e.begin('shape',directDoor(h).step,{houseId:h.id,shapeMode:'door'}));e.extend(target);
 const final=e.end();sameEntry(final.places[0].entry,entry);assert.equal(final.places[0].entryPinned,true);assert.equal(final.places[0].link,undefined);
 assert.deepEqual(final.roads.map(r=>[r.a,r.b]),linked.roads.map(r=>[r.a,r.b]));assert.deepEqual(loadDirectPlan(final),final);
});
test('a grab on the middle cell of a long exposed wall extrudes one narrow wing and retracts only it',()=>{
 const p=house(Array.from({length:5},(_,i)=>[i,0])),initial=plan(p),e=createDirectEditor(initial),at=directWorld(p,5,1.25);
 assert.ok(e.begin('shape',at,{houseId:p.id,shapeMode:'edge',shapeIntent:'elastic',edge:{axis:1,sign:1,cell:[2,0]}}));
 const preview=e.extend([at[0],at[1]+1.4]);assert.equal(preview.places[0].cells.length,5);assert.ok(directWorld(preview.places[0],5,1.25)[1]+e.visualPreview().residual-at[1]>1.2);
 const grew=e.extend([at[0],at[1]+2.5]);assert.equal(grew.places[0].cells.length,6);assert.deepEqual(grew.places[0].cells.filter(c=>c[1]===1),[[2,1]]);
 const final=e.end();assert.deepEqual(loadDirectPlan(final),final);assert.deepEqual(e.replace(initial),initial)
});

test('tapping a pinned entrance unpins without moving it or losing its checked explicit position',()=>{
 const p=house([[0,0],[1,0],[2,0]]),e=createDirectEditor(plan(p)),entry={cell:[2,0],face:'0:1'},target=directDoor({...p,entry}).step;
 assert.ok(e.begin('shape',directDoor(p).step,{houseId:p.id,shapeMode:'door'}));e.extend(target);const pinned=e.end().places[0];assert.equal(pinned.entryPinned,true);
 assert.ok(e.begin('shape',target,{houseId:p.id,shapeMode:'door'}));const unpinned=e.end({tap:true});assert.equal(unpinned.places[0].entryPinned,undefined);assert.deepEqual(unpinned.places[0].entry,entry);assert.deepEqual(loadDirectPlan(unpinned),unpinned)
});
