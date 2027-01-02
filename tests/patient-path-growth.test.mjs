import assert from 'node:assert/strict';import test from 'node:test';
import {emptyDirectPlan,loadDirectPlan,createDirectEditor,createNatureContext,roadLoopFacts} from '../packages/model/index.js';
const points=[[0,0],[2,0],[4,0],[4,2],[2,2]],roads=points.slice(1).map((b,i)=>({id:'r'+i,a:points[i],b})),intent={action:'grow-side-loop',roadIds:roads.map(r=>r.id),points};
const base=loadDirectPlan({...emptyDirectPlan(12),roads,nextRoad:roads.length});
test('an approved patient path can add one connected independent race circuit without changing authored records',()=>{
 const e=createDirectEditor(base,{pathCurious:true,pathPull:true,natureMode:true}),out=e.growPatient(intent,base); // editor snapshot is separately frozen; stale plan objects are rejected
 assert.equal(out,null);
 const prior=e.snapshot(),r=e.growPatient(intent,prior);assert.ok(r);assert.equal(r.plan.roads.length,roads.length+13);
 assert.deepEqual(r.plan.roads.slice(0,roads.length),base.roads);assert.deepEqual(r.plan.places,base.places);assert.deepEqual(loadDirectPlan(r.plan),r.plan);
 assert.equal(roadLoopFacts(r.plan.roads).cycleCount,1);
 const n=createNatureContext({discovery:true});let d;for(let t=0;t<2000;t+=120)d=n.project(r.plan,t);
 assert.ok(d.plan.activities.some(a=>a.type==='race'&&a.roadIds.length===12));
 e.replace(prior);assert.deepEqual(e.snapshot(),base);
});
test('unverified source endpoints, unknown action, stale or active user gesture cannot authorize growth',()=>{
 const e=createDirectEditor(base),prior=e.snapshot();
 assert.equal(e.growPatient({...intent,points:[[50,50],[51,50],[52,50]]},prior),null);
 assert.equal(e.growPatient({...intent,action:'unknown'},prior),null);
 e.begin('path',[1,8]);assert.equal(e.growPatient(intent,prior),null);e.cancel();assert.deepEqual(e.snapshot(),prior)
});
import {readFileSync} from 'node:fs';
import {createPathWishes} from '../packages/model/patient-wishes.js';
test('local authored evidence eventually earns a real spur; unchanged frames and auto growth do not cascade',()=>{
 const stock=JSON.parse(readFileSync(new URL('../content/examples/nature-race-v1.json',import.meta.url),'utf8')),p=loadDirectPlan({...stock,places:[],nextPlace:0}),nature=createNatureContext({discovery:true}),w=createPathWishes({seed:p.seed});
 nature.project(p,0);const start=nature.patientCandidates(null,p)[0];assert.ok(start);assert.equal(w.observe(start).status,'armed');
 for(let t=0;t<10000;t+=120)nature.project(p,t);
 assert.equal(w.stats().fulfilled,0);assert.equal(w.stats().pending,0);
 const q=loadDirectPlan({...p,places:[{id:'p0',kind:'garden',anchor:[4,5.8],yaw:0,scale:1,asset:'nature-patch'}],nextPlace:1});nature.project(q,11000);
 function decide(before,after,kind){
  const wish=nature.patientCandidates(before,after,kind)[0],obs=w.observe(wish,wish.event);assert.equal(obs.status,'evaluate');
  const editor=createDirectEditor(after),prior=editor.snapshot(),proposal=editor.proposePatient(wish,prior),candidate=proposal&&nature.patientEvaluate(wish,proposal),chosen=w.choose(obs.request.token,candidate?[candidate]:[]);
  if(!chosen)return null;assert.ok(w.canCommit(chosen.token,wish));const out=editor.commitPatient(proposal,prior);assert.ok(out);assert.ok(w.commit(chosen.token,wish));return out.plan
 }
 assert.equal(decide(p,q,'garden'),null,'one weak contextual event is not enough');
 const r=loadDirectPlan({...q,roads:[...q.roads,{id:'r'+q.nextRoad,a:[7,-2],b:[9,-2]}],nextRoad:q.nextRoad+1});nature.project(r,12000);
 const grown=decide(q,r,'road');assert.ok(grown);assert.equal(grown.roads.length,r.roads.length+13);assert.deepEqual(grown.roads.slice(0,r.roads.length),r.roads);assert.deepEqual(grown.places,r.places);
 let d;for(let t=0;t<15000;t+=120)d=nature.project(grown,13000+t);
 assert.deepEqual(d.plan.activities.map(a=>a.type),['race']);assert.equal(w.stats().fulfilled,1);assert.equal(w.stats().pending,0);
 // Autonomous growth is not a player evidence event, and replay cannot
 // produce a second action even when the original partial route is intact.
 for(const wish of nature.patientCandidates(r,grown,'road'))assert.notEqual(w.observe(wish,{...wish.event,origin:'auto'}).status,'evaluate');
 w.veto(start.lineage);const restored=createPathWishes({seed:p.seed,restore:w.save()});assert.equal(restored.state(start.lineage).status,'vetoed')
});
