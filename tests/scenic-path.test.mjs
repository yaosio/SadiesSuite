import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDirectPlan,createDirectEditor,loadDirectPlan,createNatureContext,directDoor,packDirectSave,unpackDirectSave} from '../packages/model/index.js';
import {pathPersonality,scenicPathPreview,closedGuideIntent} from '../packages/model/scenic-path.js';
import {dist,closest,roadRectDistance,rect} from '../packages/model/continuous-space.js';
const editor=p=>createDirectEditor(p,{pathCurious:true,pathPull:true,ribbonPath:true,natureMode:true});
const pathLength=a=>a.reduce((sum,r)=>sum+dist(r.a,r.b),0);
test('straight intent remains straight; a loose guide bends naturally without painting its exact trail',()=>{
 const straight=editor(emptyDirectPlan(12));straight.begin('path',[0,0]);for(const p of [[3,0],[7,0],[14,0]])straight.extend(p);
 assert.equal(straight.snapshot().roads.length,0);const straightResult=straight.end();assert.ok(Math.abs(pathLength(straightResult.roads.filter(r=>!r.autoFor))-14)<.01);assert.ok(straightResult.roads.filter(r=>!r.autoFor).every(r=>Math.abs(r.b[1])<.01));
 const e=editor(emptyDirectPlan(12));e.begin('path',[0,0]);for(const p of [[3,3],[6,5],[10,2],[14,0]])e.extend(p);
 const preview=e.snapshot();assert.equal(e.committedSnapshot().roads.length,0);assert.equal(preview.roads.length,0);assert.ok(dist(e.pathPullPreview().tip,[14,0])<.01);assert.equal(e.pathPullPreview().routeProbes??0,0);
 e.extend([14,0]);assert.strictEqual(e.snapshot(),preview);const result=e.end(),roads=result.roads.filter(r=>!r.autoFor);assert.ok(pathLength(roads)>15&&pathLength(roads)<20);assert.ok(Math.max(...roads.map(r=>r.b[1]))>2.5);
});
test('scenic route finds checked route around a house without moving or erasing the existing structure',()=>{
 const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]};
 const base=loadDirectPlan({...emptyDirectPlan(4),places:[house],nextPlace:1});const e=editor(base);
 e.begin('path',[-7,0]);e.extend([7,0]);assert.ok(!e.pathPullPreview().blocked);assert.ok(dist(e.pathPullPreview().tip,[7,0])<.01);assert.equal(e.pathPullPreview().routeProbes??0,0);
 assert.deepEqual(e.committedSnapshot(),base);const p=e.end();assert.deepEqual(loadDirectPlan(p),p);assert.equal(p.places[0].id,house.id);assert.deepEqual(p.places[0].anchor,house.anchor);assert.ok(p.places[0].cells.length===1);
});
test('curious path grows sparse additive checkable gifts only on release, including a real linked house origin for some seeds',()=>{
 const e=editor(emptyDirectPlan(12));e.begin('path',[0,0]);e.extend([14,0]);assert.equal(e.snapshot().places.length,0);
 const p=e.end();const h=p.places.find(x=>x.kind==='house');assert.ok(h&&h.link);assert.ok(p.roads.some(r=>r.id===h.link));assert.ok(p.places.some(x=>x.kind==='garden'));assert.ok(p.places.length<=2);assert.deepEqual(loadDirectPlan(p),p);
});
test('bounded candidate evaluation and actual capsule validity around multiple obstacles',()=>{
 const boxes=[[3,5,-2,1],[7,9,-1,2]],rects=boxes.map(([x0,x1,z0,z1])=>rect([(x0+x1)/2,(z0+z1)/2],[1,0],[0,1],[(x1-x0)/2,(z1-z0)/2]));
 const memory={},api={nearest:()=>null,snap:()=>null,canRoad:(a,b)=>rects.every(r=>roadRectDistance({a,b},r)>.53),maxRecords:64,memory,profile:pathPersonality(4,1),landscape:{obstacles:boxes,opportunities:[]}};
 const path=scenicPathPreview([0,0],[12,0],null,api);assert.ok(path.probes<=256);assert.ok(path.roads.every(r=>api.canRoad(r.a,r.b)));assert.ok(path.roads.length);
});
test('length cap cannot recursively snap past its own endpoint; failed probes are bounded',()=>{
 const memory={},profile=pathPersonality(4,2);let checks=0;
 const r=scenicPathPreview([0,0],[70,0],null,{profile,memory,nearest:()=>null,snap:()=>({point:[64.2,0]}),canRoad:()=>{checks++;return false},maxRecords:64});
 assert.ok(r.blocked);assert.equal(r.roads.length,0);assert.ok(checks<=256);
});
test('continuing an endpoint keeps family; a branch starts a different path and save roundtrip preserves both',()=>{
 const e=editor(emptyDirectPlan(12));
 e.begin('path',[0,0]);e.extend([6,0]);const a=e.end(),main=a.roads.filter(r=>!r.autoFor),family=main[0].family,tip=main.at(-1).b;
 assert.ok(main.every(r=>r.family===family));
 e.begin('path',tip);e.extend([10,0]);const b=e.end();assert.ok(b.roads.slice(a.roads.length).filter(r=>!r.autoFor).every(r=>r.family===family));
 e.begin('path',[3,0]);e.extend([3,4]);const c=e.end(),branch=c.roads.slice(b.roads.length).filter(r=>!r.autoFor);assert.ok(branch.length&&branch[0].family!==family);assert.ok(branch.every(r=>r.family===branch[0].family));
 assert.deepEqual(loadDirectPlan(unpackDirectSave(packDirectSave(c))),c)
});
test('held route performs no checked world search, release solves once, cancel is exact',()=>{
 const e=editor(emptyDirectPlan(12));e.begin('path',[0,0]);const p=e.snapshot(),queries=e.statistics().queries;
 for(let i=0;i<300;i++)e.extend([i/25,Math.sin(i/15)*1.5]);assert.equal(e.statistics().queries,queries);assert.strictEqual(e.snapshot(),p);assert.ok(e.pathPullPreview().guide.length<=24);assert.equal(e.pathPullPreview().routeProbes??0,0);
 e.cancel();assert.strictEqual(e.snapshot(),p);e.begin('path',[0,0]);e.extend([10,0]);const out=e.end();assert.ok(out.roads.length>0);assert.deepEqual(loadDirectPlan(out),out);
});
test('near parallel ribbon joins or detours instead of broad pavement; isolated crossing and continuous join remain valid',()=>{
 const roads=Array.from({length:5},(_,i)=>({id:'r'+i,a:[i*2,0],b:[i*2+2,0]})),base=loadDirectPlan({...emptyDirectPlan(12),roads,nextRoad:5});
 const run=(a,b)=>{const e=editor(base);e.begin('path',a);e.extend(b);const p=e.end();assert.deepEqual(p.roads.slice(0,roads.length),base.roads);assert.deepEqual(loadDirectPlan(p),p);return p.roads.slice(roads.length).filter(r=>!r.autoFor)};
 assert.equal(run([0,.7],[10,.7]).length,0,'nearby compatible existing path is used, not duplicated');
 const crossing=run([5,-4],[5,4]);assert.ok(crossing.length&&dist(crossing.at(-1).b,[5,4])<.01);
 const extension=run([10,0],[14,0]);assert.ok(extension.length&&dist(extension[0].a,[10,0])<.01&&dist(extension.at(-1).b,[14,0])<.01);
 const separated=run([0,1.3],[10,1.3]);assert.ok(separated.length&&dist(separated.at(-1).b,[10,1.3])<.01);
 const shallow=run([0,1.05],[10,1.05]);assert.ok(shallow.length&&Math.abs(shallow.at(-1).b[1])<.01,'stop at compatible checked join rather than paint an overlapping ribbon');
});
test('dense old path slabs remain loadable, but new route stops at real first junction instead of adding packed crossings',()=>{
 const roads=[];for(const z of [0,.55,1.1])for(let i=0;i<5;i++)roads.push({id:'r'+roads.length,a:[i*2,z],b:[i*2+2,z]});
 const base=loadDirectPlan({...emptyDirectPlan(12),roads,nextRoad:roads.length}),e=editor(base);e.begin('path',[5,-4]);e.extend([5,5]);const p=e.end(),added=p.roads.slice(roads.length).filter(r=>!r.autoFor);
 assert.ok(added.length);assert.ok(Math.abs(added.at(-1).b[1])<1e-6);assert.deepEqual(p.roads.slice(0,roads.length),base.roads);assert.deepEqual(loadDirectPlan(p),p);
});
test('parallel overlap union and shared crossing are independent of existing road subdivision',async()=>{
 const {ribbonClearance,appendRibbonCrossings}=await import('../packages/model/ribbon-clearance.js');
 const whole=[{a:[0,0],b:[1,0]}],split=[{a:[0,0],b:[.5,0]},{a:[.5,0],b:[1,0]}];
 for(const roads of [whole,split])assert.equal(ribbonClearance([.3,.9],[.7,.9],roads).ok,false,'two .2 overlap intervals still reject the .4 slab');
 const cross=ribbonClearance([.5,-1],[.5,1],split);assert.equal(cross.ok,true);assert.equal(cross.crossings.length,1);
 const known=[];assert.equal(appendRibbonCrossings(known,cross.crossings,[.5,-1],0),true);assert.equal(known.length,1);assert.equal(appendRibbonCrossings(known,[[.5,.55]],[.5,0],1),false);
});
test('new joins preserve open space and legible degree without erasing old dense roads',async()=>{
 const {ribbonClearance}=await import('../packages/model/ribbon-clearance.js');
 const trunk={a:[-4,0],b:[4,0]},cross={a:[0,-4],b:[0,4]};
 assert.equal(ribbonClearance([0,0],[3,3],[trunk,cross]).ok,false,'no fifth ray at a complete junction');
 assert.equal(ribbonClearance([0,0],[3,.9],[trunk]).ok,false,'no shallow crowded branch');
 assert.equal(ribbonClearance([1.0,-3],[1.0,3],[trunk,cross]).ok,false,'no crossing next to existing junction');
 assert.equal(ribbonClearance([2,-3],[2,3],[trunk,cross]).ok,true,'spaced crossing remains allowed');
 assert.equal(ribbonClearance([0,0],[0,3],[trunk]).ok,true,'ordinary T remains allowed');
 assert.equal(ribbonClearance([-3,1.19],[3,1.19],[trunk]).ok,false,'tiny median is not new usable ground');
 assert.equal(ribbonClearance([-3,1.32],[3,1.32],[trunk]).ok,true,'separate parallel ribbons still legal');
});

