import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createNatureContext,createDirectEditor,loadDirectPlan,roadLoopFacts,GROWTH_GARDEN_HALF,directPlacement} from '../packages/model/index.js';
import {roadPlanarRegions} from '../packages/model/road-planar-regions.js';import {createDiscoveryRegions} from '../packages/model/discovery-regions.js';import {compileRecipes} from '../packages/model/recipe-matcher.js';
const seed=()=>loadDirectPlan(JSON.parse(fs.readFileSync(new URL('../content/examples/nature-race-v1.json',import.meta.url))));
const settle=(c,p,t)=>{let x=c.project(p,t);for(let i=1;i<=50&&x.pending;i++)x=c.project(p,t+i*120);assert.equal(x.pending,false);return x.plan};
const closed=p=>{const e=createDirectEditor(p,{natureMode:true});e.begin('path',[-6,-.3]);e.extend([-6,-2]);e.end();return e.snapshot()};
function rect(w,h,x=0,z=0,id=0,steps=[3,3,3,3]){let points=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2],[-w/2,-h/2]].map(p=>[p[0]+x,p[1]+z]),roads=[];for(let i=0;i<4;i++){let a=points[i],b=points[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/steps[i]);for(let j=0;j<n;j++){let f=t=>a.map((v,k)=>v+(b[k]-v)*t);roads.push({id:'r'+(id+roads.length),a:f(j/n),b:f((j+1)/n)})}}return roads}
const plan=(roads,places=[])=>loadDirectPlan({type:'direct-town',version:3,seed:2,roads,places,nextRoad:roads.length,nextPlace:places.length});
test('planar face regions are exact independent of subdivision and correctly identify every elementary grid cell',()=>{for(const steps of [[3,3,3,3],[.5,3,3,3],[.5,3,.5,3]]){const g=roadPlanarRegions(rect(8,8,0,0,0,steps)),r=g.cycles[0];assert.equal(g.cycles.length,1);assert.ok(Math.abs(r.aspect-1)<1e-10);assert.ok(Math.abs(r.area-64)<1e-10)}let roads=[];for(let x=0;x<9;x++)for(let z=0;z<8;z++)roads.push({id:'r'+roads.length,a:[x*2,z*2],b:[x*2,(z+1)*2]});for(let z=0;z<9;z++)for(let x=0;x<8;x++)roads.push({id:'r'+roads.length,a:[x*2,z*2],b:[(x+1)*2,z*2]});const g=roadPlanarRegions(roads);assert.equal(g.cycles.length,64);for(let x=0;x<8;x++)for(let z=0;z<8;z++)assert.ok(Math.abs(g.region([x*2+1,z*2+1]).area-4)<1e-10)});
test('partial race hints, exact closure, grace and reconnection retain region identity; additive planting preserves established race',()=>{const p=seed(),c=createNatureContext({discovery:true}),before=JSON.stringify(p),open=settle(c,p,0);assert.ok(open.roads.every(r=>r.surface==='raceway'));assert.equal(open.activities.length,0);assert.equal(JSON.stringify(p),before);const q=closed(p),a=settle(c,q,1000);assert.equal(a.activities.length,1);const id=a.activities[0].id;assert.equal(a.activities[0].type,'race');assert.equal(a.activities[0].laneWidth,.2);const b=settle(c,p,12000);assert.equal(b.activities.length,0);assert.ok(b.roads.every(r=>r.surface==='raceway'));const d=settle(c,q,24000);assert.equal(d.activities[0].id,id);const planted=loadDirectPlan({...q,nextPlace:q.nextPlace+2,places:[...q.places,{id:'p'+q.nextPlace,kind:'garden',anchor:[-2,0],yaw:0,scale:1,asset:'nature-patch'},{id:'p'+(q.nextPlace+1),kind:'garden',anchor:[2,0],yaw:0,scale:1,asset:'nature-patch'}]});const final=settle(c,planted,36000);assert.deepEqual(final.activities.map(x=>x.type),['race']);assert.equal(final.activities[0].id,id);assert.ok(final.roads.filter(r=>!r.autoFor).every(x=>x.surface==='raceway'));const cold=settle(createNatureContext({discovery:true}),planted,0);assert.deepEqual(cold.activities.map(x=>x.type),['park'],'fresh pre-planted loop can still discover a park');for(const q of final.places.filter(x=>x.kind==='garden')){const src=planted.places.find(x=>x.id===q.id),a=directPlacement(q),b=directPlacement(src);assert.ok(a.corners.every(p=>{const x=p[0]-b.center[0],z=p[1]-b.center[1];return Math.abs(x*b.right[0]+z*b.right[1])<=b.half[0]+1e-6&&Math.abs(x*b.front[0]+z*b.front[1])<=b.half[1]+1e-6}),q.asset)}});
test('irregular and large exact loops across tile seams always have one coherent region; no gap is a closed circuit',()=>{for(const [w,h,x] of [[20,8,0],[24,8,31],[8,8,-33]]){const roads=rect(w,h,x),c=createNatureContext({discovery:true}),r=settle(c,plan(roads),0);assert.equal(r.activities.length,0);assert.ok(r.roads.every(x=>x.surface==='promenade'));assert.equal(roadPlanarRegions(roads).cycles[0].roadIds.length,roads.length);assert.equal(c.stats().regions,1)}const p=closed(seed());for(const gap of [.08,.15,.3,.75,1]){const roads=p.roads.map((r,i)=>i===12?{...r,b:[r.b[0],r.b[1]+gap]}:r),q=loadDirectPlan({...p,roads}),r=settle(createNatureContext({discovery:true}),q,0);assert.equal(r.activities.length,0);assert.ok(r.roads.some(x=>x.surface==='raceway'))}});
function oval(x,z,id,rx=4,rz=3.5,n=12){const points=Array.from({length:n+1},(_,i)=>i===n?[x+rx,z]:[x+rx*Math.cos(i*2*Math.PI/n),z+rz*Math.sin(i*2*Math.PI/n)]);return polyline(points,1.7,id)}
function accessibleOval(x,z,id){const roads=oval(x,z,id),approach=polyline([[x+4,z],[x+7,z],[x+7,z-3],[x+7,z-6]],3,id+roads.length);return [...roads,...approach]}
test('local diversity reduces redundant close contextual races but distant ones remain; separate saves and authored records unchanged',()=>{let roads=[];for(const x of [0,12,24,100])roads.push(...accessibleOval(x,0,roads.length));const p=plan(roads),c=createNatureContext({discovery:true}),r=settle(c,p,0),xs=r.activities.filter(a=>a.type==='race').map(a=>Math.round(a.center[0])||0).sort((a,b)=>a-b);assert.deepEqual(xs,[0,24,100]);assert.equal(r.roads.filter(a=>a.surface==='raceway').length,r.activities.reduce((n,a)=>n+a.roadIds.length,0));assert.deepEqual(loadDirectPlan(p),p);const prior=r.roads[0],q=loadDirectPlan({...p,nextRoad:p.nextRoad+1,roads:[...p.roads,{id:'r'+p.nextRoad,a:[200,200],b:[202,200]}]});const next=settle(c,q,10000);assert.strictEqual(next.roads[0],prior);assert.ok(c.stats().dirty<5)});
test('topology-preserving branch edit only rechecks near roads rather than an entire local mesh',()=>{let roads=[];for(let x=0;x<9;x++)for(let z=0;z<8;z++)roads.push({id:'r'+roads.length,a:[x*2,z*2],b:[x*2,(z+1)*2]});for(let z=0;z<9;z++)for(let x=0;x<8;x++)roads.push({id:'r'+roads.length,a:[x*2,z*2],b:[(x+1)*2,z*2]});const p=plan(roads),c=createNatureContext({discovery:true});c.project(p,0);const q=loadDirectPlan({...p,nextRoad:p.nextRoad+1,roads:[...p.roads,{id:'r'+p.nextRoad,a:[0,-2],b:[0,0]}]});const r=c.project(q,1000,{append:'road'});assert.equal(c.stats().regions,64);assert.equal(c.stats().regionBuilds,1);assert.ok(c.stats().queries<=4);assert.deepEqual(r.plan.roads.map(x=>x.surface),createNatureContext({discovery:true}).project(q,0).plan.roads.map(x=>x.surface))});
test('gate-first incremental matcher equals exhaustive independent scoring and hysteresis on mixed slots/requirements',()=>{
 const rules=Array.from({length:240},(_,i)=>({id:'rule'+i,subject:i%2?'nature':'road',slot:['appearance','ornament','ambience'][i%3],gate:{fact:i%4===0?'category':'n',op:i%4===0?'eq':i%4===1?'lte':'gte',value:i%4===0?'c'+(i%13):i%9},requirements:i%5===0?[{fact:'enabled',op:'eq',value:true}]:[],base:i%7*.1,terms:[{fact:'value',from:0,to:1,weight:(i%11-4)*.1}],output:i})),m=compileRecipes(rules),match=(v,c)=>c.op==='eq'?v===c.value:Number.isFinite(v)&&(c.op==='lte'?v<=c.value:v>=c.value),clamp=v=>Math.max(0,Math.min(1,v));let random=8,rand=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
 for(const subject of ['road','nature']){let state=null,prior=new Map();for(let i=0;i<500;i++){const f={category:'c'+Math.floor(rand()*13),n:Math.floor(rand()*12),value:rand(),enabled:rand()<.5,ignore:i};if(i%13===0)delete f.n;const scores=new Map(),win=new Map();for(const r of rules)if(r.subject===subject&&match(f[r.gate.fact],r.gate)){const score=r.requirements.every(c=>match(f[c.fact],c))?r.base+r.terms.reduce((a,t)=>a+t.weight*clamp((Number(f[t.fact]??t.from)-t.from)/(t.to-t.from)),0):null;scores.set(r.id,score);if(score===null)continue;const best=win.get(r.slot);if(!best||score>best.score||score===best.score&&r.id<best.id)win.set(r.slot,{id:r.id,score,output:r.output})}for(const [slot,old] of prior){const best=win.get(slot),score=scores.get(old.id);if(score!=null&&best&&best.id!==old.id&&best.score-score<.12)win.set(slot,{...old,score})}state=m.choose(subject,f,state);assert.deepEqual([...state.scores].sort(),[...scores].sort());assert.deepEqual([...state.winners].sort(),[...win].sort());prior=win}}
});
test('near-loop hints persist across branch junction without creating a virtual closure',()=>{const p=seed(),raw=[...p.roads,{id:'branch',a:[0,3],b:[0,6]}],g=roadPlanarRegions(raw);assert.equal(g.cycles.length,0);assert.ok(g.open.some(x=>x.roadIds.length===12&&Math.abs(x.gap-1.7)<1e-6));assert.ok(g.open.every(x=>!x.closed))});
function polyline(points,maxLength=1.5,startId=0){const roads=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/maxLength);for(let j=0;j<n;j++){const f=t=>a.map((v,k)=>v+(b[k]-v)*t);roads.push({id:'r'+(startId+roads.length),a:f(j/n),b:f((j+1)/n)})}}return roads}
test('a loose U or hairpin retains ordinary road appearance but keeps its semantic race wish; subdivision does not change that choice',()=>{
 for(const h of [3,4])for(const step of [1.5,.75]){
  const roads=polyline([[0,0],[8,0],[8,h],[2,h]],step),p=plan(roads),c=createNatureContext({discovery:true}),r=settle(c,p,0);
  assert.equal(roadPlanarRegions(p.roads).open.length,1);assert.equal(r.activities.length,0);
  assert.ok(r.roads.every(x=>x.surface!=='raceway'),'ordinary U should not receive a full race surface');
  assert.equal(c.patientCandidates(null,p).length,0,'ordinary personality has no racing wish');
  const willing=loadDirectPlan({...p,seed:643}),w=createNatureContext({discovery:true});settle(w,willing,0);assert.equal(w.patientCandidates(null,willing).length,1,'race-minded personality retains the potential local wish');assert.equal(w.patientCandidates(null,willing)[0].target,'race');assert.deepEqual(loadDirectPlan(p),p);
 }
});
test('near-closed circuit retains its visible hint, becomes a real race at closure, and unrelated branches never inherit race style',()=>{
 const p=seed(),c=createNatureContext({discovery:true}),r=settle(c,p,0);
 assert.ok(r.roads.every(x=>x.surface==='raceway'));assert.equal(r.activities.length,0);
 const branch=loadDirectPlan({...p,nextRoad:p.nextRoad+1,roads:[...p.roads,{id:'r'+p.nextRoad,a:[0,3],b:[0,5.2]}]});
 const projected=settle(c,branch,2000);assert.ok(projected.roads.slice(0,p.roads.length).every(x=>x.surface==='raceway'));assert.notEqual(projected.roads.at(-1).surface,'raceway');
 const q=closed(p),full=settle(c,q,4000);assert.equal(full.activities.filter(a=>a.type==='race').length,1);
 const broken=loadDirectPlan({...q,roads:q.roads.slice(3)}),b=settle(c,broken,8000);assert.equal(b.activities.length,0);assert.ok(b.roads.filter(x=>!x.autoFor).every(x=>x.surface==='raceway'),'an established race survives temporary wider break');
});

