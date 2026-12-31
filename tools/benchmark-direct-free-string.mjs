import {createDirectEditor,loadDirectPlan,directWorld} from '../packages/model/index.js';
const quant=(a,q)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*q))],n=60;
function run(free,blocked){
 const h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:n},(_,i)=>[i-30,0])},other={...h,id:'p1',anchor:[73.75,6],cells:[[0,0]]},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:blocked?2:1,nextRoad:0,places:blocked?[h,other]:[h],roads:[]}),e=createDirectEditor(plan,{freeString:free,measure:()=>performance.now()}),tip=[73.75,0],far=[-76.25,0],timings=[],attempts=[],selfMs=[];let stops=0,rejects=0,quiet=0;
 e.begin('shape',tip,{houseId:h.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[29,0]}});
 for(let i=1;i<=100;i++){const point=blocked?[tip[0],i*.12]:[tip[0]+Math.sin(i*.12)*1.5,Math.sin(i*.12)*8],t=performance.now();e.extend(point,{clay:true});timings.push(performance.now()-t);const v=e.shapeProfile();attempts.push(v.attempts);selfMs.push(v.selfMs);rejects+=v.rejected;if(e.shapeFeedback()?.status==='blocked'){stops++;if(v.attempts===0)quiet++}}
 const doc=e.end(),p=doc.places[0];loadDirectPlan(doc);
 return {free,blocked,n,median:quant(timings,.5),p95:quant(timings,.95),max:Math.max(...timings),attempts:attempts.reduce((a,b)=>a+b,0),rejects,quiet,stops,selfMs:selfMs.reduce((a,b)=>a+b,0),farEndMovement:Math.hypot(...directWorld(p,...far).map((v,i)=>v-far[i]))}
}
for(const blocked of [false,true])for(const free of [false,true])console.log(JSON.stringify(run(free,blocked)));
