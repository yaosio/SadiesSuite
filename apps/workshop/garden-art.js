import {createGardenArtView} from '../../packages/view3d/index.js?v=0.17.30';
import {GARDEN_ART_ASSETS,GARDEN_ART_LAYOUT,householdSpecs} from '../../packages/model/index.js?v=0.17.30';
import {initialView,viewCommand,fitGrowthPoints,screenPlanePoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.30';
const $=id=>document.getElementById(id),canvas=$('garden'),pointers=new Map(),params=new URLSearchParams(location.search);
let view=canvas.clientWidth<canvas.clientHeight?Object.freeze({...initialView(),yaw:.17,pitch:.72}):initialView(),nav=null,raf=0,selection='garden',adapter;
function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;adapter?.draw(view)})}
adapter=await createGardenArtView(canvas,{compact:!params.has('full'),primitive:params.has('primitive'),onReady:schedule});
for(const a of GARDEN_ART_ASSETS){const o=document.createElement('option');o.value=a.id;o.textContent=a.name;$('asset').append(o)}
function fit(){
 const points=[],spec=householdSpecs[selection],w=spec?.foot[0]??11.7,d=spec?.foot[1]??10.2,h=spec?.height??3.5,z=spec?0:-.55;
 for(const x of [-w/2,w/2])for(const zz of [-d/2,d/2])for(const y of [-.24,spec?h:0])points.push([x,y,zz+z]);
 if(!spec)for(const a of GARDEN_ART_LAYOUT){const b=householdSpecs[a.id],r=Math.hypot(...b.foot)*a.scale/2;for(const x of [-r,r])for(const zz of [-r,r])points.push([a.x+x,b.height*a.scale,a.z+zz])}
 view=fitGrowthPoints(view,points,canvas.clientWidth/Math.max(1,canvas.clientHeight));view=viewCommand(view,{type:'zoom',factor:selection==='garden'?(canvas.clientWidth<canvas.clientHeight?1.08:1.12):1.10,range:'growth'});schedule()
}
function select(id){selection=id;adapter.select(id);const a=GARDEN_ART_ASSETS.find(a=>a.id===id);$('name').textContent=a?.name??'A little botanical garden';$('description').textContent=a?.description??'Orchard, flower borders, living hedges and a lily pond.';$('asset').value=id;fit()}
$('asset').onchange=()=>select($('asset').value);$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});fit()};$('home').onclick=fit;
const at=e=>[e.clientX,e.clientY],center=ps=>ps.length>1?[(ps[0][0]+ps[1][0])/2,(ps[0][1]+ps[1][1])/2]:ps[0],dist=ps=>ps.length>1?Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1]):1;
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,at(e));nav=[...pointers.values()]});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!nav)return;e.preventDefault();pointers.set(e.pointerId,at(e));const now=[...pointers.values()],a=center(nav),b=center(now),rect=canvas.getBoundingClientRect(),before=screenPlanePoint(view,rect,...a,0);if(now.length>1&&nav.length>1)view=viewCommand(view,{type:'zoom',factor:dist(now)/Math.max(1,dist(nav)),range:'growth'});const after=screenPlanePoint(view,rect,...b,0),dx=before[0]-after[0],dz=before[1]-after[1],c=Math.cos(view.yaw),s=Math.sin(view.yaw);view=viewCommand(view,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});nav=now;schedule()});
function end(e){pointers.delete(e.pointerId);nav=pointers.size?[...pointers.values()]:null}
for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,end);
canvas.addEventListener('wheel',e=>{e.preventDefault();view=preserveScreenAnchor(view,viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'growth'}),canvas.getBoundingClientRect(),e.clientX,e.clientY);schedule()},{passive:false});
window.addEventListener('resize',fit);const start=params.get('asset');if(GARDEN_ART_ASSETS.some(a=>a.id===start))select(start);else fit();
if(params.has('test'))window.gardenArt=()=>({view,...adapter.stats()});