test('empty isolated circles and rounded rectangles remain walks, independent of seed and sampling density',()=>{
 for(const n of [8,12,24])for(const seed of [2,17,123456]){
  const roads=oval(0,0,0,4,3.5,n),p=loadDirectPlan({...plan(roads),seed}),d=settle(createNatureContext({discovery:true}),p,0);
  assert.equal(d.activities.length,0);assert.ok(d.roads.every(r=>r.surface==='promenade'));
  assert.ok(roadPlanarRegions(roads).cycles[0].raceShape>.5);
 }
});
test('one substantial approach can enable a rounded loop; short stub and through-route cannot',()=>{
 const loop=oval(0,0,0),short=polyline([[4,0],[6,0]],2,loop.length),base=plan([...loop,...short]),c=createNatureContext({discovery:true});
 assert.equal(settle(c,base,0).activities.length,0);assert.equal(roadPlanarRegions(base.roads).cycles[0].raceAccess,0);
 const more=polyline([[6,0],[12,0]],2,base.roads.length),q=plan([...base.roads,...more]),d=settle(c,q,1000);
 assert.equal(roadPlanarRegions(q.roads).cycles[0].raceAccess,1);assert.equal(d.activities.filter(a=>a.type==='race').length,1);
 const second=polyline([[-4,0],[-13,0]],3,q.roads.length),through=plan([...q.roads,...second]),fresh=settle(createNatureContext({discovery:true}),through,0);
 assert.equal(roadPlanarRegions(through.roads).cycles[0].raceAccess,0);assert.equal(fresh.activities.length,0);
 assert.equal(settle(c,through,2000).activities.filter(a=>a.type==='race').length,1,'established race is retained');
});
test('shape score and dedicated approach are invariant under straight subdivision',()=>{
 const coarse=accessibleOval(0,0,0),fine=[];for(const r of coarse)fine.push(...polyline([r.a,r.b],.6,fine.length));
 const a=roadPlanarRegions(coarse).cycles[0],b=roadPlanarRegions(fine).cycles[0];assert.ok(Math.abs(a.raceShape-b.raceShape)<1e-9);assert.equal(a.raceAccess,b.raceAccess);assert.equal(a.raceAccess,1);
});
test('bare near-loop stays ordinary yet wishes, checked patient offshoot evaluates same production race facts and survives save reload',()=>{
 const stock=seed(),bare=loadDirectPlan({...stock,places:[],nextPlace:0}),editor=createDirectEditor(bare),prior=editor.snapshot(),c=createNatureContext({discovery:true}),before=settle(c,prior,0);
 assert.ok(before.roads.every(r=>r.surface!=='raceway'));
 const wish=c.patientCandidates(null,prior)[0];assert.ok(wish);const proposal=editor.proposePatient(wish,prior),predicted=c.patientEvaluate(wish,proposal);assert.ok(predicted?.realizesActivity);
 const result=editor.commitPatient(proposal,prior);assert.ok(result);
 const graph=roadPlanarRegions(result.plan.roads),cycle=graph.cycles[0];assert.equal(graph.cycles.length,1);assert.equal(cycle.raceAccess,1);
 const actual=settle(c,result.plan,1000);assert.deepEqual(actual.activities.map(a=>a.type),['race']);assert.equal(actual.activities[0].roadIds.length,12);
 assert.ok(actual.roads.slice(0,prior.roads.length).every(r=>r.surface!=='raceway'));
 const fresh=settle(createNatureContext({discovery:true}),loadDirectPlan(result.plan),0);assert.deepEqual(fresh.activities.map(a=>a.type),['race']);
 assert.deepEqual(fresh.activities[0].roadIds,actual.activities[0].roadIds);
});
test('cached shared split pairs, forest components and junction index preserve exact separate graph results',()=>{
 const forest=Array.from({length:20},(_,i)=>({id:'f'+i,a:[i*2,0],b:[(i+1)*2,0]})),cross=[{id:'c0',a:[4,-2],b:[4,2]},{id:'c1',a:[4,2],b:[6,2]},{id:'c2',a:[6,2],b:[6,0]}],roads=[...forest,...cross],cache=new WeakMap();
 const baseline=roadPlanarRegions(roads),cached=roadPlanarRegions(roads,cache),again=roadPlanarRegions(roads,cache),serialize=x=>JSON.stringify({cycles:x.cycles,open:x.open});
 assert.equal(serialize(cached),serialize(baseline));assert.equal(serialize(again),serialize(baseline));assert.equal(cached.cycles.length,1);
 assert.equal(roadPlanarRegions(forest,cache).cycles.length,0);assert.equal(roadPlanarRegions(forest,cache).junctionNear([4,0]),false);assert.equal(cached.junctionNear([4,0]),true);
 for(let i=0;i<20;i++)assert.equal(cached.junctionNear([i*2,0]),baseline.junctionNear([i*2,0]));
});
test('optional injected phase telemetry does not change contextual projection or dirty edit behavior',()=>{
 const p=seed(),plain=createNatureContext({discovery:true});let tick=0;const measured=createNatureContext({discovery:true,measure:()=>++tick});
 for(let t=0;t<1200;t+=120)assert.deepEqual(measured.project(p,t).plan,plain.project(p,t).plan);
 const timing=measured.stats().timing;assert.ok(timing.totalMs>0&&timing.indexMs>=0&&timing.regionsMs>=0&&timing.targetMs>=0);
 const q=closed(p);for(let t=1500;t<3000;t+=120)assert.deepEqual(measured.project(q,t).plan,plain.project(q,t).plan);
});

