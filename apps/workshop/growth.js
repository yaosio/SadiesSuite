import {emptyGrowthPlan,createGrowthEditor,GROWTH_LIMITS,growthPlacement,growthAssetHeight} from '../../packages/model/index.js?v=0.10.1';
import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js?v=0.10.1';
import {createGrowthView} from '../../packages/view3d/index.js?v=0.10.1';
// Historical fixtures remain accessible through their established URLs,
// but normal play has exactly one creative gesture.
const params=new URLSearchParams(location.search);
if(params.has('test')||(params.has('example')&&params.get('example')!=='little-town')||params.has('legacy'))location.replace('./toy-legacy.html'+location.search);
else start();
async function start(){
 const $=id=>document.getElementById(id),canvas=$('town'),showcase=params.get('example')==='little-town',storage=showcase?'sadies-growth-showcase-v1':'sadies-growth-town-v1',history=[],pointers=new Map();
 let editor,view=viewCommand(initialView(),{type:'zoom',factor:innerWidth>innerHeight?.72:1.05,range:'toy'}),queued=false,noteTimer,gesture=null,prior=null;
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 try{const saved=localStorage.getItem(storage),example=showcase&&!saved?await (await fetch('../../content/examples/little-town-growth.json?v=0.10.1')).json():null;editor=createGrowthEditor(saved?JSON.parse(saved):example??emptyGrowthPlan(seed()))}catch{editor=createGrowthEditor(emptyGrowthPlan(seed()));notice('This town could not be opened.')}
 const adapter=createGrowthView(canvas,{invalidate:schedule,pixelRatioCap:matchMedia('(pointer:coarse)').matches?1:1.5});
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}
 function draw(){const p=editor.snapshot();adapter.draw(view,p);const s=adapter.stats(),g=editor.statistics();canvas.dataset.roads=p.roads.length;canvas.dataset.places=p.places.length;canvas.dataset.houses=p.places.filter(v=>v.kind==='house').length;canvas.dataset.instances=s.instances;canvas.dataset.drawCalls=s.drawCalls;canvas.dataset.newInstances=s.newInstances;canvas.dataset.queries=g.queries;canvas.dataset.candidateChecks=g.roadCandidates+g.placeCandidates;$('welcome').hidden=p.roads.length>0;$('undo').disabled=!history.length;$('new-town').disabled=!p.roads.length;canvas.setAttribute('aria-label','Little Town, '+p.places.length+' places. Drag to grow.')}
 function notice(message){$('growth-note').textContent=message;$('growth-note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('growth-note').hidden=true,2800)}
 function persist(){try{localStorage.setItem(storage,JSON.stringify(editor.snapshot()))}catch{notice('Town could not be saved on this device.')}}
 function push(before){history.push(before);if(history.length>32)history.shift()}
 function pan(dx,dy){const u=cameraFrame(view,canvas.clientWidth/Math.max(1,canvas.clientHeight)).verticalSpan/canvas.clientHeight;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
 function center(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
 const world=e=>adapter.planePoint(e.clientX,e.clientY);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){if(gesture==='build')editor.cancel();gesture='navigate';prior=null;schedule();return}
  if(e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)){gesture='navigate';return}
  const p=world(e);if(p&&editor.begin(p)){prior=editor.snapshot();gesture='build'}
 });
 canvas.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  if(pointers.size===2){const a=center();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const b=center();pan(b.x-a.x,b.y-a.y);if(a.d>2&&b.d>2)view=viewCommand(view,{type:'zoom',factor:b.d/a.d,range:'toy'});schedule();return}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture==='navigate'){pan(e.clientX-old.x,e.clientY-old.y);return}
  if(gesture!=='build')return;
  const events=e.getCoalescedEvents?.()??[],samples=events.length?events:[e];
  for(const event of samples){const p=world(event);if(p)editor.extend(p)}
  if(editor.snapshot()!==prior){schedule()}
 });
 function finish(e,cancel=false){
  if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
  if(gesture==='build'&&!pointers.size){if(cancel)editor.cancel();else{const p=world(e);if(p)editor.extend(p);const next=editor.end();if(next!==prior){push(prior);persist()}else if(next.roads.length+next.places.length>=GROWTH_LIMITS.maxRecords)notice('This little town is very full.')}} 
  if(!pointers.size){gesture=null;prior=null}schedule();
 }
 canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)});
 canvas.addEventListener('wheel',e=>{e.preventDefault();view=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'toy'});schedule()},{passive:false});
 if(showcase)document.querySelector('.brand b').textContent='Storybook';
 $('undo').onclick=()=>{if(history.length){editor.replace(history.pop());persist();schedule()}};
 $('new-town').onclick=()=>{if(editor.snapshot().roads.length){push(editor.snapshot());editor.replace(emptyGrowthPlan(seed()));persist();schedule()}};
 if(document.fullscreenEnabled){$('fullscreen').hidden=false;$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Fullscreen is not available here.')}};document.addEventListener('fullscreenchange',schedule)}
 $('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};
 $('home').onclick=()=>{const p=editor.snapshot();if(!p.roads.length){view=viewCommand(initialView(),{type:'zoom',factor:1.05,range:'toy'});schedule();return}
  const roads=new Map(p.roads.map(r=>[r.id,r])),pts=p.roads.flatMap(r=>[r.a,r.b]).flatMap(([x,z])=>[[x-.7,0,z-.7],[x+.7,0,z+.7]]);
  for(const place of p.places){const t=growthPlacement(place,roads.get(place.road));for(const [x,z] of t.corners){pts.push([x,0,z],[x,growthAssetHeight(place)*place.scale,z])}}
  const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw),side=pts.map(([x,y,z])=>x*cos-z*sin),depth=pts.map(([x,y,z])=>x*sin+z*cos),height=pts.map(([x,y,z],i)=>y*Math.cos(view.pitch)-depth[i]*Math.sin(view.pitch));
  const extent=a=>[Math.min(...a),Math.max(...a)],sx=extent(side),sy=extent(height),sd=extent(depth),centerX=(sx[0]+sx[1])/2,centerD=(sd[0]+sd[1])/2,centerY=((sy[0]+sy[1])/2+centerD*Math.sin(view.pitch))/Math.cos(view.pitch);
  const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight),span=Math.max((sx[1]-sx[0]+.6)/(.86*aspect),(sy[1]-sy[0]+.6)/.77),zoom=13*Math.max(1,1.05/aspect)/span;
  view=viewCommand(view,{type:'focus',x:centerX*cos+centerD*sin,z:-centerX*sin+centerD*cos,height:Math.max(0,centerY),zoom,range:'toy'});schedule()
 };
 window.addEventListener('resize',schedule);draw();if(showcase&&editor.snapshot().roads.length){persist();$('home').onclick()}
}
