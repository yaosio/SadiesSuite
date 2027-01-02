import {makeBenchmarkTown,benchmarkCounts} from './benchmark-fixture.js?v=0.17.30';
import {createDirectEditor,directWorld,directTop,directPlacement,packDirectSave,unpackDirectSave,loadDirectPlan} from '../../packages/model/index.js?v=0.17.30';
import {initialView,viewCommand,cameraFrame,projectWorldPoint,screenPlanePoint,preserveScreenAnchor} from '../../packages/camera/index.js?v=0.17.30';
import {createDirectView,createDirectAtlas} from '../../packages/view3d/index.js?v=0.17.30';

const $=id=>document.getElementById(id),canvas=$('bench-town'),mapCanvas=$('bench-atlas'),params=new URLSearchParams(location.search),quick=params.has('quick'),bootstrap=params.has('bootstrap');
const steps=quick?5:28,shapeSteps=quick?3:12,coarse=matchMedia('(pointer:coarse)').matches;
const round=n=>Number.isFinite(n)?Math.round(n*100)/100:null;
const stats=v=>{const a=v.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?{n:a.length,min:round(a[0]),median:round(a[Math.floor((a.length-1)/2)]),p95:round(a[Math.ceil(a.length*.95)-1]),max:round(a.at(-1))}:{n:0}};
const total=v=>v.reduce((a,b)=>a+b,0),bytes=s=>new TextEncoder().encode(s).byteLength;
const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
let stopping=false,running=false,report=null,adapter=null,current=null,frameNumber=0,rect=null,virtualView=initialView(),atlas=null,deviceLost=false;
const resize=()=>{rect=null};window.addEventListener('resize',resize);if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(canvas);
const viewport=()=>rect??(rect=canvas.getBoundingClientRect());
const focus=(x,z,height,zoom)=>viewCommand(initialView(),{type:'focus',x,z,height,zoom,range:'direct'});
const noInterior={allowInterior:false};
const status=(msg)=>{$('bench-status').textContent=msg};
const ensure=()=>{if(stopping)throw new Error('Stopped by user');if(deviceLost)throw new Error('WebGL context lost');if(document.hidden)throw new Error('Benchmark tab became hidden; run again with tab visible');};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();deviceLost=true});
function stage(name,detail){ensure();current={name,detail,start:performance.now(),rows:[],model:[],pick:[],io:{},gpu:[],previousRaf:null};report.stages.push(current);$('bench-progress').value=Math.min(.98,report.stages.length/20);status(name+'…')}
function collectGpu(){for(const v of adapter?.gpuProfile?.poll()??[]){const s=report.stages.find(s=>s.name===v.phase);if(s)s.gpu.push(v.ms)}}
function summaryStage(s){const keys=['frameMs','cpuMs','renderMs','inputMs','calls','triangles','instances','geometries','textures','texturesPending','texturesFailed','residentFine','residentBroad','templates','interiorPieces','interiorBuildMs','reusedSources','mergedCreated','gpuPrepared','fastCageSources','gpuWarp','templateRecipeMs','templateSourcesMs','templateMergeMs','reconcile','focus','flush','tileCaptureMs','tileBakes','tileCapturePasses','tileWaitTextures','tileRetained','tileResident','retargetMs','background','shadowUpdates','modelMs','validationMs','selfCheckMs','attempts','worldQueries','worldCandidates','cageSolverMs','atlasMs'];
 const results={};for(const k of keys){const values=s.rows.map(v=>v[k]);if(values.some(Number.isFinite))results[k]=stats(values)}
 return {name:s.name,detail:s.detail,seconds:round(((s.end??performance.now())-s.start)/1000),frames:s.rows.length,metrics:results,modelMs:stats(s.model),pickMs:stats(s.pick),gpuMs:stats(s.gpu),io:s.io,worst:[...s.rows].sort((a,b)=>b.cpuMs-a.cpuMs).slice(0,5).map(row=>Object.fromEntries(Object.entries(row).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>[k,round(v)])))}
}
function end(){if(!current)return;current.end=performance.now();collectGpu();current=null}
function timed(list,fn){const a=performance.now(),v=fn();list.push(performance.now()-a);return v}
function newAdapter(tiles=false,realShadow=!coarse){
 adapter?.dispose();rect=null;adapter=createDirectView(canvas,{viewport,diagnostic:true,profiling:true,pixelRatioCap:coarse?1:1.5,gpuBackbone:true,clayMesh:true,lazyTemplates:true,depthTiles:tiles,bootstrapTiles:tiles&&bootstrap,realShadow,animations:true});
 report.rendererRuns.push({tiles,bootstrap:tiles&&bootstrap,realShadow,gpuTimerSupported:!!adapter.gpuProfile?.supported})
}
async function frame(plan,view,options=noInterior,work=null){
 ensure();const ts=await raf();ensure();const start=performance.now();let model=null,inputMs=0,renderPlan=plan,renderView=view,renderOpts=options;
 if(work){const v=work();if(v){renderPlan=v.plan??plan;renderView=v.view??view;renderOpts=v.options??options;model=v.model??null}inputMs=performance.now()-start}
 const before=performance.now(),id=++frameNumber;collectGpu();adapter.gpuProfile?.start({t:ts,phase:current.name,frame:id});
 try{adapter.draw(renderView,renderPlan,renderOpts)}finally{adapter.gpuProfile?.end()}
 const renderMs=performance.now()-before,s=adapter.stats(),row={cpuMs:performance.now()-start,inputMs,renderMs,frameMs:current.previousRaf===null?null:ts-current.previousRaf,calls:s.drawCalls,triangles:s.triangles,instances:s.instances,geometries:s.geometries,textures:s.textures,texturesPending:s.texturesPending,texturesFailed:s.texturesFailed,residentFine:s.residentFine,residentBroad:s.residentBroad,templates:s.templates,interiorPieces:s.interiorPieces,interiorBuildMs:s.lastInteriorBuildMs,shadowUpdates:s.shadowUpdates,background:s.backgroundInterior?1:0,...Object.fromEntries(Object.entries(s.profile).filter(([,v])=>Number.isFinite(v)))};
 if(model)Object.assign(row,{modelMs:model.ms,validationMs:model.validationMs,selfCheckMs:model.selfMs,attempts:model.attempts,worldQueries:model.worldQueries,worldCandidates:model.worldCandidates,cageSolverMs:model.cageSolverMs});
 current.previousRaf=ts;current.rows.push(row);return s
}
function memory(label){current.io[label]=adapter.memoryStats()}
async function motion(plan,base,{count=steps,dx=8,dz=4,options=noInterior}={}){
 let s;for(let i=0;i<count;i++){const t=2*Math.PI*i/count,view=viewCommand(base,{type:'focus',x:base.target[0]+Math.sin(t)*dx,z:base.target[1]+(Math.cos(t)-1)*dz,height:base.targetHeight??0,zoom:base.zoom,range:'direct'});s=await frame(plan,view,options)}return s
}
async function waitFor(plan,view,options,predicate,timeout=18000){
 const start=performance.now();let s;do{s=await frame(plan,view,options);if(predicate(s))return s}while(performance.now()-start<timeout);
 current.io.timedOut=true;return s
}
async function buildStage(name,detail,fn){stage(name,detail);try{await fn()}catch(e){if(stopping||deviceLost||document.hidden)throw e;current.io.error=String(e.message??e);report.warnings.push(name+': '+String(e.message??e))}finally{end()}}
async function run(){
 if(running)return;running=true;stopping=false;deviceLost=false;
 $('bench-start').disabled=true;$('bench-stop').disabled=false;$('bench-download').disabled=$('bench-copy').disabled=true;$('bench-report').hidden=true;$('bench-progress').value=0;
 report={format:'Little Town automatic benchmark v1',version:$('bench-version').textContent,workload:'public-town-43-v1',quick,bootstrap,complete:false,notes:'CPU wall time and display/requestAnimationFrame cadence, not utilization. GPU timings only when device timer queries are available. Rendering uses the production model and renderer directly; pointer-event dispatch is separate. Typed-array bytes exclude JS object/driver allocations. No personal world, save, coordinates or identifiers are included.',device:{viewportWidth:Math.round(viewport().width),viewportHeight:Math.round(viewport().height),pixelRatio:devicePixelRatio,coarsePointer:coarse,logicalProcessors:navigator.hardwareConcurrency??null,deviceMemoryGiB:navigator.deviceMemory??null},rendererRuns:[],warnings:[],stages:[]};
 const start=performance.now();let plan,editor,giant,base,wakeLock=null;
 // Long device runs should not fail because Android dims the display.
 // The lock is temporary, optional, and released on stop or completion.
 try{wakeLock=await navigator.wakeLock?.request('screen')}catch{}
 try{
  await buildStage('01 Generate and validate town','Fixed 43-house scene, including a large multi-tower building, outdoor objects and paths',async()=>{await raf();plan=timed(current.model,makeBenchmarkTown);report.town=benchmarkCounts(plan);editor=timed(current.model,()=>createDirectEditor(plan,{clayMesh:true,measure:()=>performance.now()}));giant=plan.places[0];base=focus(0,-12,0,.58)});
  if(!plan||!editor)throw new Error('Synthetic town could not be created');
  await buildStage('02 Cold neighborhood','Create real visible exterior templates and graphics',async()=>{newAdapter(false);await frame(plan,base);memory('afterFirstDraw')});
  await buildStage('03 Near camera pan','Warm exterior motion, yaw unchanged',async()=>{await motion(plan,base);memory('afterPan')});
  await buildStage('04 Pinch-style camera motion','Alternating anchored zoom and translation, including exact room/roof picking',async()=>{
   let view=base;const r=viewport(),x=r.left+r.width*.5,y=r.top+r.height*.48;
   for(let i=0;i<steps;i++)await frame(plan,view,noInterior,()=>{
    const k=i%8===0,pick=k?timed(current.pick,()=>adapter.pickHouseHit(x,y,plan,view)):null;
    const h=pick?.height??0,old=view;view=viewCommand(view,{type:'pan',right:.15*Math.sin(i),back:.1*Math.cos(i)});
    view=preserveScreenAnchor(old,viewCommand(view,{type:'zoom',factor:i%2===0?1.025:1/1.025,range:'direct'}),r,x,y,h);
    return {view}
   })
  });
  await buildStage('05 Wide camera pan','Many visible buildings and paths; default renderer/cache',async()=>{await motion(plan,focus(0,-15,4,.18),{dx:18,dz:10});memory('wide')});
  await buildStage('06 Map overview','Extreme zoom cartographic renderer',async()=>{
   atlas=createDirectAtlas(mapCanvas);for(let i=0;i<steps;i++){ensure();const t=await raf(),before=performance.now(),v=focus(Math.sin(i*.15)*12,-12,0,.027),map=atlas.draw(v,plan);current.rows.push({cpuMs:performance.now()-before,renderMs:map.ms,atlasMs:map.ms,frameMs:current.previousRaf===null?null:t-current.previousRaf});current.previousRaf=t}mapCanvas.hidden=true;
  });
  let tallCell=giant.cells.reduce((a,b)=>directTop(giant,a)>directTop(giant,b)?a:b),tall=directTop(giant,tallCell),tip=giant.cells.at(-1),loc=[tip[0]*2.5,tip[1]*2.5],where=directWorld(giant,...loc),tower=directWorld(giant,tallCell[0]*2.5,tallCell[1]*2.5),giantView=focus(where[0]-14,where[1],8,.42);
  await buildStage('07 Large building cold view','Switch to the 163-room sculptable building (templates may already be warm)',async()=>{await frame(plan,giantView);await frame(plan,giantView);memory('largeBuilding')});
  await buildStage('08 Large building exact picking','Repeated roof, side and empty-space raycasts',async()=>{
   const r=viewport(),tv=focus(tower[0],tower[1],tall*2,.55);await frame(plan,tv);let hits=0;
   for(let i=0;i<steps;i++){await raf();ensure();const [x,y]=projectWorldPoint(tv,r,[tower[0],tall*2+2.4,tower[1]]),hit=timed(current.pick,()=>adapter.pickHouseHit(x+(i%5-2)*3,y+(i%4-2)*2,plan,tv));if(hit)hits++}current.io.hitCount=hits;current.io.samples=steps
  });
  const shapeOpts=(motion)=>({...noInterior,shapeOwner:giant.id,shapeEpoch:frameNumber+1,shapeMotion:motion,visual:editor.visualPreview()});
  async function sculpt(name,detail,mode,start,opts,samples){
   await buildStage(name,detail,async()=>{
    const before=benchmarkCounts(editor.snapshot());if(!editor.begin('shape',start,{houseId:giant.id,...opts}))throw new Error('Gesture could not begin');
    const epoch=frameNumber+1;let accepted=0,blocked=0;
    try{for(const sample of samples){const prior=editor.snapshot();await frame(prior,giantView,noInterior,()=>{
      const t=performance.now(),next=editor.extend(sample.point,sample.options),ms=performance.now()-t,model={ms,...editor.shapeProfile()};current.model.push(ms);if(next!==prior)accepted++;if(editor.shapeFeedback()?.status==='blocked')blocked++;
      return {plan:next,options:{...shapeOpts(mode),shapeEpoch:epoch},model}
     })}}
    finally{const t=performance.now();plan=editor.end();current.io.releaseCommitMs=round(performance.now()-t)}
    await frame(plan,giantView);await frame(plan,giantView);current.io.before=before;current.io.after=benchmarkCounts(plan);current.io.accepted=accepted;current.io.blocked=blocked;memory('afterRelease')
   })
  }
  await sculpt('09 Sculpt bend','Connected cage deforms, stays within valid world contacts','clay',where,{shapeMode:'move',localGrip:loc},Array.from({length:shapeSteps},(_,i)=>({point:[where[0],where[1]-6*(i+1)/shapeSteps],options:{clay:true}})));
  giant=editor.snapshot().places[0];tip=giant.cells.at(-1);loc=[tip[0]*2.5+1.25,tip[1]*2.5];where=directWorld(giant,...loc);const out=directWorld(giant,loc[0]+1,loc[1]),delta=[out[0]-where[0],out[1]-where[1]];
  await sculpt('10 Extrude and retract','Horizontal topology edits, including release','edge',where,{shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:1,cell:tip},localGrip:loc},[2.8,5.4,2.8,0].map(d=>({point:[where[0]+delta[0]*d,where[1]+delta[1]*d],options:{}})));
  giant=editor.snapshot().places[0];tallCell=giant.cells.reduce((a,b)=>directTop(giant,a)>directTop(giant,b)?a:b);tower=directWorld(giant,tallCell[0]*2.5,tallCell[1]*2.5);tall=directTop(giant,tallCell);giantView=focus(tower[0],tower[1],tall*2,.55);
  await sculpt('11 Tower floor edits','Height-only topology: add/remove several floors and settle','height',tower,{shapeMode:'roof',cell:tallCell},[-2,-6,-12,-6,0,4,0].map(h=>({point:tower,options:{heightDelta:h}})));
  await buildStage('12 Road and garden edits','Add a path, grow plants, then erase a garden; actual checked editor and animated renderer',async()=>{
   const v=focus(118,62,0,1.0);await frame(plan,v);const stroke=async(brush,a,b)=>{if(!editor.begin(brush,a))throw Error('Could not begin '+brush);const t=performance.now();editor.extend(b);plan=editor.end();current.model.push(performance.now()-t);await frame(plan,v,{...noInterior,animateEdits:true})};
   const before=benchmarkCounts(plan);await stroke('path',[105,60],[130,60]);await stroke('garden',[108,68],[126,68]);await stroke('erase',[108,68],[111,68]);for(let i=0;i<steps;i++)await frame(plan,v);current.io.before=before;current.io.after=benchmarkCounts(plan)
  });
  const home=plan.places.find(p=>p.kind==='house'&&p.id!==giant.id),center=directPlacement(home).center,iv=focus(center[0],center[1],.8,1.25),io={allowInterior:true,focusOwner:home.id,focusHint:center,focusLevel:0,focusLevelOwner:home.id};
  await buildStage('13 Furnished neighborhood interior','Cold on-demand interior generation, visible settling',async()=>{
   const s=await waitFor(plan,iv,io,v=>v.interiorReady&&!v.interiorBusy&&v.interiorFade>.9);current.io.ready=s.interiorReady;current.io.pieces=s.interiorPieces;current.io.worker=s.lastInteriorWorker;memory('inside')
  });
  await buildStage('14 Pan inside','Camera movement with active cutaway',async()=>{await motion(plan,iv,{dx:1.8,dz:.9,options:io})});
  await buildStage('15 Leave interior','Release visible interior and return to exterior',async()=>{await waitFor(plan,base,noInterior,s=>s.interiorFade<.01,7000);memory('afterExit')});
  await buildStage('16 Save and load','Checked semantic pack, JSON encoding, decoding, exact round-trip (memory only)',async()=>{
   await raf();const raw=JSON.stringify(plan),packed=timed(current.model,()=>packDirectSave(plan)),encoded=timed(current.model,()=>JSON.stringify(packed)),decoded=timed(current.model,()=>unpackDirectSave(JSON.parse(encoded))),checked=timed(current.model,()=>loadDirectPlan(decoded));current.io.rawBytes=bytes(raw);current.io.packedBytes=bytes(encoded);current.io.exactRoundTrip=JSON.stringify(checked)===raw;
  });
  await buildStage('17 Tile cache cold','Experimental depth-aware renderer on the same large town',async()=>{
   newAdapter(true);const v=focus(0,-12,0,.18);const s=await waitFor(plan,v,noInterior,v=>v.tileActive,25000);current.io.tileActive=s.tileActive;current.io.cache=s.tileCache;memory('tileCache')
  });
  await buildStage('18 Warm tile pan','Static depth and color reuse during panning',async()=>{const s=await motion(plan,focus(0,-12,0,.18),{dx:5,dz:3});current.io.tileActive=s?.tileActive;current.io.cache=s?.tileCache;memory('warmTile')});
  await buildStage('19 Tile edit and live animation','Garden animation over static depth; measure local tile invalidation',async()=>{
   const v=focus(118,62,0,.18),prior=await waitFor(plan,v,noInterior,s=>s.tileActive,20000);const before=prior.tileCache;editor.begin('garden',[116,78]);editor.extend([121,78]);plan=editor.end();await frame(plan,v,{...noInterior,animateEdits:true});const s=await waitFor(plan,v,noInterior,v=>v.tileActive&&!v.animations,20000);current.io.before=before;current.io.after=s.tileCache;current.io.tileActive=s.tileActive;
  });
  report.complete=true;
 }catch(e){report.warnings.push(String(e.message??e));end()}
 finally{
  try{await wakeLock?.release()}catch{}
  collectGpu();if(adapter){report.finalGpu=adapter.gpuProfile?.stats();adapter.dispose();adapter=null}
  report.seconds=round((performance.now()-start)/1000);report.stages=report.stages.map(summaryStage);running=false;$('bench-start').disabled=false;$('bench-stop').disabled=true;$('bench-download').disabled=$('bench-copy').disabled=false;$('bench-progress').value=1;status(report.complete?'Finished. Download the JSON report.':'Stopped or interrupted. Download partial report.');mapCanvas.hidden=true
 }
}
function reportText(){return new URLSearchParams(location.search).has('verbose')?JSON.stringify(report,null,2):JSON.stringify(report)}
$('bench-start').onclick=run;$('bench-stop').onclick=()=>{stopping=true;status('Stopping after the current operation…')};
$('bench-download').onclick=()=>{if(!report||running)return;const url=URL.createObjectURL(new Blob([reportText()],{type:'application/json'})),a=document.createElement('a');a.download='little-town-benchmark-'+report.version.replace(/[^0-9.]/g,'')+'.json';a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)};
$('bench-copy').onclick=async()=>{if(!report||running)return;try{await navigator.clipboard.writeText(reportText());status('Copied report. Paste it into chat.')}catch{const t=$('bench-report');t.hidden=false;t.value=reportText();t.select();status('Select and copy the report.')}};
