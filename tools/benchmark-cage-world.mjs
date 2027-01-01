import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const next=await import('../packages/model/index.js'),old=await import(pathToFileURL(resolve(process.env.BASELINE_ROOT??'.','packages/model/index.js'))),pctl=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*p)];
const house=(id,cells,anchor=[0,0])=>({id,kind:'house',anchor,yaw:0,style:'cottage',color:'sage',variant:0,cells});
const line=Array.from({length:78},(_,i)=>[i-39,0]),wide=Array.from({length:100},(_,i)=>[i%10-5,Math.floor(i/10)-5]),hook=[...Array.from({length:12},(_,i)=>[i,0]),[11,1],[11,2],...Array.from({length:11},(_,i)=>[10-i,2])];
for(const [name,cells,extra] of [['empty-strip',line,[]],['other-houses',line,[house('p1',[[0,0]],[95,10]),house('p2',[[0,0]],[-65,-12])]],['square',wide,[]],['hook',hook,[]]]){
 const doc={type:'direct-town',version:3,seed:1,nextPlace:1+extra.length,nextRoad:0,roads:[],places:[house('p0',cells),...extra]},local=cells.at(-1).map(x=>x*2.5),data=[];
 for(const api of [old,next]){const v=api.loadDirectPlan(doc),at=api.directWorld(v.places[0],...local),e=api.createDirectEditor(v,{clayMesh:true,measure:()=>performance.now()});assert.ok(e.begin('shape',at,{houseId:'p0',shapeMode:'move',localGrip:local}));data.push({api,e,at,times:[],queries:0,states:[]})}
 for(let i=1;i<=75;i++)for(const d of data){const {e,at}=d,target=[at[0]+Math.sin(i*.09)*5,at[1]+(name==='hook'?-1:1)*(1-Math.cos(i*.09))*5],t=performance.now();d.states.push(e.extend(target,{clay:true}));d.times.push(performance.now()-t);d.queries+=e.shapeProfile()?.worldQueries??0}
 for(let i=0;i<data[0].states.length;i++)assert.deepEqual(data[0].states[i],data[1].states[i]);
 const end=data.map(d=>d.e.end());assert.deepEqual(old.loadDirectPlan(end[0]),next.loadDirectPlan(end[1]));console.log(JSON.stringify({name,rooms:cells.length,oldMedian:pctl(data[0].times,.5),newMedian:pctl(data[1].times,.5),oldP95:pctl(data[0].times,.95),newP95:pctl(data[1].times,.95),oldQueries:data[0].queries,newQueries:data[1].queries}))
}
