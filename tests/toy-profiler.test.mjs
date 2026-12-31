import test from 'node:test';
import assert from 'node:assert/strict';
import {distribution,benchmarkPhase,phaseReport} from '../apps/workshop/toy-profiler.js';
test('performance report preserves tail latency and resource counts',()=>{
 assert.deepEqual(distribution([16,16,50,120]),{n:4,median:16,p95:120,max:120,mean:50.5,over33:2,over100:1});
 const p=phaseReport([{interval:16,draw:5,realized:100,calls:200,triangles:3000},{interval:100,draw:15,realized:200,calls:400,triangles:5000}]);
 assert.equal(p.frameIntervalMs.max,100);assert.deepEqual(p.drawCalls,{min:200,median:400,max:400});
});
test('each automated phase has a time cap, records a rendered frame and preserves ordering',async()=>{
 let t=0,draws=0,steps=[];
 const p=await benchmarkPhase({frames:24,maxMs:48,nextFrame:async()=>t+=16,now:()=>t,step:f=>steps.push(f),render:()=>{draws++;t+=4},stats:()=>({realized:10,calls:20,triangles:30})});
 assert.equal(draws,3);assert.equal(p.frameIntervalMs.n,3);assert.equal(p.frameIntervalMs.mean,20);assert.equal(p.renderDispatchMs.mean,4);assert.deepEqual(steps,[0,1/23,2/23]);
});
