// Audio-clock scheduling policy for original procedural town music.
// Separate from the SFX voice allocator, but explicitly ducks around it.
// No browser timer, frame scan, playback object or uploaded recording.
import {makeComposer} from './clubhouse-theme-composer.js?v=0.17.38';
export function createClubhouseMusicComposer(seed=1){const original=makeComposer(seed);let bars=0,notes=0;return Object.freeze({nextBar(){const b=original.next();bars++;notes+=b.notes.length;return {duration:b.secs,notes:b.notes,beat:60/(original.now()?.bpm??76),gap:!!b.gap}},stats:()=>({pieces:original.pieces(),piece:original.now(),bars,generatedNotes:notes})})}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const finite=Number.isFinite;
export function musicDuck(sfx={}){
 // Descriptive, stable group priorities rather than an analyser every
 // animation frame. A discovery cue has more room than a tiny tap.
 if((sfx.groups?.discovery??0)>0)return .38;
 if((sfx.groups?.construction??0)>0)return .62;
 if((sfx.groups?.ui??0)>0)return .78;
 if((sfx.groups?.actor??0)>0)return .72;
 return clamp(1-.48*clamp(finite(sfx.peakGain)?sfx.peakGain:0),.62,1)
}
export function createMusicDirector({seed=1,composer=createClubhouseMusicComposer(seed),lookahead=1.2,lead=.15,maxScheduled=64,maxPerPoll=48,maxSimultaneous=20,baseGain=.20}={}){
 if(!finite(lookahead)||lookahead<.2||lookahead>1.5||!finite(lead)||lead<.02||lead>.2||!Number.isSafeInteger(maxScheduled)||maxScheduled<8||maxScheduled>96||!Number.isSafeInteger(maxPerPoll)||maxPerPoll<8||maxPerPoll>maxScheduled||!Number.isSafeInteger(maxSimultaneous)||maxSimultaneous<2||maxSimultaneous>24||!finite(baseGain)||baseGain<0||baseGain>.4)throw Error('Invalid music director limits');
 let now=0,running=false,bar=null,barStart=0,noteIndex=0,serial=0,gain=0,lastBeat=null,scheduled=[],notes=0,lateDrops=0,capDrops=0,restarts=0;
 function advanceBar(actions){if(bar)barStart+=bar.duration;bar=composer.nextBar();noteIndex=0;if(bar.beat!==lastBeat){lastBeat=bar.beat;actions.push({op:'tempo',beat:bar.beat,at:barStart})}}
 function cancel(actions){if(running||scheduled.length){actions.push({op:'cancel',fadeMs:45});scheduled=[];bar=null;noteIndex=0;lastBeat=null;running=false}}
 function poll(audioTime,{audible=true,volume=1,sfxStats={}}={}){
  if(!finite(audioTime)||audioTime<0)throw Error('Music director requires AudioContext seconds');now=Math.max(now,audioTime);
  const actions=[],enabled=audible&&finite(volume)&&volume>0,target=enabled?baseGain*clamp(volume)*musicDuck(sfxStats):0;
  if(Math.abs(target-gain)>1e-6){actions.push({op:'musicGain',gain:target,rampMs:target<gain?100:650});gain=target}
  if(!enabled){cancel(actions);return {actions,nextWakeSec:null,stats:stats()}}
  scheduled=scheduled.filter(v=>v.end>now+.001);
  if(!running){running=true;barStart=now+lead;bar=null;advanceBar(actions);restarts++}
  // An excessively late callback is not a request to compose/catch up
  // thousands of missed bars. Advance one bar, rebase to the audio clock.
  if(barStart+bar.duration<now-lookahead){lateDrops+=bar.notes.length-noteIndex;bar=null;barStart=now+lead;advanceBar(actions)}
  let emitted=0,steps=0;const horizon=now+lookahead;
  while(emitted<maxPerPoll&&steps++<maxPerPoll+8){
   if(noteIndex>=bar.notes.length){if(barStart+bar.duration>horizon)break;advanceBar(actions);continue}
   const n=bar.notes[noteIndex],at=barStart+n.at;if(at>horizon)break;noteIndex++;
   if(at<now+.002){lateDrops++;continue}
   const end=at+n.len+.72;const overlapping=scheduled.filter(v=>v.at<end&&v.end>at),peaks=[at,...overlapping.map(v=>v.at).filter(t=>t>at&&t<end)];if(scheduled.length>=maxScheduled||peaks.some(t=>overlapping.reduce((c,v)=>c+Number(v.at<=t&&v.end>t),0)>=maxSimultaneous)){capDrops++;continue}
   const id='music'+serial++;scheduled.push({id,at,end});actions.push({op:'note',id,at,duration:n.len,midi:n.midi,voice:n.voice,velocity:n.vel});notes++;emitted++
  }
  const next=noteIndex<bar.notes.length?barStart+bar.notes[noteIndex].at:barStart+bar.duration;
  // A single timer belongs to audio scheduling. Only wake when another
  // note/bar approaches the lookahead; no periodic render polling.
  return {actions,nextWakeSec:Math.max(now+.025,next-lookahead+.01),stats:stats()}
 }
 function ended(id){const i=scheduled.findIndex(v=>v.id===id);if(i<0)return false;scheduled.splice(i,1);return true}
 function clear(audioTime){return poll(audioTime,{audible:false,volume:0})}
 function stats(){return {running,scheduled:scheduled.length,scheduledNotes:notes,lateDrops,capDrops,restarts,gain,...composer.stats()}}
 return Object.freeze({poll,ended,clear,stats})
}
