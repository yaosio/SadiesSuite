import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement,directLocal,DIRECT_LIMITS,buildDirectAssetDetails} from '../packages/model/index.js';
import {initialView,viewCommand,fitGrowthPoints,cameraFrame} from '../packages/camera/index.js';
const stroke=(e,brush,a,b,opts)=>{assert.ok(e.begin(brush,a,opts));if(b)e.extend(b);return e.end({tap:!b})};
test('direct brush has no hidden town: player chooses type, continuous anchor and exact local footprint',()=>{
 const e=createDirectEditor(emptyDirectPlan(8)),blank=e.snapshot();assert.equal(blank.places.length+blank.roads.length,0);
 const house=stroke(e,'building',[1.37,-2.48],[8.37,-.48]);assert.equal(house.places.length,1);assert.equal(house.roads.length,0);
 assert.deepEqual(house.places[0].anchor,[1.37,-2.48]);assert.ok(house.places[0].cells.length>=3);assert.ok(Math.abs(house.places[0].yaw)>.05);
 const path=stroke(e,'path',[-10,6],[10,6]);assert.deepEqual(path.places,house.places);assert.ok(path.roads.length>=5);
 assert.deepEqual(path.roads[0].a,[-10,6]);assert.ok(path.roads.every(r=>r.a[1]===6&&r.b[1]===6));
 const garden=stroke(e,'garden',[-9,10],[6,10]);assert.deepEqual(garden.roads,path.roads);assert.deepEqual(garden.places[0],house.places[0]);
 assert.ok(garden.places.slice(1).every(p=>p.kind==='garden'&&p.anchor[1]===10));
 assert.deepEqual(loadDirectPlan(garden),garden);
});
test('same continuous stroke with different pointer subdivisions creates same connected rooms; extends the selected house',()=>{
 const run=n=>{const e=createDirectEditor(emptyDirectPlan(7));e.begin('building',[0,0]);for(let i=1;i<=n;i++)e.extend([8*i/n,2*i/n]);return e.end()};
 const p=run(2);assert.deepEqual(run(24),p);
 const e=createDirectEditor(p),first=p.places[0],next=stroke(e,'building',[3,1],[3,7],{houseId:first.id});
 assert.equal(next.places.length,1);assert.equal(next.places[0].id,first.id);assert.deepEqual(next.places[0].anchor,first.anchor);assert.equal(next.places[0].yaw,first.yaw);
 assert.ok(next.places[0].cells.length>first.cells.length);const d=buildDirectAssetDetails(next.places[0],{furnished:true});assert.ok(new Set(d.cells.map(c=>c.roomUse)).size>=2);assert.ok(d.cells.some(c=>c.dividers&&Object.values(c.dividers).includes('door')));assert.ok(d.cells.some(c=>c.zones?.length));
 e.replace(p);assert.deepEqual(e.snapshot(),p);
 const remote=stroke(e,'building',[35,35],[40,35],{houseId:first.id});assert.equal(remote.places.length,2);assert.deepEqual(remote.places[0],p.places[0],'a distant start cannot extend a different house');
});
test('direct collisions reject overlap, paths cannot cut through rooms, and canceled strokes restore the exact saved world',()=>{
 const e=createDirectEditor(emptyDirectPlan(12)),p=stroke(e,'building',[0,0],null);
 assert.equal(p.places.length,1);const same=stroke(e,'garden',[0,0],null);assert.equal(same.places.length,1);
 e.begin('path',[-4,0]);e.extend([4,0]);const partial=e.snapshot();assert.ok(partial.roads.length>0);
 assert.ok(partial.roads.every(r=>Math.min(r.a[0],r.b[0])>=1.75||Math.max(r.a[0],r.b[0])<=-1.75));
 assert.deepEqual(e.cancel(),p);
 assert.throws(()=>loadDirectPlan({...p,places:[p.places[0],{...p.places[0],id:'p1'}]}),/overlapping town house/);
 assert.throws(()=>loadDirectPlan({...p,roads:[{id:'r0',a:[-1,0],b:[1,0]}]}),/overlapping town house/);
 const tap=stroke(e,'path',[8,8],null);assert.equal(tap.roads.length,1);assert.deepEqual(loadDirectPlan(tap),tap);
});
test('direct world is geographically larger and portrait Home fits distant houses',()=>{
 const e=createDirectEditor(emptyDirectPlan(11));stroke(e,'building',[-220,-190],null);const p=stroke(e,'building',[212,230],null);
 assert.equal(p.places.length,2);assert.equal(DIRECT_LIMITS.bound,256);assert.deepEqual(loadDirectPlan(p),p);
 const pts=[];for(const house of p.places){const t=directPlacement(house);for(const [x,z] of t.corners)pts.push([x,0,z],[x,t.height,z])}
 const v=fitGrowthPoints(viewCommand(initialView(),{type:'zoom',factor:1,range:'direct'}),pts,390/844),fr=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);
 for(const [x,y,z] of pts){const right=(x-v.target[0])*c-(z-v.target[1])*s,up=(y-v.targetHeight)*cp-((x-v.target[0])*s+(z-v.target[1])*c)*sp;assert.ok(Math.abs(right)<=fr.verticalSpan*fr.aspect/2);assert.ok(Math.abs(up)<=fr.verticalSpan/2)}
 assert.equal(viewCommand(v,{type:'pan',right:1000,back:0}).range,'direct');
});
