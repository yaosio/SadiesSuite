import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,createDirectEditor,directWorld,directDoor} from '../packages/model/index.js';
const house=(n=16)=>({id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells:Array.from({length:n},(_,i)=>[i,0])});
const fixture=(p,pin)=>{const roads=[];if(pin!==undefined){p={...p,entry:{cell:[pin,0],face:'2:-1'}};const d=directDoor(p);roads.push({id:'r0',a:d.approach,b:[d.approach[0],d.approach[1]-2.5],autoFor:[p.id]});p={...p,link:'r0'}}return loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:roads.length,roads,places:[p]})};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function pull(doc,grip,target){const e=createDirectEditor(doc),p=doc.places[0];e.begin('shape',grip,{houseId:p.id,shapeMode:'edge',edge:{axis:1,sign:1,cell:[Math.round(grip[0]/2.5),0]}});for(let i=1;i<=16;i++){const q=e.extend([grip[0]+(target[0]-grip[0])*i/16,grip[1]+(target[1]-grip[1])*i/16],{clay:true});if(i%4===0)assert.deepEqual(loadDirectPlan(q),q)}return e.end()}
test('a loose middle grab brings BOTH ends along, without adding rooms',()=>{
 const p=house(),d=fixture(p),mid=[18.75,0],target=[18.75,7.2],q=pull(d,mid,target).places[0];assert.equal(q.cells.length,p.cells.length);assert.ok(q.joints);
 assert.ok(distance(directWorld(q,...mid),target)<.35);const left=directWorld(q,-1.25,0),right=directWorld(q,38.75,0);assert.ok(left[1]>2&&right[1]>2);assert.ok(Math.abs(left[1]-right[1])<1);
});
test('a middle path anchor fixes the doorway and the entire opposite branch; detachment preserves paving',()=>{
 const d=fixture(house(),7),p=d.places[0],target=[27.5,5.5],after=pull(d,[27.5,0],target),q=after.places[0];
 assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,directDoor(p).approach)<1e-5);for(let i=0;i<=7;i++)assert.ok(distance(directWorld(p,i*2.5,0),directWorld(q,i*2.5,0))<1e-5);assert.ok(distance(directWorld(p,37.5,0),directWorld(q,37.5,0))>2);
 const e=createDirectEditor(after),detached=e.toggleAnchor(q.id);assert.equal(detached.places[0].link,undefined);assert.equal(detached.places[0].anchorDetached,true);assert.deepEqual(detached.roads.map(r=>[r.a,r.b]),after.roads.map(r=>[r.a,r.b]));assert.equal(detached.roads[0].autoFor,undefined);assert.deepEqual(loadDirectPlan(detached),detached);
 const before=detached.places[0],at=directWorld(before,20,0);e.begin('shape',at,{houseId:before.id,shapeMode:'move'});e.extend([at[0],at[1]+2]);const moved=e.end();assert.equal(moved.places[0].anchorDetached,true);assert.equal(moved.places[0].link,undefined);assert.deepEqual(moved.roads,detached.roads);
 e.replace(detached);const linked=e.toggleAnchor(q.id);assert.equal(linked.places[0].link,'r0');assert.equal(linked.places[0].anchorDetached,undefined);assert.deepEqual(linked.roads.map(r=>[r.a,r.b]),after.roads.map(r=>[r.a,r.b]));
});
test('an end anchor is a pin rather than a fixed angle',()=>{
 const doc=fixture(house(),0),p=doc.places[0],anchor=directDoor(p).approach,grip=[18.75,0],a=[grip[0]-anchor[0],grip[1]-anchor[1]],turn=-.28,target=[anchor[0]+a[0]*Math.cos(turn)+a[1]*Math.sin(turn),anchor[1]-a[0]*Math.sin(turn)+a[1]*Math.cos(turn)],q=pull(doc,grip,target).places[0];
 assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,anchor)<.0001);assert.ok(Math.abs(q.yaw)>.15);assert.ok(distance(directWorld(q,...grip),target)<.5);
});
