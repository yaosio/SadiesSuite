import {emptyGrowthPlan,createGrowthEditor,GROWTH_LIMITS,growthPlacement,growthAssetHeight} from '../../packages/model/index.js?v=0.10.4';
import {initialView,viewCommand,cameraFrame,fitGrowthPoints} from '../../packages/camera/index.js?v=0.10.4';
import {createGrowthView} from '../../packages/view3d/index.js?v=0.10.4';
// Historical fixtures remain accessible through their established URLs,
// but normal play has exactly one creative gesture.
const params=new URLSearchParams(location.search);
if(params.has('test')||(params.has('example')&&params.get('example')!=='little-town')||params.has('legacy'))location.replace('./toy-legacy.html'+location.search);
else start();
async function start(){
 const $=id=>document.getElementById(id),canvas=$('town'),showcase=params.get('example')==='little-town',diagnostic=params.has('growth-test'),storage=diagnostic?'sadies-growth-test-v1':showcase?'sadies-growth-showcase-v1':'sadies-growth-town-v1',history=[],pointers=new Map();
 let frameId=0,editor,view=viewCommand(initialView(),{type:'zoom',factor:innerWidth>innerHeight?.72:1.05,range:'growth'}),queued=false,noteTimer,gesture=null,prior=null;
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 try{const saved=localStorage.getItem(storage),example=showcase&&!saved?await (await fetch('../../content/examples/little-town-growth.json?v=0.10.4')).json():null;editor=createGrowthEditor(saved?JSON.parse(saved):example??emptyGrowthPlan(seed()))}catch{editor=createGrowthEditor(emptyGrowthPlan(seed()));notice('This town could not be opened.')}
 const adapter=createGrowthView(canvas,{invalidate:schedule,cacheOverview:!(diagnostic&&params.has('direct')),coarseWide:!(diagnostic&&params.has('fine')),pixelRatioCap:matchMedia('(pointer:coarse)').matches?1:1.5});
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}
 function draw(){const started=diagnostic?performance.now():0,p=editor.snapshot();adapter.draw(view,p,{allowOverview:gesture!=='build'});const s=adapter.stats(),g=editor.statistics();canvas.dataset.roads=p.roads.length;canvas.dataset.places=p.places.length;canvas.dataset.houses=p.places.filter(v=>v.kind==='house').length;canvas.dataset.instances=s.instances;canvas.dataset.drawCalls=s.drawCalls;canvas.dataset.newInstances=s.newInstances;canvas.dataset.queries=g.queries;canvas.dataset.candidateChecks=g.roadCandidates+g.placeCandidates;if(diagnostic){canvas.dataset.triangles=s.triangles;canvas.dataset.coarseActive=String(s.coarseActive);canvas.dataset.fineBatches=s.fineBatches;canvas.dataset.coarseBatches=s.coarseBatches;canvas.dataset.coarseInstances=s.coarseInstances;canvas.dataset.cachedOverview=String(s.cachedOverview);canvas.dataset.overviewBakes=s.overviewBakes;canvas.dataset.lastBakeCalls=s.lastBakeCalls;canvas.dataset.view=JSON.stringify(view);canvas.dataset.drawMs=(performance.now()-started).toFixed(3);canvas.dataset.frame=++frameId}$('welcome').hidden=p.roads.length>0;$('undo').disabled=!history.length;$('new-town').disabled=!p.roads.length;canvas.setAttribute('aria-label','Little Town, '+p.places.length+' places. Drag to grow.')}
 function notice(message){$('growth-note').textContent=message;$('growth-note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('growth-note').hidden=true,2800)}
 function persist(){try{localStorage.setItem(storage,JSON.stringify(editor.snapshot()))}catch{notice('Town could not be saved on this device.')}}
 function push(before){history.push(before);if(history.length>32)history.shift()}
 function commitBuild(){const next=editor.end();if(next!==prior){push(prior);persist()}else if(next.roads.length+next.places.length>=GROWTH_LIMITS.maxRecords)notice('This little town is very full.')}
 function pan(dx,dy){const u=cameraFrame(view,canvas.clientWidth/Math.max(1,canvas.clientHeight)).verticalSpan/canvas.clientHeight;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
 function center(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
 const world=e=>adapter.planePoint(e.clientX,e.clientY);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){if(gesture==='build'){if(editor.snapshot()!==prior)commitBuild();else editor.cancel()}gesture='navigate';prior=null;schedule();return}
  if(e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)){gesture='navigate';return}
  const p=world(e);if(p&&editor.begin(p)){prior=editor.snapshot();gesture='build'}
 });
 canvas.addEventListener('pointermove',e=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  if(pointers.size===2){const a=center();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const b=center();pan(b.x-a.x,b.y-a.y);if(a.d>2&&b.d>2)view=viewCommand(view,{type:'zoom',factor:b.d/a.d,range:'growth'});schedule();return}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture==='navigate'){pan(e.clientX-old.x,e.clientY-old.y);return}
  if(gesture!=='build')return;
  const events=e.getCoalescedEvents?.()??[],samples=events.length?events:[e];
  for(const event of samples){const p=world(event);if(p)editor.extend(p)}
  if(editor.snapshot()!==prior){schedule()}
 });
 function finish(e,cancel=false){
  if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
  if(gesture==='build'&&!pointers.size){if(cancel)editor.cancel();else{const p=world(e);if(p)editor.extend(p);commitBuild()}} 
  if(!pointers.size){gesture=null;prior=null}schedule();
 }
 canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)});
 canvas.addEventListener('wheel',e=>{e.preventDefault();view=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'growth'});schedule()},{passive:false});
 if(showcase)document.querySelector('.brand b').textContent='Storybook';
 $('undo').onclick=()=>{if(history.length){editor.replace(history.pop());persist();schedule()}};
 $('new-town').onclick=()=>{if(editor.snapshot().roads.length){push(editor.snapshot());editor.replace(emptyGrowthPlan(seed()));persist();schedule()}};
 if(document.fullscreenEnabled){$('fullscreen').hidden=false;$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Fullscreen is not available here.')}};document.addEventListener('fullscreenchange',schedule)}
 $('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};
 $('home').onclick=()=>{const p=editor.snapshot();if(!p.roads.length){view=viewCommand(initialView(),{type:'zoom',factor:1.05,range:'growth'});schedule();return}
  const roads=new Map(p.roads.map(r=>[r.id,r])),pts=[];
  for(const r of p.roads)for(const [x,z] of [r.a,r.b])for(const dx of [-.7,.7])for(const dz of [-.7,.7])pts.push([x+dx,0,z+dz]);
  for(const place of p.places){const t=growthPlacement(place,roads.get(place.road));for(const [x,z] of t.corners){pts.push([x,0,z],[x,growthAssetHeight(place)*place.scale,z])}}
  view=fitGrowthPoints(view,pts,canvas.clientWidth/Math.max(1,canvas.clientHeight));schedule()
 };
 window.addEventListener('resize',schedule);draw();if(showcase&&editor.snapshot().roads.length){persist();$('home').onclick()}
}