test('one-gesture round, imperfect elliptical and large loops preserve authored route guide, exact endpoint, clearance and ordinary discovery',()=>{
 for(const [rx,rz,n,gap,seed,sign] of [[4,4,80,0,41,1],[3,3,50,0,643,-1],[6,3,80,.15,12,1],[8,8,120,.15,9,-1],[15,15,150,.08,4,1]]){
  const e=editor(emptyDirectPlan(seed)),origin=[rx,0];e.begin('path',origin);const prior=e.snapshot(),queries=e.statistics().queries;
  for(let i=1;i<=n;i++){const a=sign*(Math.PI*2-gap)*i/n;e.extend([rx*Math.cos(a),rz*Math.sin(a)])}
  assert.strictEqual(e.snapshot(),prior);assert.equal(e.statistics().queries,queries);assert.ok(closedGuideIntent(origin,e.pathPullPreview().guide,e.pathPullPreview().tip));assert.ok(e.pathPullPreview().guide.length<=24);assert.equal(e.pathPullPreview().routeProbes??0,0);
  const out=e.end(),roads=out.roads.filter(r=>!r.autoFor),family=roads[0]?.family;assert.ok(roads.length>=8&&roads.length<=64);assert.deepEqual(roads[0].a,origin);assert.deepEqual(roads.at(-1).b,origin);assert.ok(roads.every((r,i)=>r.family===family&&(!i||dist(r.a,roads[i-1].b)<.0001)));assert.ok(roads.some(r=>r.b[0]<-rx*.7));assert.ok(roads.some(r=>r.b[1]<-rz*.7));assert.deepEqual(loadDirectPlan(unpackDirectSave(packDirectSave(out))),out);
  const ctx=createNatureContext({discovery:true});let result=ctx.project(out,0);for(let i=1;result.pending&&i<=60;i++)result=ctx.project(out,i*120);assert.ok(!(result.plan.activities??[]).some(a=>a.type==='race')&&result.plan.roads.every(r=>r.surface!=='raceway'),JSON.stringify(result.plan.activities));
 }
});
test('actual out-and-back retrace and crossing bowtie do not become a closed guide',()=>{
 const e=editor(emptyDirectPlan(41));e.begin('path',[0,0]);for(const p of [[2,0],[4,0],[6,0],[4,0],[2,0],[0,0]])e.extend(p);assert.equal(e.end().roads.length,0);
 assert.equal(closedGuideIntent([0,0],[[0,0],[4,4],[0,4],[4,0],[2,-1]],[0,0]),null);
 assert.equal(closedGuideIntent([0,0],[[0,0],[2,0],[4,0],[2,.1],[.1,.1]],[0,0]),null);
});
test('blocked genuine loop yields only checked continuous partial, never fake closure through a house',()=>{
 const house={id:'p0',kind:'house',anchor:[0,4],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]},base=loadDirectPlan({...emptyDirectPlan(41),places:[house],nextPlace:1}),e=editor(base);e.begin('path',[4,0]);for(let i=1;i<=80;i++){const a=2*Math.PI*i/80;e.extend([4*Math.cos(a),4*Math.sin(a)])}const out=e.end(),roads=out.roads.filter(r=>!r.autoFor);assert.ok(roads.length>0);assert.notDeepEqual(roads.at(-1).b,[4,0]);assert.deepEqual(out.places[0],base.places[0]);assert.deepEqual(loadDirectPlan(out),out)
});

