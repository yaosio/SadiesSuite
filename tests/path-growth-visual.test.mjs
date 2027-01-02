import test from 'node:test';
import assert from 'node:assert/strict';
import {createPathGrowthVisual} from '../apps/workshop/path-growth-visual.js';
const road=(id,a,b,autoFor)=>({id,a,b,...(autoFor?{autoFor}:{}),joinA:2,joinB:2});
const place=(id,anchor,link)=>({id,anchor,...(link?{link}:{}),kind:link?'house':'garden'});
const town=(roads=[],places=[])=>({seed:1,roads,places,activities:[]});
const ids=p=>p.roads.map(r=>r.id);
test('a second journey does not complete the first; stable frame tokens preserve bounded renderer replay',()=>{
 const g=createPathGrowthVisual({speed:8}),a=town(),b=town([road('r0',[0,0],[4,0]),road('r1',[4,0],[8,0]),road('r2',[8,0],[12,0])]),c=town([...b.roads,road('r3',[0,6],[4,6]),road('r4',[4,6],[8,6])]);
 assert.ok(g.enqueue(a,b,{now:0}));let p=g.project(b,b,120);assert.deepEqual(ids(p.plan),['r0']);assert.ok(p.plan.roads[0].b[0]<4);const first=p.plan.roads[0].b[0];
 assert.ok(g.enqueue(b,c,{now:120}));p=g.project(c,c,240);assert.equal(g.status().primary,2);assert.ok(p.plan.roads[0].b[0]>first&&p.plan.roads[0].b[0]<4);assert.ok(ids(p.plan).includes('r3')&&!ids(p.plan).includes('r2'));const token=p.frame.token;
 p=g.project(c,c,360);assert.equal(p.frame.token,token);assert.ok(p.plan.roads[0].b[0]<4);
 for(let t=480;t<=2600;t+=120)p=g.project(c,c,t);
 assert.equal(g.active(),false);assert.equal(p.plan,c);
});
test('spur waits for its real parent junction, then grows while the trunk remains unfinished',()=>{
 const g=createPathGrowthVisual({speed:8}),a=town(),b=town([road('r0',[0,0],[4,0]),road('r1',[4,0],[8,0]),road('r2',[8,0],[12,0])]),c=town([...b.roads,road('r3',[4,0],[4,3]),road('r4',[4,3],[4,6])]);
 g.enqueue(a,b,{now:0});g.enqueue(b,c,{branch:true,now:0});let p;
 for(let t=120;t<=360;t+=120){p=g.project(c,c,t);assert.ok(!ids(p.plan).includes('r3'))}
 for(let t=480;t<=720;t+=120)p=g.project(c,c,t);
 assert.ok(ids(p.plan).includes('r3'));assert.ok(!ids(p.plan).includes('r2'));assert.equal(g.status().visibleBranches,1);assert.equal(g.status().primary,1);
 // Undo only the branch, not the surviving trunk.
 p=g.project(b,b,840);assert.ok(!ids(p.plan).includes('r3'));assert.ok(g.active()&&g.status().primary===1);assert.ok(g.status().shown<12);
});
test('gift connectors grow from the road toward their house, and later unrelated edits stay visible',()=>{
 const g=createPathGrowthVisual({speed:8}),a=town(),r=[road('r0',[0,0],[4,0]),road('r1',[4,0],[8,0]),road('r2',[8,0],[12,0]),road('r3',[4,4],[4,2],['p0']),road('r4',[4,2],[4,0],['p0'])],gift=place('p0',[4,4],'r3'),garden=place('p1',[6,2]),b=town(r,[gift,garden]),manual=place('p2',[1,9]),c=town(r,[gift,garden,manual]);
 g.enqueue(a,b,{now:0});let p=g.project(c,c,120);assert.deepEqual(p.plan.places,[manual]);assert.ok(!ids(p.plan).includes('r4'));
 for(let t=240;t<=720;t+=120)p=g.project(c,c,t);
 assert.ok(ids(p.plan).includes('r4'));const partial=p.plan.roads.find(r=>r.id==='r4');assert.deepEqual(partial.b,[4,0]);assert.ok(partial.a[1]<=2);assert.ok(!p.plan.places.includes(gift)&&p.plan.places.includes(manual));
 for(let t=840;t<=2000;t+=120)p=g.project(c,c,t);
 assert.equal(p.plan,c);
});
