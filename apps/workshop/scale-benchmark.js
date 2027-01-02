import {scaleReportText} from './scale-report.js?v=0.17.38';
import {denseNearBatches} from './render-quality.js?v=0.17.38';
import {makeScaleTown,SCALE_LEVELS} from './scale-fixture.js?v=0.17.38';
import {createDirectEditor,createNatureContext,DIRECT_LIMITS} from '../../packages/model/index.js?v=0.17.38';
import {createDirectView,createDirectAtlas} from '../../packages/view3d/index.js?v=0.17.38';
import {initialView,viewCommand,projectWorldPoint} from '../../packages/camera/index.js?v=0.17.38';
const $=id=>document.getElementById(id),canvas=$('bench-town'),map=$('bench-atlas'),params=new URLSearchParams(location.search),quick=params.has('quick'),legalOnly=params.has('legal-only'),mapOnly=params.has('map-only'),coarse=matchMedia('(pointer:coarse)').matches,atlasPanCache=params.get('atlas-pan-cache')==='1'||params.get('far-cache')==='1',wideCache=params.get('wide-cache')==='1'||params.get('far-cache')==='1',denseBatches=denseNearBatches(coarse,params.has('dense-batches')?params.get('dense-batches'):null),steps=quick?5:Math.max(20,Math.min(120,Math.round(Number(params.get('frames'))||20)));
const tintBatches=params.get('tint-batches')==='1';
const levels=quick?[250,DIRECT_LIMITS.maxRecords]:SCALE_LEVELS.filter(n=>!legalOnly||n<=DIRECT_LIMITS.maxRecords);
const round=n=>Number.isFinite(n)?Math.round(n*100)/100:null;
const stat=xs=>{const n=xs.filter(Number.isFinite).sort((a,b)=>a-b);return n.length?{n:n.length,median:round(n[Math.floor((n.length-1)/2)]),p95:round(n[Math.ceil(n.length*.95)-1]),max:round(n.at(-1))}:{n:0}};
let report=null,exportText='',running=false,stop=false,lost=false,stopReason='',adapter=null,atlas=null,viewportRect=null;
const viewport=()=>viewportRect??(viewportRect=canvas.getBoundingClientRect()),focus=(x,z,zoom)=>viewCommand(initialView(),{type:'focus',x,z,height:0,zoom,range:'direct'});
window.addEventListener('resize',()=>viewportRect=null);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;stop=true});document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop=true;stopReason='Tab hidden'}});
function ensure(){if(stop||lost)throw Error(lost?'WebGL context lost':stopReason||'Stopped')}
const raf=()=>new Promise(r=>requestAnimationFrame(r)),timed=fn=>{const t=performance.now(),v=fn();return {v,ms:round(performance.now()-t)}};
function status(s){$('bench-status').textContent=s}
function reset(){
 adapter?.dispose();adapter=null;atlas=null;map.hidden=true;
}
function summarize(rows,gpu=[]){const columns=new Map();for(const row of rows)for(const [k,v] of Object.entries(row)){if(k==='sample'||k.startsWith('previous'))continue;if(!columns.has(k))columns.set(k,[]);if(Number.isFinite(v))columns.get(k).push(v)}return {...Object.fromEntries([...columns].map(([k,v])=>[k,stat(v)])),gpuMs:stat(gpu)}}
function health(m){
 const flags=[];if(m.cpuMs?.p95>16.7)flags.push('CPU p95 above 60 Hz budget');else if(m.cpuMs?.p95>8.3)flags.push('CPU p95 above 120 Hz budget');
 if(m.frameMs?.p95>33.4)flags.push('display p95 below about 30 Hz');else if(m.frameMs?.p95>16.8)flags.push('display p95 below about 60 Hz');return flags
}
async function run(){
 if(running)return;running=true;stop=lost=false;stopReason='';$('bench-start').disabled=true;$('bench-stop').disabled=false;$('bench-download').disabled=$('bench-copy').disabled=true;$('bench-report').hidden=true;$('bench-progress').value=0;
 report={format:'Little Town progressive size benchmark v1',version:$('bench-version').textContent,mode:mapOnly?'model-and-map':'full-renderer',denseBatches,atlasPanCache,wideCache,tintBatches,framesPerStage:steps,rendererPixelRatioCap:coarse?1:1.5,levels,recordCap:DIRECT_LIMITS.maxRecords,complete:false,notes:'Legal worlds are fully validated. Levels above the cap are read-only renderer experiments assembled from separately checked nonoverlapping lots; not editable or saveable. CPU times are wall time, rAF cadence is not GPU utilization, and geometry memory excludes texture pixels, JS overhead and driver allocations. Steady statistics exclude the first two frames of each motion stage; complete-stage statistics retain them. No player saves, coordinates or identifiers.',device:{width:Math.round(viewport().width),height:Math.round(viewport().height),pixelRatio:devicePixelRatio,logicalProcessors:navigator.hardwareConcurrency??null,deviceMemoryGiB:navigator.deviceMemory??null,coarsePointer:coarse},summaryColumns:['cpuMedianMs','cpuP95Ms','displayMedianMs','displayP95Ms','drawCallsMedian','trianglesMedian','geometryBytes','atlasCacheBytes','overviewCacheBytes'],summary:[],results:[],warnings:[]};
 const begin=performance.now();let wakeLock=null;try{wakeLock=await navigator.wakeLock?.request('screen')}catch{}
 try{
  for(let i=0;i<levels.length;i++){
   ensure();const size=levels[i];status('Generating '+size.toLocaleString()+' records…');await raf();
   const generated=timed(()=>makeScaleTown(size)),{plan,counts,legal,verifiedShards}=generated.v,result={...counts,legal,verifiedShards,generateValidateMs:generated.ms,stages:{},flags:[]};report.results.push(result);
   let editor=null;if(legal){const e=timed(()=>createDirectEditor(plan,{natureMode:true,pathCurious:true,ribbonPath:true,pathPull:true,clayMesh:true}));editor=e.v;result.editorIndexMs=e.ms}
   const n=timed(()=>createNatureContext({discovery:true,measure:()=>performance.now()})),nature=n.v;const init=timed(()=>nature.project(plan,performance.now()));let display=init.v.plan;result.natureIndexMs=init.ms;result.naturePhases=nature.stats().timing??null;
   if(!mapOnly){const make=timed(()=>createDirectView(canvas,{viewport,adaptiveNearBroad:denseBatches,tintBatches,adaptiveOverview:wideCache,diagnostic:false,profiling:true,gpuBackbone:true,clayMesh:true,lazyTemplates:true,natureMode:true,ribbonPaths:true,storybook:true,storybookInteriors:true,storybookNature:true,spriteExperiment:true,residentOrigins:true,realShadow:!coarse,animations:false,pixelRatioCap:coarse?1:1.5}));adapter=make.v;result.rendererCreateMs=make.ms;result.gpuSupported=!!adapter.gpuProfile?.supported;const readyAt=performance.now();result.artReady=await adapter.ready();result.artBootstrapMs=performance.now()-readyAt;}atlas=createDirectAtlas(map,{panCache:atlasPanCache});
   let sequence=0,lastRaf=null,lastBakeCount=0;
   const stage=async(name,count,makeView,{mapOnly=false,pick=false}={})=>{
    status(size.toLocaleString()+' records · '+name);const rows=[],gpu=[],wall=performance.now(),firstGpuFrame=sequence;lastRaf=null;
    for(let j=0;j<count;j++){
     ensure();const ts=await raf(),t=performance.now();ensure();const view=makeView(j);
     const p0=performance.now(),context=nature.project(plan,t);display=context.plan;const contextMs=performance.now()-p0;
     const p1=performance.now(),a=atlas.draw(view,display);let s=null;
     if(!mapOnly&&!a.full){adapter.gpuProfile?.start({t:ts,phase:name,frame:++sequence});try{adapter.draw(view,display,{allowInterior:false,allowOverview:true,ambientPaused:false,animateEdits:false,recipeRecords:context.recipeRecords})}finally{adapter.gpuProfile?.end()}s=adapter.stats()}
     const rendererMs=performance.now()-p1;let pickMs=0;
     if(pick){const vt=viewport(),h=vt.top+vt.height*.5,w=vt.left+vt.width*.5,at=performance.now();if(mapOnly)atlas.hit(view,display,w,h);else adapter.pickHouseHit(w,h,display,view);pickMs=performance.now()-at}
     for(const g of adapter?.gpuProfile?.poll()??[])if(g.phase===name)gpu.push(g);
     const cpuMs=performance.now()-t,previous=rows.at(-1),row={sample:j,cpuMs,previousCpuMs:previous?.cpuMs??null,previousDrawCalls:previous?.drawCalls??null,previousOverviewBakes:previous?.overviewBakes??null,contextMs,rendererMs,atlasMs:a.ms??0,atlasCachedPan:a.cachedPan?1:0,atlasCacheBytes:a.cacheBytes??0,pickMs,overview:s?.cachedOverview?1:0,overviewBakes:s?.overviewBakes??0,overviewBakeMs:s?.lastBakeMs??0,overviewBaked:Number((s?.overviewBakes??0)>lastBakeCount),overviewCaptureMs:(s?.overviewBakes??0)>lastBakeCount?s?.lastBakeMs??0:null,overviewTargetBytes:s?.overviewWindow?.estimatedTargetBytes??0,frameMs:lastRaf===null?null:ts-lastRaf,drawCalls:s?.drawCalls??0,triangles:s?.triangles??0,instances:s?.instances??0,visibleHouses:a.visibleHouses??0,actors:s?.spriteVisible??0,geometryReconcile:s?.profile?.reconcile??0,focus:s?.profile?.focus??0,geometryObjects:s?.geometries??0,texturePending:s?.texturesPending??0,natureMasterPending:s?.natureMasterPending??0,shadowUpdates:s?.shadowUpdates??0,residentFine:s?.residentFine??0,residentBroad:s?.residentBroad??0,templates:s?.templates??0,...Object.fromEntries(Object.entries(s?.profile??{}).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>['work_'+k,v]))};lastRaf=ts;if(s)lastBakeCount=s.overviewBakes??0;rows.push(row);
     if(cpuMs>6000){result.flags.push('Severe CPU frame >6 seconds; stopped safely');stop=true;stopReason='Severe CPU frame >6 seconds';break}
    }
    const clean=r=>Object.fromEntries(Object.entries(r).filter(([,v])=>Number.isFinite(v)).map(([k,v])=>[k,round(v)])),worst=k=>rows.filter(r=>Number.isFinite(r[k])).sort((a,b)=>b[k]-a[k]).slice(0,5).map(clean);const metrics=summarize(rows,gpu.map(g=>g.ms)),steady=rows.length>=5?summarize(rows.slice(2),gpu.filter(g=>g.frame>firstGpuFrame+2).map(g=>g.ms)):metrics,flags=health(steady);result.stages[name]={metrics,steady,firstFrameMs:round(rows[0]?.cpuMs),worst:worst('cpuMs'),worstDisplay:worst('frameMs'),firstFrames:rows.slice(0,2).map(clean),flags,seconds:round((performance.now()-wall)/1000),geometryMemory:adapter?.memoryStats()??null};if(name!=='cold')result.flags.push(...flags.map(s=>name+': '+s));if(name==='cold'&&metrics.cpuMs?.max>500)result.flags.push('Cold frame over 500 ms');ensure()
   };
   if(mapOnly)await stage('map cold',1,()=>focus(0,0,.018),{mapOnly:true});else{await stage('cold',1,()=>focus(0,0,.34));
   await stage('near pan',steps,j=>focus(Math.sin(j*.6)*9,Math.cos(j*.6)*5,.40),{pick:true});
   await stage('wide 3D pan',steps,j=>focus(Math.sin(j*.45)*20,Math.cos(j*.45)*10,.115),{pick:true});}
   await stage('full map pan',steps,j=>focus(Math.sin(j*.4)*15,Math.cos(j*.4)*15,.018),{mapOnly:true,pick:true});
   if(editor){
    // One actual editable transaction in a guaranteed empty margin. At
    // the cap it must decline cheaply rather than exceed the record limit.
    const old=editor.snapshot(),edit=timed(()=>{editor.begin('path',[-251,-251]);editor.extend([-247,-251]);return editor.end()});
    result.editMs=edit.ms;result.addedRoads=edit.v.roads.length-old.roads.length;
    if(size===DIRECT_LIMITS.maxRecords&&result.addedRoads!==0)throw Error('Record limit violated');
   }
   result.finalGeometryMemory=adapter?.memoryStats()??null;result.gpuProfile=adapter?.gpuProfile?.stats()??null;reset();$('bench-progress').value=(i+1)/levels.length;await raf()
  }
  report.complete=true
 }catch(e){report.warnings.push(String(e.message??e))}finally{reset();try{await wakeLock?.release()}catch{}report.seconds=round((performance.now()-begin)/1000);
 report.summary=report.results.map(r=>({records:r.records,rooms:r.rooms,legal:r.legal,natureIndexMs:r.natureIndexMs??null,editMs:r.editMs??null,stages:Object.fromEntries(Object.entries(r.stages).map(([k,v])=>{const m=v.steady;return [k,[m.cpuMs?.median??null,m.cpuMs?.p95??null,m.frameMs?.median??null,m.frameMs?.p95??null,m.drawCalls?.median??null,m.triangles?.median??null,v.geometryMemory?.uniqueTypedArrayBytes??null,m.atlasCacheBytes?.max??0,m.overviewTargetBytes?.max??0]]}))}));
 report.firstOver60Budget=report.results.find(r=>r.flags.some(s=>s.includes('60 Hz budget')))?.records??null;report.firstBelow30Display=report.results.find(r=>r.flags.some(s=>s.includes('30 Hz')))?.records??null;exportText=scaleReportText(report,{verbose:params.has('verbose')});$('bench-report').value=exportText;$('bench-report').hidden=false;$('bench-download').disabled=$('bench-copy').disabled=false;$('bench-start').disabled=false;$('bench-stop').disabled=true;running=false;status(report.complete?'Finished. Download the report to share.':'Stopped. Partial report is available.')}
}
$('bench-start').onclick=run;$('bench-stop').onclick=()=>{stop=true;stopReason='Stopped by user';status('Stopping after the current frame…')};$('bench-download').onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([exportText],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='little-town-size-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};$('bench-copy').onclick=async()=>{try{await navigator.clipboard.writeText(exportText);status('Report copied.')}catch{$('bench-report').select();status('Select and copy the report.')}};
