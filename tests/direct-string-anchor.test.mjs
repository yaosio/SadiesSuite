import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,createDirectEditor,directWorld,directDoor} from '../packages/model/index.js';
const house=(n=16)=>({id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells:Array.from({length:n},(_,i)=>[i,0])});
const fixture=(p,pin)=>{const roads=[];if(pin!==undefined){p={...p,entry:{cell:[pin,0],face:'2:-1'}};const d=directDoor(p);roads.push({id:'r0',a:d.approach,b:[d.approach[0],d.approach[1]-2.5],autoFor:[p.id]});p={...p,link:'r0'}}return loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:roads.length,roads,places:[p]})};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function pull(doc,grip,target){const e=createDirectEditor(doc),p=doc.places[0];e.begin('shape',grip,{houseId:p.id,shapeMode:'edge',edge:{axis:1,sign:1,cell:[Math.round(grip[0]/2.5),0]}});for(let i=1;i<=16;i++){const q=e.extend([grip[0]+(target[0]-grip[0])*i/16,grip[1]+(target[1]-grip[1])*i/16],{clay:true});if(i%4===0)assert.deepEqual(loadDirectPlan(q),q)}return e.end()}
test('a loose middle grab brings BOTH ends along, without adding rooms',()=>{
 const p=house(),d=fixture(p),mid=[18.75,0],target=[18.75,7.2],q=pull(d,mid,target).places[0];assert.equal(q.cells.length,p.cells.length);assert.ok(q.joints);
 assert.ok(distance(directWorld(q,...mid),target)<.35);const left=directWorld(q,-1.25,0),right=directWorld(q,38.75,0);assert.ok(left[1]>2&&right[1]>2);assert.ok(Math.abs(left[1]-right[1])<1);
});
test('a middle path anchor fixes the doorway and the entire opposite branch; detachment preserves paving',()=>{
 const d=fixture(house(),7),p=d.places[0],target=[27.5,5.5],after=pull(d,[27.5,0],target),q=after.places[0];
 assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,directDoor(p).approach)<1e-5);for(let i=0;i<=7;i++)assert.ok(distance(directWorld(p,i*2.5,0),directWorld(q,i*2.5,0))<1e-5);assert.ok(distance(directWorld(p,37.5,0),directWorld(q,37.5,0))>2);
 const e=createDirectEditor(after),detached=e.toggleAnchor(q.id);assert.equal(detached.places[0].link,undefined);assert.equal(detached.places[0].anchorDetached,true);assert.deepEqual(detached.roads.map(r=>[r.a,r.b]),after.roads.map(r=>[r.a,r.b]));assert.equal(detached.roads[0].autoFor,undefined);assert.deepEqual(loadDirectPlan(detached),detached);
 const before=detached.places[0],at=directWorld(before,20,0);e.begin('shape',at,{houseId:before.id,shapeMode:'move'});e.extend([at[0],at[1]+2]);const moved=e.end();assert.equal(moved.places[0].anchorDetached,true);assert.equal(moved.places[0].link,undefined);assert.deepEqual(moved.roads,detached.roads);
 e.replace(detached);const linked=e.toggleAnchor(q.id);assert.equal(linked.places[0].link,'r0');assert.equal(linked.places[0].anchorDetached,undefined);assert.deepEqual(linked.roads.map(r=>[r.a,r.b]),after.roads.map(r=>[r.a,r.b]));
});
test('an end anchor is a pin rather than a fixed angle',()=>{
 const doc=fixture(house(),0),p=doc.places[0],anchor=directDoor(p).approach,grip=[18.75,0],a=[grip[0]-anchor[0],grip[1]-anchor[1]],turn=-.28,target=[anchor[0]+a[0]*Math.cos(turn)+a[1]*Math.sin(turn),anchor[1]-a[0]*Math.sin(turn)+a[1]*Math.cos(turn)],q=pull(doc,grip,target).places[0];
 assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,anchor)<.0001);assert.ok(Math.abs(q.yaw)>.15);assert.ok(distance(directWorld(q,...grip),target)<.5);
});

test('a linked middle anchor fixes the entire far branch for every sample, including after held tip growth',()=>{
 const doc=fixture(house(),7),p=doc.places[0],e=createDirectEditor(doc),tip=[38.75,0],start=directWorld(p,...tip);
 e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[15,0]}});
 function check(q){assert.equal(q.link,'r0');assert.ok(distance(directDoor(p).approach,directDoor(q).approach)<.001);for(let j=0;j<=7;j++)for(const x of [-.6,0,.7])for(const z of [-1,0,1])assert.ok(distance(directWorld(p,j*2.5+x,z),directWorld(q,j*2.5+x,z))<.001);assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
 for(let i=1;i<=16;i++){e.extend([start[0]-i*.07,start[1]+i*.24],{clay:true});check(e.snapshot().places[0])}
 const curved=e.snapshot().places[0],at=directWorld(curved,...tip),ahead=directWorld(curved,39.1,0),d=[ahead[0]-at[0],ahead[1]-at[1]],n=Math.hypot(...d);
 let q=curved;for(let i=1;i<=24;i++){e.extend([at[0]+d[0]/n*i*.28,at[1]+d[1]/n*i*.28],{clay:true});q=e.snapshot().places[0];check(q)}
 assert.ok(q.cells.length>16,'held tip grew');
 for(let i=1;i<=10;i++){e.extend([at[0]+d[0]/n*24*.28-d[1]/n*i*.22,at[1]+d[1]/n*24*.28+d[0]/n*i*.22],{clay:true});check(e.snapshot().places[0])}
 assert.deepEqual(loadDirectPlan(e.end()),e.snapshot())
});

