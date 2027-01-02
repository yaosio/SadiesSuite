import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {createNatureContext as fresh} from '../packages/model/index.js';import {makeScaleTown} from '../apps/workshop/scale-fixture.js';
const arg=process.argv.find(a=>a.startsWith('--baseline=')),old=arg? (await import(pathToFileURL(resolve(arg.slice(11),'packages/model/index.js')).href)).createNatureContext:null;
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)],round=n=>Math.round(n*100)/100;
for(const n of [250,1000,4000,8000,16000]){
 const {plan}=makeScaleTown(n),oldTimes=[],newTimes=[],phase=[];const reps=n<=4000?7:n===8000?5:3;
 for(let j=0;j<reps;j++){
  const make=fn=>{globalThis.gc?.();const ctx=fn({discovery:true,measure:()=>performance.now()}),t=performance.now(),p=ctx.project(plan,0).plan,ms=performance.now()-t;return {p,ms,timing:ctx.stats().timing}};
  let a,b;if(old&&!(j%2)){a=make(old);b=make(fresh)}else{b=make(fresh);if(old)a=make(old)}
  if(a){assert.deepEqual(a.p,b.p);oldTimes.push(a.ms)}newTimes.push(b.ms);phase.push(b.timing)
 }
 console.log(JSON.stringify({records:n,oldMedian:old?round(median(oldTimes)):null,newMedian:round(median(newTimes)),phase:Object.fromEntries(Object.keys(phase[0]).map(k=>[k,round(median(phase.map(p=>p[k])))])),parity:!!old}))
}