test('a near-start open U-return keeps the traveled suggestion rather than shortcutting to its destination',()=>{
 for(const points of [[[0,0],[4,0],[7,1],[7,5],[3,5],[1,2]],[[0,0],[4,0],[9,0],[9,2.3],[5,2.3],[.9,2.3]]]){
  const e=editor(emptyDirectPlan(41));e.begin('path',points[0]);const queries=e.statistics().queries;for(const p of points.slice(1))e.extend(p);
  assert.equal(e.statistics().queries,queries);const result=e.end(),roads=result.roads.filter(r=>!r.autoFor);assert.ok(pathLength(roads)>12);assert.deepEqual(roads.at(-1).b,points.at(-1));assert.ok(Math.max(...roads.map(r=>r.b[0]))>=6);assert.deepEqual(loadDirectPlan(result),result);
 }
});

test('long curious streets choose multiple independently checked larger gifts, with bounded record cost and exact reload',()=>{
 for(const [length,homes,gardens] of [[14,1,1],[26,2,1],[48,4,2],[60,4,3]]){
  const prior=emptyDirectPlan(12),e=editor(prior);e.begin('path',[0,0]);e.extend([length,0]);assert.deepEqual(e.committedSnapshot(),prior);
  const p=e.end(),hs=p.places.filter(v=>v.kind==='house'),gs=p.places.filter(v=>v.kind==='garden'),branches=p.roads.filter(r=>r.autoFor);
  assert.equal(hs.length,homes);assert.equal(gs.length,gardens);if(length>=26)assert.ok(hs.every(h=>h.cells.length>=2));
  assert.ok(hs.reduce((n,h)=>n+h.cells.length,0)+branches.length+gs.length<=24);assert.ok(branches.every(r=>r.autoFor.length===1&&hs.some(h=>h.id===r.autoFor[0])));
  for(const h of hs){const link=p.roads.find(r=>r.id===h.link);assert.ok(link&&closest(directDoor(h).approach,link.a,link.b).distance<=.65)}
  assert.deepEqual(loadDirectPlan(p),p);e.replace(prior);assert.deepEqual(e.snapshot(),prior);
 }
});
test('roadside gifts respect existing reserved places and records at world cap with no partial approach',()=>{
 const house={id:'p0',kind:'house',anchor:[16,3.2],yaw:Math.PI,style:'cottage',color:'cream',variant:0,cells:[[0,0]]};
 const garden={id:'p1',kind:'garden',anchor:[26,-3.2],yaw:0,asset:'nature-patch',scale:1};
 const prior=loadDirectPlan({...emptyDirectPlan(12),places:[house,garden],nextPlace:2}),e=editor(prior);e.begin('path',[0,0]);e.extend([60,0]);const p=e.end();assert.deepEqual(loadDirectPlan(p),p);
 // The ordinary street may attach a previously unconnected doorway; no
 // gift may resize/remove a player place or relocate an existing garden.
 assert.deepEqual(p.places[0].cells,prior.places[0].cells);assert.deepEqual(p.places[1],prior.places[1]);assert.ok(p.places.length>prior.places.length);
 const roads=Array.from({length:3970},(_,i)=>{const x=-245+(i%100)*4.5,z=25+Math.floor(i/100)*4.5;return {id:'r'+i,a:[x,z],b:[x+1,z]}});
 const dense=loadDirectPlan({...emptyDirectPlan(12),roads,nextRoad:roads.length}),f=editor(dense);f.begin('path',[0,0]);f.extend([48,0]);const q=f.end();
 assert.deepEqual(loadDirectPlan(q),q);assert.equal(q.roads.filter(r=>r.autoFor).every(r=>q.places.some(p=>p.id===r.autoFor[0]&&p.link)),true);assert.ok(f.statistics().records<=4000);assert.ok(q.roads.slice(0,roads.length).every((r,i)=>r===dense.roads[i]));
});
