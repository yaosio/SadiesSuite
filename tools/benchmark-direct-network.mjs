import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createDirectEditor,loadDirectPlan} from '../packages/model/index.js';
import {directEntry,directHomeRooms} from '../packages/model/direct-room-layout.js';
const styles=['cottage','townhouse','villa'],colors=['cream','coral','sage','azure','plum','ochre'],places=[];
for(let side=0;side<2;side++)for(let i=0;i<40;i++)places.push({id:'p'+places.length,kind:'house',anchor:[-126+i*6.5,side?5:-5],yaw:0,style:styles[i%3],color:colors[i%6],variant:(i+side)%6,cells:[[0,0]]});
for(let row=0;row<6;row++)for(let i=0;i<20;i++)places.push({id:'p'+places.length,kind:'house',anchor:[-190+i*20,row<3?-200+row*30:140+(row-3)*30],yaw:0,style:styles[(i+row)%3],color:colors[(i+row)%6],variant:(i+row)%6,cells:[[0,0]]});
const initial=loadDirectPlan({type:'direct-town',version:3,seed:732,nextPlace:places.length,nextRoad:0,places,roads:[]});
function run(){
 const e=createDirectEditor(initial),start=performance.now();assert.ok(e.begin('path',[-130,0]));for(let i=1;i<=130;i++)e.extend([-130+i*2,0]);const preview=performance.now()-start,before=performance.now(),final=e.end(),commit=performance.now()-before;
 assert.deepEqual(loadDirectPlan(final),final);
 const hash=createHash('sha256').update(JSON.stringify(final)).digest('hex');return {preview,commit,hash,houses:final.places.length,roads:final.roads.length,linked:final.places.filter(p=>p.link).length};
}
const runs=Array.from({length:3},run);for(const r of runs)assert.equal(r.hash,runs[0].hash);const med=a=>[...a].sort((a,b)=>a-b)[a.length>>1];console.log(JSON.stringify({runs,previewMedian:med(runs.map(r=>r.preview)),commitMedian:med(runs.map(r=>r.commit))}));

// Compare the exact entry derivation against its bounded shape-key cache
// using the same mixed ground shapes with varying world poses and floors.
const entryFixtures=[];
for(let i=0;i<120;i++)entryFixtures.push({id:'p'+i,kind:'house',style:styles[i%3],variant:i%6,color:'cream',anchor:[i,0],yaw:.1*i,cells:i%2?[[0,0],[1,0],[2,0],[2,1]]:[[0,0]],upper:i%2?[[0,0,1]]:[]});
const uncached=p=>{const c=directHomeRooms(p).find(c=>typeof c.entry==='string');return c?{cell:[c.x,c.z],face:c.entry}:null};
function entries(f){const start=performance.now(),result=[];for(let i=0;i<10;i++)for(const p of entryFixtures)result.push(f(p));return {ms:performance.now()-start,result}}
const reference=entries(uncached);assert.deepEqual(entries(directEntry).result,reference.result);
const uncachedMs=[],cachedMs=[];for(let i=0;i<6;i++){if(i%2===0){uncachedMs.push(entries(uncached).ms);cachedMs.push(entries(directEntry).ms)}else{cachedMs.push(entries(directEntry).ms);uncachedMs.push(entries(uncached).ms)}}
console.log(JSON.stringify({entryRequests:1200,uncachedMedian:med(uncachedMs),cachedMedian:med(cachedMs),identical:true}));
