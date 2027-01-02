import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compileRecipes,createNatureContext,createDirectEditor,emptyDirectPlan,loadDirectPlan,roadLoopFacts,GROWTH_GARDEN_HALF,directPlacement} from '../packages/model/index.js';
const draw=(e,a,b)=>{assert.ok(e.begin('path',a));e.extend(b);e.end()};
const seedPlan=()=>loadDirectPlan(JSON.parse(fs.readFileSync(new URL('../content/examples/nature-walk-v1.json',import.meta.url))));
test('rule discrimination checks only matching gates, reuses unchanged facts and preserves hysteresis',()=>{
 const rules=Array.from({length:10000},(_,i)=>({id:'r'+i,subject:'nature',slot:'appearance',gate:{fact:'category',op:'eq',value:'c'+i},terms:[{fact:'value',from:0,to:1,weight:1}],output:i}));
 assert.throws(()=>compileRecipes([{id:'bad',subject:'road',slot:'appearance',gate:{fact:'distance',op:'gte',value:'far'}}]),/Invalid/);
 const m=compileRecipes(rules);let s=m.choose('nature',{category:'c4321',value:.8,irrelevant:4});
 assert.equal(s.candidates,1);assert.equal(s.evaluated,1);assert.equal(s.winners.get('appearance').output,4321);
 s=m.choose('nature',{category:'c4321',value:.8,irrelevant:5},s);assert.equal(s.evaluated,0);assert.equal(s.candidates,0);
 s=m.choose('nature',{category:'c6000',value:.8,irrelevant:5},s);assert.equal(s.evaluated,1);assert.equal(s.winners.get('appearance').output,6000);
 const h=compileRecipes([{id:'a',subject:'road',slot:'appearance',gate:{fact:'type',op:'eq',value:'road'},base:1,output:'a'},{id:'b',subject:'road',slot:'appearance',gate:{fact:'x',op:'gte',value:0},terms:[{fact:'x',from:0,to:2,weight:2}],output:'b'}]);
 let prior=h.choose('road',{type:'road',x:.8});assert.equal(prior.winners.get('appearance').output,'a');prior=h.choose('road',{type:'road',x:1.05},prior);assert.equal(prior.winners.get('appearance').output,'a');prior=h.choose('road',{type:'road',x:1.3},prior);assert.equal(prior.winners.get('appearance').output,'b');
});
test('local road graph detects irregular closed loops, crossings and not open paths',()=>{
 const points=[[0,0],[2,0],[3,1],[2,3],[-1,2],[0,0]],roads=points.slice(1).map((b,i)=>({id:'r'+i,a:points[i],b}));
 const open=roadLoopFacts(roads.slice(0,-1)),closed=roadLoopFacts(roads);assert.equal(open.inside([1,1]),false);assert.equal(closed.inside([1,1]),true);assert.equal(closed.inside([8,8]),false);assert.equal(closed.inLoop('r2'),true);
 const cross=[...roads,{id:'c',a:[-1,1],b:[3,1]}];assert.equal(roadLoopFacts(cross).junctionNear([0,1],1.1),true);
});
test('experimental path brush joins and retraces centerlines, avoids parallel duplicate strips',()=>{
 const e=createDirectEditor(emptyDirectPlan(3),{natureMode:true});draw(e,[0,0],[8,0]);const n=e.snapshot().roads.length;draw(e,[0,.45],[8,.45]);assert.equal(e.snapshot().roads.length,n);draw(e,[0,.91],[8,.91]);assert.equal(e.snapshot().roads.length,n);
 draw(e,[4,.8],[4,5]);const last=e.snapshot().roads.slice(n);assert.ok(last.length>=2);assert.equal(last[0].a[1],0);for(let i=1;i<last.length;i++)assert.deepEqual(last[i].a,last[i-1].b);
 assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());
});
test('context-only changes transform a Nature patch safely and gradually; closing a loop produces park and promenade',()=>{
 const p=seedPlan(),c=createNatureContext(),initial=c.project(p,0),before=initial.plan.places.filter(q=>q.kind==='garden').map(q=>q.asset);
 const e=createDirectEditor(p,{natureMode:true});draw(e,[-6,-1.5],[-6,-4]);const y=e.snapshot(),saved=JSON.stringify(y);assert.ok(y.roads.length>p.roads.length);let r=c.project(y,1000),waves=0;
 for(let n=0;n<100;n++){r=c.project(y,1200+n*120);if(r.recipeRecords?.length){assert.equal(r.recipeRecords.length,1);waves++}}
 assert.ok(waves>3);assert.ok(r.plan.roads.some(x=>x.surface==='promenade'));assert.equal(r.plan.activities.filter(a=>a.type==='park').length,1);
 assert.equal(r.plan.places.filter(x=>x.natureGround==='park'&&['garden-fountain','birdbath'].includes(x.asset)).length,1);assert.ok(r.plan.places.some(x=>x.natureGround==='park'&&['stone-seat','garden-bench'].includes(x.asset)));
 assert.notDeepEqual(r.plan.places.filter(q=>q.kind==='garden').map(q=>q.asset),before);assert.equal(JSON.stringify(y),saved);
 for(const q of r.plan.places.filter(q=>q.kind==='garden')){
  const src=y.places.find(x=>x.id===q.id),a=directPlacement(q),b=directPlacement(src);
  assert.ok(a.corners.every(p=>{const x=p[0]-b.center[0],z=p[1]-b.center[1];return Math.abs(x*b.right[0]+z*b.right[1])<=b.half[0]+1e-6&&Math.abs(x*b.front[0]+z*b.front[1])<=b.half[1]+1e-6}),q.asset);
 }
 c.project(p,15000);for(let n=0;n<100;n++)r=c.project(p,15200+n*120);assert.deepEqual(r.plan.places.filter(q=>q.kind==='garden').map(q=>q.asset),before);assert.equal(r.plan.roads.some(r=>r.surface==='promenade'),false)
});

