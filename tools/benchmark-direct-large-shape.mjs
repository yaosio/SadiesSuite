import {loadDirectPlan,createDirectEditor,directWorld} from '../packages/model/index.js';
import {straightJoints,jointPoint} from '../packages/model/direct-joints.js';
const quant=(v,q)=>[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*q))];
const samples=(w,h,mode)=>{const cells=Array.from({length:w*h},(_,i)=>[i%w-Math.floor(w/2),Math.floor(i/w)-Math.floor(h/2)]),p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}),e=createDirectEditor(plan),col=Math.max(...cells.map(c=>c[0])),cell=[col,0],grip=[col*2.5+1.25,0],at=directWorld(p,...grip);
 e.begin('shape',at,{houseId:p.id,shapeMode:'edge',shapeIntent:'grow',edge:{axis:0,sign:1,cell}});
 const times=[],changed=[],counts=[];for(let i=1;i<=32;i++){const f=i<=24?i/24:1-(i-24)/16,pt=mode==='grow'?[at[0]+5*f,at[1]]:mode==='joint'?jointPoint(straightJoints(p,0,0,.10*f),...grip):[at[0],at[1]+3.5*f],before=e.snapshot(),t=performance.now(),after=e.extend(pt,{clay:mode!=='grow'}),ms=performance.now()-t;times.push(ms);if(after!==before)changed.push(ms);counts.push(after.places[0].cells.length)}
 const t=performance.now(),end=e.end(),commit=performance.now()-t;loadDirectPlan(end);return {w,h,mode,times:{median:quant(times,.5),p95:quant(times,.95),max:Math.max(...times),total:times.reduce((a,b)=>a+b,0)},changed:changed.length,commit,counts:[Math.min(...counts),Math.max(...counts)],final:JSON.stringify(end)}
};
for(const [w,h,mode] of [[4,4,'grow'],[8,16,'grow'],[16,20,'grow'],[4,4,'bend'],[8,16,'bend'],[16,20,'bend'],[16,1,'joint'],[40,1,'joint']]){const r=samples(w,h,mode);console.log(JSON.stringify({...r,final:undefined}))}
