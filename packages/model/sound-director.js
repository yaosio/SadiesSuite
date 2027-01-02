// Pure semantic sound policy. No WebAudio, world reads, timers, RNG or music.
// Every gameplay sound goes through these bounded intents; the adapter owns
// the original normalized SFX samples and schedules only returned actions.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const finite=Number.isFinite;
const text=(v,n=128)=>typeof v==='string'&&v.length>0&&v.length<=n;
const point=v=>Array.isArray(v)&&v.length===2&&v.every(finite);
const spec=(type,group,priority,gain,range,durationMs,windowMs,cooldownMs,extra={})=>Object.freeze({type,clip:type,group,priority,gain,range,durationMs,windowMs,cooldownMs,coalesce:'cell',...extra});
export const DEFAULT_SOUND_EVENTS=Object.freeze([
 spec('ui.select','ui',100,.13,0,100,0,65,{coalesce:'global'}),
 spec('ui.undo','ui',105,.18,0,240,0,90,{coalesce:'global'}),
 spec('ui.blocked','ui',88,.12,0,180,0,220,{coalesce:'global'}),
 spec('build.house','construction',85,.26,22,420,30,95),
 spec('build.grow','construction',76,.19,22,280,45,115),
 spec('build.erase','construction',79,.17,20,250,30,110),
 spec('sculpt.move','construction',60,.13,17,220,75,175),
 spec('sculpt.blocked','construction',65,.12,17,160,65,350),
 spec('path.grow','construction',65,.16,20,300,70,130),
 spec('path.join','construction',83,.21,22,370,30,140),
 spec('nature.decorate','construction',72,.18,20,380,40,150),
 spec('world.transform','discovery',93,.27,30,680,50,420,{coalesce:'source'}),
 spec('world.autonomous','discovery',96,.28,30,700,50,550,{coalesce:'source'}),
 spec('actor.cat','actor',44,.13,14,420,100,650),
 spec('actor.step','actor',22,.065,10,180,90,170),
 spec('actor.herd','actor',40,.26,22,0,0,0,{loop:true,coalesce:'source'}),
 spec('race.loop','traffic',38,.13,22,0,0,0,{loop:true,coalesce:'source'}),
 spec('nature.water','ambient',24,.09,14,0,0,0,{loop:true,coalesce:'source'}),
 spec('nature.birds','ambient',20,.075,28,0,0,0,{loop:true,coalesce:'source'}),
 spec('town.breeze','ambient',12,.055,0,0,0,0,{loop:true,coalesce:'source'}),
]);
export const DEFAULT_SOUND_GROUP_LIMITS=Object.freeze({ui:2,construction:3,discovery:2,actor:2,traffic:1,ambient:2});
const validRule=r=>r&&text(r.type)&&text(r.clip)&&text(r.group)&&finite(r.priority)&&r.priority>=0&&r.priority<=200&&finite(r.gain)&&r.gain>0&&r.gain<=1&&finite(r.range)&&r.range>=0&&r.range<=256&&finite(r.durationMs)&&r.durationMs>=0&&r.durationMs<=120000&&(!r.loop?r.durationMs>0:true)&&finite(r.windowMs)&&r.windowMs>=0&&r.windowMs<=1000&&finite(r.cooldownMs)&&r.cooldownMs>=0&&r.cooldownMs<=60000&&['global','source','cell'].includes(r.coalesce);
const idOf=(r,e)=>r.type+'|'+(r.coalesce==='global'?'*':r.coalesce==='source'&&text(e.source)?e.source:point(e.position)?e.position.map(v=>Math.floor(v/4)).join(','):'*');
const eventData=e=>({position:point(e.position)?[...e.position]:null,count:clamp(finite(e.count)?Math.round(e.count):1,1,128),strength:clamp(finite(e.strength)?e.strength:1),source:text(e.source)?e.source:null});
const listenerData=l=>{const right=point(l?.right)?l.right:[1,0],n=Math.hypot(...right);return {position:point(l?.position)?l.position:[0,0],right:n?right.map(v=>v/n):[1,0],audible:l?.audible!==false}};
function spatial(r,e,l){
 if(!r.range)return {attenuation:1,pan:0};
 if(!e.position)return {attenuation:.2,pan:0};
 const dx=e.position[0]-l.position[0],dz=e.position[1]-l.position[1],d=Math.hypot(dx,dz);
 if(d>=r.range*2)return {attenuation:0,pan:0};
 const a=1/(1+4*(d/r.range)**2)*clamp((r.range*2-d)/(r.range*.5));
 return {attenuation:a,pan:clamp((dx*l.right[0]+dz*l.right[1])/Math.max(r.range*.48,d,1),-1,1)}
}
const countFactor=n=>Math.min(1.35,1+Math.log2(n)*.07);
const lexical=(a,b)=>a<b?-1:a>b?1:0;
export function createSoundDirector({rules=DEFAULT_SOUND_EVENTS,groupLimits=DEFAULT_SOUND_GROUP_LIMITS,maxVoices=8,peakBudget=.80,maxPending=64,maxScenes=24,minGain=.012}={}){
 if(!Number.isSafeInteger(maxVoices)||maxVoices<1||maxVoices>32||!finite(peakBudget)||peakBudget<=0||peakBudget>1||!Number.isSafeInteger(maxPending)||maxPending<1||maxPending>256||!Number.isSafeInteger(maxScenes)||maxScenes<1||maxScenes>128||!finite(minGain)||minGain<=0||minGain>peakBudget)throw Error('Invalid sound director limits');
 const registry=new Map();for(const r of rules){if(!validRule(r)||registry.has(r.type)||!Number.isSafeInteger(groupLimits[r.group])||groupLimits[r.group]<1||groupLimits[r.group]>32)throw Error('Invalid sound event rule');registry.set(r.type,Object.freeze({...r}))}
 const limits=Object.freeze({...groupLimits}),pending=new Map(),scenes=new Map(),voices=new Map(),cooldown=new Map();
 const weakest=new WeakMap();let serial=0,clock=0,muted=false;
 const totals={accepted:0,coalesced:0,cooldownDrops:0,capacityDrops:0,invalid:0,silentDrops:0,starts:0,stops:0,gainChanges:0};
 // Accept the supplied monotonic playback clock; no internal wall clock.
 function at(now){if(!finite(now)||now<0)throw Error('Sound director requires monotonic milliseconds');clock=Math.max(clock,now);return clock}
 function pruneCooldown(now){for(const [k,t] of cooldown)if(t<=now)cooldown.delete(k)}
 function rememberCooldown(k,t){cooldown.delete(k);cooldown.set(k,t);while(cooldown.size>maxPending*4)cooldown.delete(cooldown.keys().next().value)}
 function boundedInsert(map,key,value,max){if(map.has(key)||map.size<max){map.set(key,value);weakest.delete(map);return true}
  // Higher importance may evict a queued low-priority event. A tie keeps
  // the older event; no extra delay or unbounded overflow queue.
  let worst=weakest.get(map);if(!worst||map.get(worst.key)!==worst){worst=null;for(const v of map.values())if(!worst||v.rule.priority<worst.rule.priority||v.rule.priority===worst.rule.priority&&v.seq>worst.seq)worst=v;weakest.set(map,worst)}
  if(worst&&value.rule.priority>worst.rule.priority){map.delete(worst.key);map.set(key,value);totals.capacityDrops++;return true}
  totals.capacityDrops++;return false
 }
 function emit(e,nowMs){const now=at(nowMs),r=registry.get(e?.type);if(!r||r.loop){totals.invalid++;return false}if(muted){totals.silentDrops++;return false}
  const data=eventData(e),key=idOf(r,data),old=pending.get(key);
  if(old){const n=Math.min(128,old.count+data.count);if(old.position&&data.position&&old.count<128){const weight=Math.min(128-old.count,data.count);old.position=old.position.map((v,i)=>(v*old.count+data.position[i]*weight)/(old.count+weight))}else if(!old.position)old.position=data.position;
   old.count=n;old.strength=Math.max(old.strength,data.strength);totals.coalesced++;return true}
  if((cooldown.get(key)??0)>now){totals.cooldownDrops++;return false}
  if(!boundedInsert(pending,key,{...data,key,rule:r,due:now+r.windowMs,seq:serial++},maxPending))return false;totals.accepted++;return true
 }
 function setScene(e,nowMs){at(nowMs);const r=registry.get(e?.type);if(!r?.loop||!text(e.source)||typeof e.active!=='boolean'){totals.invalid++;return false}
  const data=eventData(e),key=idOf(r,data);if(!e.active)return scenes.delete(key);
  const old=scenes.get(key),value={...data,key,rule:r,seq:old?.seq??serial++};
  if(!boundedInsert(scenes,key,value,maxScenes))return false;if(!old)totals.accepted++;return true
 }
 function candidate(intent,l,voice=null){const {attenuation,pan}=spatial(intent.rule,intent,l),gain=Math.min(intent.rule.gain*1.35,intent.rule.gain*countFactor(intent.count)*intent.strength*attenuation);
  // At distance even a nominally important world effect yields to clear
  // nearby cues. Active voices get a small continuity advantage.
  const rank=intent.rule.priority*(.30+.70*attenuation)+ (voice?3:0);
  return {intent,voice,gain,pan,rank}
 }
 function ended(id,nowMs){at(nowMs);const v=voices.get(id);if(!v||v.intent.rule.loop)return false;voices.delete(id);return true}
 function stopAction(id,fadeMs=35){totals.stops++;return {op:'stop',id,fadeMs}}
 function flush(nowMs,listener={}){const now=at(nowMs),l=listenerData(listener),actions=[];pruneCooldown(now);
  for(const [id,v] of voices)if(!v.intent.rule.loop&&v.end<=now){voices.delete(id);actions.push(stopAction(id,0))}
  if(muted||!l.audible){totals.silentDrops+=pending.size;pending.clear();for(const id of voices.keys())actions.push(stopAction(id,50));voices.clear();return {actions,nextWakeMs:null,stats:stats()}}
  const candidates=[],loopVoices=new Map(),liveKeys=new Set();for(const v of voices.values()){
   if(v.intent.rule.loop)loopVoices.set(v.intent.key,v);
   else{liveKeys.add(v.intent.key);candidates.push(candidate(v.intent,l,v))}
  }
  for(const v of scenes.values())candidates.push(candidate(v,l,loopVoices.get(v.key)));
  for(const [key,p] of pending)if(p.due<=now){pending.delete(key);rememberCooldown(key,now+p.rule.cooldownMs);if(liveKeys.has(key))totals.silentDrops++;else candidates.push(candidate(p,l))}
  candidates.sort((a,b)=>b.rank-a.rank||b.gain-a.gain||a.intent.seq-b.intent.seq||lexical(a.intent.key,b.intent.key));
  let remaining=peakBudget;const groups=new Map(),selected=[],keep=new Set();
  for(const c of candidates){const group=c.intent.rule.group,gain=Math.min(c.gain,remaining);
   if(selected.length>=maxVoices||(groups.get(group)??0)>=limits[group]||gain<minGain){if(!c.voice&&!c.intent.rule.loop)totals.silentDrops++;continue}
   remaining=Math.max(0,remaining-gain);groups.set(group,(groups.get(group)??0)+1);selected.push({...c,gain});if(c.voice)keep.add(c.voice.id)
  }
  // Stops before gains and starts. Adapter uses short fades and a master
  // limiter as a final bound while old physical nodes retire.
  for(const [id] of voices)if(!keep.has(id)){actions.push(stopAction(id));voices.delete(id)}
  for(const c of selected)if(c.voice){const v=c.voice;v.intent=c.intent;if(Math.abs(v.gain-c.gain)>1e-6||Math.abs(v.pan-c.pan)>1e-6){v.gain=c.gain;v.pan=c.pan;actions.push({op:'gain',id:v.id,gain:v.gain,pan:v.pan,rampMs:60});totals.gainChanges++}}
  for(const c of selected)if(!c.voice){const r=c.intent.rule,id='sound'+serial++,v={id,intent:c.intent,gain:c.gain,pan:c.pan,end:r.loop?Infinity:now+r.durationMs};voices.set(id,v);actions.push({op:'start',id,clip:r.clip,type:r.type,group:r.group,loop:!!r.loop,gain:v.gain,pan:v.pan,durationMs:r.durationMs,count:c.intent.count});totals.starts++}
  let next=Infinity;for(const p of pending.values())next=Math.min(next,p.due);for(const v of voices.values())next=Math.min(next,v.end);
  return {actions,nextWakeMs:finite(next)?next:null,stats:stats()}
 }
 function hasAudibleScene(listener){const l=listenerData(listener);if(muted||!l.audible)return false;for(const v of scenes.values())if(candidate(v,l).gain>=minGain)return true;return false}
 function stats(){const groups={};let gain=0;for(const v of voices.values()){groups[v.intent.rule.group]=(groups[v.intent.rule.group]??0)+1;gain+=v.gain}return {...totals,voices:voices.size,pending:pending.size,scenes:scenes.size,cooldowns:cooldown.size,groups,peakGain:gain,muted}}
 function clear(nowMs){at(nowMs);const actions=[...voices.keys()].map(id=>stopAction(id));voices.clear();pending.clear();scenes.clear();cooldown.clear();return {actions,nextWakeMs:null,stats:stats()}}
 function setMuted(value,nowMs){at(nowMs);muted=!!value;return muted}
 return Object.freeze({emit,setScene,flush,ended,clear,setMuted,hasAudibleScene,stats})
}
