import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../packages/model/index.js';
import {pathPersonality} from '../packages/model/scenic-path.js';
const baselineArg=process.argv.find(a=>a.startsWith('--baseline=')),baseline=baselineArg?await import(pathToFileURL(resolve(baselineArg.slice(11),'packages/model/index.js')).href):null,loops=Number(process.argv.find(a=>a.startsWith('--trials='))?.slice(9)??12);
function fixture(n,h,g){
 const roads=Array.from({length:n},(_,i)=>{const x=-240+i%100*4.8,z=-240+Math.floor(i/100)*4;return {id:'r'+i,a:[x,z],b:[x+1.8,z]}});
 const places=Array.from({length:h+g},(_,i)=>{const a=[-230+i%50*9,60+Math.floor(i/50)*9];return i<h?{id:'p'+i,kind:'house',anchor:a,yaw:0,style:'cottage',color:'cream',variant:i%6,cells:[[0,0]]}:{id:'p'+i,kind:'garden',anchor:a,yaw:0,asset:'flower-pot',scale:1}});
 let seed=1;while(pathPersonality(seed,n).desires.includes('homes'))seed++;
 return {...current.emptyDirectPlan(seed),roads,places,nextRoad:n,nextPlace:h+g}
}
const options={natureMode:true,pathPull:true,pathCurious:true,ribbonPath:true};
function trial(api,plan){const e=api.createDirectEditor(plan,options);e.begin('path',[0,0]);e.extend([12,0]);const t=performance.now(),out=e.end();return {ms:performance.now()-t,out}}
for(const [n,h,g] of [[0,0,0],[900,50,50],[1800,100,100],[3600,200,175]]){
 const raw=fixture(n,h,g),plan=current.loadDirectPlan(raw),other=baseline?.loadDirectPlan(raw),times={new:[],old:[]};let hash=null;
 for(let i=-3;i<loops;i++){
  let a,b;const runNew=()=>a=trial(current,plan),runOld=()=>{if(baseline)b=trial(baseline,other)};if(i%2){runNew();runOld()}else{runOld();runNew()}
  assert.ok(a.out.roads.length>n);assert.deepEqual(current.loadDirectPlan(a.out),a.out);if(b)assert.deepEqual(b.out,a.out);
  if(i>=0){times.new.push(a.ms);if(b)times.old.push(b.ms)}hash=createHash('sha256').update(JSON.stringify(a.out)).digest('hex');
 }
 const stats=a=>{if(!a.length)return null;a.sort((x,y)=>x-y);return {median:+a[Math.floor(a.length/2)].toFixed(3),p95:+a[Math.min(a.length-1,Math.floor(a.length*.95))].toFixed(3)}};
 console.log(JSON.stringify({records:n+h+g,old:stats(times.old),new:stats(times.new),hash}));
}
