import {touchAction} from './touch-action.js?v=0.12.2';
import {emptyDirectPlan,createDirectEditor,directPlacement,directWorld,directTop,directLevels,DIRECT_LIMITS} from '../../packages/model/index.js?v=0.13.0';
import {initialView,viewCommand,cameraFrame,fitGrowthPoints,DIRECT_REVEAL,directRevealProgress} from '../../packages/camera/index.js?v=0.13.0';
import {createDirectView} from '../../packages/view3d/index.js?v=0.13.0';
const params=new URLSearchParams(location.search);
const $=id=>document.getElementById(id),canvas=$('town'),showcase=params.get('example')==='little-town',diagnostic=params.has('direct-test'),storage=diagnostic?'sadies-direct-test-v3':showcase?'sadies-direct-showcase-v3':'sadies-direct-town-v3',oldStorage=storage.replace(/v3$/,'v2'),olderStorage=storage.replace(/v3$/,'v1'),history=[],pointers=new Map();
const initial=()=>viewCommand(initialView(),{type:'zoom',factor:innerWidth>innerHeight?.92:1.35,range:'direct'});
let frameId=0,editor,view=initial(),queued=false,noteTimer,gesture=null,prior=null,tapStart=null,dragged=false,focusHint=null,zoomRoom=null,focusLevel=null,floorTween=null,brush='building',animateNext=false,dragOffset=[0,0],shapeSelected=null,shapePending=null,shapeFrame=0,inspectionEnabled=false;
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const hints={building:'Tap ground or roof to build · Pinch to look inside',path:'Draw connected paths wherever you like',garden:'Paint trees and garden details directly',erase:'Tap or brush away pieces, paths and plants',shape:'Tap a house · Drag to move'};
function notice(message){$('growth-note').textContent=message;$('growth-note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('growth-note').hidden=true,2800)}
let migrated=false;try{const latest=localStorage.getItem(storage),saved=latest??localStorage.getItem(oldStorage)??localStorage.getItem(olderStorage);migrated=!latest&&!!saved;const example=showcase&&!saved?await(await fetch('../../content/examples/direct-town-v1.json?v=0.13.0')).json():null;editor=createDirectEditor(saved?JSON.parse(saved):example??emptyDirectPlan(seed()))}catch{editor=createDirectEditor(emptyDirectPlan(seed()));notice('This town could not be opened.')}
const adapter=createDirectView(canvas,{invalidate:schedule,pixelRatioCap:matchMedia('(pointer:coarse)').matches?1:1.5,animations:!matchMedia('(prefers-reduced-motion: reduce)').matches});
function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}
function draw(){
 const started=diagnostic?performance.now():0,p=editor.snapshot();
 if(floorTween){const t=Math.min(1,(performance.now()-floorTween.start)/250),a=t*t*(3-2*t);view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:floorTween.from+(floorTween.to-floorTween.from)*a,zoom:view.zoom,range:'direct'});if(t===1)floorTween=null;else schedule()}
 adapter.draw(view,p,{animateEdits:animateNext,allowOverview:gesture!=='build',focusHint,focusLevel,allowInterior:inspectionEnabled&&brush!=='shape'});animateNext=false;
 const s=adapter.stats(),g=editor.statistics(),houses=p.places.filter(v=>v.kind==='house'),rooms=houses.reduce((n,h)=>n+h.cells.length+(h.upper?.length??0),0);
 updateShapeGrips(p);
 Object.assign(canvas.dataset,{inspect:s.focus??'',interiorFade:s.interiorFade??0,interiorLevel:s.interiorLevel??0,brush,roads:p.roads.length,places:p.places.length,houses:houses.length,rooms,instances:s.instances,drawCalls:s.drawCalls,animations:s.animations,settled:s.settled,chunks:s.chunks,changedOwners:s.changedOwners,rebuiltChunks:s.rebuiltChunks,queries:g.queries});
 if(diagnostic)Object.assign(canvas.dataset,{shapeSelected:shapeSelected??'',view:JSON.stringify(view),drawMs:(performance.now()-started).toFixed(3),triangles:s.triangles,cachedOverview:String(s.cachedOverview),overviewBakes:s.overviewBakes,lastBakeCalls:s.lastBakeCalls,coarseChunks:s.coarseChunks,frame:++frameId});
 const focused=houses.find(v=>v.id===s.focus),level=Math.round(focusLevel??s.interiorLevel??0);
 $('hint').textContent=brush==='building'&&s.interiorFade>.25?'Drag to look around · Tap Build to close':brush==='shape'&&shapeSelected?'Pull ends to stretch · Sideways to bend':hints[brush];
 const showFloors=!!(focused&&directLevels(focused)>1&&s.interiorFade>.2);
 $('direct-floors').hidden=!showFloors;if(showFloors){$('direct-floor-label').textContent='Floor '+(Math.min(level,directLevels(focused)-1)+1);$('direct-floor-down').disabled=level<=0;$('direct-floor-up').disabled=level>=directLevels(focused)-1}
 const empty=!p.roads.length&&!p.places.length;$('welcome').hidden=!empty;$('undo').disabled=!history.length;$('new-town').disabled=empty;
 canvas.setAttribute('aria-label','Little Town: '+houses.length+' houses and '+p.roads.length+' paths. '+hints[brush]);
}
function persist(){try{localStorage.setItem(storage,JSON.stringify(editor.snapshot()))}catch{notice('Town could not be saved on this device.')}}
function push(before){history.push(before);if(history.length>32)history.shift()}
function commitBuild(tap=false){const before=editor.snapshot(),next=editor.end({tap});if(next!==prior){push(prior);persist();if(next!==before&&brush!=='shape')animateNext=true}else if(editor.statistics().records>=DIRECT_LIMITS.maxRecords)notice('This little town is very full.');else if(brush==='building')notice('Try a little more space or another roof.');else if(brush==='shape'&&dragged)notice('Try pulling in another direction or give it some space.');}
function choose(next){brush=next;if(next==='building'){inspectionEnabled=false;zoomRoom=null;focusHint=null;focusLevel=null}if(next!=='shape')shapeSelected=null;for(const b of $('brushes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.brush===brush));$('hint').textContent=hints[brush];schedule()}
for(const b of $('brushes').querySelectorAll('button'))touchAction(b,()=>{if(!pointers.size)choose(b.dataset.brush)});
$('brushes').hidden=false;choose('building');$('welcome').querySelector('span').textContent='Tap to build. Draw paths and gardens.';
if(showcase)document.querySelector('.brand b').textContent='Build & play';
function pan(dx,dy,keepFloor=false){focusHint=null;floorTween=null;if(!keepFloor)focusLevel=null;const u=cameraFrame(view,canvas.clientWidth/Math.max(1,canvas.clientHeight)).verticalSpan/canvas.clientHeight;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
function center(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
function planeAt(state,x,y,height=0){
 const r=canvas.getBoundingClientRect(),fr=cameraFrame(state,r.width/Math.max(1,r.height)),u=fr.verticalSpan/r.height,right=(x-r.x-r.width/2)*u,up=(r.y+r.height/2-y)*u,back=((height-(state.targetHeight??0))*Math.cos(state.pitch)-up)/Math.sin(state.pitch),c=Math.cos(state.yaw),s=Math.sin(state.yaw);
 return [state.target[0]+right*c+back*s,state.target[1]-right*s+back*c];
}
const groundAt=(state,x,y)=>planeAt(state,x,y,0);
function roomCenter(p,x,z){return directWorld(p,x*DIRECT_LIMITS.room,z*DIRECT_LIMITS.room)}
function roomNear(point,radius=2.8){
 let best=null,distance=radius;
 for(const p of editor.snapshot().places)if(p.kind==='house')for(const [x,z] of p.cells){const center=roomCenter(p,x,z),d=Math.hypot(center[0]-point[0],center[1]-point[1]);if(d<distance){best={point:center,center:directPlacement(p).center,houseId:p.id,level:directTop(p,[x,z])};distance=d}}
 return best;
}
const zoomBlend=directRevealProgress;
function zoomAt(factor,x,y){
 if(!Number.isFinite(factor)||Math.abs(Math.log(factor))<.002)return;
 const old=view,oldBlend=zoomBlend(old.zoom),inside=adapter.stats().focus;
 if(!zoomRoom&&factor>1&&(!inspectionEnabled||oldBlend<.999)){
  const hit=adapter.pickHouseHit(x,y,editor.snapshot());
  zoomRoom=hit?.cell?{houseId:hit.place.id,point:roomCenter(hit.place,...hit.cell),center:directPlacement(hit.place).center,level:directTop(hit.place,hit.cell)}:roomNear(groundAt(old,x,y));
  if(zoomRoom){inspectionEnabled=true;focusHint=zoomRoom.point;if(inside===zoomRoom.houseId&&focusLevel!==null)zoomRoom.level=focusLevel;else focusLevel=zoomRoom.level}
 }
 const floorHeight=oldBlend>.15?(old.targetHeight??0):0,before=planeAt(old,x,y,floorHeight);
 view=viewCommand(old,{type:'zoom',factor,range:'direct'});
 const nextBlend=zoomBlend(view.zoom);
 // Lower the camera as we leave an interior, holding the same screen
 // anchor instead of leaving a ground camera floating on an upper floor.
 if(factor<1&&oldBlend>0&&nextBlend<oldBlend)view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:(old.targetHeight??0)*nextBlend/oldBlend,zoom:view.zoom,range:'direct'});
 const after=planeAt(view,x,y,floorHeight),dx=before[0]-after[0],dz=before[1]-after[1],c=Math.cos(view.yaw),s=Math.sin(view.yaw);
 view=viewCommand(view,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});
 // Apply only the increment in focus progress. The old absolute blend
 // was reapplied on every pinch event, fighting the user's pan.
 if(zoomRoom&&factor>1&&nextBlend>oldBlend&&oldBlend<.999){
  const blend=Math.min(1,(nextBlend-oldBlend)/(1-oldBlend));
  view=viewCommand(view,{type:'focus',x:view.target[0]*(1-blend)+(zoomRoom.center??zoomRoom.point)[0]*blend,z:view.target[1]*(1-blend)+(zoomRoom.center??zoomRoom.point)[1]*blend,height:(view.targetHeight??0)*(1-blend)+(zoomRoom.level*2+.8)*blend,zoom:view.zoom,range:'direct'});focusHint=zoomRoom.point;
 }else if(factor<1){focusHint=null;if(nextBlend===0){focusLevel=null;zoomRoom=null;inspectionEnabled=false}}
 else if(!zoomRoom)focusHint=null;
 schedule()
}
function projectPoint([x,z],height=0){
 const rect=canvas.getBoundingClientRect(),fr=cameraFrame(view,rect.width/rect.height),scale=rect.height/fr.verticalSpan,c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),dx=x-view.target[0],dz=z-view.target[1];
 return [rect.left+rect.width/2+(dx*c-dz*s)*scale,rect.top+rect.height/2-((height-(view.targetHeight??0))*cp-(dx*s+dz*c)*sp)*scale];
}
function gripPoint(h,axis,sign,offset=0){
 const xs=h.cells.map(c=>c[0]*DIRECT_LIMITS.room),zs=h.cells.map(c=>c[1]*DIRECT_LIMITS.room),lo=[Math.min(...xs),Math.min(...zs)],hi=[Math.max(...xs),Math.max(...zs)],p=lo.map((v,i)=>(v+hi[i])/2);
 p[axis]=(sign>0?hi[axis]:lo[axis])+sign*(DIRECT_LIMITS.room/2+offset);return directWorld(h,p[0],p[1]);
}
function updateShapeGrips(plan){
 const h=brush==='shape'?plan.places.find(p=>p.id===shapeSelected&&p.kind==='house'):null,grips=$('shape-grips');grips.hidden=!h;
 if(!h)return;
 for(const b of grips.querySelectorAll('button')){
  const axis=Number(b.dataset.axis),sign=Number(b.dataset.sign),[x,y]=projectPoint(gripPoint(h,axis,sign,.32),.1);
  b.hidden=![...pointers.keys()].some(id=>b.hasPointerCapture(id))&&(x<18||x>innerWidth-18||y<74||y>innerHeight-115);b.style.left=x+'px';b.style.top=y+'px';
 }
}
function queueShape(point){
 shapePending=point;if(shapeFrame)return;shapeFrame=requestAnimationFrame(()=>{shapeFrame=0;const p=shapePending;shapePending=null;if(gesture==='build'&&brush==='shape'&&p){editor.extend(p);schedule()}})
}
function flushShape(point=null){if(shapeFrame)cancelAnimationFrame(shapeFrame);shapeFrame=0;const p=point??shapePending;shapePending=null;if(p&&gesture==='build'&&brush==='shape')editor.extend(p)}
const world=e=>{const p=groundAt(view,e.clientX,e.clientY);return p?[p[0]+dragOffset[0],p[1]+dragOffset[1]]:null};
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;
 // A new primary touch means the preceding native gesture has ended,
 // even on a device/browser that missed its final pointer release.
 if(e.pointerType==='touch'&&e.isPrimary&&pointers.size&&!pointers.has(e.pointerId)){if(brush==='shape')flushShape();if(gesture==='build'&&editor.snapshot()!==prior)commitBuild();else editor.cancel();pointers.clear();gesture=null;prior=null;tapStart=null;dragged=false}
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>1){tapStart=null;zoomRoom=null;if(brush==='shape')flushShape();if(gesture==='build'){if(editor.snapshot()!==prior)commitBuild();else editor.cancel()}gesture='navigate';prior=null;schedule();return}
 if(e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)){gesture='navigate';return}
 tapStart={x:e.clientX,y:e.clientY};dragged=false;
 if(brush==='building'&&inspectionEnabled&&(adapter.stats().interiorFade??0)>.25){gesture='inspect-pan';return}
 dragOffset=[0,0];const p=world(e),hit=brush==='erase'?adapter.pickPlaceHit(e.clientX,e.clientY,editor.snapshot(),true):adapter.pickHouseHit(e.clientX,e.clientY,editor.snapshot());
 if(brush==='shape'){
  if(!hit?.place||hit.place.kind!=='house'){gesture='navigate';shapeSelected=null;schedule();return}
  shapeSelected=hit.place.id;dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
  if(editor.begin('shape',world(e),{houseId:shapeSelected,shapeMode:'move'})){prior=editor.snapshot();gesture='build';schedule()}return
 }
 if(p&&hit&&brush==='building')dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
 if(p&&editor.begin(brush,hit?.place.kind==='garden'?hit.point:world(e),{houseId:hit?.place.kind==='house'?hit.place.id:null,cell:hit?.cell,face:hit?.face,roof:!!hit?.roof&&(adapter.stats().interiorFade??0)<.35})){prior=editor.snapshot();gesture='build'}
});
function onMove(e){
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){const a=center();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const b=center();pan(b.x-a.x,b.y-a.y,true);if(a.d>2&&b.d>2){if(Math.abs(Math.log(b.d/a.d))<.006)zoomRoom=null;else zoomAt(b.d/a.d,b.x,b.y)}schedule();return}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(gesture==='navigate'){zoomRoom=null;pan(e.clientX-old.x,e.clientY-old.y,true);return}
 if(gesture==='inspect-pan'){const dx=e.clientX-old.x,dy=e.clientY-old.y;if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;zoomRoom=null;pan(dragged?dx:e.clientX-tapStart.x,dragged?dy:e.clientY-tapStart.y,true);dragged=true;return}
 if(gesture!=='build')return;
 if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;dragged=true;
 if(brush==='shape'){const p=world(e);if(p)queueShape(p);return}
 const before=editor.snapshot(),events=e.getCoalescedEvents?.()??[],samples=events.length?events:[e];
 for(const event of samples){const p=world(event);if(p)editor.extend(p)}
 if(editor.snapshot()!==before){animateNext=true;schedule()}
}
canvas.addEventListener('pointermove',onMove);
function finish(e,cancel=false){
 if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
 if(gesture==='build'&&!pointers.size){
  if(brush==='shape'){if(cancel){if(shapeFrame)cancelAnimationFrame(shapeFrame);shapeFrame=0;shapePending=null;editor.cancel()}else{if(dragged)flushShape(world(e));commitBuild(!dragged)}}
  else if(cancel){editor.cancel();animateNext=false}
  else if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5){
   commitBuild(true);
  }else{const before=editor.snapshot(),p=world(e);if(p)editor.extend(p);if(before!==editor.snapshot())animateNext=true;commitBuild()}
 }
 if(!pointers.size){gesture=null;prior=null;tapStart=null;dragged=false;dragOffset=[0,0];zoomRoom=null}schedule();
}
canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)});
for(const button of $('shape-grips').querySelectorAll('button')){
 button.addEventListener('pointerdown',e=>{
  if(pointers.size||brush!=='shape')return;const h=editor.snapshot().places.find(v=>v.id===shapeSelected);if(!h)return;
  e.preventDefault();button.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const edge={axis:Number(button.dataset.axis),sign:Number(button.dataset.sign)},p=gripPoint(h,edge.axis,edge.sign),ground=groundAt(view,e.clientX,e.clientY);
  dragOffset=[p[0]-ground[0],p[1]-ground[1]];tapStart={x:e.clientX,y:e.clientY};dragged=false;
  if(editor.begin('shape',p,{houseId:h.id,shapeMode:'edge',edge})){prior=editor.snapshot();gesture='build';schedule()}
 });
 button.addEventListener('pointermove',onMove);button.addEventListener('pointerup',e=>finish(e));button.addEventListener('pointercancel',e=>finish(e,true));button.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)})
}
canvas.addEventListener('wheel',e=>{e.preventDefault();const point=groundAt(view,e.clientX,e.clientY);if(zoomRoom&&Math.hypot(point[0]-zoomRoom.point[0],point[1]-zoomRoom.point[1])>3)zoomRoom=null;zoomAt(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);if(view.zoom<=DIRECT_REVEAL.start){zoomRoom=null;focusLevel=null;inspectionEnabled=false}},{passive:false});
touchAction($('undo'),()=>{if(history.length){editor.replace(history.pop());animateNext=false;persist();schedule()}});
$('new-town').onclick=()=>{const p=editor.snapshot();if(p.roads.length||p.places.length){push(p);editor.replace(emptyDirectPlan(seed()));animateNext=false;persist();schedule()}};
if(document.fullscreenEnabled){$('fullscreen').hidden=false;$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Fullscreen is not available here.')}};document.addEventListener('fullscreenchange',schedule)}
$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});schedule()};
$('home').onclick=()=>{inspectionEnabled=false;focusHint=null;zoomRoom=null;focusLevel=null;floorTween=null;const p=editor.snapshot();if(!p.roads.length&&!p.places.length){view=initial();schedule();return}
 const pts=[];for(const r of p.roads)for(const [x,z] of [r.a,r.b])for(const dx of [-.65,.65])for(const dz of [-.65,.65])pts.push([x+dx,0,z+dz]);
 for(const place of p.places){const t=directPlacement(place);for(const [x,z] of t.corners)pts.push([x,0,z],[x,t.height,z])}
 view=fitGrowthPoints(view,pts,canvas.clientWidth/Math.max(1,canvas.clientHeight));schedule()
};
function switchFloor(delta){
 const p=editor.snapshot().places.find(v=>v.id===adapter.stats().focus);if(!p)return;
 const level=Math.max(0,Math.min(directLevels(p)-1,Math.round(focusLevel??adapter.stats().interiorLevel??0)+delta));
 focusLevel=level;focusHint=focusHint??directPlacement(p).center;zoomRoom=null;floorTween={from:view.targetHeight??0,to:level*2+.8,start:performance.now()};schedule();
}
touchAction($('direct-floor-down'),()=>switchFloor(-1));touchAction($('direct-floor-up'),()=>switchFloor(1));
window.addEventListener('resize',schedule);draw();if(migrated)persist();if(showcase&&(editor.snapshot().roads.length||editor.snapshot().places.length)){$('home').onclick();persist()}