test('single local change avoids recalculating thousands of distant fact sets',()=>{
 const c=createNatureContext(),places=Array.from({length:2000},(_,i)=>({id:'p'+i,kind:'garden',asset:'nature-patch',anchor:[i*35,0],scale:1,yaw:0}));
 const p={type:'direct-town',version:3,seed:3,places,roads:[],nextPlace:places.length,nextRoad:0};c.project(p,0);
 const r={...p,roads:[{id:'r0',a:[-1,2],b:[1,2]}],nextRoad:1};c.project(r,1000,{append:'road'});
 assert.equal(c.stats().queries,2);assert.equal(c.stats().dirty,2);assert.equal(c.stats().natureTargets,2001);
});

test('closed unplanted loop next to low broad building discovers a race; nature can change it back',()=>{
 const p=loadDirectPlan(JSON.parse(fs.readFileSync(new URL('../content/examples/nature-race-v1.json',import.meta.url)))),e=createDirectEditor(p,{natureMode:true}),c=createNatureContext();let x=c.project(p,0);assert.equal(x.plan.activities.length,0);
 draw(e,[-6,-.3],[-6,-2]);const closed=e.snapshot();x=c.project(closed,1000);for(let i=0;i<100;i++)x=c.project(closed,1200+i*120);
 assert.equal(x.plan.activities.length,1);assert.equal(x.plan.activities[0].type,'race');assert.ok(x.plan.activities[0].length>20);
 const taller=loadDirectPlan({...closed,places:closed.places.map(q=>q.id==='p0'?{...q,upper:q.cells.flatMap(([x,z])=>[[x,z,1],[x,z,2]])}:q)});
 let tall=c.project(taller,11000);assert.equal(tall.plan.activities.length,0,'raising the surrounding mass can disqualify the circuit');
 c.project(closed,12000);for(let i=0;i<20;i++)c.project(closed,12115+i*120);
 const planted=loadDirectPlan({...closed,nextPlace:closed.nextPlace+2,places:[...closed.places,{id:'p'+closed.nextPlace,kind:'garden',anchor:[-2,0],yaw:0,scale:1,asset:'nature-patch'},{id:'p'+(closed.nextPlace+1),kind:'garden',anchor:[2,0],yaw:0,scale:1,asset:'nature-patch'}]});
 x=c.project(planted,15000);assert.equal(x.plan.activities.length,0);for(let i=0;i<100;i++)x=c.project(planted,15200+i*120);assert.ok(x.plan.roads.some(r=>r.surface==='promenade'));assert.equal(x.plan.roads.some(r=>r.surface==='raceway'),false);
});

