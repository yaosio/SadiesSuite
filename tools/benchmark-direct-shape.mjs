import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directWorld} from '../packages/model/index.js';
// Local model benchmark: deterministic 200-house fixture, no rendering,
// 5 warmed repetitions; complete final model independently revalidated.
const seed=createDirectEditor(emptyDirectPlan(732));for(let i=0;i<200;i++){seed.begin('building',[-220+(i%20)*23,-220+Math.floor(i/20)*48]);seed.end({tap:true})}
const basic=seed.snapshot(),p=basic.places[0],grip=directWorld(p,1.25,0);
seed.begin('shape',grip,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}});seed.extend([grip[0]+5,grip[1]]);const bentFixture=seed.end(),bentGrip=directWorld(bentFixture.places[0],6.25,0);
const modes=[
 {name:'move',initial:basic,from:p.anchor,opts:{houseId:p.id,shapeMode:'move'},points:Array.from({length:120},(_,i)=>[p.anchor[0]+3*Math.sin(i*.11),p.anchor[1]+3*Math.cos(i*.11)])},
 {name:'stretch',initial:basic,from:grip,opts:{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}},points:Array.from({length:100},(_,i)=>[grip[0]+5*i/100,grip[1]])},
 {name:'bend',initial:bentFixture,from:bentGrip,opts:{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}},points:Array.from({length:100},(_,i)=>[bentGrip[0],bentGrip[1]+2.5*Math.sin(i*.04)])}
];
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
function run({initial,from,opts,points}){const e=createDirectEditor(initial),t=[];assert.ok(e.begin('shape',from,opts));for(const pt of points){const a=performance.now();e.extend(pt);t.push(performance.now()-a)}const end=performance.now(),final=e.end(),commit=performance.now()-end;assert.deepEqual(loadDirectPlan(final),final);return {preview:t.reduce((s,n)=>s+n,0),commit,p95:[...t].sort((a,b)=>a-b)[Math.floor(.95*(t.length-1))],final}}
for(const mode of modes){const warm=run(mode),results=Array.from({length:5},()=>run(mode));for(const run of results)assert.deepEqual(run.final,warm.final);console.log(JSON.stringify({mode:mode.name,houses:mode.initial.places.length,samples:mode.points.length,repetitions:5,preview_ms:median(results.map(r=>r.preview)),p95_sample_ms:median(results.map(r=>r.p95)),commit_ms:median(results.map(r=>r.commit)),total_ms:median(results.map(r=>r.preview+r.commit))}))}
