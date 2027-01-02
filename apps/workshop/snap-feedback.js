import {createTownAudio} from '../../packages/audio/index.js?v=0.17.34';
// Device-independent engagement tracking: a held snap never repeats, brief
// cursor jitter over the same join does not replay, and changing from
// ordinary flat contact to a magnetic adjustment is a distinct engagement.
export function createSnapEngagement({releaseMs=220,cooldownMs=180}={}){
 let key=null,absentSince=null,playedAt=-Infinity,playedKey=null,playedBase=null,playedMagnet=false;
 return Object.freeze({
  update(cue,now){
   if(!cue){
    if(absentSince===null)absentSince=now;
    return false;
   }
   const base=[cue.targetId,cue.kind,cue.normal?.join(',')].join('|');
   const next=base+'|'+(cue.assisted?'magnet':'contact');
   const released=absentSince!==null&&now-absentSince>=releaseMs;
   absentSince=null;
   if(next===key&&!released)return false;
   key=next;
   if(now-playedAt<cooldownMs&&next===playedKey)return false;
   // Rapid switches among several distinct nearby candidates should not
   // make a machine-gun sound. Genuine magnetic lock upgrades are allowed.
   if(now-playedAt<cooldownMs&&!(base===playedBase&&cue.assisted&&!playedMagnet))return false;
   playedAt=now;playedKey=next;playedBase=base;playedMagnet=!!cue.assisted;return true;
  },
  reset(){key=null;absentSince=null;playedAt=-Infinity;playedKey=null;playedBase=null;playedMagnet=false},
 });
}

// Workshop snap cues share the same audio boundary as Little Town.
// No app-owned AudioContext, nodes, or independent volume policy.
export function createSnapSound(){
 const audio=createTownAudio();
 return Object.freeze({prepare:()=>{void audio.unlock()},click:(magnetic=false)=>audio.emit({type:'ui.select',strength:magnetic?1:.65})})
}
