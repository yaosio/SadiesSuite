import {touchAction} from './touch-action.js?v=0.12.2';
import {emptyDirectPlan,createDirectEditor,directPlacement,directWorld,directLocal,directDoor,directTop,directLevels,DIRECT_LIMITS} from '../../packages/model/index.js?v=0.15.7';
import {initialView,viewCommand,cameraFrame,fitGrowthPoints,DIRECT_REVEAL,directRevealProgress,screenPlanePoint,projectWorldPoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.15.7';
import {createDirectView,createDirectAtlas,atlasAmount} from '../../packages/view3d/index.js?v=0.15.7';
const params=new URLSearchParams(location.search);
const $=id=>document.getElementById(id),canvas=$('town'),showcase=params.get('example')==='little-town',diagnostic=params.has('direct-test'),storage=diagnostic?'sadies-direct-test-v3':showcase?'sadies-direct-showcase-v3':'sadies-direct-town-v3',oldStorage=storage.replace(/v3$/,'v2'),olderStorage=storage.replace(/v3$/,'v1'),history=[],pointers=new Map();
const initial=()=>viewCommand(initialView(),{type:'zoom',factor:innerWidth>innerHeight?.92:1.35,range:'direct'});
let shapeModelMs=0,inputMs=0,commitMs=0,countedPlaces=null,countedHouses=[],countedRooms=0,frameId=0,editor,view=initial(),queued=false,noteTimer,gesture=null,prior=null,tapStart=null,dragged=false,focusHint=null,zoomRoom=null,focusLevel=null,floorTween=null,brush='building',animateNext=false,dragOffset=[0,0],shapeSelected=null,shapeGrip=null,shapeBaseGrip=null,shapeCanHold=false,shapeWarmPoint=null,shapeRoofEdge=null,shapePending=null,shapeHoldTimer=null,shapePulseStart=-Infinity,inspectionEnabled=false,settleVisual=null,pinchPending=false,pinchApplied=null,pinchDistance=0,lastWheelAt=-Infinity,wheelTimer=null;
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const hints={building:'Tap ground or roof to build · Pinch to look inside',path:'Draw connected paths wherever you like',garden:'Paint trees and garden details directly',erase:'Tap or brush away pieces, paths and plants',shape:'Pull to grow · Hold to bend'};
function notice(message){$('growth-note').textContent=message;$('growth-note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('growth-note').hidden=true,2800)}
let migrated=false;try{const latest=localStorage.getItem(storage),saved=latest??localStorage.getItem(oldStorage)??localStorage.getItem(olderStorage);migrated=!latest&&!!saved;const example=showcase&&!saved?await(await fetch('../../content/examples/direct-town-v1.json?v=0.15.7')).json():null;editor=createDirectEditor(saved?JSON.parse(saved):example??emptyDirectPlan(seed()))}catch{editor=createDirectEditor(emptyDirectPlan(seed()));notice('This town could not be opened.')}
const atlasEnabled=!(diagnostic&&params.has('no-atlas')),atlas=createDirectAtlas($('town-atlas'));
const adapter=createDirectView(canvas,{diagnostic,invalidate:schedule,cacheOverview:!(diagnostic&&params.has('no-overview')),coarseLive:!(diagnostic&&params.has('fine-batches')),pixelRatioCap:matchMedia('(pointer:coarse)').matches?1:1.5,animations:!matchMedia('(prefers-reduced-motion: reduce)').matches});
function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}
function draw(){
 processPinch();flushShape();
 const started=diagnostic?performance.now():0,p=editor.snapshot();
 if(floorTween){const t=Math.min(1,(performance.now()-floorTween.start)/250),a=t*t*(3-2*t);view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:floorTween.from+(floorTween.to-floorTween.from)*a,zoom:view.zoom,range:'direct'});if(t===1)floorTween=null;else schedule()}
 const pulseT=(performance.now()-shapePulseStart)/210,shapePulse=gesture==='build'&&shapeGrip==='clay'&&pulseT>=0&&pulseT<1?-.07*Math.sin(2*Math.PI*pulseT)*(1-pulseT):0;if(pulseT>=0&&pulseT<1&&gesture==='build')schedule();
 let visual=editor.visualPreview();if(!visual&&settleVisual){const t=Math.min(1,(performance.now()-settleVisual.started)/230),residual=Math.round(settleVisual.residual*(1-t)**3*20)/20;if(t>=1||!residual)settleVisual=null;else{visual={...settleVisual,residual};schedule()}}
 const map=atlasEnabled?atlas.draw(view,p,shapeSelected):{opacity:0,full:false,visibleHouses:0,ms:0};$('atlas-tag').hidden=map.opacity<.6;
 adapter.draw(view,p,{skipRender:map.full,animateEdits:animateNext,allowOverview:gesture!=='build',allowCapture:!pointers.size&&performance.now()-lastWheelAt>120,focusHint,focusLevel,allowInterior:inspectionEnabled,focusOwner:brush==='shape'&&gesture==='build'?shapeSelected:null,shapeOwner:brush==='shape'&&gesture==='build'?shapeSelected:null,shapePulse,visual});animateNext=false;
 if(brush==='shape'&&(!pointers.size||gesture==='build'&&!dragged&&shapeGrip!=='door'))adapter.warmShape(view,shapeSelected,pointers.size?shapeWarmPoint:null);else adapter.cancelShapeWarmup();
 const s=adapter.stats(),g=editor.statistics();if(countedPlaces!==p.places){countedPlaces=p.places;countedHouses=p.places.filter(v=>v.kind==='house');countedRooms=countedHouses.reduce((n,h)=>n+h.cells.length+(h.upper?.length??0),0)}const houses=countedHouses,rooms=countedRooms;
 Object.assign(canvas.dataset,{inspect:s.focus??'',interiorReady:String(s.interiorReady),interiorZones:s.interiorZones,interiorBusy:String(s.interiorBusy),interiorProgress:s.interiorProgress,interiorPieces:s.interiorPieces,interiorBuildMs:s.lastInteriorBuildMs,interiorWorker:String(s.lastInteriorWorker),interiorFade:s.interiorFade??0,interiorLevel:s.interiorLevel??0,brush,roads:p.roads.length,places:p.places.length,houses:houses.length,rooms,instances:s.instances,drawCalls:s.drawCalls,lodActive:String(s.lodActive),animations:s.animations,settled:s.settled,chunks:s.chunks,changedOwners:s.changedOwners,rebuiltChunks:s.rebuiltChunks,queries:g.queries});
 if(diagnostic)Object.assign(canvas.dataset,{shapeSelected:shapeSelected??'',visibleRoofPieces:s.visibleRoofPieces,solidTransparent:s.solidTransparent,cachedInterior:String(s.cachedInterior),view:JSON.stringify(view),drawMs:(performance.now()-started).toFixed(3),triangles:s.triangles,cachedOverview:String(s.cachedOverview),overviewBakes:s.overviewBakes,shadowUpdates:s.shadowUpdates,lastBakeCalls:s.lastBakeCalls,lastBakeMs:s.lastBakeMs,coarseBuildMs:s.lastCoarseBuildMs,captureBuildMs:s.lastCaptureBuildMs,captureGroups:s.captureGroups,captureBucket:s.captureBucket,coarseChunks:s.coarseChunks,coarseActive:String(s.coarseActive),geometryCache:s.dynamicGeometries,templates:s.templates,elastic:visual?.residual??0,shapeGrip:shapeGrip??"",shapeModelMs,inputMs,commitMs,broadRebuilt:s.broadRebuilt,shapeProfile:JSON.stringify(s.profile),shapeBend:p.places.find(h=>h.id===shapeSelected)?.bend??0,shapeFlex:JSON.stringify(p.places.find(h=>h.id===shapeSelected)?.flexNodes??[]),shapeDragging:String(brush==='shape'&&gesture==='build'),atlasOpacity:map.opacity,atlasHouses:map.visibleHouses,atlasDrawMs:map.ms,renderSkipped:String(s.renderSkipped),frame:++frameId});
 const focused=houses.find(v=>v.id===s.focus),level=Math.round(focusLevel??s.interiorLevel??0);
 $('hint').textContent=map.opacity>.6&&brush==='path'?'Draw between places · Doorways snap close':map.opacity>.6&&brush==='building'?'Tap grass to build · Pinch in for details':brush==='building'&&s.interiorFade>.25?'Drag to look around · Tap Build to close':brush==='shape'?(gesture==='build'&&shapeGrip==='door'?'Door grabbed · Slide to move, tap to pin':gesture==='build'&&shapeGrip==='clay'?'Clay grabbed · Drag freely to bend':gesture==='build'&&shapeGrip==='height'?'Pull up or push down to change floors':gesture==='build'&&shapeGrip==='roof'?'Pull roof up/down · Drag sideways to move':gesture==='build'&&shapeGrip==='edge'&&dragged?'Pull or push to resize · Release to settle':hints.shape):hints[brush];
 const doorHouse=brush==='shape'&&houses.find(h=>h.id===shapeSelected),badge=$('door-grab');
 if(doorHouse&&(shapeGrip==='door'||doorHouse.entryPinned)&&map.opacity<.6){
  const d=directDoor(doorHouse),facing=d.front[0]*Math.sin(view.yaw)+d.front[1]*Math.cos(view.yaw),at=projectWorldPoint(view,canvas.getBoundingClientRect(),[d.step[0],.95,d.step[1]]);
  badge.hidden=(shapeGrip!=='door'&&facing<.08)||at[0]<14||at[0]>canvas.clientWidth-14||at[1]<65||at[1]>canvas.clientHeight-100;
  badge.style.left=at[0]+'px';badge.style.top=at[1]+'px';badge.textContent=shapeGrip==='door'?'🐾 Door':'📌 Pinned';
 }else badge.hidden=true;
 const showFloors=!!(focused&&directLevels(focused)>1&&s.interiorFade>.2);
 $('direct-floors').hidden=!showFloors;if(showFloors){$('direct-floor-label').textContent='Floor '+(Math.min(level,directLevels(focused)-1)+1);$('direct-floor-down').disabled=level<=0;$('direct-floor-up').disabled=level>=directLevels(focused)-1}
 const empty=!p.roads.length&&!p.places.length;$('welcome').hidden=!empty;$('undo').disabled=!history.length;$('new-town').disabled=empty;
 canvas.setAttribute('aria-label','Little Town: '+houses.length+' houses and '+p.roads.length+' paths. '+hints[brush]);
}
function persist(){try{localStorage.setItem(storage,JSON.stringify(editor.snapshot()))}catch{notice('Town could not be saved on this device.')}}
function push(before){history.push(before);if(history.length>32)history.shift()}
function commitBuild(tap=false){
 const started=performance.now(),preview=brush==='shape'?editor.visualPreview():null,before=editor.snapshot(),next=editor.end({tap});
 if(preview?.residual)settleVisual={...preview,started:performance.now()};
 if(next!==prior){push(prior);persist();if(next!==before&&brush!=='shape')animateNext=true}
 else if(editor.statistics().records>=DIRECT_LIMITS.maxRecords)notice('This little town is very full.');
 else if(brush==='building')notice('Try a little more space or another roof.');
 else if(brush==='shape'&&dragged&&!preview?.residual)notice('Try pulling in another direction or give it some space.');
 if(editor.outcome())notice(editor.outcome());
 commitMs=performance.now()-started;
}
function clearShapeHold(){clearTimeout(shapeHoldTimer);shapeHoldTimer=null}
function choose(next){clearShapeHold();if(next!=='shape')adapter.cancelShapeWarmup();brush=next;if(next==='building'){inspectionEnabled=false;zoomRoom=null;focusHint=null;focusLevel=null}if(next!=='shape')shapeSelected=null;for(const b of $('brushes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.brush===brush));$('hint').textContent=hints[brush];schedule()}
for(const b of $('brushes').querySelectorAll('button'))touchAction(b,()=>{if(!pointers.size)choose(b.dataset.brush)});
$('brushes').hidden=false;choose('building');$('welcome').querySelector('span').textContent='Tap to build. Draw paths and gardens.';
if(showcase)document.querySelector('.brand b').textContent='Build & play';
function pan(dx,dy,keepFloor=false,redraw=true){focusHint=null;floorTween=null;if(!keepFloor)focusLevel=null;const u=cameraFrame(view,canvas.clientWidth/Math.max(1,canvas.clientHeight)).verticalSpan/canvas.clientHeight;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});if(redraw)schedule()}
function center(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
// Native touch updates the two pointers separately. Apply their combined
// positions once per frame; a tiny spread wobble is a pan, not a costly
// zoom/cache-level change. Real pinch changes accumulate past the deadband.
function processPinch(){
 if(!pinchPending)return;pinchPending=false;if(pointers.size!==2)return;
 const b=center(),a=pinchApplied??b,dx=b.x-a.x,dy=b.y-a.y;
 if(Math.hypot(dx,dy)>.15)pan(dx,dy,true,false);
 if(pinchDistance<2)pinchDistance=b.d;
 else if(b.d>2&&Math.abs(b.d-pinchDistance)>=Math.max(3,pinchDistance*.025)){zoomAt(b.d/pinchDistance,b.x,b.y,false);pinchDistance=b.d}
 else if(Math.hypot(dx,dy)>.5)zoomRoom=null;
 pinchApplied=b;
}
const planeAt=(state,x,y,height=0)=>screenPlanePoint(state,canvas.getBoundingClientRect(),x,y,height);
const groundAt=(state,x,y)=>planeAt(state,x,y,0);
function roomCenter(p,x,z){return directWorld(p,x*DIRECT_LIMITS.room,z*DIRECT_LIMITS.room)}
function roomNear(point,radius=2.8){
 let best=null,distance=radius;
 for(const p of editor.snapshot().places)if(p.kind==='house')for(const [x,z] of p.cells){const center=roomCenter(p,x,z),d=Math.hypot(center[0]-point[0],center[1]-point[1]);if(d<distance){best={point:center,houseId:p.id,level:directTop(p,[x,z])};distance=d}}
 return best;
}
const zoomBlend=directRevealProgress;
function zoomAt(factor,x,y,redraw=true){
 if(!Number.isFinite(factor)||Math.abs(Math.log(factor))<.002)return;
 const old=view,oldBlend=zoomBlend(old.zoom),inside=adapter.stats().focus;
 if(!zoomRoom&&factor>1&&(!inspectionEnabled||oldBlend<.999)){
  const hit=atlasEnabled&&atlasAmount(old.zoom)>.6?atlas.hit(old,editor.snapshot(),x,y):adapter.pickHouseHit(x,y,editor.snapshot());
  zoomRoom=hit?.cell?{houseId:hit.place.id,point:roomCenter(hit.place,...hit.cell),level:directTop(hit.place,hit.cell)}:roomNear(groundAt(old,x,y));
  if(zoomRoom){const was=inspectionEnabled;inspectionEnabled=true;focusHint=zoomRoom.point;if(inside===zoomRoom.houseId&&focusLevel!==null)zoomRoom.level=focusLevel;else focusLevel=zoomRoom.level;if(!was&&oldBlend>=.999)floorTween={from:old.targetHeight??0,to:zoomRoom.level*2+.8,start:performance.now()}}
 }
 const floorHeight=oldBlend>.15?(old.targetHeight??0):0;
 view=viewCommand(old,{type:'zoom',factor,range:'direct'});
 const nextBlend=zoomBlend(view.zoom);
 // Lower the camera as we leave an interior, holding the same screen
 // anchor instead of leaving a ground camera floating on an upper floor.
 if(factor<1&&oldBlend>0&&nextBlend<oldBlend)view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:(old.targetHeight??0)*nextBlend/oldBlend,zoom:view.zoom,range:'direct'});
 view=preserveScreenAnchor(old,view,canvas.getBoundingClientRect(),x,y,floorHeight);
 // Apply only the increment in focus progress. The old absolute blend
 // was reapplied on every pinch event, fighting the user's pan.
 if(zoomRoom&&factor>1&&nextBlend>oldBlend&&oldBlend<.999){
  const blend=Math.min(1,(nextBlend-oldBlend)/(1-oldBlend));
  view=viewCommand(view,{type:'focus',x:view.target[0]*(1-blend)+zoomRoom.point[0]*blend,z:view.target[1]*(1-blend)+zoomRoom.point[1]*blend,height:(view.targetHeight??0)*(1-blend)+(zoomRoom.level*2+.8)*blend,zoom:view.zoom,range:'direct'});focusHint=zoomRoom.point;
 }else if(factor<1){focusHint=null;if(nextBlend===0){focusLevel=null;zoomRoom=null;inspectionEnabled=false}}
 else if(!zoomRoom)focusHint=null;
 if(redraw)schedule()
}
// The object itself is the control. An exposed face pulls that run of
// rooms; a visible floor rim works too when the exterior wall is faded.
function shapeEdge(hit){
 const p=hit.place,cell=hit.cell;if(!cell)return null;
 const keys=new Set(p.cells.map(c=>c.join(','))),exposed=(axis,sign)=>!keys.has(cell.map((v,i)=>i===axis?v+sign:v).join(','));
 if(hit.face&&[0,2].includes(hit.face.axis)&&[-1,1].includes(hit.face.sign)){const axis=hit.face.axis===0?0:1,sign=hit.face.sign;if(exposed(axis,sign))return {axis,sign,cell}}
 if(!hit.roof&&!['floor','step','base','roof'].includes(hit.part??''))return null;
 const at=directLocal(p,hit.point),r=DIRECT_LIMITS.room/2,options=[];
 for(const axis of [0,1])for(const sign of [-1,1])if(exposed(axis,sign)){const d=Math.abs(at[axis]-(cell[axis]*DIRECT_LIMITS.room+sign*r));if(d<(hit.roof&&axis===0?.78:.48))options.push({axis,sign,cell,d})}
 return options.sort((a,b)=>a.d-b.d)[0]??null;
}
function doorGripHit(hit,e){
 if(!hit||hit.place.kind!=='house')return false;
 if(['door','step','awning','porch-post','entry-lantern','entry-lantern-cap'].includes(hit.part))return true;
 if(hit.roof)return false;
 const d=directDoor(hit.place),facing=d.front[0]*Math.sin(view.yaw)+d.front[1]*Math.cos(view.yaw);if(facing<.08)return false;
 const rect=canvas.getBoundingClientRect(),a=projectWorldPoint(view,rect,[d.step[0],.08,d.step[1]]),b=projectWorldPoint(view,rect,[d.step[0]-d.front[0]*.22,1.35,d.step[1]-d.front[1]*.22]),dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((e.clientX-a[0])*dx+(e.clientY-a[1])*dy)/(dx*dx+dy*dy||1))),radius=Math.max(11,Math.min(22,Math.hypot(dx,dy)*.62));
 return Math.hypot(e.clientX-a[0]-dx*t,e.clientY-a[1]-dy*t)<radius
}
function shapeSample(e){
 const point=world(e);if(!point)return null;
 if(shapeGrip==='roof'){
  const dx=e.clientX-tapStart.x,dy=e.clientY-tapStart.y;if(Math.hypot(dx,dy)<6)return null;
  shapeGrip=Math.abs(dy)>Math.abs(dx)*1.25?'height':shapeRoofEdge?'edge':'move'
 }
 const heightDelta=shapeGrip==='height'?(tapStart.y-e.clientY)*cameraFrame(view,canvas.clientWidth/canvas.clientHeight).verticalSpan/canvas.clientHeight/Math.cos(view.pitch):undefined;
 return {point,heightDelta,clay:shapeGrip==='clay'}
}
function queueShape(sample){if(sample){shapePending=sample;schedule()}}
function flushShape(sample=null){const p=sample??shapePending;shapePending=null;if(p&&gesture==='build'&&brush==='shape'){const start=performance.now();editor.extend(p.point,{heightDelta:p.heightDelta,clay:p.clay});shapeModelMs=performance.now()-start}}
const world=e=>{const p=groundAt(view,e.clientX,e.clientY);return p?[p[0]+dragOffset[0],p[1]+dragOffset[1]]:null};
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;clearShapeHold();adapter.cancelShapeWarmup();
 // A new primary touch means the preceding native gesture has ended,
 // even on a device/browser that missed its final pointer release.
 if(e.pointerType==='touch'&&e.isPrimary&&pointers.size&&!pointers.has(e.pointerId)){if(brush==='shape')flushShape();if(gesture==='build'&&editor.snapshot()!==prior)commitBuild();else editor.cancel();pointers.clear();gesture=null;prior=null;tapStart=null;dragged=false}
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>1){tapStart=null;zoomRoom=null;if(brush==='shape')flushShape();if(gesture==='build'){if(editor.snapshot()!==prior)commitBuild();else editor.cancel()}gesture='navigate';prior=null;pinchApplied=center();pinchDistance=pinchApplied.d;pinchPending=false;schedule();return}
 if(e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)){gesture='navigate';return}
 tapStart={x:e.clientX,y:e.clientY,time:e.timeStamp};dragged=false;
 if(brush==='building'&&inspectionEnabled&&(adapter.stats().interiorFade??0)>.25){gesture='inspect-pan';return}
 settleVisual=null;dragOffset=[0,0];const p=world(e),mapPick=atlasEnabled&&atlasAmount(view.zoom)>.6,hit=mapPick?atlas.hit(view,editor.snapshot(),e.clientX,e.clientY,brush==='erase'):brush==='shape'?adapter.pickShapeHit(e.clientX,e.clientY,editor.snapshot()):brush==='erase'?adapter.pickPlaceHit(e.clientX,e.clientY,editor.snapshot(),true):adapter.pickHouseHit(e.clientX,e.clientY,editor.snapshot());
 if(brush==='shape'){
  if(!hit?.place||hit.place.kind!=='house'){gesture='navigate';shapeSelected=null;schedule();return}
  shapeSelected=hit.place.id;if(inspectionEnabled)focusHint=hit.cell?roomCenter(hit.place,...hit.cell):hit.point;dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
  const isDoor=!mapPick&&doorGripHit(hit,e),edge=isDoor?null:shapeEdge(hit),mode=isDoor?'door':!mapPick&&hit.roof?'roof':edge?'edge':'move';shapeGrip=shapeBaseGrip=mode;shapeCanHold=!mapPick&&!isDoor;shapeWarmPoint=hit.point;shapeRoofEdge=edge;if(isDoor){const door=directDoor(hit.place);dragOffset=[door.step[0]-p[0],door.step[1]-p[1]]}
  if(editor.begin('shape',world(e),{houseId:shapeSelected,shapeMode:mode,shapeIntent:'grow',edge,cell:hit.cell})){prior=editor.snapshot();gesture='build';if(shapeCanHold){shapeHoldTimer=setTimeout(()=>{if(gesture==='build'&&brush==='shape'&&pointers.size===1&&!dragged){shapeGrip='clay';shapePulseStart=performance.now();schedule()}},235)}schedule()}return
 }

 if(p&&mapPick&&hit?.place.kind==='house'&&brush==='path'){const door=directDoor(hit.place);dragOffset=[door.approach[0]-p[0],door.approach[1]-p[1]]}
 if(p&&hit&&brush==='building')dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
 if(p&&editor.begin(brush,hit?.place.kind==='garden'?hit.point:world(e),{houseId:hit?.place.kind==='house'?hit.place.id:null,cell:hit?.cell,face:hit?.face,roof:!!hit?.roof&&(adapter.stats().interiorFade??0)<.35})){prior=editor.snapshot();gesture='build'}
});
function onMove(e){
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});pinchPending=true;schedule();return}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(gesture==='navigate'){zoomRoom=null;pan(e.clientX-old.x,e.clientY-old.y,true);return}
 if(gesture==='inspect-pan'){const dx=e.clientX-old.x,dy=e.clientY-old.y;if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;zoomRoom=null;pan(dragged?dx:e.clientX-tapStart.x,dragged?dy:e.clientY-tapStart.y,true);dragged=true;return}
 if(gesture!=='build')return;
 if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;
 if(!dragged&&brush==='shape'&&shapeCanHold&&tapStart){const held=e.timeStamp-tapStart.time>=235;if(held&&shapeGrip!=='clay'){shapeGrip='clay';shapePulseStart=performance.now()}else if(!held&&shapeGrip==='clay'){shapeGrip=shapeBaseGrip;shapePulseStart=-Infinity}}
 dragged=true;clearShapeHold();adapter.cancelShapeWarmup();
 if(brush==='shape'){queueShape(shapeSample(e));return}
 const started=performance.now(),before=editor.snapshot(),events=e.getCoalescedEvents?.()??[],samples=events.length?events:[e];
 for(const event of samples){const p=world(event);if(p)editor.extend(p)}inputMs=performance.now()-started;
 if(editor.snapshot()!==before){animateNext=true;schedule()}
}
canvas.addEventListener('pointermove',onMove);
function finish(e,cancel=false){
 if(!pointers.has(e.pointerId))return;clearShapeHold();if(pointers.size===2)processPinch();pointers.delete(e.pointerId);pinchApplied=null;pinchDistance=0;pinchPending=false;
 if(gesture==='build'&&!pointers.size){
  if(brush==='shape'){if(cancel){shapePending=null;editor.cancel()}else{if(dragged)flushShape(shapeSample(e));commitBuild(!dragged)}}
  else if(cancel){editor.cancel();animateNext=false}
  else if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5){
   commitBuild(true);
  }else{const before=editor.snapshot(),mapHit=brush==='path'&&atlasEnabled?atlas.hit(view,before,e.clientX,e.clientY):null,p=mapHit?.place.kind==='house'?directDoor(mapHit.place).approach:world(e);if(p)editor.extend(p);if(before!==editor.snapshot())animateNext=true;commitBuild()}
 }
 if(!pointers.size){gesture=null;shapeGrip=null;shapeBaseGrip=null;shapeCanHold=false;shapeWarmPoint=null;shapeRoofEdge=null;prior=null;tapStart=null;dragged=false;dragOffset=[0,0];zoomRoom=null}schedule();
}
canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)});
canvas.addEventListener('wheel',e=>{e.preventDefault();adapter.cancelShapeWarmup();lastWheelAt=performance.now();clearTimeout(wheelTimer);wheelTimer=setTimeout(schedule,140);const point=groundAt(view,e.clientX,e.clientY);if(zoomRoom&&Math.hypot(point[0]-zoomRoom.point[0],point[1]-zoomRoom.point[1])>3)zoomRoom=null;zoomAt(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);if(view.zoom<=DIRECT_REVEAL.start){zoomRoom=null;focusLevel=null;inspectionEnabled=false}},{passive:false});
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
