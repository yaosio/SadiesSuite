import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnapEngagement,createSnapSound} from '../apps/workshop/snap-feedback.js';
import {emptyDocument,applyCommand,makePiece,assistPlacement} from '../packages/model/index.js';
const cue=(id='p1',assisted=false)=>({targetId:id,kind:'face',normal:[0,1,0],assisted});
test('held contact, jitter, and rapid candidate switches never repeatedly engage',()=>{
 const tracker=createSnapEngagement();
 assert.equal(tracker.update(cue(),0),true);
 assert.equal(tracker.update(cue(),10),false);
 assert.equal(tracker.update(null,40),false);
 assert.equal(tracker.update(cue(),55),false);
 assert.equal(tracker.update(cue('p2'),70),false);
 assert.equal(tracker.update(cue('p3',true),90),false);
 assert.equal(tracker.update(null,200),false);
 assert.equal(tracker.update(cue(),450),true);
});
test('genuine contact-to-magnet lock earns one stronger engagement, not repeated jitter',()=>{
 const tracker=createSnapEngagement();
 assert.equal(tracker.update(cue(),0),true);
 assert.equal(tracker.update(cue('p1',true),20),true);
 assert.equal(tracker.update(cue(),30),false);
 assert.equal(tracker.update(cue('p1',true),40),false);
 assert.equal(tracker.update(cue('p1',true),1000),false);
});
test('unsupported Web Audio safely leaves visual feedback available',()=>{
 const sound=createSnapSound();
 sound.prepare();assert.equal(sound.click(),false);
});
test('a side magnet reports a point on the real shared face, not the ground cursor',()=>{
 const d=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[.11,.5,0]});
 const r=assistPlacement(d,makePiece('block'),{id:null,point:[1.04,0,.07],normal:[0,1,0]});
 assert.equal(r.contact,true);assert.equal(r.kind,'side');assert.deepEqual(r.contactNormal,[1,0,0]);
 assert.ok(Math.abs(r.contactPoint[0]-.61)<1e-6);assert.ok(r.contactPoint[1]>.1&&r.contactPoint[1]<.9);
 const top=assistPlacement(d,makePiece('block'),{id:'p1',point:[.13,1,.01],normal:[0,1,0]});
 assert.equal(top.contact,true);assert.equal(top.contactPoint[1],1);assert.deepEqual(top.contactNormal,[0,1,0]);
});
