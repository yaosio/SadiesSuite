import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {DEFAULT_SOUND_EVENTS,createSoundDirector} from '../packages/model/sound-director.js';
const read=p=>readFileSync(new URL('../content/'+p,import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex');
test('one bounded original SFX bank covers every director clip, with exact PCM and compressed asset checks',()=>{
 const m=JSON.parse(read('sounds/town-sfx.json')),wav=read('sounds/town-sfx.wav'),ogg=read('sounds/town-sfx.ogg');
 assert.equal(m.format,'sadies-original-sfx-atlas-v1');assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt16LE(22),1);assert.equal(wav.readUInt32LE(24),m.sampleRate);assert.equal(wav.readUInt16LE(34),16);assert.equal(wav.readUInt32LE(40),m.frames*2);
 assert.equal(sha(wav),m.pcmSha256);assert.equal(sha(ogg),m.oggSha256);assert.equal(sha(read('sounds/actor-herd-source.wav')),m.herdSourceSha256);
 assert.ok(ogg.length<160000);assert.ok(m.frames*4<4e6);
 assert.deepEqual(Object.keys(m.clips).sort(),DEFAULT_SOUND_EVENTS.map(r=>r.clip).sort());
 let end=0;for(const c of Object.values(m.clips)){assert.ok(Number.isSafeInteger(c.start)&&Number.isSafeInteger(c.frames)&&c.start>=end&&c.frames>0&&c.start+c.frames<=m.frames);end=c.start+c.frames}
});
test('herd is a single compact approved-cat atlas and scenes do not wake for distant inaudible sources',()=>{
 const m=JSON.parse(read('character-sprites/sadie-herd-atlas.json')),a=read('character-sprites/sadie-herd-atlas.webp');
 assert.equal(m.frames,8);assert.equal(m.cols*m.rows,m.frames);assert.equal(sha(a),m.atlasSha256);assert.equal(sha(read('character-sprites/town-character-master.webp')),m.sourceSha256);assert.ok(a.length<180000);
 const d=createSoundDirector();d.setScene({type:'actor.herd',source:'herd1',active:true,position:[120,120],count:12},0);assert.equal(d.hasAudibleScene({position:[0,0]}),false);assert.equal(d.hasAudibleScene({position:[120,120]}),true);d.setMuted(true,0);assert.equal(d.hasAudibleScene({position:[120,120]}),false)
});