test('venue roles govern all new Decorate patches, even unfeatured and beside ordinary paths/buildings',()=>{
 const p=closed(seed()),c=createNatureContext({discovery:true}),before=settle(c,p,0),raceId=before.activities.find(a=>a.type==='race').id;
 const e=createDirectEditor(p,{natureMode:true});
 // The ordinary path is actually closer to two Decorate marks than the
 // race circuit. Venue ownership still follows the visible region.
 e.begin('path',[0,7.8]);e.extend([2.5,7.8]);e.end();
 const marks=[[-2,0],[2,0],[0,6],[2.1,6],[0,10],[24,24]];
 for(const pos of marks){e.begin('garden',pos);e.end({tap:true})}
 const authored=e.snapshot();assert.equal(authored.places.length,p.places.length+marks.length);
 const d=settle(c,authored,1000),source=authored.places.slice(p.places.length),props=d.places.filter(q=>source.some(v=>v.id===q.id));
 assert.equal(d.activities.find(a=>a.type==='race').id,raceId);
 const raceAssets=new Set(['race-barrier','race-start-totem','spectator-stand','ticket-kiosk']);
 for(const q of props.slice(0,4))assert.ok(raceAssets.has(q.asset),JSON.stringify(q));
 assert.ok(props.slice(0,2).every(q=>['race-barrier','race-start-totem'].includes(q.asset)));
 assert.ok(props.slice(2,4).some(q=>['spectator-stand','ticket-kiosk'].includes(q.asset)),'featured trackside lots get real venues');
 assert.ok(props.slice(2,4).some(q=>['race-barrier','race-start-totem'].includes(q.asset)),'nonfeatured lots still respect venue');
 assert.ok(props.slice(4).every(q=>!raceAssets.has(q.asset)),'unrelated far lots do not inherit theme');
 for(const q of props){const src=source.find(v=>v.id===q.id),a=directPlacement(q),b=directPlacement(src);assert.ok(a.corners.every(pt=>{const x=pt[0]-b.center[0],z=pt[1]-b.center[1];return Math.abs(x*b.right[0]+z*b.right[1])<=b.half[0]+1e-6&&Math.abs(x*b.front[0]+z*b.front[1])<=b.half[1]+1e-6}));assert.equal(src.asset,'nature-patch')}
 assert.deepEqual(loadDirectPlan(authored),authored);
});

