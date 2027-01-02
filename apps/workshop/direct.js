import {createPathGrowthVisual} from './path-growth-visual.js?v=0.17.39';
import {directPixelRatioCap,denseNearBatches,staticPigmentBatches} from './render-quality.js?v=0.17.39';
import {createDirectProfiler} from './direct-profile.js?v=0.17.39';
import {touchAction} from './touch-action.js?v=0.17.39';
import {emptyDirectPlan,createDirectEditor,directPlacement,directWorld,directLocal,directDoor,directTop,directLevels,jointOpenings,DIRECT_LIMITS,directAssetKey,packDirectSave,unpackDirectSave,createNatureContext,loadPathWishes,loadHerdController} from '../../packages/model/index.js?v=0.17.39';
import {initialView,viewCommand,cameraFrame,fitGrowthPoints,DIRECT_REVEAL,directRevealProgress,screenPlanePoint,projectWorldPoint,orthographicProjector,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.39';
import {createDirectView,createDirectAtlas,atlasAmount} from '../../packages/view3d/index.js?v=0.17.39';
const params=new URLSearchParams(location.search),herdExperiment=params.has('herd')&&params.get('herd')!=='0',musicExperiment=params.has('music')&&params.get('music')!=='0',soundExperiment=musicExperiment||herdExperiment||params.has('sound')&&params.get('sound')!=='0',patientExperiment=location.pathname.endsWith('/nature-town.html')&&params.has('patient')&&params.get('patient')!=='0',residentOrigins=params.has('residents')&&params.get('residents')!=='0',spriteExperiment=residentOrigins||params.has('sprites')&&params.get('sprites')!=='0',pathCurious=patientExperiment||params.has('curious')&&params.get('curious')!=='0',pathPull=pathCurious||params.has('pull')&&params.get('pull')!=='0',ribbonPath=pathPull||params.has('ribbon')&&params.get('ribbon')!=='0',natureMode=location.pathname.endsWith('/nature-town.html'),discovery=natureMode&&(patientExperiment||params.has('discover')&&params.get('discover')!=='0');
let natureContext=null;
const $=id=>document.getElementById(id),canvas=$('town'),exampleName=params.get('example'),gardenShowcase=exampleName==='garden-walk',fairShowcase=exampleName==='village-fair',storybookShowcase=natureMode&&exampleName==='storybook-cottages',natureShowcase=natureMode&&['nature-walk','nature-race','storybook-cottages'].includes(exampleName),raceShowcase=natureMode&&exampleName==='nature-race',showcase=natureShowcase||exampleName==='little-town'||gardenShowcase||fairShowcase,diagnostic=params.has('direct-test'),profileMode=params.has('profile'),freeString=params.has('string'),clayMesh=natureMode||params.has('clay'),baseStorage=natureMode?(natureShowcase?(storybookShowcase?'sadies-direct-storybook-cottages-v3':raceShowcase?'sadies-direct-nature-race-v3':'sadies-direct-nature-showcase-v3'):'sadies-direct-nature-v3'):diagnostic?'sadies-direct-test-v3':gardenShowcase?'sadies-direct-garden-walk-v3':fairShowcase?'sadies-direct-village-fair-v3':showcase?'sadies-direct-showcase-v3':clayMesh?'sadies-direct-cage-v3':'sadies-direct-town-v3',storage=(discovery?baseStorage.replace(/-v3$/,'-discover-v3'):baseStorage).replace(/-v3$/,patientExperiment?'-patient-v3':pathCurious?'-curious-v4':pathPull?'-pull-v3':ribbonPath?'-ribbon-v3':'-v3'),legacyCuriousStorage=storage.replace(/-curious-v4$/,'-curious-v3'),oldStorage=storage.replace(/v[34]$/,'v2'),olderStorage=storage.replace(/v[34]$/,'v1'),history=[],pointers=new Map();
if(discovery&&natureMode){const button=document.querySelector('[data-brush="garden"]');button.querySelector('small').textContent='Decorate';button.setAttribute('aria-label','Decorate brush')}
// The game canvas occupies a stable viewport. A resize/fullscreen/scroll
// invalidates its measurement, not the text and attributes on each frame.
let viewportRect=null;
function viewport(){return viewportRect??(viewportRect=canvas.getBoundingClientRect())}
function refreshViewport(){viewportRect=null;schedule()}
const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value};
const setAttribute=(node,name,value)=>{if(node.getAttribute(name)!==value)node.setAttribute(name,value)};
const updateDataset=(node,values)=>{for(const [k,v] of Object.entries(values)){const next=String(v);if(node.dataset[k]!==next)node.dataset[k]=next}};

