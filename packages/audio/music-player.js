// Shared-context browser player for the authorized original Clubhouse theme
// synth. Keep its FM voices, envelopes and soft two-tap echo; the new
// scheduler owns all timing, ducking, cancellation and node lifetimes.
import {playNote,makeEcho} from './clubhouse-theme-voices.js?v=0.17.32';
export function createMusicPlayer({ctx,out,director,onState=()=>{},onError=()=>{}}={}){
 if(!ctx||!out||typeof director?.poll!=='function'||typeof director?.ended!=='function'||typeof director?.stats!=='function')throw Error('Shared audio context, output and policy required');
 const bus=ctx.createGain();bus.gain.value=0;bus.connect(out);
 let state={audible:false,volume:1,sfxStats:{}},echo=null,beat=.8,timer=null,wakeAt=Infinity,closed=false,failed=false,pumping=false,peakHandles=0,created=0,disposed=0;
 const voices=new Map(),retiring=new Set();
 const stats=()=>({...director.stats(),physicalVoices:voices.size+retiring.size,retiring:retiring.size,peakHandles,created,disposed,timer:timer!==null,closed,failed});
 function report(){onState(stats())}
 function clearWake(){if(timer!==null)clearTimeout(timer);timer=null;wakeAt=Infinity}
 function finish(h){if(h.done)return;h.done=true;voices.delete(h.id);retiring.delete(h);disposed++;director.ended(h.id)}
 function stop(h,fadeMs=45){if(h.done)return;voices.delete(h.id);retiring.add(h);h.handle.stop(fadeMs/1000)}
 function cancel(fade){for(const h of [...voices.values()])stop(h,fade);echo?.dispose();echo=null;clearWake()}
 function apply(a){
  if(a.op==='musicGain'){const t=ctx.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(a.gain,t,Math.max(.01,a.rampMs/3000));return}
  if(a.op==='cancel'){cancel(a.fadeMs);return}
  if(a.op==='tempo'){beat=a.beat;if(echo)echo.setBeat(beat,a.at);else echo=makeEcho(ctx,bus,beat);return}
  if(a.op!=='note')return;
  // The composer is normally below 20 simultaneous musical notes. Also
  // bound scheduled and retiring physical note owners through rapid mute.
  if(voices.size+retiring.size>=64){const old=retiring.values().next().value;if(old)old.handle.dispose();else{director.ended(a.id);return}}
  echo??=makeEcho(ctx,bus,beat);
  const handle=playNote(ctx,bus,echo.input,{midi:a.midi,len:a.duration,voice:a.voice,vel:a.velocity},Math.max(ctx.currentTime+.002,a.at));
  const h={id:a.id,handle,done:false};voices.set(a.id,h);handle.onended=()=>finish(h);created++;peakHandles=Math.max(peakHandles,voices.size+retiring.size)
 }
 function schedule(at){if(closed||failed||!state.audible||ctx.state!=='running'||at===null){clearWake();return}if(timer!==null&&wakeAt<=at+.002)return;clearWake();wakeAt=at;timer=setTimeout(()=>{timer=null;wakeAt=Infinity;pump()},Math.max(0,(at-ctx.currentTime)*1000))}
 function pump(){if(closed||failed||pumping)return;pumping=true;try{const r=director.poll(ctx.currentTime,{...state,audible:state.audible&&ctx.state==='running'});for(const a of r.actions)apply(a);schedule(r.nextWakeSec);if(r.actions.length)report()}catch(e){failed=true;cancel(0);bus.gain.value=0;onError(e);report()}finally{pumping=false}}
 function update(next){if(closed||failed)return;state={...state,...next};pump()}
 function dispose(){if(closed)return;update({audible:false,volume:0});closed=true;clearWake();for(const h of [...voices.values(),...retiring]){h.handle.dispose();finish(h)}echo?.dispose();echo=null;try{bus.disconnect()}catch{}report()}
 return Object.freeze({update,stats,dispose})
}
