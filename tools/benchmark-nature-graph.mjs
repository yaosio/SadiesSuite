// Model-only repeatable road-network workload. No device GPU/CPU utilization
// claims; preserve topology and plan validation when comparing changes.
import {loadDirectPlan} from '../packages/model/index.js';
import {createNatureContext} from '../packages/model/nature-context.js';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
const sizes=process.argv.slice(2).map(Number);if(!sizes.length)sizes.push(6,12,20);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
for(const n of sizes){
 if(!Number.isInteger(n)||n<2||n>30)throw Error('grid side must be 2–30');
 const roads=[],put=(a,b)=>roads.push({id:'r'+roads.length,a,b});
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  if(x+1<n)put([3*x,3*z],[3*(x+1),3*z]);if(z+1<n)put([3*x,3*z],[3*x,3*(z+1)]);
 }
 const p=loadDirectPlan({type:'direct-town',version:3,seed:8,nextRoad:roads.length,nextPlace:0,roads,places:[]});
 const q=loadDirectPlan({...p,roads:[...p.roads,{id:'r'+p.roads.length,a:[0,0],b:[-3,0]}],nextRoad:p.roads.length+1});
 const c=createNatureContext();let t=performance.now();const cold=c.project(p,0),coldMs=performance.now()-t,coldStats=c.stats();
 t=performance.now();const append=c.project(q,100,{append:'road'}),appendMs=performance.now()-t,appendStats=c.stats();
 console.log(JSON.stringify({roads:roads.length,coldMs,appendMs,coldStats,appendStats,coldHash:hash(cold.plan),appendHash:hash(append.plan)}));
}