test('checkpoint rebinds established race identity after decoration and exact checked reload, unlike cold derivation',()=>{
 const p=closed(seed()),c=createNatureContext({discovery:true}),first=settle(c,p,0);
 const q=loadDirectPlan({...p,nextPlace:p.nextPlace+2,places:[...p.places,{id:'p'+p.nextPlace,kind:'garden',anchor:[-2,0],yaw:0,scale:1,asset:'nature-patch'},{id:'p'+(p.nextPlace+1),kind:'garden',anchor:[2,0],yaw:0,scale:1,asset:'nature-patch'}]});
 const decorated=settle(c,q,1000),saved=JSON.parse(JSON.stringify(c.save(q))),raw=loadDirectPlan(JSON.parse(JSON.stringify(q))),fresh=createNatureContext({discovery:true,restore:saved});
 const actual=settle(fresh,raw,0);assert.equal(actual.activities[0].id,first.activities[0].id);assert.deepEqual(actual,decorated);assert.equal(settle(createNatureContext({discovery:true}),raw,0).activities[0].type,'park');
 const broken=loadDirectPlan({...q,roads:q.roads.slice(3)}),open=settle(fresh,broken,3000),reload=createNatureContext({discovery:true,restore:JSON.parse(JSON.stringify(fresh.save(broken)))});
 assert.deepEqual(settle(reload,loadDirectPlan(broken),0),open);assert.equal(open.activities.length,0);
 const rejoined=settle(reload,q,2000);assert.equal(rejoined.activities[0].id,first.activities[0].id);
});
test('ordinary loop preference and pending wave remain exact across paused indoor frames and reload',()=>{
 const loop=oval(0,0,0),short=polyline([[4,0],[6,0]],2,loop.length),p=plan([...loop,...short]),c=createNatureContext({discovery:true}),before=settle(c,p,0);
 const more=polyline([[6,0],[12,0]],2,p.roads.length),q=plan([...p.roads,...more]),paused=c.project(q,1000,{paused:true});
 assert.ok(paused.pending);assert.equal(paused.plan.activities.length,0);assert.ok(paused.plan.roads.every(r=>r.surface!=='raceway'));assert.equal(paused.nextDelay,Infinity);
 assert.strictEqual(c.project(q,999999,{paused:true}).plan,paused.plan,'time passing indoors does not advance a wave');
 const saved=JSON.parse(JSON.stringify(c.save(q))),reload=createNatureContext({discovery:true,restore:saved}),raw=loadDirectPlan(JSON.parse(JSON.stringify(q))),opening=reload.project(raw,0);
 assert.deepEqual(opening.plan,paused.plan);assert.equal(opening.pending,true);
 const first=reload.project(raw,120);assert.ok(first.recipeRecords.length>0&&first.pending);assert.equal(first.plan.activities.length,0);
 const partially=JSON.parse(JSON.stringify(reload.save(raw))),again=createNatureContext({discovery:true,restore:partially});assert.deepEqual(again.project(raw,0).plan,first.plan);
 const finish=settle(again,raw,120);assert.equal(finish.activities[0].type,'race');
 assert.deepEqual(loadDirectPlan(raw),q);
 const undo=createNatureContext({discovery:true,restore:JSON.parse(JSON.stringify(c.save(q)))});assert.deepEqual(settle(undo,p,0),before,'mismatched authored plan cannot inherit race decisions');
});
test('ordinary loop snapshot is sparse, safe to load on same plan only, and optional packed extension preserves checked town',async()=>{
 const {packDirectSave,unpackDirectSave}=await import('../packages/model/direct-save.js');
 const roads=Array.from({length:1000},(_,i)=>({id:'r'+i,a:[(i%50)*5-125,Math.floor(i/50)*5-50],b:[(i%50)*5-124,Math.floor(i/50)*5-50]})),p=plan(roads),c=createNatureContext({discovery:true});settle(c,p,0);const saved=c.save(p);
 assert.equal(saved.visible.length,0);assert.equal(saved.pending.length,0);assert.equal(saved.regional.regions.length,0);assert.ok(JSON.stringify(saved).length<180);
 const packed=JSON.parse(JSON.stringify(packDirectSave(p,saved)));assert.equal(packed.length,7);assert.deepEqual(loadDirectPlan(unpackDirectSave(packed)),p);assert.equal(packDirectSave(p).length,6);
 const restored=createNatureContext({discovery:true,restore:packed[6]});assert.deepEqual(settle(restored,p,0),settle(c,p,0));
});

