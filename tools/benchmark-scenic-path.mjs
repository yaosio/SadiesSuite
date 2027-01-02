// CPU model-only benchmark; no WebGL or hardware FPS claims.
import {emptyDirectPlan,createDirectEditor,loadDirectPlan} from '../packages/model/index.js';
import {performance} from 'node:perf_hooks';
const makeEditor=p=>createDirectEditor(p,{pathCurious:true,pathPull:true,ribbonPath:true,natureMode:true});
const p=emptyDirectPlan(12),roads=[];
for(let z=0;z<40;z++)for(let x=0;x<70;x++)roads.push({id:'r'+roads.length,a:[40+x*3,60+z*4],b:[42+x*3,60+z*4]});
const big=loadDirectPlan({...p,nextRoad:roads.length,roads});
const summary=a=>{a.sort((x,y)=>x-y);return {median:+a[Math.floor(a.length*.5)].toFixed(4),p95:+a[Math.floor(a.length*.95)].toFixed(4),max:+a.at(-1).toFixed(4)}};
function run(plan){
 const e=makeEditor(plan);e.begin('path',[0,0]);const samples=[],probes=[],queryStart=e.statistics().queries;
 for(let i=0;i<350;i++){const point=[12+i%30*.1,Math.sin(i*.07)*3],t=performance.now();e.extend(point);const ms=performance.now()-t;if(i>=50){samples.push(ms);probes.push(e.pathPullPreview().routeProbes??0)}}
 e.extend([14,0]);const preview=e.snapshot(),start=performance.now();for(let i=0;i<3000;i++){e.extend([14,0]);if(e.snapshot()!==preview)throw Error('Identical pointer rebuilt the preview.')}
 const repeatMs=(performance.now()-start)/3000,heldQueries=e.statistics().queries-queryStart,releaseStart=performance.now(),result=e.end(),releaseMs=performance.now()-releaseStart;return {roads:plan.roads.length,movingMs:summary(samples),newEdgeProbes:summary(probes),heldQueries,exactRepeatMs:+repeatMs.toFixed(6),releaseMs:+releaseMs.toFixed(3),newRoads:result.roads.length-plan.roads.length};
}
console.log(JSON.stringify({empty:run(p),distantRoads:run(big)},null,2));
