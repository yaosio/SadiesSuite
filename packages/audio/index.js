// The only browser audio boundary in Sadie's Suite. All audible cues are
// semantic Sound Director events; the adapter applies policy actions only.
import {loadSoundDirector,loadMusicDirector} from '../model/index.js?v=0.17.30';
const bankRoot=new URL('../../content/sounds/',import.meta.url),now=()=>performance.now();
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const SHARED_GAIN=.72,MAX_PENDING_SCENES=24;
export function createTownAudio({onState=()=>{},clock=now,fetcher=globalThis.fetch,contextFactory=null,musicEnabled=false,musicSeed=1,musicVolume=1,uiFeedback=true}={}){
 let ctx=null,master=null,bank=null,manifest=null,policy=null,loading=null,ready=false,muted=false,visible=true,closed=false,failed=false,wake=null,wakeAt=Infinity,quietTimer=null,listener={position:[0,0],right:[1,0]},lastListener=null,pumping=false;
 let musicPlayer=null,musicLoading=null,musicFailed=false,contextFailed=false,musicKey=null;musicVolume=Number.isFinite(musicVolume)?clamp(musicVolume):1;
 const musicWanted=()=>musicEnabled&&!musicFailed&&!closed&&visible&&!muted&&musicVolume>0;
 const handles=new Map(),retiring=new Set(),intents=new Map();
 const stats=()=>({...policy?.stats(),ready,muted,visible,failed,context:ctx?.state??'uninitialized',physicalVoices:handles.size+retiring.size,retiringVoices:retiring.size,decodedBytes:bank?bank.length*bank.numberOfChannels*4:0,clips:manifest?Object.keys(manifest.clips).length:0,musicEnabled,musicReady:!!musicPlayer,musicFailed,musicVolume,uiFeedback,music:musicPlayer?.stats()??null});
 function report(){onState(stats())}
 function cancelQuiet(){if(quietTimer!==null){clearTimeout(quietTimer);quietTimer=null}}
 function maybeRest(s){
  if(!ctx||ctx.state!=='running'||s.voices||s.pending||musicWanted()){cancelQuiet();return}
  if(quietTimer===null)quietTimer=setTimeout(()=>{quietTimer=null;if(ctx?.state==='running'&&!musicWanted()&&(!policy||!policy.stats().voices&&!policy.stats().pending))ctx.suspend().then(report,()=>{})},1200)
 }
 function wakeAudio(){cancelQuiet();if(ctx?.state==='suspended')return ctx.resume().then(()=>{pump();return true},()=>false);return Promise.resolve(ctx?.state==='running')}

 function clearWake(){if(wake!==null){clearTimeout(wake);wake=null}wakeAt=Infinity}
 function schedule(at){if(closed||!ready||!visible||muted||at===null||!Number.isFinite(at)){clearWake();return}
  if(wake!==null&&wakeAt<=at+.5)return;clearWake();wakeAt=at;wake=setTimeout(()=>{wake=null;wakeAt=Infinity;pump()},Math.max(0,at-clock()))
 }
 function disconnect(h){try{h.source.disconnect();h.gain.disconnect();h.pan?.disconnect()}catch{}}
 function stop(id,fadeMs=0){
  const h=handles.get(id);if(!h)return;handles.delete(id);h.ending=true;retiring.add(h);while(retiring.size>8){const old=retiring.values().next().value;retiring.delete(old);disconnect(old)}const t=ctx.currentTime;
  try{h.gain.gain.cancelScheduledValues(t);h.gain.gain.setValueAtTime(h.gain.gain.value,t);h.gain.gain.linearRampToValueAtTime(0,t+fadeMs/1000);h.source.stop(t+fadeMs/1000+.001)}catch{retiring.delete(h);disconnect(h)}
 }
 function apply(a){
  if(!ctx||!bank)return;
  if(a.op==='stop'){stop(a.id,a.fadeMs);return}
  const t=ctx.currentTime;let h=handles.get(a.id);
  if(a.op==='gain'){if(!h)return;h.gain.gain.setTargetAtTime(a.gain,t,Math.max(.008,(a.rampMs??60)/3000));h.pan?.pan.setTargetAtTime(a.pan,t,.035);return}
  if(a.op!=='start'||h)return;
  const clip=manifest.clips[a.clip];if(!clip){policy.ended(a.id,clock());return}
  const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null;
  const start=clip.start/manifest.sampleRate,duration=clip.frames/manifest.sampleRate;source.buffer=bank;source.loop=!!a.loop;
  if(a.loop){source.loopStart=start;source.loopEnd=start+duration}
  gain.gain.value=0;gain.gain.linearRampToValueAtTime(a.gain,t+.012);if(pan)pan.pan.value=a.pan;
  source.connect(gain);if(pan){gain.connect(pan);pan.connect(master)}else gain.connect(master);
  h={source,gain,pan,ending:false};handles.set(a.id,h);
  source.onended=()=>{retiring.delete(h);if(handles.get(a.id)===h){handles.delete(a.id);if(!h.ending)policy?.ended(a.id,clock());pump()}disconnect(h)};
  try{if(a.loop)source.start(t,start);else source.start(t,start,duration)}catch{handles.delete(a.id);policy.ended(a.id,clock());disconnect(h)}
 }
 function syncMusic(s=policy?.stats()??{}){
  if(!musicPlayer)return;const audible=musicWanted()&&ctx.state==='running',g=s.groups??{},key=[audible,musicVolume,!!g.discovery,!!g.construction,!!g.actor,!!g.ui,s.peakGain??0].join('|');
  if(key===musicKey)return;musicKey=key;musicPlayer.update({audible,volume:musicVolume,sfxStats:s})
 }
 function pump(){
  if(!ctx||pumping||closed)return;pumping=true;
  try{const r=policy?.flush(clock(),{...listener,audible:ready&&visible&&!muted&&ctx.state==='running'});
   if(r){for(const a of r.actions)if(a.op==='stop')apply(a);for(const a of r.actions)if(a.op!=='stop')apply(a);schedule(r.nextWakeMs)}
   syncMusic(r?.stats);maybeRest(r?.stats??{});if(r?.actions.length)report();
  }finally{pumping=false}
 }
 async function loadMusic(){
  const [model,player]=await Promise.all([loadMusicDirector(),import('./music-player.js?v=0.17.30')]);if(closed)return;
  musicPlayer=player.createMusicPlayer({ctx,out:master,director:model.createMusicDirector({seed:musicSeed}),onState:report,onError:()=>{musicFailed=true;maybeRest(policy?.stats()??{});report()}});
  syncMusic();report()
 }
 async function loadBank(){
  const [m,mod]=await Promise.all([fetcher(new URL('town-sfx.json',bankRoot)).then(r=>{if(!r.ok)throw Error('Sound manifest unavailable');return r.json()}),loadSoundDirector()]);
  if(m.format!=='sadies-original-sfx-atlas-v1'||!m.clips||!Number.isFinite(m.sampleRate)||m.sampleRate<8000||m.sampleRate>48000)throw Error('Invalid sound bank');
  for(const r of mod.DEFAULT_SOUND_EVENTS){const c=m.clips[r.clip];if(!c||!Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.frames)||c.start<0||c.frames<=0||c.start+c.frames>m.frames)throw Error('Invalid sound clip')}
  let decoded=null;
  for(const ext of ['ogg','wav'])try{const r=await fetcher(new URL('town-sfx.'+ext,bankRoot));if(!r.ok)throw Error('Sound bank unavailable');decoded=await ctx.decodeAudioData(await r.arrayBuffer());if(decoded.duration+0.03<m.frames/m.sampleRate)throw Error('Truncated sound bank');break}catch{decoded=null}
  if(!decoded)throw Error('No supported sound bank');
  if(closed)return;bank=decoded;manifest=m;policy=mod.createSoundDirector({rules:mod.DEFAULT_SOUND_EVENTS.filter(r=>uiFeedback||r.group!=='ui').map(r=>({...r,durationMs:r.loop?0:m.clips[r.clip].frames/m.sampleRate*1000+28}))});
  ready=true;for(const e of intents.values())policy.setScene(e,clock());intents.clear();policy.setMuted(muted,clock());pump();report()
 }
 function unlock(){
  if(closed||contextFailed||failed&&(!musicEnabled||musicFailed)||muted)return Promise.resolve(false);
  // AudioContext and resume happen synchronously in the native gesture.
  try{
   if(!ctx){const Factory=contextFactory??(()=>{const C=globalThis.AudioContext??globalThis.webkitAudioContext;if(!C)return null;try{return new C({sampleRate:24000,latencyHint:'interactive'})}catch{return new C({latencyHint:'interactive'})}});ctx=Factory();if(!ctx){contextFailed=failed=true;report();return Promise.resolve(false)}
    master=ctx.createGain();master.gain.value=SHARED_GAIN;
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=4;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.10;master.connect(limiter).connect(ctx.destination);
   }
   cancelQuiet();const res=ctx.state==='suspended'?ctx.resume():Promise.resolve();
   if(!loading)loading=loadBank().catch(()=>{failed=true;maybeRest(policy?.stats()??{});report()});
   if(musicEnabled&&!musicLoading)musicLoading=loadMusic().catch(()=>{musicFailed=true;maybeRest(policy?.stats()??{});report()});
   return Promise.resolve(res).then(()=>Promise.all([loading,musicLoading])).then(()=>{pump();return ready||!!musicPlayer},()=>false)
  }catch{contextFailed=failed=true;report();return Promise.resolve(false)}
 }
 function emit(e){if(!ready||muted||!visible||!ctx)return false;const yes=policy.emit(e,clock());if(yes){if(ctx.state==='suspended')void wakeAudio();else pump()}return yes}
 function scene(e){
  if(closed||!e?.type||!e?.source)return false;const key=e.type+'|'+e.source;
  if(policy){const accepted=policy.setScene(e,clock());if(visible&&!muted&&ctx?.state==='suspended'&&policy.hasAudibleScene(listener))void wakeAudio();else pump();return accepted}
  if(!e.active)intents.delete(key);else if(intents.has(key)||intents.size<MAX_PENDING_SCENES)intents.set(key,{...e});else return false;return true
 }
 function setListener(position,right){
  if(!Array.isArray(position)||!Array.isArray(right))return;
  const n={position:[...position],right:[...right]},p=lastListener;listener=n;
  // Camera motion does not restart sounds or run a mixer every frame.
  // One small spatial update after a visible move/turn is sufficient.
  if(!p||Math.hypot(position[0]-p.position[0],position[1]-p.position[1])>.35||Math.hypot(right[0]-p.right[0],right[1]-p.right[1])>.08){
   lastListener=n;const active=policy?.stats();if(active&&(active.voices||active.scenes)){if(ctx?.state==='suspended'&&policy.hasAudibleScene(listener))void wakeAudio();else pump()}
  }
 }
 function setMuted(value){muted=!!value;policy?.setMuted(muted,clock());if(!muted&&visible&&(musicWanted()||policy?.hasAudibleScene(listener))&&ctx?.state==='suspended')void wakeAudio();else pump();report()}
 function setVisible(value){visible=!!value;if(visible&&!muted&&(musicWanted()||policy?.hasAudibleScene(listener))&&ctx?.state==='suspended')void wakeAudio();else pump();report()}
 function clear(){intents.clear();if(policy){const r=policy.clear(clock());for(const a of r.actions)apply(a)}clearWake();syncMusic();report()}
 function setMusicVolume(value){if(!Number.isFinite(value))return;musicVolume=clamp(value);if(musicWanted()&&ctx?.state==='suspended')void wakeAudio();else pump();report()}
 function dispose(){clear();closed=true;ready=false;musicPlayer?.dispose();clearWake();cancelQuiet();for(const id of [...handles.keys()])stop(id);for(const h of retiring)disconnect(h);retiring.clear();ctx?.close().catch(()=>{});bank=null;manifest=null}
 return Object.freeze({unlock,emit,scene,setListener,setMuted,setVisible,setMusicVolume,clear,dispose,stats})
}
