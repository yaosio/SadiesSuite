import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,createDirectEditor,directWorld,directLocal,directDoor,packDirectSave,unpackDirectSave,directTop} from '../packages/model/index.js';
import {cageRecord,cageField,cageLocalPoint,cageStructure,validProductionCage,resizeProductionCage} from '../packages/model/direct-cage.js';
import {cageFurniturePose} from '../packages/view3d/direct-warp.js';
const house=(cells,extra={})=>({id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells,...extra});
const town=(p,roads=[],other=[])=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1+other.length,nextRoad:roads.length,roads,places:[p,...other]});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function pull(doc,local,delta){const e=createDirectEditor(doc,{clayMesh:true}),p=doc.places[0],at=directWorld(p,...local);assert.ok(e.begin('shape',at,{houseId:p.id,shapeMode:'move',localGrip:local}));for(let i=1;i<=18;i++){e.extend([at[0]+delta[0]*i/18,at[1]+delta[1]*i/18],{clay:true});if(i%6===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}return e.end()}
test('connected irregular footprint bends with shared seams, exact save transport and inverse',()=>{
 const p=house([...Array.from({length:12},(_,i)=>[i,0]),[4,1],[4,2],[5,2]],{upper:[[5,0,1],[5,0,2]]}),d=town(p),q=pull(d,[11*2.5,0],[0,5]).places[0];
 assert.ok(q.cage);assert.ok(dist(directWorld(p,27.5,0),directWorld(q,27.5,0))>4);assert.ok(dist(directWorld(p,0,0),directWorld(q,0,0))<.2);
 assert.ok(validProductionCage(q));assert.equal(directTop(q,[5,0]),2);assert.deepEqual(unpackDirectSave(packDirectSave(town(q))),town(q));
 for(const [x,z] of q.cells)for(const k of [-.8,0,.8]){const a=[x*2.5+k,z*2.5-k];assert.ok(dist(directLocal(q,directWorld(q,...a)),a)<1e-4)}
 const field=cageField(q);for(const [x,z] of q.cells){const pose=cageFurniturePose(field,[x*2.5,z*2.5,0]);assert.ok(pose.scale>.1&&pose.scale<=1);assert.ok(Math.abs(pose.c**2+pose.s**2-1)<1e-8)}
});
test('extruding one cell preserves existing connected cage nodes and allows floors and save',()=>{
 const d=town(house(Array.from({length:10},(_,i)=>[i,0]))),m=pull(d,[22.5,0],[0,3]),p=m.places[0],c=resizeProductionCage(p,[...p.cells,[10,0]]);assert.ok(c);
 for(const [x,z] of p.cells)for(const a of [-1.25,1.25])for(const b of [-1.25,1.25])assert.ok(dist(cageLocalPoint(p,x*2.5+a,z*2.5+b),cageLocalPoint({...p,cage:c,cells:[...p.cells,[10,0]]},x*2.5+a,z*2.5+b))<1e-7);
 const e=createDirectEditor(m,{clayMesh:true}),edge=[23.75,0],from=directWorld(p,...edge),next=directWorld(p,24.75,0),v=next.map((x,i)=>x-from[i]);e.begin('shape',from,{houseId:p.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:1,cell:[9,0]}});e.extend(from.map((x,i)=>x+v[i]*2.8));const grown=e.end();assert.ok(grown.places[0].cells.length>10);assert.deepEqual(loadDirectPlan(grown),grown);
 const h=grown.places[0],where=directWorld(h,12.5,0);e.begin('building',where,{houseId:h.id,cell:[5,0],level:0,roof:true});const taller=e.end({tap:true});assert.ok(taller.places[0].upper?.length);assert.deepEqual(loadDirectPlan(taller),taller)
});
test('real path anchor is fixed and cuts off unrelated branch motion',()=>{
 let p=house(Array.from({length:14},(_,i)=>[i,0]),{entry:{cell:[6,0],face:'2:-1'},entryPinned:true});const door=directDoor(p),r={id:'r0',a:door.approach,b:[door.approach[0],door.approach[1]-2.5],autoFor:[p.id]};p={...p,link:'r0'};const d=town(p,[r]),m=pull(d,[30,0],[0,4]),q=m.places[0];assert.ok(q.cage);assert.equal(q.link,'r0');assert.ok(dist(directDoor(q).approach,door.approach)<.002);for(let i=0;i<6;i++)assert.ok(dist(directWorld(p,i*2.5,0),directWorld(q,i*2.5,0))<.002);assert.ok(dist(directWorld(p,30,0),directWorld(q,30,0))>2);const e=createDirectEditor(m,{clayMesh:true}),u=e.toggleAnchor(q.id);assert.equal(u.places[0].link,undefined);assert.equal(u.roads.length,1)
});
test('the connected solver bends around fixed buildings without rewriting them',()=>{
 const p=house(Array.from({length:12},(_,i)=>[i,0])),other=house([[0,0]],{id:'p1',anchor:[27.5,5]}),d=town(p,[],[other]),m=pull(d,[27.5,0],[5,7]);assert.ok(m.places[0].cage);assert.equal(m.places[1],d.places[1]);assert.deepEqual(loadDirectPlan(m),m);assert.ok(dist(directWorld(p,27.5,0),directWorld(m.places[0],27.5,0))>2)
});