test('an overreaching linked middle grip follows the nearest checked hinge motion instead of stalling repeatedly',()=>{
 const d=fixture({...house(),anchor:[-18.75,0]},7),p=d.places[0],e=createDirectEditor(d),grip=[27.5,1.24],start=directWorld(p,...grip);e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:1,sign:1,cell:[11,0]}});
 let blocked=0,guided=0,previous=start;
 for(let i=1;i<=20;i++){const target=[start[0],start[1]+5.5*i/20],q=e.extend(target,{clay:true}).places[0],actual=directWorld(q,...grip),f=e.shapeFeedback();if(f.status==='blocked')blocked++;if(f.status==='guided')guided++;
  assert.ok(distance(actual,target)<=distance(previous,target)+.03);assert.ok(distance(directDoor(q).approach,directDoor(p).approach)<.001);assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());previous=actual
 }
 assert.ok(guided>=5&&blocked<=3,JSON.stringify({guided,blocked}));assert.ok(previous[1]>start[1]+3.5);assert.deepEqual(loadDirectPlan(e.end()),e.snapshot())
});

test('quick pulls, retraction, roof and body movement cannot silently unlink a real path',()=>{
 const d=fixture(house(),7),p=d.places[0],pin=directDoor(p).approach;
 for(const freeString of [false,true]){
  const e=createDirectEditor(d,{freeString});
  for(const [mode,cell,edge,start,target,opts] of [
   ['move',[7,0],undefined,[17.5,0],[23,4],{}],
   ['edge',[7,0],{axis:1,sign:-1,cell:[7,0]},[17.5,-1.25],[17.5,-6],{}],
   ['edge',[15,0],{axis:0,sign:1,cell:[15,0]},[38.75,0],[43.75,0],{}],
   ['edge',[15,0],{axis:0,sign:1,cell:[15,0]},[38.75,0],[11.25,0],{}],
   ['roof',[7,0],undefined,[17.5,0],[17.5,0],{heightDelta:4}]])
  {
   e.replace(d);assert.ok(e.begin('shape',start,{houseId:p.id,shapeMode:mode,shapeIntent:'grow',edge,cell}));
   for(let i=1;i<=12;i++){let q=e.extend(start.map((v,j)=>v+(target[j]-v)*i/12),opts);assert.equal(q.places[0].link,'r0');assert.ok(distance(directDoor(q.places[0]).approach,pin)<.025);assert.deepEqual(q.roads,d.roads);assert.deepEqual(loadDirectPlan(q),q)}
   const q=e.end();assert.equal(q.places[0].link,'r0');assert.deepEqual(q.roads,d.roads);
   if(mode==='edge'&&edge.sign===1&&target[0]>start[0])assert.ok(q.places[0].cells.length>p.cells.length)
  }
 }
});

test('the usual bend gets a checked contact-aware escape only after its existing proposals fail',()=>{
 const n=39,h={...house(n),cells:Array.from({length:n},(_,i)=>[i-19,0]),joints:{axis:0,center:0,turns:Array.from({length:n},(_,i)=>[i-19,.27+(.14-.27)*i/(n-1)])},entry:{cell:[-12,0],face:'2:1'},link:'r0'};
 const door=directDoor(h),road={id:'r0',a:door.approach,b:door.approach.map((v,i)=>v+door.front[i]*2)},doc=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:1,roads:[road],places:[h]}),e=createDirectEditor(doc,{measure:()=>performance.now()}),local=[48.75,0],start=directWorld(h,...local);
 assert.ok(e.begin('shape',start,{houseId:h.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[19,0]}}));let blocked=0,guides=0,motion=0,prior=start;
 for(let i=1;i<=42;i++){const f=i<=21?i/21:(42-i)/21,target=[start[0],start[1]-12*f],q=e.extend(target,{clay:true}).places[0],at=directWorld(q,...local);blocked+=e.shapeFeedback()?.status==='blocked'?1:0;guides+=e.shapeProfile().contactGuides;motion+=distance(at,prior);prior=at;
  assert.equal(q.link,'r0');assert.ok(distance(directDoor(q).approach,door.approach)<.001);for(let j=-19;j<=-12;j++)assert.ok(distance(directWorld(q,j*2.5,0),directWorld(h,j*2.5,0))<.001);
  if(i%3===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())
 }
 assert.ok(blocked<=2&&guides>=4&&motion>18,JSON.stringify({blocked,guides,motion}));assert.deepEqual(loadDirectPlan(e.end()),e.snapshot())
});
