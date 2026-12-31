import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),next=await import(pathToFileURL(resolve(root,'packages/model/index.js'))),old=process.env.BASELINE_ROOT?await import(pathToFileURL(resolve(process.env.BASELINE_ROOT,'packages/model/index.js'))):next;
const n=20,base={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:n},(_,i)=>[i-10,0])},local=[23.75,0];
const cases=[];
for(const kind of ['house','garden','road'])for(const [x,z] of [[5,4.2],[10,4.2],[15,4.2],[19,4.2],[23,4.2],[8,6],[14,6],[20,6],[18,8],[23,8]])for(const pin of [null,-5]){
 let h=base,roads=[],places=[];
 if(pin!==null){h={...h,entry:{cell:[pin,0],face:'2:-1'},link:'r0'};const d=old.directDoor(h);roads.push({id:'r0',a:d.approach,b:d.approach.map((v,i)=>v+d.front[i]*2)})}
 places.push(h);
 if(kind==='house')places.push({...base,id:'p1',anchor:[x,z],cells:[[0,0]]})
 if(kind==='garden')places.push({id:'p1',kind:'garden',asset:'oak-tree',scale:1,anchor:[x,z],yaw:0});
 if(kind==='road')for(let i=0;i<3;i++)roads.push({id:'r'+roads.length,a:[x-3+i*2.5,z],b:[x-.5+i*2.5,z]});
 let fixture;try{fixture=old.loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:places.length,nextRoad:roads.length,roads,places})}catch{continue}
 cases.push({fixture,tag:[kind,x,z,pin]})
}
console.log('fixtures',cases.length);
let totals=[{blocked:0,attempts:0,obstacle:0,error:0},{blocked:0,attempts:0,obstacle:0,error:0}],improved=0,worse=0;
for(const {fixture,tag} of cases)for(const [dx,dz] of [[0,12],[-10,12],[-20,8]]){
 const p=fixture.places[0],start=old.directWorld(p,...local),sample=[];
 for(const api of [old,next]){
  const e=api.createDirectEditor(fixture,{measure:()=>performance.now()});if(!e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[9,0]}}))throw Error('begin');
  let blocked=0,obstacle=0,attempts=0,guided=0,previous=start,progress=0,error=0;
  for(let i=1;i<=32;i++){let f=i<=16?i/16:(32-i)/16,target=[start[0]+dx*f,start[1]+dz*f],q=e.extend(target,{clay:true}).places[0],fb=e.shapeFeedback(),at=api.directWorld(q,...local);if(q.link!==p.link)throw Error('pin');if(fb?.status==='blocked')blocked++;if(fb?.status==='guided')guided++;attempts+=e.shapeProfile().attempts;obstacle+=e.shapeProfile().obstacleGuides??0;progress+=Math.hypot(at[0]-previous[0],at[1]-previous[1]);error+=Math.hypot(at[0]-target[0],at[1]-target[1]);previous=at}
  api.loadDirectPlan(e.end());sample.push({blocked,guided,attempts,obstacle,progress:+progress.toFixed(2),error:+error.toFixed(2)})
 }
 for(let i=0;i<2;i++)for(const k of ['blocked','attempts','obstacle','error'])totals[i][k]+=sample[i][k];
 if(sample[1].blocked<sample[0].blocked)improved++;if(sample[1].blocked>sample[0].blocked)worse++;
 if(sample[1].obstacle>0||sample[1].blocked!==sample[0].blocked)console.log(JSON.stringify({tag,dir:[dx,dz],old:sample[0],new:sample[1]}))
}
console.log(JSON.stringify({totals,improved,worse}));
