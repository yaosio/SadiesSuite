import {createRaceLabView} from '../../packages/view3d/index.js?v=0.17.15';
import {initialView,viewCommand,fitGrowthPoints,screenPlanePoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.15';
const $=id=>document.getElementById(id),canvas=$('race'),adapter=await createRaceLabView(canvas),pointers=new Map();
let view=canvas.clientWidth<canvas.clientHeight?Object.freeze({...initialView(),yaw:Math.PI/2,pitch:Math.PI*.28}):initialView(),nav=null,paused=false,last=null,time=0,raf=0;
const bounds=[[-11.5,0,-12],[11.5,0,-12],[-11.5,0,9],[11.5,0,9],[-11.5,4,-12],[11.5,4,-12]];
function home(){const portrait=canvas.clientWidth<canvas.clientHeight,fit=portrait?[[-10,0,-8.6],[10,0,-8.6],[-10,0,7.6],[10,0,7.6],[-10,3,-8.6],[10,3,-8.6]]:bounds;view=fitGrowthPoints(view,fit,canvas.clientWidth/Math.max(1,canvas.clientHeight));view=viewCommand(view,{type:'zoom',factor:portrait?1.05:1.17,range:'growth'});schedule()}
function frame(ms){raf=0;if(last!==null&&!paused&&!document.hidden)time+=Math.min(.25,(ms-last)/1000);last=ms;adapter.draw(view,time);if(!paused&&!document.hidden)schedule()}
function schedule(){if(!raf)raf=requestAnimationFrame(frame)}
const at=e=>[e.clientX,e.clientY],center=ps=>ps.length>1?[(ps[0][0]+ps[1][0])/2,(ps[0][1]+ps[1][1])/2]:ps[0],dist=ps=>ps.length>1?Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]):1;
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,at(e));nav=[...pointers.values()]});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!nav)return;e.preventDefault();pointers.set(e.pointerId,at(e));const now=[...pointers.values()],a=center(nav),b=center(now),rect=canvas.getBoundingClientRect(),before=screenPlanePoint(view,rect,...a,0);if(now.length>1&&nav.length>1)view=viewCommand(view,{type:'zoom',factor:dist(now)/Math.max(1,dist(nav)),range:'growth'});const after=screenPlanePoint(view,rect,...b,0),dx=before[0]-after[0],dz=before[1]-after[1],c=Math.cos(view.yaw),s=Math.sin(view.yaw);view=viewCommand(view,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});nav=now;schedule()});
function end(e){pointers.delete(e.pointerId);nav=pointers.size?[...pointers.values()]:null}
canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
canvas.addEventListener('wheel',e=>{e.preventDefault();const next=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'growth'});view=preserveScreenAnchor(view,next,canvas.getBoundingClientRect(),e.clientX,e.clientY);schedule()},{passive:false});
$('pause').onclick=()=>{paused=!paused;last=null;$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-pressed',String(paused));schedule()};
$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};$('home').onclick=home;
window.addEventListener('resize',schedule);document.addEventListener('visibilitychange',()=>{last=null;if(!document.hidden)schedule()});home();
if(new URLSearchParams(location.search).has('test'))window.raceLab=()=>({view,time,paused,...adapter.stats()});
