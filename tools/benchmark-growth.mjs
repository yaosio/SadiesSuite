import {createGrowthEditor,emptyGrowthPlan,loadGrowthPlan} from '../packages/model/index.js';
import assert from 'node:assert/strict';
function run(){
 const e=createGrowthEditor(emptyGrowthPlan(2));
 for(let j=0;j<12;j++){
  const pts=Array.from({length:61},(_,i)=>[-25+i*.8,-32+j*6+3*Math.sin(i*.12)]);
  e.begin(pts[0]);for(const p of pts.slice(1))e.extend(p);e.end();
 }
 return {plan:e.snapshot(),stats:e.statistics()};
}
const times=[],loads=[];let reference;
for(let i=0;i<20;i++){
 let start=performance.now(),r=run(),elapsed=performance.now()-start;start=performance.now();assert.deepEqual(loadGrowthPlan(r.plan),r.plan);const load=performance.now()-start;
 if(reference)assert.deepEqual(r,reference);else reference=r;
 if(i>=5){times.push(elapsed);loads.push(load)}
}
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)].toFixed(3);
console.log(JSON.stringify({roads:reference.plan.roads.length,places:reference.plan.places.length,stats:reference.stats,medianGrowthMs:median(times),medianLoadValidationMs:median(loads)}));