test('a blocked experimental path cannot teleport to the far side of a building',()=>{
 const p=loadDirectPlan({type:'direct-town',version:3,seed:9,nextPlace:1,nextRoad:0,roads:[],places:[{id:'p0',kind:'house',style:'cottage',color:'cream',variant:0,anchor:[0,0],yaw:0,cells:[[0,0]]}]});
 const e=createDirectEditor(p,{natureMode:true});draw(e,[-7,0],[7,0]);const roads=e.snapshot().roads.filter(r=>!r.autoFor);
 assert.ok(roads.length>0);assert.ok(roads.every(r=>r.a[0]<0&&r.b[0]<0));assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());
});

test('incremental Nature road joins match a cold exact projection immediately',()=>{
 const c=createNatureContext(),roads=[],initial={type:'direct-town',version:3,seed:8,nextRoad:0,nextPlace:0,roads:[],places:[]};
 let p=initial;const before=c.project(p,0).plan;
 const edges=[[[0,0],[2,0]],[[2,0],[4,0]],[[4,0],[6,1]],[[4,0],[4,2]],[[1,0],[1,-2]],[[50,50],[52,50]]];
 for(const [i,[a,b]] of edges.entries()){
  const next={...p,nextRoad:i+1,roads:[...p.roads,{id:'r'+i,a,b}]},projected=c.project(next,200*(i+1),{append:'road'}).plan;
  const joins=rs=>rs.map(r=>[r.id,r.joinA,r.joinB]);
  assert.deepEqual(joins(projected.roads),joins(createNatureContext().project(next,0).plan.roads),'all straight, turned, intersected and fork joins on append '+i);
  assert.deepEqual(joins(projected.roads),joins(c.project(next,200*(i+1)+10).plan.roads),'join persists without a recipe wave');
  if(i===1)assert.equal(projected.roads[0].joinB,0);
  if(i===5)assert.equal(projected.roads[0],roads.at(-1)[0],'unaffected road retains identity');
  roads.push(projected.roads);p=next;
 }
 assert.equal(before.roads.length,0,'prior immutable view remains intact');
});

test('small outdoor plants grow to fill the checked patch without changing the saved world',()=>{
 const p=loadDirectPlan({...emptyDirectPlan(31),nextPlace:16,places:Array.from({length:16},(_,i)=>({id:'p'+i,kind:'garden',asset:'nature-patch',anchor:[(i%4-1.5)*24,(Math.floor(i/4)-1.5)*24],yaw:[0,Math.PI/2,Math.PI,-Math.PI/2][i%4],scale:.96}))}),snapshot=JSON.stringify(p),result=createNatureContext().project(p,0).plan;
 assert.ok(result.places.some((q,i)=>q.scale>p.places[i].scale*1.1),'smaller ground plants visibly use more of the footprint');
 for(const [i,q] of result.places.entries()){
  const a=directPlacement(q),b=directPlacement(p.places[i]);assert.ok(a.corners.every(pt=>{const x=pt[0]-b.center[0],z=pt[1]-b.center[1];return Math.abs(x*b.right[0]+z*b.right[1])<=b.half[0]+1e-6&&Math.abs(x*b.front[0]+z*b.front[1])<=b.half[1]+1e-6}),q.asset)
 }
 assert.equal(JSON.stringify(p),snapshot);
});