// Normal play uses the verified new art. Diagnostic fixtures can opt in
// explicitly, and explicit =0 preserves an old-art comparison/fallback.
const artDefault=!diagnostic&&!params.has('nature-test'),artFlag=(key,fallback=artDefault)=>params.has(key)?params.get(key)!=='0':fallback;
const storybookArt=artFlag('storybook',artDefault||storybookShowcase),storybookInteriors=artFlag('storybook-interiors'),storybookNature=artFlag('storybook-nature');
// Keep the visible version badge compact; diagnostics retain the active modes.
const releaseBadge=$('app-version'),townTitle=showcase?(natureShowcase?(storybookShowcase?'Fondant Town':raceShowcase?'Discovery Circuit':'Garden Walk'):fairShowcase?'Village Fair':'Build & play'):natureMode?'Nature & Paths':'Little Town';
const releaseModes=[residentOrigins&&'Door residents',discovery&&'Context discoveries',spriteExperiment&&'Living town sprites',natureMode&&'Discovery experiment',freeString&&'String lab',clayMesh&&'Mesh',params.has('tiles')&&'Tiles',(params.has('realShadow')||clayMesh&&!matchMedia('(pointer:coarse)').matches&&!params.has('proxyShadow'))&&'Real shadow',params.has('gpu')&&'GPU lab',storybookArt&&'Fondant',storybookInteriors&&'Interiors',storybookNature&&'Nature art',pathPull?'Pull a path':ribbonPath&&'Ribbon paths'].filter(Boolean);
releaseBadge.dataset.profileVersion=[releaseBadge.textContent,...releaseModes].join(' · ');
releaseBadge.title=[townTitle,releaseBadge.dataset.profileVersion].join(' · ');
const initial=()=>viewCommand(initialView(),{type:'zoom',factor:innerWidth>innerHeight?.92:1.35,range:'direct'});
let spriteCaptureResolve=null;if(diagnostic&&spriteExperiment)window.spriteLabCapture=()=>new Promise(resolve=>{spriteCaptureResolve=resolve;schedule()});
let shapePerf=null,shapeTrace=null,shapeModelMs=0,inputMs=0,commitMs=0,countedPlaces=null,countedHouses=[],countedRooms=0,countedShapeId=null,countedShapeEpoch=null,shapeGestureSeq=0,countedShapeIndex=-1,countedHouseIndex=-1,frameId=0,editor,view=initial(),queued=false,noteTimer,gesture=null,prior=null,tapStart=null,dragged=false,focusHint=null,zoomRoom=null,lastZoomPoint=null,focusLevel=null,focusLevelOwner=null,manualFloor=false,floorTween=null,brush='building',animateNext=false,dragOffset=[0,0],shapeSelected=null,shapeGrip=null,shapeBaseGrip=null,shapeIntentSource=null,interiorIdleTimer=null,shapeCanHold=false,shapeHoldArmed=false,shapeWarmPoint=null,shapeWarmLocal=null,shapeRoofEdge=null,shapePending=null,shapeHoldTimer=null,shapePulseStart=-Infinity,inspectionEnabled=false,settleVisual=null,pinchPending=false,pinchApplied=null,pinchDistance=0,pinchPick=null,lastWheelAt=-Infinity,wheelTimer=null,lastShapeRelease=-Infinity;
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let pullEnds=[],pullEndCache=null;const pullDots=pathPull?['anchor','tip'].map((kind)=>{const d=document.createElement('div');d.className='path-pull-dot '+kind;d.hidden=true;d.setAttribute('aria-hidden','true');document.querySelector('main').append(d);return d}):[];
// The warm dotted ribbon is the player's suggestion, not committed road
// geometry. It stays in world coordinates and is reprojected on navigation.
const pathGuide=pathCurious?document.createElementNS('http://www.w3.org/2000/svg','svg'):null;
let guideLine=null,guideRim=null,guideSignature=null;
if(pathGuide){pathGuide.classList.add('path-intent-guide');pathGuide.setAttribute('aria-hidden','true');pathGuide.style.display='none';for(const kind of ['rim','line']){const line=document.createElementNS(pathGuide.namespaceURI,'polyline');line.classList.add(kind);pathGuide.append(line);if(kind==='rim')guideRim=line;else guideLine=line}document.querySelector('main').insertBefore(pathGuide,$('town-controls'))}
function authoredGuide(pull){return pull?.anchor?[...((pull.guide?.length?pull.guide:[pull.anchor]).map(p=>[...p])),[...pull.tip]]:null}
function paintPathGuide(pull){
 if(!pathGuide)return;const hasTrail=pull&&(pull.guide?.length>1||Math.hypot(pull.tip[0]-pull.anchor[0],pull.tip[1]-pull.anchor[1])>.08);const points=(hasTrail?authoredGuide(pull):null)??pathGrowth.guide();
 if(!points||points.length<2){pathGuide.style.display='none';guideSignature=null;return}
 pathGuide.style.display='';const signature=points.map(p=>p.join(',')).join('|');
 if(guideSignature?.view===view&&guideSignature?.viewport===viewport()&&guideSignature?.points===signature)return;
 const rect=viewport(),project=orthographicProjector(view,rect),coords=points.map(p=>{const at=project([p[0],.12,p[1]]);return (at[0]-rect.left).toFixed(1)+','+(at[1]-rect.top).toFixed(1)}).join(' ');
 pathGuide.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);guideRim.setAttribute('points',coords);guideLine.setAttribute('points',coords);guideSignature={view,viewport:rect,points:signature}
}
const hints={building:'Tap ground or roof to build',path:pathCurious?'Guide a path · Release to grow':pathPull?'Pull a path from anywhere':ribbonPath?'Drag a ribbon · Round bends and join paths':'Draw connected paths wherever you like',garden:discovery?'Decorate · watch the town respond':natureMode?'Paint Nature · watch it respond to the town':'Paint trees and garden details directly',erase:'Tap or brush away pieces, paths and plants',shape:'Pull to grow · Hold to bend'};
function notice(message){$('growth-note').textContent=message;$('growth-note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('growth-note').hidden=true,2800)}
let migrated=false,restoredDiscovery=null;try{const latest=localStorage.getItem(storage),saved=latest??(pathCurious&&!patientExperiment?localStorage.getItem(legacyCuriousStorage):null)??localStorage.getItem(oldStorage)??localStorage.getItem(olderStorage)??(clayMesh&&!natureMode&&!diagnostic&&!showcase&&!ribbonPath?localStorage.getItem('sadies-direct-town-v3'):null);migrated=!latest&&!!saved;const example=showcase&&!saved?await(await fetch('../../content/examples/'+(natureShowcase?(storybookShowcase?'storybook-cottages-v1.json':raceShowcase?'nature-race-v1.json':'nature-walk-v1.json'):gardenShowcase?'garden-walk-v1.json':fairShowcase?'village-fair-v1.json':'direct-town-v1.json')+'?v=0.18-nature1')).json():null;const parsed=saved?JSON.parse(saved):null;if(discovery&&parsed){restoredDiscovery=Array.isArray(parsed)?parsed[6]??null:parsed.discovery??null;if(!restoredDiscovery&&diagnostic)try{restoredDiscovery=JSON.parse(localStorage.getItem(storage+'-discovery')??'null')}catch{}}editor=createDirectEditor(saved?unpackDirectSave(parsed):example??emptyDirectPlan(seed()),{measure:profileMode?()=>performance.now():null,freeString,clayMesh,natureMode,ribbonPath,pathPull,pathCurious})}catch{editor=createDirectEditor(emptyDirectPlan(seed()),{measure:profileMode?()=>performance.now():null,freeString,clayMesh,natureMode,ribbonPath,pathPull,pathCurious});notice('This town could not be opened.')}
const discoveryHistory=new WeakMap();
let discoverySaveTimer=0,lastDiscoveryRevision=-1,lastDiscovery=null,lastInteriorFade=0;
function resetDiscovery(restore=null){natureContext=natureMode?createNatureContext({discovery,restore}):null;clearTimeout(discoverySaveTimer);discoverySaveTimer=0;lastDiscoveryRevision=-1;lastDiscovery=null}
resetDiscovery(restoredDiscovery);
const wishFactory=patientExperiment?await loadPathWishes():null;
const speedParam=Number(params.get('path-speed')),pathGrowthSpeed=Number.isFinite(speedParam)&&speedParam>0?Math.max(4,Math.min(12,speedParam)):8,pathGrowth=createPathGrowthVisual({speed:pathGrowthSpeed});
let patientWishes=null,patientLedger=[],patientEvent=null,patientInitial=patientExperiment,patientDisabled=false;
const patientKey=seed=>storage+'-wishes-'+seed;
function resetPatient(){
 if(!wishFactory)return;const p=editor.snapshot();let sidecar=null;try{sidecar=JSON.parse(localStorage.getItem(patientKey(p.seed))??'null')}catch{}
 patientWishes=wishFactory({seed:p.seed,restore:sidecar?.wishes});
 patientLedger=sidecar?.wishes?.seed===p.seed&&Array.isArray(sidecar.ledger)?sidecar.ledger.filter(e=>typeof e?.lineage==='string'&&Array.isArray(e.ids)&&e.ids.length<=16&&e.ids.every(id=>typeof id==='string')).slice(0,64):[];
 patientEvent=null;patientInitial=true;pathGrowth.clear();patientDisabled=false;
}
function savePatient(){if(!patientWishes||patientDisabled)return false;try{const wishes=patientWishes.save();localStorage.setItem(patientKey(wishes.seed),JSON.stringify({wishes,ledger:patientLedger}));return true}catch{patientDisabled=true;return false}}
function vetoMissingPatientRoads(plan){
 if(!patientWishes||!patientLedger.length)return;const ids=new Set(plan.roads.map(r=>r.id));
 for(const e of patientLedger)if(e.ids.some(id=>!ids.has(id)))patientWishes.veto(e.lineage)
}
function patientObserve(plan,animateCount){
 if(!patientWishes||patientDisabled||gesture||pointers.size||recipesHidden())return;
 if(patientInitial){patientInitial=false;const autonomous=new Set(patientLedger.flatMap(e=>e.ids));for(const wish of natureContext.patientCandidates(null,plan))if(!wish.roadIds.some(id=>autonomous.has(id)))patientWishes.observe(wish);if(!savePatient())return}
 if(!patientEvent||patientEvent.kind!=='path'&&(animateCount||pathGrowth.active()))return;
 const event=patientEvent;patientEvent=null;if(event.after!==plan)return;
 vetoMissingPatientRoads(plan);
 if(event.kind==='erase'){savePatient();return}
 const autonomous=new Set(patientLedger.flatMap(e=>e.ids));
 for(const wish of natureContext.patientCandidates(event.before,plan,event.kind)){
  if(wish.roadIds.some(id=>autonomous.has(id)))continue;
  const observed=patientWishes.observe(wish,wish.event);if(observed.status!=='evaluate')continue;
  const proposal=editor.proposePatient(wish,plan),candidate=proposal&&natureContext.patientEvaluate(wish,proposal),chosen=patientWishes.choose(observed.request.token,candidate?[candidate]:[]);
  if(!chosen)continue;
  if(!savePatient()||!patientWishes.canCommit(chosen.token,wish)){patientWishes.cancel(chosen.token);continue}
  const result=editor.commitPatient(proposal,plan);if(!result){patientWishes.cancel(chosen.token);continue}
  if(!patientWishes.commit(chosen.token,wish))throw Error('Patient growth decision lost its revision.');
  const ids=result.plan.roads.slice(plan.roads.length).map(r=>r.id);
  patientLedger.push({lineage:wish.lineage,ids});pathGrowth.enqueue(plan,result.plan,{branch:true,now:performance.now()});
  savePatient();townAudio?.emit({type:'world.autonomous',source:wish.lineage,position:proposal.center});push(plan);persist();animateNext=true;schedule();break
 }
 savePatient()
}
if(patientExperiment)resetPatient();
const soundToggle=soundExperiment?document.createElement('button'):null;
if(soundToggle){soundToggle.id='town-sound-toggle';soundToggle.type='button';soundToggle.className='town-sound-toggle';soundToggle.textContent='🔊';soundToggle.setAttribute('aria-label','Mute town sounds');document.querySelector('main').append(soundToggle)}
const townAudio=soundExperiment?(await import('../../packages/audio/index.js?v=0.17.39')).createTownAudio({musicEnabled:musicExperiment,musicSeed:diagnostic&&params.has('music-seed')?Number(params.get('music-seed')):Date.now(),uiFeedback:false,onState:s=>{if(soundToggle){soundToggle.textContent=s.muted?'🔇':'🔊';soundToggle.setAttribute('aria-label',s.muted?'Enable town sounds':'Mute town sounds');soundToggle.setAttribute('aria-pressed',String(s.muted))}}}):null;
if(townAudio){try{townAudio.setMuted(localStorage.getItem('sadies-sound-muted')==='1')}catch{}
 document.addEventListener('pointerdown',e=>{if(e.isTrusted)void townAudio.unlock()},{capture:true,passive:true});
 soundToggle.addEventListener('click',()=>{const muted=!townAudio.stats().muted;townAudio.setMuted(muted);if(!muted)void townAudio.unlock();try{localStorage.setItem('sadies-sound-muted',muted?'1':'0')}catch{}});
 document.addEventListener('visibilitychange',()=>townAudio.setVisible(!document.hidden));
 townAudio.setVisible(!document.hidden);
}
const herdFactory=herdExperiment?await loadHerdController():null;
let herdController=null,herdEvent=null,herdPose=null,herdSound=null,lastHerdPlan=null,herdSeed=null,herdRoadArray=null,herdRoadMap=null;
function resetHerd(plan){
 if(!herdFactory)return;let restore=null;herdSeed=plan.seed;try{restore=JSON.parse(localStorage.getItem(storage+'-herd-'+herdSeed)??'null')}catch{}
 herdController=herdFactory({restore});herdController.setTown(plan);herdEvent=null;herdPose=null;lastHerdPlan=null;
 if(herdSound){townAudio?.scene({type:'actor.herd',source:herdSound.id,active:false});herdSound=null}
}
if(herdFactory)resetHerd(editor.snapshot());
const saveHerd=()=>{if(herdController)try{localStorage.setItem(storage+'-herd-'+herdSeed,JSON.stringify(herdController.save()))}catch{}};
function committedCue(before,next,brush,pull){
 if(!before||before===next)return;
 const r=next.roads.slice(before.roads.length).findLast(r=>!r.autoFor),place=next.places.length>before.places.length?next.places.at(-1):brush==='shape'?next.places.find(p=>p.id===shapeSelected):null;
 const pos=r?.b??place?.anchor??view.target;
 const type=brush==='path'?(pull?.snappedStart?'path.join':'path.grow'):brush==='garden'?'nature.decorate':brush==='erase'?'build.erase':brush==='shape'?'build.grow':'build.house';
 townAudio?.emit({type,source:place?.id??r?.id??brush,position:pos,count:Math.max(1,next.roads.length-before.roads.length,next.places.length-before.places.length)});
 if(herdController&&brush!=='erase'&&brush!=='shape')herdEvent={after:next,origin:'player',kind:brush,point:[...pos],fingerprint:[brush,place?.id??r?.id??'',next.nextRoad,next.nextPlace,...pos.map(n=>Math.round(n*10))].join(':'),meaningful:true};
}
let audioActivities=null,audioRaceScenes=new Map(),audioView=null,audioCell=null;
function syncAudio(plan){
 if(!townAudio)return;
 if(audioView!==view){audioView=view;townAudio.setListener(view.target,[Math.cos(view.yaw),-Math.sin(view.yaw)])}
 const cell=view.target.map(n=>Math.floor(n/4)).join(':'),changed=audioActivities!==plan.activities;if(!changed&&audioCell===cell)return;const previousIds=new Set((audioActivities??[]).map(a=>a.id));audioActivities=plan.activities;audioCell=cell;
 // Audibility candidates are local and recomputed on a coarse camera
 // cell or committed activity change, never on every animation frame.
 const distance=a=>Math.hypot(a.center[0]-view.target[0],a.center[1]-view.target[1]);
 const next=new Map((plan.activities??[]).filter(a=>a.type==='race'&&distance(a)<48).sort((a,b)=>distance(a)-distance(b)||a.id.localeCompare(b.id)).slice(0,20).map(a=>[a.id,a]));
 for(const [id] of audioRaceScenes)if(!next.has(id))townAudio.scene({type:'race.loop',source:id,active:false});
 for(const [id,a] of next)if(audioRaceScenes.get(id)!==a){townAudio.scene({type:'race.loop',source:id,active:true,position:a.center,count:4});if(changed&&!previousIds.has(id))townAudio.emit({type:'world.transform',source:id,position:a.center})}
 audioRaceScenes=next;
}
function updateHerd(plan,rawPlan,now){
 if(!herdController)return null;if(herdSeed!==rawPlan.seed)resetHerd(rawPlan);
 if(!gesture&&!pointers.size&&!pathGrowth.active()&&lastHerdPlan!==plan){herdController.setTown(plan);lastHerdPlan=plan}
 if(herdEvent&&!gesture&&!pointers.size&&!pathGrowth.active()&&!document.hidden){const e=herdEvent;herdEvent=null;if(e.after===rawPlan){herdController.observe(plan,e);saveHerd()}}
 let supported=true;
 if(herdController.snapshot()&&gesture==='build'&&brush==='erase'){
  if(herdRoadArray!==plan.roads){herdRoadArray=plan.roads;herdRoadMap=new Map(plan.roads.map(r=>[r.id,r]))}
  supported=herdController.supports(id=>herdRoadMap.get(id))
 }
 const pose=herdController.tick(now,!document.hidden&&supported);
 if(pose){const prior=herdSound;if(!prior||prior.id!==pose.id||Math.hypot(pose.x-prior.x,pose.z-prior.z)>.65||Math.abs(pose.alpha-prior.alpha)>.18){townAudio?.scene({type:'actor.herd',source:pose.id,active:true,position:[pose.x,pose.z],count:pose.count,strength:pose.alpha});herdSound=pose}}
 else if(herdSound){townAudio?.scene({type:'actor.herd',source:herdSound.id,active:false});herdSound=null;saveHerd()}
 return pose
}
const atlasEnabled=!(diagnostic&&params.has('no-atlas')),atlas=createDirectAtlas($('town-atlas'),{panCache:params.get('atlas-pan-cache')==='1'||params.get('far-cache')==='1'});
const adapter=createDirectView(canvas,{viewport,spriteExperiment,residentOrigins,herdExperiment,spriteCacheEnabled:params.get('sprite-cache')!=='0',diagnostic,profiling:profileMode,gpuBackbone:params.has('gpu')||clayMesh,clayMesh,depthTiles:params.has('tiles'),bootstrapTiles:params.has('bootstrap'),natureMode,ribbonPaths:ribbonPath,storybook:storybookArt,storybookInteriors,storybookNature,realShadow:params.has('realShadow')||clayMesh&&!matchMedia('(pointer:coarse)').matches&&!params.has('proxyShadow'),lazyTemplates:clayMesh&&!params.has('eager'),invalidate:schedule,cacheOverview:!(diagnostic&&params.has('no-overview')),coarseLive:!(diagnostic&&params.has('fine-batches')),tintBatches:staticPigmentBatches(natureMode&&matchMedia('(pointer:coarse)').matches,params.has('tint-batches')?params.get('tint-batches'):null),adaptiveOverview:params.get('wide-cache')==='1'||params.get('far-cache')==='1',adaptiveNearBroad:denseNearBatches(natureMode&&matchMedia('(pointer:coarse)').matches,params.has('dense-batches')?params.get('dense-batches'):null),pixelRatioCap:directPixelRatioCap(matchMedia('(pointer:coarse)').matches,params.get('pixels')),shadowMapSize:matchMedia('(pointer:coarse)').matches?512:1024,animations:!matchMedia('(prefers-reduced-motion: reduce)').matches});
canvas.dataset.pixelRatioCap=String(directPixelRatioCap(matchMedia('(pointer:coarse)').matches,params.get('pixels')));
const profiler=profileMode?createDirectProfiler(adapter.gpuProfile,{exportTown:()=>editor.snapshot(),memory:adapter.memoryStats}):null;
let recipeTimer=0,ambientTimer=0,previewComposed=null;
function composePathPreview(base,tail){
 if(previewComposed?.base===base&&previewComposed.tail===tail)return previewComposed.plan;
 const plan={...base,roads:[...base.roads,...tail]};previewComposed={base,tail,plan};return plan
}
function recipesHidden(){return document.hidden||directRevealProgress(view.zoom)>0&&(lastInteriorFade>.03||inspectionEnabled&&!!floorTween)}
function recipesPaused(){return recipesHidden()||!!pathGrowth.active()}
function queueDiscoverySave(context){
 if(!discovery||gesture||pointers.size||context?.pending||natureContext.revision()===lastDiscoveryRevision||discoverySaveTimer)return;
 discoverySaveTimer=setTimeout(()=>{discoverySaveTimer=0;if(!gesture&&!pointers.size&&natureContext.revision()!==lastDiscoveryRevision)persist()},250)
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;draw()})}}
function draw(){
 if(!adapter.artReady()){canvas.dataset.artReady='false';setText($('hint'),'Getting the town ready…');return}
 if(canvas.dataset.artReady!=='true'){canvas.dataset.artReady='true';setText($('hint'),hints[brush])}
 const profileStart=profiler?.recording()?performance.now():null;
 profiler?.phase(gesture==='build'&&brush==='shape'?'shape':gesture==='build'?'draw':gesture==='navigate'||pointers.size>1?'navigate':'idle');
 processPinch();flushShape();const profileInput=profileStart===null?0:performance.now()-profileStart;
 const started=diagnostic?performance.now():0,p=editor.snapshot(),committed=pathPull?editor.committedSnapshot():p;
 const paused=recipesPaused(),context=natureContext?.project(committed,performance.now(),{paused,shapeId:brush==='shape'&&gesture==='build'?shapeSelected:null,append:gesture==='build'?(brush==='garden'?'nature':brush==='path'&&!pathPull?'road':null):null});let renderPlan=committed!==p?composePathPreview(context?.plan??committed,p.roads.slice(committed.roads.length)):(previewComposed=null,context?.plan??p);
 const growth=pathGrowth.project(renderPlan,p,performance.now(),context?.recipeRecords??null);renderPlan=growth.plan;const growingRoadIds=growth.ids,growthFrame=diagnostic&&params.has('no-growth-local')?null:growth.frame;if(pathGrowth.active())schedule();if(growth.finished){animateNext=true;schedule()}queueDiscoverySave(context);
 syncAudio(renderPlan);herdPose=updateHerd(renderPlan,p,performance.now());
 if(context?.pending&&!paused&&!recipeTimer)recipeTimer=setTimeout(()=>{recipeTimer=0;schedule()},Math.max(16,context.nextDelay??115));else if((paused||!context?.pending)&&recipeTimer){clearTimeout(recipeTimer);recipeTimer=0}if(context?.recipeRecords?.length)animateNext=true;
 if(floorTween){const t=Math.min(1,(performance.now()-floorTween.start)/250),a=t*t*(3-2*t);const old=view;view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:floorTween.from+(floorTween.to-floorTween.from)*a,zoom:view.zoom,range:'direct'});if(floorTween.anchor)view=preserveScreenAnchor(old,view,viewport(),floorTween.anchor.x,floorTween.anchor.y,floorTween.anchor.height);if(t===1)floorTween=null;else schedule()}
 // A hold is a brief display-only, ground-pinned squish even on a linked
 // house. Begin its clock after the first visible draw, not before a cold
 // exterior upload that might consume the entire feedback window.
 const pulsePending=Number.isNaN(shapePulseStart),pulseT=pulsePending?.10:(performance.now()-shapePulseStart)/360,pulseActive=gesture==='build'&&shapeGrip==='clay'&&pulseT>=0&&pulseT<1&&!matchMedia('(prefers-reduced-motion: reduce)').matches,shapePulse=pulseActive?-.10*Math.sin(2*Math.PI*pulseT)*(1-pulseT):0;if(pulseActive)schedule();
 let visual=editor.visualPreview();if(!visual&&settleVisual){const t=Math.min(1,(performance.now()-settleVisual.started)/230),residual=Math.round(settleVisual.residual*(1-t)**3*20)/20;if(t>=1||!residual)settleVisual=null;else{visual={...settleVisual,residual};schedule()}}
 const map=atlasEnabled?atlas.draw(view,renderPlan,shapeSelected):{opacity:0,full:false,visibleHouses:0,ms:0};$('atlas-tag').hidden=map.opacity<.6;
 const renderStart=profileStart===null?0:performance.now();profiler?.beginGpu();
 try{adapter.draw(view,renderPlan,{ambientPaused:gesture==='build'||pathGrowth.active(),recipeRecords:committed!==p||growingRoadIds?null:context?.recipeRecords??null,growingRoadIds,growthFrame,herdPose,skipRender:map.full,animateEdits:animateNext,allowOverview:gesture!=='build',allowCapture:!pointers.size&&performance.now()-lastWheelAt>120,focusHint,focusLevel,focusLevelOwner,focusScreen:lastZoomPoint?.screen??null,allowInterior:inspectionEnabled,focusOwner:brush==='shape'&&gesture==='build'?shapeSelected:floorTween?.owner??(manualFloor?focusLevelOwner:null),shapeOwner:brush==='shape'&&gesture==='build'?shapeSelected:null,shapeEpoch:brush==='shape'&&gesture==='build'?shapeGestureSeq:null,shapePulse,shapeMotion:shapeGrip,visual})}finally{profiler?.endGpu()}if(pulsePending)shapePulseStart=pulseActive?performance.now()-36:-Infinity;const profileRender=profileStart===null?0:performance.now()-renderStart;animateNext=false;if(spriteCaptureResolve){spriteCaptureResolve(canvas.toDataURL('image/png'));spriteCaptureResolve=null}
 if(brush==='shape'&&gesture==='build'&&shapeGrip==='edge'&&dragged)adapter.warmNextShape(editor.nextShapePreview());else adapter.cancelNextShapeWarmup();
 if(brush==='shape'&&(!pointers.size&&performance.now()-lastWheelAt>120&&performance.now()-lastShapeRelease>650||gesture==='build'&&!dragged&&shapeGrip!=='door'))adapter.warmShape(view,shapeSelected,pointers.size?shapeWarmPoint:null);else adapter.cancelShapeWarmup();
 const s=adapter.stats(),wasInterior=lastInteriorFade>.03;lastInteriorFade=s.interiorFade??0;if(wasInterior!==(lastInteriorFade>.03)&&context?.pending)schedule();
 if(diagnostic&&pathCurious){const g=pathGrowth.status();updateDataset(canvas,{pathRevealLength:0,pathRevealTotal:0,pathVisibleRoads:0,pathGuidePoints:editor.pathPullPreview()?.guide?.length??0,pathRouteProbes:editor.pathPullPreview()?.routeProbes??0,committedPathGrowth:g.shown,committedPathTotal:g.total,committedPathVisibleRoads:g.visibleRoads,committedPathVisiblePlaces:renderPlan.places.length,committedPathJobs:g.jobs,committedPathPrimary:g.primary,committedPathBranches:g.branches,committedPathVisibleBranches:g.visibleBranches})}
 if(patientExperiment){patientObserve(p,s.animations);if(diagnostic)updateDataset(canvas,{patientWishes:patientWishes.stats().wishes,patientFulfilled:patientWishes.stats().fulfilled,patientVetoed:patientWishes.stats().vetoed})}
 // Decorative activity does not demand a full display refresh at 120 Hz.
 // Input and existing building animations still request their normal rAF.
 if((herdPose||s.ambientActive||s.spriteActive&&!(diagnostic&&window.spriteLabPause))&&!ambientTimer)ambientTimer=setTimeout(()=>{ambientTimer=0;if(herdPose||!(diagnostic&&window.spriteLabPause&&!s.ambientActive))schedule()},s.ambientActive?16:33);else if(!(herdPose||s.ambientActive||s.spriteActive&&!(diagnostic&&window.spriteLabPause))&&ambientTimer){clearTimeout(ambientTimer);ambientTimer=0}
 const g=editor.statistics(),countOwner=brush==='shape'&&gesture==='build'?shapeSelected:null;
 const continued=!!countOwner&&countOwner===countedShapeId&&countedShapeEpoch===shapeGestureSeq,localCount=continued&&countedPlaces?.length===p.places.length&&countedShapeIndex>=0&&countedHouseIndex>=0&&countedPlaces[countedShapeIndex]?.id===countOwner&&p.places[countedShapeIndex]?.id===countOwner;
 if(countedPlaces!==p.places){
  if(localCount){const old=countedPlaces[countedShapeIndex],h=p.places[countedShapeIndex];countedRooms+=h.cells.length+(h.upper?.length??0)-old.cells.length-(old.upper?.length??0);countedHouses[countedHouseIndex]=h}
  else{countedHouses=p.places.filter(v=>v.kind==='house');countedRooms=countedHouses.reduce((n,h)=>n+h.cells.length+(h.upper?.length??0),0)}
  countedPlaces=p.places;
 }
 if(!continued){countedShapeId=countOwner;countedShapeEpoch=countOwner?shapeGestureSeq:null;countedShapeIndex=countOwner?p.places.findIndex(v=>v.id===countOwner):-1;countedHouseIndex=countOwner?countedHouses.findIndex(v=>v.id===countOwner):-1}
 const houses=countedHouses,rooms=countedRooms;
 updateDataset(canvas,{...(spriteExperiment?{spriteReady:s.spriteReady??false,residentOrigins:s.residentOrigins??0,residentGraphRoads:s.residentGraphRoads??0,residentIndexedRoads:s.residentIndexedRoads??0,residentSelectionBuilds:s.residentSelectionBuilds??0,residentDoorScans:s.residentDoorScans??0,residentDoorComputes:s.residentDoorComputes??0,residentRebinds:s.residentRebinds??0,residentAtHome:s.residentAtHome??0,spriteActive:s.spriteActive??false,spriteVisible:s.spriteVisible??0,spriteCats:s.spriteCats??0,spritePeople:s.spritePeople??0,spriteFrames:s.spriteFrames??0,spriteDraws:s.spriteDraws??0,actorCacheActive:s.actorCacheActive??false,actorCacheHit:s.actorCacheHit??false,actorCacheHits:s.actorCacheHits??0,actorCacheCaptures:s.actorCacheCaptures??0,actorCacheBytes:s.actorCacheBytes??0,walkers:s.walkers??0,walkNetworkBuilds:s.walkNetworkBuilds??0,...(diagnostic?{spritePositions:JSON.stringify(s.spritePositions??[]),spriteResidentIds:JSON.stringify(s.spriteResidentIds??[]),spriteFrameIds:JSON.stringify(s.spriteFrameIds??[])}:{})}:{}),inspect:s.focus??'',interiorReady:String(s.interiorReady),interiorZones:s.interiorZones,interiorBusy:String(s.interiorBusy),interiorProgress:s.interiorProgress,interiorPieces:s.interiorPieces,...(storybookNature?{natureMasterAssets:s.natureMasterAssets,natureMasterOwners:s.natureMasterOwners,natureMasterSourceBytes:s.natureMasterSourceBytes,natureMasterCoverBytes:s.natureMasterCoverBytes,natureMasterStreamedBytes:s.natureMasterStreamedBytes,natureMasterPending:s.natureMasterPending,natureMasterFailures:s.natureMasterFailures,natureMasterLevels:JSON.stringify(s.natureMasterLevels)}:{}),...(storybookInteriors?{storybookObjects:s.storybookObjects,storybookReplacedParts:s.storybookReplacedParts,storybookEligible:s.storybookEligible,storybookPending:s.storybookPending,storybookFailures:s.storybookFailures,storybookSourceBytes:s.storybookSourceBytes,storybookStreamedBytes:s.storybookStreamedBytes}:{}),interiorBuildMs:s.lastInteriorBuildMs,interiorWorker:String(s.lastInteriorWorker),interiorFade:s.interiorFade??0,interiorLevel:s.interiorLevel??0,brush,roads:p.roads.length,places:p.places.length,houses:houses.length,rooms,instances:s.instances,drawCalls:s.drawCalls,lodActive:String(s.lodActive),animations:s.animations,settled:s.settled,chunks:s.chunks,changedOwners:s.changedOwners,rebuiltChunks:s.rebuiltChunks,queries:g.queries});
 if(diagnostic){const elapsed=performance.now()-started;if(shapePerf&&gesture==='build'&&brush==='shape'&&['clay','edge','height'].includes(shapeGrip)&&p!==shapePerf.last){shapePerf.last=p;if(p!==prior){const reconcile=s.profile.reconcile??0;if(shapePerf.first===null){shapePerf.first=elapsed;shapePerf.firstReconcile=reconcile}shapePerf.peak=Math.max(shapePerf.peak,elapsed);shapePerf.peakReconcile=Math.max(shapePerf.peakReconcile,reconcile);if(rooms!==shapePerf.lastRooms){shapePerf.topologyPeak=Math.max(shapePerf.topologyPeak??0,elapsed);shapePerf.topologyReconcile=Math.max(shapePerf.topologyReconcile??0,reconcile);shapePerf.lastRooms=rooms}shapePerf.changed++}}updateDataset(canvas,{shapeFirstActual:shapePerf?.first??0,shapePeakActual:shapePerf?.peak??0,shapeFirstReconcile:shapePerf?.firstReconcile??0,shapePeakReconcile:shapePerf?.peakReconcile??0,shapeActualFrames:shapePerf?.changed??0,shapeTopologyPeak:shapePerf?.topologyPeak??0,shapeTopologyReconcile:shapePerf?.topologyReconcile??0,shapeSelected:shapeSelected??'',warmPrepared:s.warmPrepared,warmTotal:s.warmTotal,visibleRoofPieces:s.visibleRoofPieces,solidTransparent:s.solidTransparent,cachedInterior:String(s.cachedInterior),lensOwners:s.lensOwners,lensLevels:JSON.stringify(s.lensLevels),interiorRequests:s.interiorRequests,backgroundInterior:String(s.backgroundInterior),retiredInteriors:s.retiredInteriors,liveShadow:String(s.liveShadow),privateSettled:String(s.privateSettled),residentFine:s.residentFine,residentBroad:s.residentBroad,view:JSON.stringify(view),drawMs:elapsed.toFixed(3),triangles:s.triangles,cachedOverview:String(s.cachedOverview),overviewBakes:s.overviewBakes,shadowUpdates:s.shadowUpdates,lastBakeCalls:s.lastBakeCalls,lastBakeMs:s.lastBakeMs,coarseBuildMs:s.lastCoarseBuildMs,captureBuildMs:s.lastCaptureBuildMs,captureGroups:s.captureGroups,captureBucket:s.captureBucket,coarseChunks:s.coarseChunks,coarseActive:String(s.coarseActive),geometryCache:s.dynamicGeometries,templates:s.templates,elastic:visual?.residual??0,shapeGrip:shapeGrip??"",shapeIntentSource:shapeIntentSource??"",shapeInputTrace:JSON.stringify(shapeTrace),shapePose:JSON.stringify(p.places.find(h=>h.id===shapeSelected)?[p.places.find(h=>h.id===shapeSelected).anchor,p.places.find(h=>h.id===shapeSelected).yaw]:null),shapePulse,shapeModelMs,inputMs,commitMs,broadRebuilt:s.broadRebuilt,shapeProfile:JSON.stringify(s.profile),gpuOwners:s.gpuOwners,tileActive:String(s.tileActive),tileCache:JSON.stringify(s.tileCache),shapeBend:p.places.find(h=>h.id===shapeSelected)?.bend??0,shapeFlex:JSON.stringify(p.places.find(h=>h.id===shapeSelected)?.flexNodes??[]),shapeJoints:JSON.stringify(p.places.find(h=>h.id===shapeSelected)?.joints??null),shapeDragging:String(brush==='shape'&&gesture==='build'),atlasOpacity:map.opacity,atlasHouses:map.visibleHouses,atlasDrawMs:map.ms,renderSkipped:String(s.renderSkipped),retainedFrame:String(s.retainedFrame),frame:++frameId})}
 const focused=houses.find(v=>v.id===s.focus),level=Math.round(s.interiorLevel??focusLevel??0);$('roof-view').hidden=map.opacity>.75;setAttribute($('roof-view'),'aria-pressed',String(inspectionEnabled));setText($('roof-view'),inspectionEnabled?'🏠 Show roofs':'👁 See inside');
 setText($('hint'),map.opacity>.6&&brush==='path'?'Draw between places · Doorways snap close':map.opacity>.6&&brush==='building'?'Tap grass to build · Pinch in for details':brush==='building'&&s.interiorFade>.25?'Drag to look around · Show roofs to build':brush==='shape'?(gesture==='build'&&shapeGrip==='door'?'Door grabbed · Slide to move, tap to pin':gesture==='build'&&shapeGrip==='clay'?(shapeTrace?.status==='guided'?'Following a clear bend':shapeTrace?.status==='blocked'||shapeTrace?.status==='partial'&&shapeTrace.distance>.7&&shapeTrace.progress<.06?'At the bend limit · Try another direction':freeString?'String grabbed · Pull or curl':'Clay grabbed · Bend or pull the tip'):gesture==='build'&&shapeGrip==='height'?'Pull up or push down to change floors':gesture==='build'&&shapeGrip==='roof'?'Pull roof up/down · Drag sideways to move':gesture==='build'&&shapeGrip==='edge'&&dragged?(shapeTrace?.status==='blocked'?'No space that way · Try another direction':'Pull or push to resize · Release to settle'):hints.shape):hints[brush]);
 if(pathPull){const pull=brush==='path'&&editor.pathPullPreview();paintPathGuide(pull);for(let i=0;i<pullDots.length;i++){const d=pullDots[i],pnt=pull&&(i?pull.tip:pull.anchor);d.hidden=!pnt;if(pnt){const at=projectWorldPoint(view,viewport(),[pnt[0],.09,pnt[1]]);d.style.left=at[0]+'px';d.style.top=at[1]+'px';d.classList.toggle('blocked',!!pull.blocked);d.classList.toggle('joined',!!pull.snapped)}}
  // Tiny tactile end knobs make extension discoverable without new tools.
  // Update only on a changed view or committed road array, not every
  // ambient animation frame; use the existing local road spatial index.
  const showEnds=brush==='path'&&!gesture&&!pull&&map.opacity<.35&&view.zoom>=.24;
  if(showEnds&&(!pullEndCache||pullEndCache.view!==view||pullEndCache.roads!==committed.roads)){
   const fr=cameraFrame(view,viewport().width/Math.max(1,viewport().height)),r=fr.verticalSpan*Math.max(1,fr.aspect)*.8;
   const ends=editor.pathEndPoints(view.target,Math.min(120,r));
   while(!pathCurious&&pullEnds.length<ends.length){const d=document.createElement('div');d.className='path-end-knob';d.setAttribute('aria-hidden','true');document.querySelector('main').append(d);pullEnds.push(d)}
   const knobs=ends.map(point=>({point,screen:projectWorldPoint(view,viewport(),[point[0],.09,point[1]])}));
   for(let i=0;i<pullEnds.length;i++){const d=pullEnds[i];d.hidden=i>=knobs.length;if(i<knobs.length){const at=knobs[i].screen;d.style.left=at[0]+'px';d.style.top=at[1]+'px'}}
   pullEndCache={view,roads:committed.roads,knobs}
  }else if(!showEnds){for(const d of pullEnds)d.hidden=true;pullEndCache=null}
 }
 const doorHouse=brush==='shape'&&houses.find(h=>h.id===shapeSelected),badge=$('door-grab');
 if(doorHouse&&(shapeGrip==='door'||doorHouse.entryPinned||doorHouse.link||doorHouse.anchorDetached)&&map.opacity<.6){
  const d=directDoor(doorHouse),facing=d.front[0]*Math.sin(view.yaw)+d.front[1]*Math.cos(view.yaw),action=!!(doorHouse.link||doorHouse.anchorDetached)&&!pointers.size,
   at=projectWorldPoint(view,viewport(),action?[d.approach[0]+d.front[0]*.6,.12,d.approach[1]+d.front[1]*.6]:[d.step[0],.95,d.step[1]]);
  badge.classList.toggle('anchor-action',action);badge.hidden=(!action&&shapeGrip!=='door'&&facing<.08)||at[0]<30||at[0]>viewport().width-30||at[1]<85||at[1]>viewport().height-100;badge.disabled=!action;badge.style.pointerEvents=action?'auto':'none';
  badge.style.left=at[0]+'px';badge.style.top=at[1]+'px';badge.textContent=shapeGrip==='door'?'🐾 Door':doorHouse.link?'🔗 Unlink':doorHouse.anchorDetached?'🔗 Attach':'📌 Pinned';badge.setAttribute('aria-label',doorHouse.link?'Release path anchor without erasing path':doorHouse.anchorDetached?'Attach doorway to nearby path':'Pinned doorway');
 }else badge.hidden=true;
 const showFloors=!!(focused&&directLevels(focused)>1&&s.interiorFade>.2);
 $('direct-floors').hidden=!showFloors;if(showFloors){setText($('direct-floor-label'),'Floor '+(Math.min(level,directLevels(focused)-1)+1));$('direct-floor-down').disabled=level<=0;$('direct-floor-up').disabled=level>=directLevels(focused)-1}
 const empty=!p.roads.length&&!p.places.length;$('welcome').hidden=!empty;$('undo').disabled=!history.length;$('new-town').disabled=empty;
 setAttribute(canvas,'aria-label','Little Town: '+houses.length+' houses and '+p.roads.length+' paths. '+hints[brush]);
 if(profileStart!==null)profiler.draw({...(spriteExperiment?{spriteVisible:s.spriteVisible??0,spriteDraws:s.spriteDraws??0,actorCacheHit:!!s.actorCacheHit,actorCacheBytes:s.actorCacheBytes??0}:{}),cpu:Math.round((performance.now()-profileStart)*10)/10,input:Math.round(profileInput*10)/10,render:Math.round(profileRender*10)/10,reconcile:Math.round((s.profile.reconcile??0)*10)/10,focus:Math.round((s.profile.focus??0)*10)/10,flush:Math.round((s.profile.flush??0)*10)/10,geometryWork:Object.fromEntries(['templateRecipeMs','templateSourcesMs','templateMergeMs','retargetMs','focusRecipeMs','focusSourcesMs','focusBatchMs','focusCopiedShell','gpuWarp','gpuPrepared','gpuShared','gpuReused','fastCageSources','tileCaptureMs','tileBakes','tileCapturePasses','tileWaitTextures','tileRetained','tileResident','interiorSliceMs','interiorSlicePieces','mergedReused','mergedCreated','reusedSources','reusedFocusSources'].filter(k=>s.profile[k]!==undefined).map(k=>[k,Math.round(s.profile[k]*10)/10])),houses:houses.length,rooms,roads:p.roads.length,calls:s.drawCalls,triangles:s.triangles,instances:s.instances,geometries:s.geometries,textures:s.textures,interior:s.interiorBusy,background:s.backgroundInterior,liveShadow:s.liveShadow,shadowUpdates:s.shadowUpdates,residentFine:s.residentFine,residentBroad:s.residentBroad,templates:s.templates,changedOwners:s.changedOwners,rebuiltChunks:s.rebuiltChunks,overview:s.cachedOverview,skipped:s.renderSkipped||s.retainedFrame,retainedFrame:s.retainedFrame,warmPrepared:s.warmPrepared,warmTotal:s.warmTotal,...(s.natureMasterAssets!==undefined?{natureMasterAssets:s.natureMasterAssets,natureMasterOwners:s.natureMasterOwners,natureMasterSourceBytes:s.natureMasterSourceBytes,natureMasterCoverBytes:s.natureMasterCoverBytes,natureMasterStreamedBytes:s.natureMasterStreamedBytes,natureMasterPending:s.natureMasterPending}:{}),...(s.storybookObjects!==undefined?{storybookObjects:s.storybookObjects,storybookReplacedParts:s.storybookReplacedParts,storybookSourceBytes:s.storybookSourceBytes,storybookStreamedBytes:s.storybookStreamedBytes,storybookPending:s.storybookPending}: {})})
}
function persist(){
 const plan=editor.snapshot();let checkpoint=null;
 if(discovery){natureContext.project(plan,performance.now(),{paused:recipesPaused(),deferApply:true});checkpoint=natureContext.save(plan);lastDiscovery={plan,checkpoint};lastDiscoveryRevision=natureContext.revision()}
 try{localStorage.setItem(storage,JSON.stringify(diagnostic?plan:packDirectSave(plan,checkpoint)));if(diagnostic&&discovery)localStorage.setItem(storage+'-discovery',JSON.stringify(checkpoint))}catch{notice('Town could not be saved on this device.')}
}
function rememberDiscovery(before){if(!discovery)return;const checkpoint=natureContext.save(before)??(lastDiscovery?.plan===before?lastDiscovery.checkpoint:null);if(checkpoint)discoveryHistory.set(before,checkpoint)}
function cancelPreview(){const before=prior;editor.cancel();if(discovery&&before&&!natureContext.hasPlan(before)&&discoveryHistory.has(before))resetDiscovery(discoveryHistory.get(before))}
function push(before){if(!discoveryHistory.has(before))rememberDiscovery(before);history.push(before);if(history.length>32)history.shift()}
function flushDiscovery(){if(discovery&&!gesture&&!pointers.size&&natureContext.revision()!==lastDiscoveryRevision)persist()}
window.addEventListener('pagehide',flushDiscovery);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDiscovery();else schedule()});
function commitBuild(tap=false){
 const started=performance.now(),preview=brush==='shape'?editor.visualPreview():null,pullCue=brush==='path'?editor.pathPullPreview():null,guide=authoredGuide(pullCue),before=editor.snapshot(),next=editor.end({tap});if(brush==='shape')lastShapeRelease=performance.now();
 if(preview?.residual)settleVisual={...preview,started:performance.now()};
 if(next!==prior){committedCue(prior,next,brush,pullCue);if(pathCurious&&brush==='path'){
   const span=next.roads.slice(prior.roads.length).filter(r=>!r.autoFor);
   if(span.length){const visiblePrior=natureContext?.project(prior,performance.now(),{paused:recipesPaused(),deferApply:true}).plan.places??prior.places;pathGrowth.enqueue(prior,next,{priorDisplay:visiblePrior,guide,now:performance.now()});animateNext=true}
  }
  if(patientWishes)patientEvent={before:patientEvent?.after===prior&&patientEvent.kind!=='erase'?patientEvent.before:prior,after:next,kind:brush};push(prior);persist();if(next!==before&&brush!=='shape')animateNext=true;if(brush==='shape'&&!inspectionEnabled){const edited=next.places.find(p=>p.id===shapeSelected),old=prior?.places.find(p=>p.id===shapeSelected);clearTimeout(interiorIdleTimer);
   // A pure pose/bend does not alter the local interior recipe. Do not
   // launch an invisible worker for it after release. True topology or
   // entry changes may prepare on a quiet settled interval.
   if(edited&&old&&directAssetKey(edited)!==directAssetKey(old))interiorIdleTimer=setTimeout(()=>{if(!pointers.size&&!gesture&&!inspectionEnabled&&editor.snapshot().places.includes(edited))adapter.prewarmInterior(edited)},700)}}
 else if(editor.statistics().records>=DIRECT_LIMITS.maxRecords)notice('This little town is very full.');
 else if(brush==='building')notice('Try a little more space or another roof.');
 else if(brush==='shape'&&dragged&&!preview?.residual)notice('Try pulling in another direction or give it some space.');
 if(editor.outcome())notice(editor.outcome());
 commitMs=performance.now()-started;
 if(profiler?.recording())profiler.event('release',{ms:Math.round(commitMs*10)/10,brush,mode:shapeGrip,received:shapeTrace?.received??0,coalesced:shapeTrace?.coalesced??0,applied:shapeTrace?.applied??0,blocked:shapeTrace?.blocked??0,partial:shapeTrace?.partial??0});
}
function clearShapeHold(){clearTimeout(shapeHoldTimer);shapeHoldTimer=null}
function stopIdleInterior(){clearTimeout(interiorIdleTimer);interiorIdleTimer=null;adapter.cancelBackgroundInterior()}
function choose(next){clearShapeHold();if(next!=='shape')adapter.cancelShapeWarmup();brush=next;if(next!=='shape')shapeSelected=null;for(const b of $('brushes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.brush===brush));$('hint').textContent=hints[brush];schedule()}
for(const b of $('brushes').querySelectorAll('button'))touchAction(b,()=>{if(!pointers.size)choose(b.dataset.brush)});
$('brushes').hidden=false;choose('building');$('welcome').querySelector('span').textContent='Tap to build. Draw paths and gardens.';
function pan(dx,dy,keepFloor=false,redraw=true){focusHint=null;floorTween=null;lastZoomPoint=null;if(!manualFloor||!keepFloor){focusLevel=null;focusLevelOwner=null;}const u=cameraFrame(view,viewport().width/Math.max(1,viewport().height)).verticalSpan/viewport().height;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});if(redraw)schedule()}
function center(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
// Native touch updates the two pointers separately. Apply their combined
// positions once per frame; a tiny spread wobble is a pan, not a costly
// zoom/cache-level change. Real pinch changes accumulate past the deadband.
function processPinch(){
 if(!pinchPending)return;pinchPending=false;if(pointers.size!==2)return;
 const b=center(),a=pinchApplied??b,dx=b.x-a.x,dy=b.y-a.y;
 if(Math.hypot(dx,dy)>.15)pan(dx,dy,true,false);
 if(pinchPick&&Math.hypot(b.x-pinchPick.x,b.y-pinchPick.y)>24){zoomRoom=null;pinchPick=null}
 if(pinchDistance<2)pinchDistance=b.d;
 else if(b.d>2&&Math.abs(b.d-pinchDistance)>=Math.max(3,pinchDistance*.025)){zoomAt(b.d/pinchDistance,b.x,b.y,false);pinchDistance=b.d}
 
 pinchApplied=b;
}
const planeAt=(state,x,y,height=0)=>screenPlanePoint(state,viewport(),x,y,height);
const groundAt=(state,x,y)=>planeAt(state,x,y,0);
function roomCenter(p,x,z){return directWorld(p,x*DIRECT_LIMITS.room,z*DIRECT_LIMITS.room)}
function projectedRoomNear(state,x,y,inside=false){
 const rect=viewport(),scale=rect.height/cameraFrame(state,rect.width/rect.height).verticalSpan,radius=Math.max(12,Math.min(38,scale*DIRECT_LIMITS.room*.75)),project=orthographicProjector(state,rect),floorStep=-2*Math.cos(state.pitch)*scale;let best=null,distance=radius;
 for(const p of editor.snapshot().places)if(p.kind==='house')for(const [cx,cz] of p.cells){
  const center=roomCenter(p,cx,cz),top=directTop(p,[cx,cz]),base=project([center[0],.8,center[1]]),level=inside?Math.max(0,Math.min(top,Math.round((y-base[1])/floorStep))):top,height=inside?level*2+.8:level*2+2.55,at=project([center[0],height,center[1]]),d=Math.hypot(at[0]-x,at[1]-y);
  if(d<distance){best={point:center,houseId:p.id,record:p,level,height,screen:[x,y]};distance=d}
 }return best
}
const zoomBlend=directRevealProgress;
function zoomPick(state,x,y,visible=false){
 const plan=editor.snapshot(),mapPick=atlasEnabled&&atlasAmount(state.zoom)>.6,hit=mapPick?atlas.hit(state,plan,x,y):visible?adapter.pickShapeHit(x,y,plan,state):adapter.pickHouseHit(x,y,plan,state);
 if(!hit?.cell)return state.zoom>.24?projectedRoomNear(state,x,y,inspectionEnabled):null;
 const lev=hit.roof||mapPick?directTop(hit.place,hit.cell):hit.hitLevel??directTop(hit.place,hit.cell);
 return {houseId:hit.place.id,record:hit.place,point:roomCenter(hit.place,...hit.cell),level:lev,height:hit.height??lev*2+2.55,screen:[x,y]}
}
function zoomAt(factor,x,y,redraw=true){
 if(!Number.isFinite(factor)||Math.abs(Math.log(factor))<.002)return;
 const old=view,oldBlend=zoomBlend(old.zoom);
 if(!zoomRoom&&(!pinchPick||pinchPick.dir!==Math.sign(factor-1)||pointers.size!==2)){focusLevel=null;focusLevelOwner=null;focusHint=null;const pickStart=profiler?.recording()?performance.now():null;zoomRoom=zoomPick(old,x,y,inspectionEnabled&&oldBlend>.8);if(pickStart!==null)profiler.event('zoom pick',{ms:Math.round((performance.now()-pickStart)*10)/10,hit:!!zoomRoom});if(pointers.size===2)pinchPick={x,y,dir:Math.sign(factor-1)};if(!zoomRoom)lastZoomPoint=null;manualFloor=false}
 if(zoomRoom){lastZoomPoint={...zoomRoom,screen:[x,y]};if(inspectionEnabled&&factor>1){focusHint=zoomRoom.point;focusLevel=zoomRoom.level;focusLevelOwner=zoomRoom.houseId}}
 const anchorHeight=zoomRoom?.height??old.targetHeight??0;
 view=viewCommand(old,{type:'zoom',factor,range:'direct'});const nextBlend=zoomBlend(view.zoom);
 // Zoom controls camera position and scale only. The independent roof
 // switch controls visibility. Real roof/floor height stays under the
 // gesture, even when inspecting a tall tower from its top.
 if(factor>1&&zoomRoom){
  const target=inspectionEnabled?zoomRoom.level*2+.8:zoomRoom.height;
  const blend=inspectionEnabled&&oldBlend<.999&&nextBlend>oldBlend?Math.min(1,(nextBlend-oldBlend)/(1-oldBlend)):Math.min(1,Math.abs(Math.log(factor))*1.5);
  view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height:(old.targetHeight??0)*(1-blend)+target*blend,zoom:view.zoom,range:'direct'});
 }else if(factor<1){
  const height=inspectionEnabled&&oldBlend>0?(old.targetHeight??0)*Math.min(1,nextBlend/oldBlend):(old.targetHeight??0)*Math.min(1,factor);
  view=viewCommand(view,{type:'focus',x:view.target[0],z:view.target[1],height,zoom:view.zoom,range:'direct'});focusHint=null;if(!manualFloor){focusLevel=null;focusLevelOwner=null}if(nextBlend===0){focusLevel=null;focusLevelOwner=null;manualFloor=false;zoomRoom=null;if(!inspectionEnabled&&view.zoom<.2)lastZoomPoint=null}
 }
 view=preserveScreenAnchor(old,view,viewport(),x,y,anchorHeight);if(redraw)schedule()
}
function toggleLens(){
 inspectionEnabled=!inspectionEnabled;focusHint=null;focusLevel=null;focusLevelOwner=null;manualFloor=false;zoomRoom=null;floorTween=null;
 if(inspectionEnabled){
  const rect=viewport(),spot=lastZoomPoint?.screen??[rect.left+rect.width/2,rect.top+rect.height/2],target=lastZoomPoint&&editor.snapshot().places.includes(lastZoomPoint.record)?lastZoomPoint:zoomPick(view,...spot,false);
  if(target){focusHint=target.point;focusLevel=target.level;focusLevelOwner=target.houseId;floorTween={owner:target.houseId,from:view.targetHeight??0,to:target.level*2+.8,start:performance.now(),anchor:{x:spot[0],y:spot[1],height:target.height}}}
 }
 schedule()
}
$('roof-view').onclick=toggleLens;
// The object itself is the control. An exposed face pulls that run of
// rooms; a visible floor rim works too when the exterior wall is faded.
function shapeEdge(hit){
 const p=hit.place,cell=hit.cell;if(!cell)return null;
 const keys=new Set(p.cells.map(c=>c.join(','))),exposed=(axis,sign)=>!keys.has(cell.map((v,i)=>i===axis?v+sign:v).join(','))&&!jointOpenings(p,...cell)?.[axis*2+':'+sign];
 if(hit.face&&[0,2].includes(hit.face.axis)&&[-1,1].includes(hit.face.sign)){const axis=hit.face.axis===0?0:1,sign=hit.face.sign;if(exposed(axis,sign))return {axis,sign,cell}}
 if(!hit.roof&&!['floor','step','base','roof'].includes(hit.part??''))return null;
 const at=hit.local??directLocal(p,hit.point),r=DIRECT_LIMITS.room/2,options=[];
 for(const axis of [0,1])for(const sign of [-1,1])if(exposed(axis,sign)){const d=Math.abs(at[axis]-(cell[axis]*DIRECT_LIMITS.room+sign*r));if(d<(hit.roof&&axis===0?.78:.48))options.push({axis,sign,cell,d})}
 return options.sort((a,b)=>a.d-b.d)[0]??null;
}
// Roofs over a long terminal room offer a generous grip, not a tiny
// rim target hidden beneath a finger. The body's interior remains a
// reliable whole-house move target.
function terminalRoofEdge(hit){
 const p=hit.place,c=hit.cell;if(!hit.roof||!c)return null;
 const x=p.cells.map(v=>v[0]),z=p.cells.map(v=>v[1]),ext=[Math.max(...x)-Math.min(...x)+1,Math.max(...z)-Math.min(...z)+1],axis=p.joints?.axis??(ext[0]>=ext[1]?0:1);
 if(!p.joints&&(ext[axis]<4||ext[axis]<2*ext[1-axis]))return null;
 const values=axis?z:x,lo=Math.min(...values),hi=Math.max(...values),sign=c[axis]===lo?-1:c[axis]===hi?1:0;
 return sign&&!jointOpenings(p,...c)?.[axis*2+':'+sign]?{axis,sign,cell:c}:null
}
function quickShapeIntent(e,held=false){
 const base=shapeBaseGrip,edge=shapeRoofEdge,dx=e.clientX-tapStart.x,dy=e.clientY-tapStart.y;
 // A clear vertical roof gesture keeps its existing height operation.
 // A quick wall/terminal pull only grows/retracts; bending requires
 // an actual stationary hold. Lock intent after the initial motion.
 if(!held&&base==='roof'&&Math.abs(dy)>Math.abs(dx)*2)return 'height';
 if(!edge)return held?'clay':base==='roof'?'move':base;
 if(!held)return 'edge';
 const house=editor.snapshot().places.find(p=>p.id===shapeSelected),point=world(e);if(!house||!point||!shapeWarmPoint)return 'clay';
 const local=shapeWarmLocal??directLocal(house,shapeWarmPoint),ahead=[...local];ahead[edge.axis]+=.2*edge.sign;
 const a=directWorld(house,...local),b=directWorld(house,...ahead),nx=b[0]-a[0],nz=b[1]-a[1],mx=point[0]-shapeWarmPoint[0],mz=point[1]-shapeWarmPoint[1];
 const alignment=Math.abs(nx*mx+nz*mz)/(Math.hypot(nx,nz)*Math.hypot(mx,mz)||1);
 // A hold is a hint, not a veto: a clearly normal pull must still grow.
 return alignment>.90?'edge':'clay'
}
function doorGripHit(hit,e){
 if(!hit||hit.place.kind!=='house')return false;
 if(['door','step','awning','porch-post','entry-lantern','entry-lantern-cap'].includes(hit.part))return true;
 if(hit.roof)return false;
 const d=directDoor(hit.place),facing=d.front[0]*Math.sin(view.yaw)+d.front[1]*Math.cos(view.yaw);if(facing<.08)return false;
 const rect=viewport(),a=projectWorldPoint(view,rect,[d.step[0],.08,d.step[1]]),b=projectWorldPoint(view,rect,[d.step[0]-d.front[0]*.22,1.35,d.step[1]-d.front[1]*.22]),dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((e.clientX-a[0])*dx+(e.clientY-a[1])*dy)/(dx*dx+dy*dy||1))),radius=Math.max(11,Math.min(22,Math.hypot(dx,dy)*.62));
 return Math.hypot(e.clientX-a[0]-dx*t,e.clientY-a[1]-dy*t)<radius
}
function shapeSample(e){
 const point=world(e);if(!point)return null;
 if(shapeGrip==='roof'){
  const dx=e.clientX-tapStart.x,dy=e.clientY-tapStart.y;if(Math.hypot(dx,dy)<6)return null;
  shapeGrip=Math.abs(dy)>Math.abs(dx)*1.25?'height':shapeRoofEdge?'edge':'move'
 }
 const heightDelta=shapeGrip==='height'?(tapStart.y-e.clientY)*cameraFrame(view,viewport().width/viewport().height).verticalSpan/viewport().height/Math.cos(view.pitch):undefined;
 return {point,heightDelta,clay:shapeGrip==='clay',ts:performance.now(),eventTs:e.timeStamp,retry:0,native:(diagnostic||profileMode)?Math.max(1,e.getCoalescedEvents?.().length??0):1}
}
function queueShape(sample){if(sample){if(shapeTrace){shapeTrace.received++;shapeTrace.native+=sample.native;if(shapePending&&!shapePending.retry)shapeTrace.coalesced++}shapePending=sample;schedule()}}
function flushShape(sample=null,finishing=false){
 const pending=shapePending,p=sample??pending;shapePending=null;
 if(p&&gesture==='build'&&brush==='shape'){
  const start=performance.now(),age=Math.max(0,start-p.ts);editor.extend(p.point,{heightDelta:p.heightDelta,clay:p.clay});shapeModelMs=performance.now()-start;
  const feedback=editor.shapeFeedback();
  if(shapeTrace){if(finishing&&sample){shapeTrace.finalSamples++;if(pending&&!pending.retry)shapeTrace.coalesced++}else if(!p.retry)shapeTrace.applied++;else shapeTrace.retries++;
   if(!p.retry){shapeTrace.maxAge=Math.max(shapeTrace.maxAge,age);shapeTrace.lastAge=age;shapeTrace.maxNativeAge=Math.max(shapeTrace.maxNativeAge,Math.max(0,start-p.eventTs));}shapeTrace.status=feedback?.status??'blocked';shapeTrace.distance=feedback?.distance??0;shapeTrace.progress=feedback?.progress??0;
   if(shapeTrace.status==='blocked')shapeTrace.blocked++;if(shapeTrace.status==='partial')shapeTrace.partial++;
  }
  // A large skipped input step may have reached a valid intermediate
  // pose. Finish approaching that newest finger target in at most two
  // yielded frames, but never queue work behind a new native sample.
  if(profiler?.recording()){const d=editor.shapeProfile()??{};profiler.event('shape sample',{ms:Math.round(shapeModelMs*10)/10,status:feedback?.status??'blocked',age:Math.round(age*10)/10,nativeAge:Math.round(Math.max(0,start-p.eventTs)*10)/10,retry:p.retry,mode:shapeGrip,attempts:d.attempts??0,rejected:d.rejected??0,selfChecks:d.selfChecks??0,selfRejects:d.selfRejects??0,selfMs:Math.round((d.selfMs??0)*10)/10,validation:Math.round((d.validationMs??0)*10)/10,spiralHints:d.spiralHints??0,smoothHints:d.smoothHints??0,closureFits:d.closureFits??0,guidePasses:d.guidePasses??0,contactGuides:d.contactGuides??0,obstacleGuides:d.obstacleGuides??0,contactSlides:d.contactSlides??0,cachedRejects:d.cachedRejects??0,cageSolverMs:Math.round((d.cageSolverMs??0)*10)/10,cageContacts:d.cageContacts??0,cageBlocked:d.cageBlocked??0,extentCacheHits:d.extentCacheHits??0,rejectionReasons:d.rejectionReasons??{},pointerTravel:Math.round((d.pointerTravel??0)*1000)/1000,sectionTravel:Math.round((d.sectionTravel??0)*1000)/1000,curveChange:Math.round((d.curveChange??0)*1000)/1000,poseYawChange:Math.round((d.poseYawChange??0)*1000)/1000,worldQueries:d.worldQueries??0,worldCandidates:d.worldCandidates??0})}
  if(!finishing&&p.clay&&p.retry<(clayMesh?8:2)&&pointers.size===1&&(feedback?.status==='partial'||clayMesh&&feedback?.status==='guided')&&feedback.progress>.08&&feedback.distance>.15){shapePending={...p,retry:p.retry+1};schedule()}
 }
}
const world=e=>{const p=groundAt(view,e.clientX,e.clientY);return p?[p[0]+dragOffset[0],p[1]+dragOffset[1]]:null};
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(!adapter.artReady())return;
 stopIdleInterior();if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;clearShapeHold();adapter.cancelShapeWarmup();
 // A new primary touch means the preceding native gesture has ended,
 // even on a device/browser that missed its final pointer release.
 if(e.pointerType==='touch'&&e.isPrimary&&pointers.size&&!pointers.has(e.pointerId)){if(brush==='shape')flushShape(null,true);if(gesture==='build'&&editor.snapshot()!==prior)commitBuild();else cancelPreview();pointers.clear();gesture=null;prior=null;tapStart=null;dragged=false}
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>1){tapStart=null;zoomRoom=null;if(brush==='shape')flushShape(null,true);if(gesture==='build'){if(editor.snapshot()!==prior)commitBuild();else cancelPreview()}gesture='navigate';prior=null;pinchApplied=center();pinchDistance=pinchApplied.d;pinchPick=null;pinchPending=false;schedule();return}
 if(e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)){gesture='navigate';return}
 tapStart={x:e.clientX,y:e.clientY,time:e.timeStamp};dragged=false;
 if(brush==='building'&&inspectionEnabled&&(adapter.stats().interiorFade??0)>.25){gesture='inspect-pan';return}
 settleVisual=null;dragOffset=[0,0];
 // Match the touchable screen-space knob, not its tiny world footprint.
 // Nearest marked endpoint wins when two larger invisible targets overlap.
 if(brush==='path'&&pathPull&&pullEndCache?.knobs?.length){
  const startPoint=world(e),body=pathCurious&&startPoint?editor.pathNear(startPoint,.65):null;
  const radius=e.pointerType==='touch'?30:20;let best=null,distance=radius;
  for(const knob of pullEndCache.knobs){const d=Math.hypot(e.clientX-knob.screen[0],e.clientY-knob.screen[1]);if(d<distance){best=knob;distance=d}}
  if(best&&(!body||body.t<.12||body.t>.88||distance<10)&&editor.begin('path',best.point)){prior=editor.snapshot();rememberDiscovery(prior);gesture='build';schedule();return}
 }
 const p=world(e),mapPick=atlasEnabled&&atlasAmount(view.zoom)>.6,hit=mapPick?atlas.hit(view,editor.snapshot(),e.clientX,e.clientY,brush==='erase'):brush==='shape'?adapter.pickShapeHit(e.clientX,e.clientY,editor.snapshot(),view):brush==='erase'?adapter.pickPlaceHit(e.clientX,e.clientY,editor.snapshot(),true,false,view):adapter.pickHouseHit(e.clientX,e.clientY,editor.snapshot(),view);
 if(brush==='shape'){
  if(!hit?.place||hit.place.kind!=='house'){gesture='navigate';shapeSelected=null;schedule();return}
  shapeSelected=hit.place.id;if(inspectionEnabled)focusHint=hit.cell?roomCenter(hit.place,...hit.cell):hit.point;dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
  const isDoor=!mapPick&&doorGripHit(hit,e),edge=isDoor?null:terminalRoofEdge(hit)??shapeEdge(hit),mode=isDoor?'door':!mapPick&&hit.roof?'roof':edge?'edge':'move';shapeGrip=shapeBaseGrip=mode;shapePulseStart=-Infinity;shapeIntentSource=null;shapeCanHold=!mapPick&&!isDoor;shapeHoldArmed=shapeCanHold;shapeWarmPoint=hit.point;shapeWarmLocal=hit.local??null;shapeRoofEdge=edge;if(isDoor){const door=directDoor(hit.place);dragOffset=[door.step[0]-p[0],door.step[1]-p[1]]}
  if(editor.begin('shape',world(e),{houseId:shapeSelected,shapeMode:mode,shapeIntent:'grow',edge,cell:hit.cell,localGrip:hit.local})){prior=editor.snapshot();rememberDiscovery(prior);gesture='build';shapeGestureSeq++;shapeTrace={received:0,native:0,coalesced:0,applied:0,finalSamples:0,retries:0,blocked:0,partial:0,maxAge:0,lastAge:0,maxNativeAge:0,status:'tracking',distance:0,progress:0};if(diagnostic)shapePerf={last:prior,first:null,firstReconcile:null,peak:0,peakReconcile:0,changed:0,lastRooms:countedRooms,topologyPeak:0,topologyReconcile:0};if(shapeCanHold){shapeHoldTimer=setTimeout(()=>{if(gesture==='build'&&brush==='shape'&&pointers.size===1&&!dragged&&shapeHoldArmed){shapeGrip='clay';shapePulseStart=NaN;schedule()}},235)}schedule()}return
 }

 if(p&&mapPick&&hit?.place.kind==='house'&&brush==='path'){const door=directDoor(hit.place);dragOffset=[door.approach[0]-p[0],door.approach[1]-p[1]]}
 if(p&&hit&&brush==='building')dragOffset=[hit.point[0]-p[0],hit.point[1]-p[1]];
 if(p&&editor.begin(brush,hit?.place.kind==='garden'?hit.point:world(e),{houseId:hit?.place.kind==='house'?hit.place.id:null,cell:hit?.cell,face:hit?.face,roof:!!hit?.roof&&(adapter.stats().interiorFade??0)<.35})){prior=editor.snapshot();rememberDiscovery(prior);gesture='build';if(brush==='path'&&pathPull)schedule()}
});
function onMove(e){
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});pinchPending=true;schedule();return}
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(gesture==='navigate'){zoomRoom=null;pan(e.clientX-old.x,e.clientY-old.y,true);return}
 if(gesture==='inspect-pan'){const dx=e.clientX-old.x,dy=e.clientY-old.y;if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;zoomRoom=null;pan(dragged?dx:e.clientX-tapStart.x,dragged?dy:e.clientY-tapStart.y,true);dragged=true;return}
 if(gesture!=='build')return;
 if(!dragged&&tapStart&&brush==='shape'&&shapeHoldArmed&&e.timeStamp-tapStart.time<235&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>3){shapeHoldArmed=false;clearShapeHold();if(shapeGrip==='clay'){shapeGrip=shapeBaseGrip;shapePulseStart=-Infinity}}
 if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5)return;
 if(!dragged&&brush==='shape'&&shapeCanHold&&tapStart){const held=shapeHoldArmed&&e.timeStamp-tapStart.time>=235;const mode=quickShapeIntent(e,held);shapeIntentSource=held&&mode==='clay'?'hold':'motion';if(mode==='clay'&&shapeGrip!=='clay')shapePulseStart=NaN;else if(mode!=='clay')shapePulseStart=-Infinity;shapeGrip=mode}
 dragged=true;clearShapeHold();adapter.cancelShapeWarmup();
 if(brush==='shape'){queueShape(shapeSample(e));return}
 const started=performance.now(),before=editor.snapshot(),events=e.getCoalescedEvents?.()??[],samples=events.length?events:[e];
 for(const event of samples){const p=world(event);if(p)editor.extend(p)}inputMs=performance.now()-started;
 if(editor.snapshot()!==before){animateNext=true;schedule()}else if(pathCurious&&brush==='path')schedule();
}
canvas.addEventListener('pointermove',onMove);
function finish(e,cancel=false){
 if(!pointers.has(e.pointerId))return;clearShapeHold();if(pointers.size===2)processPinch();pointers.delete(e.pointerId);pinchApplied=null;pinchDistance=0;pinchPick=null;pinchPending=false;
 if(gesture==='build'&&!pointers.size){
  if(brush==='shape'){if(cancel){shapePending=null;cancelPreview()}else{if(dragged)flushShape(shapeSample(e),true);commitBuild(!dragged)}}
  else if(cancel){cancelPreview();animateNext=false}
  else if(!dragged&&tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)<5){
   commitBuild(true);
  }else{const before=editor.snapshot(),mapHit=brush==='path'&&atlasEnabled?atlas.hit(view,before,e.clientX,e.clientY):null,p=mapHit?.place.kind==='house'?directDoor(mapHit.place).approach:world(e);if(p)editor.extend(p);if(before!==editor.snapshot())animateNext=true;commitBuild()}
 }
 if(!pointers.size){gesture=null;shapeGrip=null;shapeBaseGrip=null;shapeIntentSource=null;shapeCanHold=false;shapeHoldArmed=false;shapeWarmPoint=null;shapeWarmLocal=null;shapeRoofEdge=null;prior=null;tapStart=null;dragged=false;dragOffset=[0,0];zoomRoom=null}schedule();
}
canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))finish(e,true)});
canvas.addEventListener('wheel',e=>{e.preventDefault();stopIdleInterior();adapter.cancelShapeWarmup();lastWheelAt=performance.now();clearTimeout(wheelTimer);wheelTimer=setTimeout(schedule,140);if(zoomRoom&&Math.hypot(e.clientX-zoomRoom.screen[0],e.clientY-zoomRoom.screen[1])>24){zoomRoom=null;focusHint=null}zoomAt(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY);if(view.zoom<=DIRECT_REVEAL.start){zoomRoom=null;focusLevel=null;focusLevelOwner=null;manualFloor=false}},{passive:false});
touchAction($('undo'),()=>{stopIdleInterior();if(history.length){const previous=history.pop();editor.replace(previous);resetDiscovery(discoveryHistory.get(previous));herdEvent=null;if(patientWishes){patientEvent=null;pathGrowth.sync(editor.snapshot());if(patientWishes.save().seed!==editor.snapshot().seed)resetPatient();vetoMissingPatientRoads(editor.snapshot());savePatient()}animateNext=false;persist();schedule()}});
 touchAction($('door-grab'),()=>{stopIdleInterior();if(pointers.size||!shapeSelected)return;const before=editor.snapshot(),next=editor.toggleAnchor(shapeSelected);if(next!==before){push(before);persist();animateNext=false}if(editor.outcome())notice(editor.outcome());schedule()},{maxTravel:6});
