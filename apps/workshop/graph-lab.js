import {createGraphLabView} from '../../packages/view3d/index.js?v=0.17.16';
import {initialView,viewCommand,fitGrowthPoints,screenPlanePoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.16';
import {loadDirectPlan,unpackDirectSave,directWorld,directTop} from '../../packages/model/index.js?v=0.17.16';
import {makeBuildingCage,cageGrip,cagePoint,beginCagePull,advanceCagePull} from '../../packages/model/index.js?v=0.17.16';
const $=id=>document.getElementById(id),canvas=$('clay'),adapter=createGraphLabView(canvas);
const presets={
 line:{cells:Array.from({length:24},(_,i)=>[i-12,0])},
 branch:{cells:[...Array.from({length:13},(_,i)=>[i-6,0]),...Array.from({length:7},(_,i)=>[-4,i+1]),...Array.from({length:6},(_,i)=>[3,-i-1]),...Array.from({length:4},(_,i)=>[-3+i,7])]},
 court:{cells:Array.from({length:81},(_,i)=>[i%9-4,Math.floor(i/9)-4]).filter(([x,z])=>Math.abs(x)>=3||Math.abs(z)>=3)},
 wide:{cells:Array.from({length:48},(_,i)=>[i%8-4,Math.floor(i/8)-3])},
 curl:{cells:Array.from({length:35},(_,i)=>[i-17,0]),map:(x,z)=>{const k=.044,t=k*x;return [Math.sin(t)/k+z*Math.sin(t),(Math.cos(t)-1)/k+z*Math.cos(t)]}}
};
let chosen='line',cage,positions,levels,view=initialView(),drag=null,pointers=new Map(),pin=false,pinGrip,target=null,raf=0,lastContact=0;
function home(){const points=[];for(let i=0;i<cage.quads.length;i++)for(const n of cage.quads[i])points.push([positions[2*n],0,positions[2*n+1]],[positions[2*n],levels[i]*2+.1,positions[2*n+1]]);view=fitGrowthPoints(view,points,canvas.clientWidth/Math.max(1,canvas.clientHeight));schedule()}
function reset(){endGesture();const p=presets[chosen];cage=makeBuildingCage(p.cells,p.map);positions=cage.initial.slice();levels=p.levels??cage.cells.map(()=>1);
 const entry=p.entry,ci=entry?cage.cells.findIndex(c=>c[0]===entry.cell[0]&&c[1]===entry.cell[1]):-1,uv=entry?{'0:-1':[0,.5],'0:1':[1,.5],'2:-1':[.5,0],'2:1':[.5,1]}[entry.face]:null;
 pinGrip=cageGrip(cage,ci<0?0:ci,...(uv??[.5,0]));drag=null;target=null;adapter.grip(null);adapter.setCage(cage,positions,levels);adapter.pin(pinGrip,pin);view=viewCommand(initialView(),{type:'zoom',factor:1,range:'direct'});home();$('status').textContent=cage.cells.length+' connected rooms · '+cage.initial.length/2+' shared corners'}
function draw(){raf=0;let again=false;if(drag&&target){let t=performance.now(),r=advanceCagePull(drag.state,target);if(r.moved>0){positions=r.positions;adapter.update(positions)}const at=cagePoint(positions,drag.state.grip);adapter.grip(at,drag.y);const error=Math.hypot(at[0]-target[0],at[1]-target[1]);
 $('status').textContent=cage.cells.length+' rooms · '+(r.blocked?'Contact / strain limit':r.contacts?'Sliding around contact':'Flexible mesh')+' · '+(performance.now()-t).toFixed(1)+' ms';again=r.moved>.025&&error>.08&&!r.blocked;if(r.contacts)lastContact=performance.now()
 }adapter.draw(view);if(again)schedule()}
function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
function at(e){return [e.clientX,e.clientY]}
function world(x,y,h){return screenPlanePoint(view,canvas.getBoundingClientRect(),x,y,h)}
let nav=null;canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,at(e));if(pointers.size>1||e.button!==0){drag=null;target=null;adapter.grip(null);nav=[...pointers.values()];schedule();return}
 const hit=adapter.pick(...at(e));if(!hit){nav=[at(e)];return}
 const cell=hit.cell,g=cageGrip(cage,cell,hit.u,hit.v),state=beginCagePull(cage,positions,g,pin?pinGrip:null),start=cagePoint(positions,g),h=hit.height;drag={state,y:h,start,screen:world(...at(e),h)};target=[...start];schedule()
});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;e.preventDefault();pointers.set(e.pointerId,at(e));if(nav){const now=[...pointers.values()],cent=a=>a.length>1?[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]:a[0],old=cent(nav),next=cent(now),distance=a=>a.length>1?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):1;let v=viewCommand(view,{type:'zoom',factor:distance(now)/Math.max(1,distance(nav)),range:'direct'});v=preserveScreenAnchor(view,v,canvas.getBoundingClientRect(),old[0],old[1],0);const a=screenPlanePoint(v,canvas.getBoundingClientRect(),old[0],old[1],0),b=screenPlanePoint(v,canvas.getBoundingClientRect(),next[0],next[1],0),dx=a[0]-b[0],dz=a[1]-b[1],c=Math.cos(v.yaw),s=Math.sin(v.yaw);view=viewCommand(v,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});nav=now;schedule();return}
 if(drag){const q=world(...at(e),drag.y);target=[drag.start[0]+q[0]-drag.screen[0],drag.start[1]+q[1]-drag.screen[1]];schedule()}
});
function endGesture(){pointers.clear();drag=null;target=null;nav=null;adapter.grip(null);schedule()}
function up(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pointers.size)endGesture();else{drag=null;target=null;adapter.grip(null);nav=[...pointers.values()];schedule()}}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);window.addEventListener('blur',endGesture);canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();const next=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'direct'});view=preserveScreenAnchor(view,next,canvas.getBoundingClientRect(),e.clientX,e.clientY,0);schedule()},{passive:false});
$('pin').onclick=()=>{pin=!pin;$('pin').setAttribute('aria-pressed',String(pin));adapter.pin(pinGrip,pin);schedule()};$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};$('home').onclick=home;$('reset').onclick=reset;
for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{chosen=b.dataset.preset;for(const c of document.querySelectorAll('[data-preset]'))c.setAttribute('aria-pressed',String(c===b));reset()};
function useTown(raw){
 try{
  const plan=loadDirectPlan(unpackDirectSave(raw)),p=plan.places.filter(v=>v.kind==='house').sort((a,b)=>(b.cells.length+(b.upper?.length??0))-(a.cells.length+(a.upper?.length??0)))[0];
  if(!p)throw Error('No house in this town');
  const next={cells:p.cells,map:(x,z)=>directWorld(p,x,z),levels:p.cells.map(c=>directTop(p,c)+1),entry:p.entry};
  // Check the complete experimental cage before touching the current lab.
  makeBuildingCage(next.cells,next.map);presets['my-town']=next;chosen='my-town';pin=!!p.link; $('pin').setAttribute('aria-pressed',String(pin));
  for(const b of document.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed','false');reset();$('status').textContent='Private copy · '+p.cells.length+' ground sections · original town unchanged';
 }catch(e){$('status').textContent='Could not model that house in the lab. Your original town is unchanged.'}
}
$('my-town').onclick=()=>{try{const raw=localStorage.getItem('sadies-direct-town-v3');if(raw){useTown(JSON.parse(raw));return}}catch{}$('town-input').click()};
$('open-town').onclick=()=>$('town-input').click();$('town-input').onchange=async e=>{const file=e.target.files?.[0];if(file)try{useTown(JSON.parse(await file.text()))}catch{$('status').textContent='Could not read that town file.'}e.target.value=''};
window.addEventListener('resize',schedule);reset();
if(new URLSearchParams(location.search).has('test'))window.graphLab=()=>({view,cells:cage.cells,quads:cage.quads,positions:[...positions],drag:!!drag,pin,pinGrip,contact:lastContact,levels,status:$('status').textContent,target});

