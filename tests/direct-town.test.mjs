import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement,directDoor,DIRECT_LIMITS,buildDirectAssetDetails} from '../packages/model/index.js';
import {initialView,viewCommand,fitGrowthPoints,cameraFrame} from '../packages/camera/index.js';
const stroke=(e,brush,a,b,opts)=>{assert.ok(e.begin(brush,a,opts));if(b)e.extend(b);return e.end({tap:!b})};
const tap=(e,brush,p)=>stroke(e,brush,p,null);
const near=(a,b,t=.00002)=>Math.hypot(a[0]-b[0],a[1]-b[1])<t;
test('player chooses a single building piece per gesture, continuous paths and garden anchors, no hidden population',()=>{
 const e=createDirectEditor(emptyDirectPlan(8)),blank=e.snapshot();assert.equal(blank.places.length+blank.roads.length,0);
 const house=stroke(e,'building',[1.37,-2.48],[8.37,-.48]);assert.equal(house.places.length,1);assert.equal(house.places[0].cells.length,1);assert.equal(house.roads.length,0);
 assert.deepEqual(house.places[0].anchor,[8.37,-.48]);assert.ok(Math.abs(house.places[0].yaw)>.05);
 const path=stroke(e,'path',[-10,10],[10,10]);assert.deepEqual(path.places,house.places);assert.ok(path.roads.length>=5);
 assert.deepEqual(path.roads[0].a,[-10,10]);assert.ok(path.roads.every(r=>r.a[1]===10&&r.b[1]===10));
 const garden=stroke(e,'garden',[-9,14],[6,14]);assert.deepEqual(garden.roads,path.roads);assert.deepEqual(garden.places[0],house.places[0]);
 assert.ok(garden.places.slice(1).every(p=>p.kind==='garden'&&p.anchor[1]===14));
 assert.deepEqual(loadDirectPlan(garden),garden);
});
test('buildings face arbitrary continuous path tangents and reserve a real doorway connection; stamps extend one room',()=>{
 const e=createDirectEditor(emptyDirectPlan(7)),path=stroke(e,'path',[-9,-3],[9,3]),first=tap(e,'building',[-2,3]);
 assert.equal(first.places.length,1);const p=first.places[0],t=directPlacement(p),door=directDoor(p);
 assert.ok(p.link&&first.roads.length>path.roads.length);assert.ok(Math.abs(p.yaw)>.05);assert.ok(door.front[1]<0);
 const road=first.roads.find(r=>r.id===p.link);assert.ok(near(road.a,door.approach,.002)||near(road.b,door.approach,.002));
 const stamp=[p.anchor[0]+t.right[0]*2.5,p.anchor[1]+t.right[1]*2.5],grown=tap(e,'building',stamp);
 assert.equal(grown.places.length,1);assert.equal(grown.places[0].cells.length,2);assert.equal(grown.places[0].id,p.id);assert.equal(grown.places[0].link,p.link);assert.deepEqual(grown.places[0].anchor,p.anchor);
 assert.ok(near(directDoor(grown.places[0]).approach,door.approach,.15), 'retains actual doorway when extending');
 const d=buildDirectAssetDetails(grown.places[0],{furnished:true});assert.ok(new Set(d.cells.map(c=>c.roomUse)).size>=2);assert.ok(d.cells.some(c=>c.dividers&&Object.values(c.dividers).includes('door')));
 e.replace(first);assert.deepEqual(e.snapshot(),first);assert.deepEqual(loadDirectPlan(grown),grown);
});
test('new path reorients only previously unconnected houses and builds real approaches; nearby houses connect',()=>{
 const e=createDirectEditor(emptyDirectPlan(12)),old=tap(e,'building',[0,0]);
 const after=stroke(e,'path',[3,-5],[3,5]);assert.notEqual(after.places[0].yaw,old.places[0].yaw);assert.equal(after.places[0].id,old.places[0].id);assert.deepEqual(after.places[0].anchor,old.places[0].anchor);assert.ok(after.places[0].link);
 const tied=after.places[0],more=stroke(e,'path',[-3,-5],[-3,5]);assert.deepEqual(more.places[0],tied,'do not reorient an already-linked house');assert.deepEqual(loadDirectPlan(more),more);
 assert.throws(()=>loadDirectPlan({...more,places:[{...more.places[0],link:'r999'}]}),/Invalid or overlapping town house/);
 e.replace(old);assert.deepEqual(e.snapshot(),old);
 const f=createDirectEditor(emptyDirectPlan(8));tap(f,'building',[0,0]);const two=tap(f,'building',[7,0]);
 assert.equal(two.places.length,2);assert.ok(two.roads.length&&two.places.every(p=>p.link));assert.ok(directDoor(two.places[0]).front[0]>.99&&directDoor(two.places[1]).front[0]<-.99);assert.deepEqual(loadDirectPlan(two),two);
 // A saved older direct house can face an earlier path without binding
 // metadata. Do not rotate it toward an unrelated later road.
 const prior=loadDirectPlan({type:'direct-town',version:1,seed:1,roads:[{id:'r0',a:[-1.5,3],b:[1.5,3]}],places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]}]});
 const legacy=createDirectEditor(prior),attached=stroke(legacy,'path',[3,-4],[3,4]);
 assert.equal(attached.places[0].yaw,0);assert.deepEqual(attached.places[0].anchor,[0,0]);assert.ok(attached.places[0].link);

});
test('direct collisions reject overlap, paths cannot cut through rooms, and canceled strokes restore exact saved world',()=>{
 const e=createDirectEditor(emptyDirectPlan(12)),p=tap(e,'building',[0,0]);
 assert.equal(p.places.length,1);assert.equal(tap(e,'garden',[0,0]).places.length,1);
 e.begin('path',[-4,0]);e.extend([4,0]);const partial=e.snapshot();assert.ok(partial.roads.length>0);
 assert.ok(partial.roads.every(r=>Math.min(r.a[0],r.b[0])>=1.75||Math.max(r.a[0],r.b[0])<=-1.75));
 assert.deepEqual(e.cancel(),p);
 assert.throws(()=>loadDirectPlan({...p,places:[p.places[0],{...p.places[0],id:'p1'}]}),/overlapping town house/);
 assert.throws(()=>loadDirectPlan({...p,roads:[{id:'r0',a:[-1,0],b:[1,0]}]}),/overlapping town house/);
 assert.ok(tap(e,'path',[8,8]).roads.length===1);
});
test('direct world is geographically larger and portrait Home fits distant houses',()=>{
 const e=createDirectEditor(emptyDirectPlan(11));tap(e,'building',[-220,-190]);const p=tap(e,'building',[212,230]);
 assert.equal(p.places.length,2);assert.equal(DIRECT_LIMITS.bound,256);assert.deepEqual(loadDirectPlan(p),p);
 const pts=[];for(const house of p.places){const t=directPlacement(house);for(const [x,z] of t.corners)pts.push([x,0,z],[x,t.height,z])}
 const v=fitGrowthPoints(viewCommand(initialView(),{type:'zoom',factor:1,range:'direct'}),pts,390/844),fr=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);
 for(const [x,y,z] of pts){const right=(x-v.target[0])*c-(z-v.target[1])*s,up=(y-v.targetHeight)*cp-((x-v.target[0])*s+(z-v.target[1])*c)*sp;assert.ok(Math.abs(right)<=fr.verticalSpan*fr.aspect/2);assert.ok(Math.abs(up)<=fr.verticalSpan/2)}
 assert.equal(viewCommand(v,{type:'pan',right:1000,back:0}).range,'direct');
});