$('new-town').onclick=()=>{stopIdleInterior();const p=editor.snapshot();if(p.roads.length||p.places.length){push(p);editor.replace(emptyDirectPlan(seed()));resetDiscovery();townAudio?.clear();audioActivities=null;audioRaceScenes.clear();if(herdController)resetHerd(editor.snapshot());if(patientWishes)resetPatient();animateNext=false;persist();schedule()}};
// Local autosave is convenient, not the user's only copy. Files use
// the same portable checked semantic format as the ordinary loader.
const fileMenu=$('town-files-menu'),filePanel=$('town-files'),fileInput=$('town-open-file');
const closeFiles=()=>{filePanel.hidden=true;fileMenu.setAttribute('aria-expanded','false')};
fileMenu.hidden=false;
touchAction(fileMenu,()=>{if(pointers.size)return;filePanel.hidden=!filePanel.hidden;fileMenu.setAttribute('aria-expanded',String(!filePanel.hidden))});
document.addEventListener('pointerdown',e=>{if(!filePanel.hidden&&!filePanel.contains(e.target)&&e.target!==fileMenu)closeFiles()});
touchAction($('town-save'),()=>{
 if(pointers.size||gesture)return;
 try{const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,'-'),url=URL.createObjectURL(new Blob([JSON.stringify(discovery?{...editor.snapshot(),discovery:natureContext.save(editor.snapshot())}:editor.snapshot())],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='little-town-'+stamp+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);closeFiles();notice('Town file saved.')
 }catch{notice('Town file could not be saved.')}
});
touchAction($('town-open'),()=>{if(!pointers.size&&!gesture){fileInput.value='';fileInput.click()}});
fileInput.addEventListener('change',async()=>{
 const file=fileInput.files?.[0];if(!file)return;
 try{if(file.size>16*1024*1024)throw Error('Town file too large');const parsed=JSON.parse(await file.text()),data=unpackDirectSave(parsed);
  if(pointers.size||gesture){notice('Finish the current gesture before opening a town.');return}
  const before=editor.snapshot();rememberDiscovery(before);editor.replace(data);resetDiscovery(Array.isArray(parsed)?parsed[6]:parsed?.discovery);townAudio?.clear();audioActivities=null;audioRaceScenes.clear();if(herdController)resetHerd(editor.snapshot());if(patientWishes)resetPatient();push(before);stopIdleInterior();shapeSelected=null;inspectionEnabled=false;settleVisual=null;animateNext=false;persist();closeFiles();$('home').onclick();notice('Town opened. Undo restores your previous town.')
 }catch{notice('Could not open this town file. Your current town is unchanged.')}
});
if(document.fullscreenEnabled){$('fullscreen').hidden=false;$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Fullscreen is not available here.')}};document.addEventListener('fullscreenchange',refreshViewport)}
$('turn').onclick=()=>{lastZoomPoint=null;zoomRoom=null;focusHint=null;if(!manualFloor){focusLevel=null;focusLevelOwner=null}view=viewCommand(view,{type:'turn',steps:1});schedule()};
$('home').onclick=()=>{focusHint=null;zoomRoom=null;lastZoomPoint=null;focusLevel=null;focusLevelOwner=null;manualFloor=false;floorTween=null;const p=editor.snapshot();if(!p.roads.length&&!p.places.length){view=initial();schedule();return}
 const pts=[];for(const r of p.roads)for(const [x,z] of [r.a,r.b])for(const dx of [-.65,.65])for(const dz of [-.65,.65])pts.push([x+dx,0,z+dz]);
 for(const place of p.places){const t=directPlacement(place);for(const [x,z] of t.corners)pts.push([x,0,z],[x,t.height,z])}
 view=fitGrowthPoints(view,pts,viewport().width/Math.max(1,viewport().height));schedule()
};
function switchFloor(delta){
 const p=editor.snapshot().places.find(v=>v.id===adapter.stats().focus);if(!p)return;
 const level=Math.max(0,Math.min(directLevels(p)-1,Math.round(adapter.stats().interiorLevel??focusLevel??0)+delta));
 focusLevel=level;focusLevelOwner=p.id;manualFloor=true;focusHint=focusHint??directPlacement(p).center;zoomRoom=null;floorTween={owner:p.id,from:view.targetHeight??0,to:level*2+.8,start:performance.now()};schedule();
}
touchAction($('direct-floor-down'),()=>switchFloor(-1));touchAction($('direct-floor-up'),()=>switchFloor(1));
window.addEventListener('resize',refreshViewport);window.addEventListener('scroll',refreshViewport,{passive:true});if(typeof ResizeObserver==='function')new ResizeObserver(refreshViewport).observe(canvas);draw();void adapter.ready().then(ok=>{if(!ok&&(storybookNature||storybookInteriors))notice('New art could not load. Reload to try again.');schedule()});if(migrated)persist();if(showcase&&(editor.snapshot().roads.length||editor.snapshot().places.length)){$('home').onclick();persist()}

if(natureMode&&params.has('nature-test'))window.natureLab=()=>({plan:editor.snapshot(),context:natureContext.stats(),ambient:adapter.stats(),view,display:editor.snapshot().places.map(p=>natureContext.display(p.id)??p),roads:editor.snapshot().roads.map(r=>natureContext.display(r.id)??r)});

if(diagnostic&&soundExperiment)window.soundLab=()=>({sound:townAudio?.stats(),herd:herdController?.stats(),pose:herdPose,view:adapter.stats()});
