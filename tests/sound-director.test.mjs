import test from 'node:test';import assert from 'node:assert/strict';
import {createSoundDirector,DEFAULT_SOUND_EVENTS} from '../packages/model/sound-director.js';
const listener={position:[0,0],right:[1,0]},start=r=>r.actions.filter(a=>a.op==='start'),stops=r=>r.actions.filter(a=>a.op==='stop');
test('quiet idle has no scheduled work; one coalesced construction cue and no per-frame work',()=>{
 const d=createSoundDirector();assert.deepEqual(d.flush(0,listener).actions,[]);assert.equal(d.flush(0,listener).nextWakeMs,null);
 for(let i=0;i<20;i++)assert.equal(d.emit({type:'build.house',position:[1,1],count:1},i),true);
 const wait=d.flush(20,listener);assert.equal(wait.nextWakeMs,30);assert.equal(wait.actions.length,0);
 const ready=d.flush(30,listener);assert.equal(start(ready).length,1);assert.equal(start(ready)[0].count,20);assert.ok(ready.stats.peakGain<=.80);assert.equal(ready.stats.coalesced,19);
 const quiet=d.flush(40,listener);assert.equal(quiet.actions.length,0);assert.equal(quiet.nextWakeMs,450);
 assert.equal(d.emit({type:'build.house',position:[1,1]},41),false);
 // A slow sample cannot silently exceed the nominal logical voice limit.
 const end=d.flush(450,listener);assert.deepEqual(stops(end).map(x=>x.fadeMs),[0]);assert.equal(end.nextWakeMs,null);assert.equal(end.stats.voices,0)
});
test('overload preserves meaningful cues, bounds groups, total normalized gain and pending storage',()=>{
 const d=createSoundDirector();
 for(let i=0;i<10000;i++)d.emit({type:'actor.step',position:[i*4,0],source:'walker'+i},0);
 for(let i=0;i<20;i++)d.emit({type:'build.house',position:[i*4,0]},0);
 d.emit({type:'world.transform',source:'race0',position:[0,1]},0);
 d.emit({type:'ui.undo'},0);d.emit({type:'ui.select'},0);
 const first=d.flush(0,listener);assert.equal(start(first).length,2);assert.ok(first.stats.pending<=64);
 const burst=d.flush(100,listener);assert.ok(start(burst).some(x=>x.type==='world.transform'));assert.ok(burst.stats.voices<=8);assert.ok(burst.stats.groups.construction<=3);assert.ok((burst.stats.groups.actor??0)<=2);assert.ok(burst.stats.peakGain<=.800000001);assert.ok(burst.stats.capacityDrops>9900);assert.ok(burst.stats.cooldowns<=256)
});
test('herd is one scene-level voice, spatial movement changes gain/pan without respawn',()=>{
 const d=createSoundDirector();assert.equal(d.setScene({type:'actor.herd',source:'herd0',active:true,count:80,position:[4,0]},0),true);
 const a=d.flush(0,listener);assert.equal(start(a).length,1);assert.equal(start(a)[0].count,80);assert.equal(start(a)[0].loop,true);assert.ok(start(a)[0].pan>0);assert.equal(a.nextWakeMs,null);
 d.setScene({type:'actor.herd',source:'herd0',active:true,count:128,position:[-4,0]},10);
 const b=d.flush(10,listener);assert.equal(start(b).length,0);assert.equal(b.actions.filter(x=>x.op==='gain').length,1);assert.ok(b.actions[0].pan<0);assert.equal(b.actions[0].id,start(a)[0].id);assert.equal(b.stats.scenes,1);assert.equal(b.stats.voices,1);
 const c=d.flush(20,{position:[100,100],right:[1,0]});assert.equal(stops(c).length,1);assert.equal(c.nextWakeMs,null);assert.equal(c.stats.scenes,1);
 const back=d.flush(30,listener);assert.equal(start(back).length,1);
 d.setScene({type:'actor.herd',source:'herd0',active:false},40);const end=d.flush(40,listener);assert.equal(stops(end).length,1);assert.equal(end.stats.voices,0);assert.equal(end.stats.scenes,0)
});
test('prioritized discovery preempts lower ambient voices without stacking; ambiance resumes on expiry',()=>{
 const d=createSoundDirector({maxVoices:2});
 d.setScene({type:'town.breeze',source:'wind',active:true},0);
 d.setScene({type:'nature.birds',source:'birds',active:true,position:[0,0]},0);
 const a=d.flush(0,listener);assert.equal(start(a).length,2);
 d.emit({type:'world.autonomous',source:'path2',position:[0,0]},10);
 const b=d.flush(60,listener);assert.equal(start(b).length,1);assert.equal(start(b)[0].type,'world.autonomous');assert.equal(stops(b).length,1);assert.equal(b.actions[0].op,'stop');assert.equal(b.stats.voices,2);assert.equal(b.nextWakeMs,760);
 const end=d.flush(760,listener);assert.equal(end.stats.voices,2);assert.equal(start(end).length,1);assert.equal(end.nextWakeMs,null)
});
test('distance, stereo orientation, hidden/mute and silence never cause a delayed burst',()=>{
 const d=createSoundDirector();d.emit({type:'build.house',position:[1000,0]},0);d.emit({type:'nature.decorate',position:[3,0]},0);
 const a=d.flush(40,{position:[0,0],right:[-1,0]});assert.deepEqual(start(a).map(x=>x.type),['nature.decorate']);assert.ok(start(a)[0].pan<0);
 d.emit({type:'world.transform',source:'region',position:[0,0]},41);const hidden=d.flush(42,{audible:false});assert.equal(stops(hidden).length,1);assert.equal(hidden.stats.pending,0);assert.equal(hidden.nextWakeMs,null);assert.equal(start(d.flush(500,listener)).length,0);
 d.setMuted(true,501);assert.equal(d.emit({type:'ui.select'},501),false);assert.equal(d.flush(502,listener).nextWakeMs,null);d.setMuted(false,503);assert.equal(d.flush(503,listener).actions.length,0)
});
test('same live one-shot source cannot layer; invalid producer cannot bypass policy',()=>{
 const d=createSoundDirector();d.emit({type:'build.house',position:[0,0]},0);assert.equal(start(d.flush(30,listener)).length,1);
 d.emit({type:'build.house',position:[0,0]},130);const b=d.flush(160,listener);assert.equal(start(b).length,0);assert.equal(b.stats.voices,1);
 assert.equal(d.emit({type:'actor.herd'},170),false);assert.equal(d.setScene({type:'ui.select',source:'x',active:true},170),false);assert.equal(d.emit({type:'song-from-game'},170),false);
 const end=d.clear(180);assert.equal(stops(end).length,1);assert.equal(end.nextWakeMs,null);assert.equal(end.stats.voices,0)
});
test('identical semantic stream yields identical decisions and custom rules need no gameplay edits',()=>{
 const rule={type:'test.special',clip:'my-original-cue',group:'special',priority:99,gain:.4,range:0,durationMs:500,windowMs:0,cooldownMs:0,coalesce:'global'};
 const play=()=>{const d=createSoundDirector({rules:[...DEFAULT_SOUND_EVENTS,rule],groupLimits:{ui:2,construction:3,discovery:2,actor:2,traffic:1,ambient:2,special:1}});d.emit({type:'test.special',gain:999,priority:999},0);return d.flush(0,listener)};
 const a=play(),b=play();assert.deepEqual(a,b);assert.equal(start(a)[0].clip,rule.clip);assert.equal(start(a)[0].gain,.4)
});
