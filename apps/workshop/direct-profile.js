// Opt-in, session-local profiler. No town coordinates, IDs, save data,
// screenshots, telemetry, or automatic uploads enter this report.
const round=v=>Number.isFinite(v)?Math.round(v*10)/10:null;
const limit=(a,v,n)=>{a.push(v);if(a.length>n)a.shift()};
function summary(values){const a=values.filter(Number.isFinite).sort((x,y)=>x-y),n=a.length;return n?{n,median:round(a[Math.floor((n-1)*.5)]),p95:round(a[Math.ceil(n*.95)-1]),max:round(a[n-1])}:{n:0}}
const phases=['idle','shape','draw','navigate','release'];
const textMs=n=>Number.isFinite(n)?round(n).toFixed(1)+' ms':'—';
export function createDirectProfiler(gpu,{exportTown=null,memory=null}={}){
 const panel=document.createElement('aside');panel.id='perf-profile';panel.setAttribute('aria-label','Local performance profiler');
 panel.innerHTML='<div class="perf-head"><strong>Town profiler</strong><button id="perf-minimize" type="button" aria-label="Collapse profiler">−</button></div><div class="perf-body"><div class="perf-caption">Local recording · no uploads</div><div id="perf-live" aria-live="off"></div><div class="perf-actions"><button id="perf-record" type="button">New run</button><button id="perf-stop" type="button">Stop</button><button id="perf-copy" type="button">Copy report</button></div><div class="perf-actions"><button id="perf-town" type="button" hidden>Copy town separately</button><a href="./benchmark.html" target="_blank" rel="noopener">Device benchmark</a></div><small id="perf-status"></small><textarea id="perf-text" aria-label="Performance report" readonly hidden></textarea></div>';
 document.querySelector('main').append(panel);
 const $=id=>document.getElementById(id);const live=$('perf-live'),liveRows=new Map(),status=$('perf-status'),stop=$('perf-stop'),ta=$('perf-text');
 let running=false,t0=0,phase='idle',frames=[],draws=[],events=[],gpuRows=[],longTasks=[],raf=null,lastRaf=null,observer=null,serial=0,latest=null,latestGpu=null,lastUI=0,lastRelease=-Infinity;
 function when(){return round(performance.now()-t0)}
 function pollGpu(){for(const g of gpu?.poll()??[]){const v={t:g.t,phase:g.phase,frame:g.frame,ms:round(g.ms)};latestGpu=v;limit(gpuRows,v,1800)}}
 function tick(t){
  if(!running)return;if(phase==='release'&&performance.now()-lastRelease>=1800)phase='idle';
  if(lastRaf!==null)limit(frames,{t:when(),phase,ms:round(t-lastRaf)},3600);lastRaf=t;
  // Poll only a few times a second; no synchronous GPU readbacks.
  if(t-lastUI>=250){lastUI=t;pollGpu();if(!panel.classList.contains('perf-collapsed'))refresh()}
  raf=requestAnimationFrame(tick)
 }
 function refresh(){
  const now=when(),recent=frames.filter(f=>f.t>now-1000),render=draws.filter(f=>f.t>now-1000&&!f.skipped),dt=recent.length?recent.reduce((n,f)=>n+f.ms,0)/recent.length:null,phaseName=phase==='release'?'after release':phase;
  const v=latest??{},e=[...events].reverse().find(e=>e.kind==='shape sample'),shapeAge=e?now-e.t:Infinity,shape=shapeAge<2200?e:null,mem=performance.memory?.usedJSHeapSize;
  const lines=[
   ['State',running?phaseName:'stopped'],
   ['Display cadence',dt?Math.round(1000/dt)+' fps':'—'],
   ['Town draws / sec',String(render.length)],
   ['Last CPU frame',textMs(v.cpu)],
   ['Shape solve',textMs(shape?.ms)],
   ['Collision / validation',textMs(shape?.validation)],
   ['Candidate attempts',shape?shape.attempts+' tried · '+shape.rejected+' rejected':'—'],
   ['Self-contact checks',shape?shape.selfChecks+' · '+shape.selfRejects+' rejected':'—'],
   ['GPU command span',gpu?.supported?textMs(latestGpu?.ms):'Not available'],
   ['Draw calls / triangles',v.calls===undefined?'—':v.calls+' / '+v.triangles.toLocaleString()],
   ...(v.spriteVisible!==undefined?[['Town residents',String(v.spriteVisible)],['Animation cache',v.actorCacheHit?'Static depth reused':'Live scene']]:[]),
   ['Interior work',v.interior?(v.background?'Background':'Visible'):'Idle'],
   ['Shadow',v.liveShadow?'Live silhouette':'Settled map'],
   ['Last release commit',textMs([...events].reverse().find(e=>e.kind==='release')?.ms)],
   ['JS heap',Number.isFinite(mem)?round(mem/1e6)+' MB':'Not available']
  ];
  for(const [name,value] of lines){let data=liveRows.get(name);if(!data){const label=document.createElement('span');data=document.createElement('b');label.textContent=name;live.append(label,data);liveRows.set(name,data)}if(data.textContent!==value)data.textContent=value}
 }
 function begin(){
  if(running)finish();gpu?.clear();t0=performance.now();frames=[];draws=[];events=[];gpuRows=[];longTasks=[];latest=null;latestGpu=null;serial=0;phase='idle';lastRaf=null;lastUI=t0;lastRelease=-Infinity;running=true;stop.disabled=false;status.textContent='Reproduce the stutter, then wait briefly and stop.';ta.hidden=true;
  if(typeof PerformanceObserver==='function')try{observer=new PerformanceObserver(list=>{if(running)for(const x of list.getEntries())if(x.startTime>=t0)limit(longTasks,{t:round(x.startTime-t0),ms:round(x.duration)},200)});observer.observe({type:'longtask'})}catch{observer=null}
  raf=requestAnimationFrame(tick);refresh()
 }
 function finish(){
  if(!running)return;running=false;cancelAnimationFrame(raf);observer?.disconnect();observer=null;pollGpu();stop.disabled=true;status.textContent='Recording stopped. Copy report when ready.';refresh()
 }
 function report(){
  const grouped={},actual=new Set(draws.filter(v=>!v.skipped).map(v=>v.frame));for(const p of phases){const f=frames.filter(v=>v.phase===p),d=draws.filter(v=>v.phase===p),g=gpuRows.filter(v=>v.phase===p&&actual.has(v.frame));if(!f.length&&!d.length&&!g.length)continue;grouped[p]={displayIntervalMs:summary(f.map(v=>v.ms)),cpuFrameMs:summary(d.map(v=>v.cpu)),inputFrameMs:summary(d.map(v=>v.input)),rendererSubmitMs:summary(d.map(v=>v.render)),gpuMs:summary(g.map(v=>v.ms)),draws:d.filter(v=>!v.skipped).length,retainedFrames:d.filter(v=>v.retainedFrame).length}}
  const zoomPicks=events.filter(v=>v.kind==='zoom pick');const shapes=events.filter(v=>v.kind==='shape sample'),releases=events.filter(v=>v.kind==='release'),worst=(a,k,n=8)=>[...a].sort((x,y)=>(y[k]??0)-(x[k]??0)).slice(0,n);
  return {format:'Little Town local performance profile v1',version:document.getElementById('app-version')?.dataset.profileVersion??document.getElementById('app-version')?.textContent,recordedSeconds:round(Math.max(...[0,...frames.slice(-1).map(v=>v.t),...draws.slice(-1).map(v=>v.t)])/1000),note:'CPU wall time and browser rAF cadence, not CPU/GPU utilization. GPU timings only when timer queries are supported; JS heap is not total process or GPU memory. No town layout, coordinates or IDs.',
   lastTown:latest?{houses:latest.houses,rooms:latest.rooms,roads:latest.roads,instances:latest.instances,geometries:latest.geometries,textures:latest.textures}:null,gpu:gpu?.stats()??{supported:false},jsHeapBytes:performance.memory?.usedJSHeapSize??null,
   geometryMemory:memory?.()??null,phases:grouped,navigation:{zoomPicks:zoomPicks.length,zoomPickMs:summary(zoomPicks.map(v=>v.ms)),misses:zoomPicks.filter(v=>!v.hit).length},shape:{samples:shapes.length,modelMs:summary(shapes.map(v=>v.ms)),validationMs:summary(shapes.map(v=>v.validation)),selfCheckMs:summary(shapes.map(v=>v.selfMs)),attempts:summary(shapes.map(v=>v.attempts)),rejected:summary(shapes.map(v=>v.rejected)),blocked:shapes.filter(v=>v.status==='blocked').length,partial:shapes.filter(v=>v.status==='partial').length,nativeAgeMs:summary(shapes.map(v=>v.nativeAge)),queueAgeMs:summary(shapes.map(v=>v.age)),spiralHints:shapes.reduce((n,v)=>n+(v.spiralHints||0),0),contactGuides:shapes.reduce((n,v)=>n+(v.contactGuides||0),0),obstacleGuides:shapes.reduce((n,v)=>n+(v.obstacleGuides||0),0),contactSlides:shapes.reduce((n,v)=>n+(v.contactSlides||0),0),cachedRejects:shapes.reduce((n,v)=>n+(v.cachedRejects||0),0),cageSolverMs:summary(shapes.filter(v=>v.cageSolverMs>0).map(v=>v.cageSolverMs)),cageContacts:shapes.reduce((n,v)=>n+(v.cageContacts||0),0),cageBlocked:shapes.reduce((n,v)=>n+(v.cageBlocked||0),0),extentCacheHits:shapes.reduce((n,v)=>n+(v.extentCacheHits||0),0),rejectionReasons:shapes.reduce((all,v)=>{for(const [k,n] of Object.entries(v.rejectionReasons??{}))all[k]=(all[k]??0)+n;return all},{}),pointerTravel:summary(shapes.map(v=>v.pointerTravel)),maxRoomTravel:summary(shapes.map(v=>v.sectionTravel)),curveChangeRadians:summary(shapes.map(v=>v.curveChange)),poseYawChangeRadians:summary(shapes.map(v=>v.poseYawChange))},
   worstCpu:worst(draws,'cpu'),worstGpu:worst(gpuRows.filter(v=>actual.has(v.frame)),'ms'),worstShape:worst(shapes,'ms'),largestRoomMoves:worst(shapes,'sectionTravel'),releases:releases.slice(-10),worstDisplay:worst(frames,'ms'),longTasks:worst(longTasks,'ms'),recentEvents:events.slice(-16)}
 }
 $('perf-record').onclick=begin;stop.onclick=finish;
 $('perf-copy').onclick=async()=>{pollGpu();const data=report(),value=new URLSearchParams(location.search).has('verbose')?JSON.stringify(data,null,1):'{\n'+Object.entries(data).filter(([,v])=>v!==undefined).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}';try{await navigator.clipboard.writeText(value);status.textContent='Copied. Paste the report into chat.'}catch{ta.hidden=false;ta.value=value;ta.focus();ta.select();status.textContent='Select and copy the report.'}};
 if(exportTown){const button=$('perf-town');button.hidden=false;button.onclick=async()=>{const value=JSON.stringify(exportTown());try{await navigator.clipboard.writeText(value);status.textContent='Town copied separately. Share only if you want to.'}catch{ta.hidden=false;ta.value=value;ta.focus();ta.select();status.textContent='Town selected. Copy it only if you want to share.'}}}
 $('perf-minimize').onclick=()=>{const closed=panel.classList.toggle('perf-collapsed');$('perf-minimize').textContent=closed?'+':'−';if(!closed)refresh();$('perf-minimize').setAttribute('aria-label',closed?'Expand profiler':'Collapse profiler')};
 begin();
 return Object.freeze({
  recording:()=>running,
  phase(next){if(!running)return;phase=next==='idle'&&performance.now()-lastRelease<1800?'release':next},
  beginGpu(){if(running){if((gpu?.stats().pending??0)>=6)pollGpu();gpu?.start({t:when(),phase,frame:serial+1})}},
  endGpu(){if(running)gpu?.end()},
  draw(v){if(!running)return;const row={...v,t:when(),phase,frame:++serial};latest=row;limit(draws,row,1800)},
  event(kind,v){if(!running)return;if(kind==='release'){lastRelease=performance.now();phase='release'}limit(events,{kind,t:when(),phase,...v},1200)},
  report,
  stop:finish
 })
}