test('an ordinary neighboring loop is not promoted to a race just because cold scoring forgets prior local decisions',()=>{
 const a=accessibleOval(0,0,0),b=accessibleOval(14,0,a.length),p=plan([...a,...b]),c=createNatureContext({discovery:true}),initial=settle(c,p,0);
 const old=initial.activities.filter(x=>x.type==='race');assert.ok(old.length>=1);
 // Explicitly look for a suppressed nearby loop that is outside the
 // edited region's direct dirty band. Removing its competing race is
 // not a request to convert this untouched route on next login.
 const removed=old[0].center[0]<7?a:b,retained=removed===a?b:a,q=loadDirectPlan({...p,roads:retained,nextRoad:p.nextRoad}),prior=settle(c,q,2000);
 assert.equal(prior.activities.length,0,'untouched neighboring loop retained its ordinary decision');
 const cold=settle(createNatureContext({discovery:true}),q,0);assert.equal(cold.activities[0].type,'race');
 const restore=createNatureContext({discovery:true,restore:JSON.parse(JSON.stringify(c.save(q)))});assert.deepEqual(settle(restore,q,0),prior);
});
test('preparing an autosave before the renderer sees a structural change does not incorrectly request an incremental recipe-only update',()=>{
 const p=seed(),c=createNatureContext({discovery:true});settle(c,p,0);const q=closed(p);
 c.project(q,1000,{deferApply:true});
 const r=c.project(q,1200);assert.equal(r.recipeRecords,null);assert.deepEqual(r.plan.roads.map(r=>r.id),q.roads.map(r=>r.id));
});
