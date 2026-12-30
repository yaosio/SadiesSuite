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

// One tiny, original non-musical tactile click, synthesized from decaying
// noise. No downloads, audio files, music or ongoing audio graph.
export function createSnapSound(){
 let context=null,buffer=null,resumePromise=null,pending=null;
 function prepare(){
  try{
   const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
   if(!Audio)return;
   context??=new Audio();
   if(context.state==='suspended'&&!resumePromise){
    resumePromise=context.resume().catch(()=>{}).finally(()=>{
     resumePromise=null;const requested=pending;pending=null;
     if(requested&&performance.now()-requested.when<450)play(requested.magnetic);
    });
   }
   if(!buffer){
    const n=Math.ceil(context.sampleRate*.058);
    buffer=context.createBuffer(1,n,context.sampleRate);
    const data=buffer.getChannelData(0);let seed=4242;
    for(let i=0;i<n;i++){
     seed=(1664525*seed+1013904223)>>>0;
     const t=i/context.sampleRate,noise=seed/4294967296*2-1;
     data[i]=noise*Math.exp(-t*95)*Math.min(1,t*9000);
    }
   }
  }catch{context=null;buffer=null}
 }
 function play(magnetic=false){
  try{
   if(!context||!buffer||context.state!=='running')return false;
   const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
   source.buffer=buffer;filter.type='bandpass';filter.frequency.value=magnetic?1900:1300;filter.Q.value=.8;
   gain.gain.value=magnetic?.34:.22;source.connect(filter).connect(gain).connect(context.destination);
   source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};source.start();
   return true;
  }catch{return false}
 }
 function click(magnetic=false){
  if(context?.state==='running')return play(magnetic);
  if(resumePromise){pending={magnetic,when:performance.now()};return true}
  return false;
 }
 return Object.freeze({prepare,click});
}
