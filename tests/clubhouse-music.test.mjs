import test from 'node:test';
import assert from 'node:assert/strict';
import {makeComposer} from '../packages/model/clubhouse-theme-composer.js';
import {createClubhouseMusicComposer,createMusicDirector,musicDuck} from '../packages/model/music-director.js';

test('authorized Clubhouse phrase stream exactly preserved across pieces',()=>{
 for(const seed of [1,2027,91342]){const original=makeComposer(seed),wrapped=createClubhouseMusicComposer(seed);
 for(let i=0;i<250;i++){const a=original.next(),b=wrapped.nextBar();assert.deepEqual(b.notes,a.notes);assert.equal(b.duration,a.secs);assert.equal(b.gap,!!a.gap);assert.equal(b.beat,60/(original.now()?.bpm??76))}
 assert.ok(wrapped.stats().pieces>1);assert.equal(wrapped.stats().bars,250)}
});
test('half-hour audio-clock streams preserve every scheduled note without cap drops',()=>{
 for(const seed of [1,2,3,4,5]){const d=createMusicDirector({seed});let t=0,polls=0;
  while(t<1800&&polls++<10000){const r=d.poll(t);assert.ok(r.nextWakeSec>t);assert.ok(r.stats.scheduled<=64);t=r.nextWakeSec}
  const s=d.stats();assert.ok(t>=1800);assert.ok(s.scheduledNotes>2000);assert.equal(s.capDrops,0);assert.equal(s.lateDrops,0)}
});
test('music yields to meaningful SFX, silence cancels notes, resume skips backlog',()=>{
 const d=createMusicDirector({seed:2027});let r=d.poll(0);assert.equal(r.stats.gain,.2);assert.ok(r.actions.some(a=>a.op==='note'));assert.ok(r.actions.some(a=>a.op==='tempo'));
 r=d.poll(.1,{sfxStats:{groups:{construction:1}}});assert.equal(r.stats.gain,.124);assert.equal(musicDuck({groups:{construction:1,discovery:1}}),.38);
 r=d.poll(.2,{audible:false});assert.equal(r.stats.gain,0);assert.equal(r.stats.scheduled,0);assert.equal(r.nextWakeSec,null);assert.ok(r.actions.some(a=>a.op==='cancel'));
 r=d.poll(9999);assert.ok(r.actions.filter(a=>a.op==='note').every(a=>a.at>=9999));assert.equal(r.stats.restarts,2);assert.ok(r.stats.scheduled<=64);
});
