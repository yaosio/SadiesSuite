import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectEditor,loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:20},(_,i)=>[i-10,0])};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function fixture(kind,x,z,pin){
 let h=house,roads=[],places=[];
 if(pin!==null){h={...h,entry:{cell:[pin,0],face:'2:-1'},link:'r0'};const d=directDoor(h);roads.push({id:'r0',a:d.approach,b:d.approach.map((v,i)=>v+d.front[i]*2)})}
 places.push(h);
 if(kind==='house')places.push({...house,id:'p1',anchor:[x,z],cells:[[0,0]]});
 if(kind==='garden')places.push({id:'p1',kind:'garden',asset:'oak-tree',scale:1,anchor:[x,z],yaw:0});
 if(kind==='road')for(let i=0;i<3;i++)roads.push({id:'r'+roads.length,a:[x-3+i*2.5,z],b:[x-.5+i*2.5,z]});
 return loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:places.length,nextRoad:roads.length,roads,places})
}
function sweep(doc,dx,dz,pin){
 const e=createDirectEditor(doc,{measure:()=>performance.now()}),p=doc.places[0],local=[23.75,0],start=directWorld(p,...local),anchor=pin!==null?directDoor(p).approach:null;let blocked=0,guides=0,err=0;
 assert.ok(e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[9,0]}}));
 for(let i=1;i<=32;i++){const f=i<=16?i/16:(32-i)/16,target=[start[0]+dx*f,start[1]+dz*f],q=e.extend(target,{clay:true}),h=q.places[0];
  blocked+=e.shapeFeedback().status==='blocked'?1:0;guides+=e.shapeProfile().obstacleGuides;err+=dist(directWorld(h,...local),target);
  assert.equal(h.link,p.link);assert.deepEqual(q.roads,doc.roads);
  if(pin!==null){assert.ok(dist(directDoor(h).approach,anchor)<.001);for(let c=-10;c<=pin;c++)assert.ok(dist(directWorld(h,c*2.5,0),directWorld(p,c*2.5,0))<.001)}
  for(let j=1;j<doc.places.length;j++)assert.deepEqual(q.places[j],doc.places[j]);
  assert.deepEqual(loadDirectPlan(q),q);
 }
 const q=e.end();assert.deepEqual(loadDirectPlan(q),q);return {blocked,guides,err}
}
for(const [kind,x,z,pin,dx,dz,maxBlocked,maxErr] of [
 ['house',18,8,-5,0,12,8,65],['garden',23,8,-5,0,12,6,50],['road',10,4.2,-5,0,12,8,65],['road',10,4.2,null,-10,12,3,27]
])test('backbone contact responds around '+kind+(pin===null?' without a path pin':' with a fixed path pin'),()=>{
 const result=sweep(fixture(kind,x,z,pin),dx,dz,pin);
 assert.ok(result.guides>=4&&result.blocked<=maxBlocked&&result.err<maxErr,JSON.stringify(result));
});

test('returning a grip to its start never teleports the rest of a curled 51-room building',()=>{
 const n=51,p={...house,cells:Array.from({length:n},(_,i)=>[i-25,0]),joints:{axis:0,center:0,turns:Array.from({length:n},(_,i)=>[i-25,.2+(-.02-.2)*i/(n-1)])}};
 const doc=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}),h=doc.places[0],local=[60,0],start=directWorld(h,...local),e=createDirectEditor(doc,{measure:()=>performance.now()});
 assert.ok(e.begin('shape',start,{houseId:h.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[24,0]},cell:[24,0],localGrip:local}));let prev=h,max=0,prior=start,accepted=0,velocities=new Map();
 for(let i=1;i<=100;i++){
  const angle=i/100*2*Math.PI,target=[start[0]-6+6*Math.cos(angle),start[1]+6*Math.sin(angle)],next=e.extend(target,{clay:true}).places[0],travel=dist(prior,target),
   motion=new Map();let movement=0;
  for(const c of prev.cells){const a=directWorld(prev,c[0]*2.5,c[1]*2.5),b=directWorld(next,c[0]*2.5,c[1]*2.5),d=b.map((v,k)=>v-a[k]),n=Math.hypot(...d),key=c.join(','),v=velocities.get(key),carry=v&&n>.001?Math.min(3,Math.max(0,(d[0]*v[0]+d[1]*v[1])/n)*.8):0;
   assert.ok(n<=1.4+Math.min(5,travel*2.6+1.2)+carry+.04,JSON.stringify({i,n,travel,carry}));motion.set(key,d);movement=Math.max(movement,n)}
  velocities=motion;max=Math.max(max,movement);if(movement>.001)accepted++;assert.equal(next.cells.length,n);if(i%10===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());prior=target;prev=next
 }
 assert.ok(accepted>10&&max<8,JSON.stringify({accepted,max}));assert.deepEqual(loadDirectPlan(e.end()),e.snapshot())
});
