import {createApartmentLabView} from '../../packages/view3d/index.js?v=0.17.5-apartment1';
import {initialView,viewCommand,fitGrowthPoints,screenPlanePoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.5';
import {createDirectEditor,createApartmentRecognizer,directWorld,directTop} from '../../packages/model/index.js?v=0.17.5-apartment1';
const $=id=>document.getElementById(id),canvas=$('town'),pointers=new Map(),adapter=createApartmentLabView(canvas,schedule);
const seed=216;let editor,index,view=initialView(),history=[],brush='building',raf=0,nav=null,start=null,dragged=false,origin=[0,0],preview=true;
const tower=(id,x,z,h,style,color,variant)=>({id,kind:'house',anchor:[x,z],yaw:0,style,color,variant,cells:[[0,0]],upper:Array.from({length:h-1},(_,i)=>[0,0,i+1])});
function fixture(){return {type:'direct-town',version:3,seed,nextRoad:0,nextPlace:4,roads:[],places:[tower('p0',-4,-1,5,'cottage','coral',1),tower('p1',1,-1,2,'villa','sage',0),tower('p2',.6,4,2,'cottage','cream',2),tower('p3',11,2,5,'villa','azure',5)]}}
function home(){
 const points=[];for(const p of editor.snapshot().places)if(p.kind==='house')for(const cell of p.cells){const [x,z]=directWorld(p,cell[0]*2.5,cell[1]*2.5),h=(directTop(p,cell)+1)*2+.8;for(const dx of [-1.7,1.7])for(const dz of [-1.7,1.7])points.push([x+dx,0,z+dz],[x+dx,h,z+dz])}
 if(!points.length)points.push([-5,0,-5],[5,0,5]);view=fitGrowthPoints(view,points,canvas.clientWidth/Math.max(1,canvas.clientHeight));view=viewCommand(view,{type:'zoom',factor:1.06,range:'growth'});schedule()
}
function reset(){
 history=[];preview=true;$('original').hidden=true;$('original').textContent='Original';$('original').setAttribute('aria-pressed','false');editor=createDirectEditor(fixture());index=createApartmentRecognizer();for(const p of editor.snapshot().places)index.update(p.id,p);origin=[0,0];
 adapter.sync(editor.snapshot(),index,origin,performance.now());$('status').textContent='Grow a little tower next to a tall one.';home()
}
function frame(now){raf=0;const active=adapter.draw(view,now);if(active)schedule();else if($('status').textContent==='A neighborhood is changing…')$('status').textContent='Apartment neighborhood · original shape retained.'}
function schedule(){if(!raf)raf=requestAnimationFrame(frame)}
function changed(before,after,point){
 if(after===before)return;const old=new Map(before.places.map(p=>[p.id,p])),next=new Map(after.places.map(p=>[p.id,p]));let changes=[],checked=0;
 for(const [id,p] of old)if(!next.has(id)){changes.push(...index.update(id));checked+=index.stats().checked}
 for(const [id,p] of next)if(old.get(id)!==p){changes.push(...index.update(id,p));checked+=index.stats().checked}
 origin=point;adapter.sync(after,index,origin,performance.now(),preview);$('original').hidden=!index.values().some(p=>p.apartment);const promoted=changes.filter(c=>c.apartment).length,reversed=changes.filter(c=>!c.apartment&&!c.removed).length;
 $('status').textContent=promoted?'A neighborhood is changing…':reversed?'The original buildings return.':'Try another tower or build somewhere new.';$('status').dataset.checked=String(checked);schedule()
}
function tap(x,y){
 const before=editor.snapshot(),hit=adapter.pick(x,y,view),point=hit?.point??screenPlanePoint(view,canvas.getBoundingClientRect(),x,y,0);
 if(!editor.begin(brush,point,{houseId:hit?.place.id??null,cell:hit?.cell??null,roof:!!hit}))return;
 const after=editor.end({tap:true});if(before!==after){history.push({before,point});changed(before,after,point)}
}
const at=e=>[e.clientX,e.clientY],center=ps=>ps.length>1?[(ps[0][0]+ps[1][0])/2,(ps[0][1]+ps[1][1])/2]:ps[0],dist=ps=>ps.length>1?Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]):1;
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,at(e));nav=[...pointers.values()];if(pointers.size===1){start=at(e);dragged=false}else dragged=true});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!nav)return;e.preventDefault();pointers.set(e.pointerId,at(e));const now=[...pointers.values()];if(!dragged&&start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<6)return;dragged=true;
 const a=center(nav),b=center(now),rect=canvas.getBoundingClientRect(),before=screenPlanePoint(view,rect,...a,0);if(now.length>1&&nav.length>1)view=viewCommand(view,{type:'zoom',factor:dist(now)/Math.max(1,dist(nav)),range:'growth'});const after=screenPlanePoint(view,rect,...b,0),dx=before[0]-after[0],dz=before[1]-after[1],c=Math.cos(view.yaw),s=Math.sin(view.yaw);view=viewCommand(view,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});nav=now;schedule()});
function end(e,cancel=false){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pointers.size&&!dragged&&!cancel&&start)tap(...start);nav=pointers.size?[...pointers.values()]:null;if(!pointers.size)start=null}
canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();const next=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'growth'});view=preserveScreenAnchor(view,next,canvas.getBoundingClientRect(),e.clientX,e.clientY);schedule()},{passive:false});
$('undo').onclick=()=>{if(history.length){const {before:previous,point}=history.pop(),before=editor.snapshot();editor.replace(previous);changed(before,editor.snapshot(),point)}};
$('original').onclick=()=>{preview=!preview;$('original').setAttribute('aria-pressed',String(!preview));$('original').textContent=preview?'Original':'Preview';adapter.sync(editor.snapshot(),index,origin,performance.now(),preview);$('status').textContent=preview?'A neighborhood is changing…':'Your original facades are returning.';schedule()};
$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};$('home').onclick=home;$('reset').onclick=reset;
for(const [id,value] of [['build','building'],['erase','erase']])$(id).onclick=()=>{brush=value;$('build').setAttribute('aria-pressed',String(id==='build'));$('erase').setAttribute('aria-pressed',String(id==='erase'))};
window.addEventListener('resize',schedule);reset();
if(new URLSearchParams(location.search).has('test'))window.apartmentLab=()=>({view,plan:editor.snapshot(),recognition:index.values(),localChecked:+$('status').dataset.checked,...adapter.stats()});
