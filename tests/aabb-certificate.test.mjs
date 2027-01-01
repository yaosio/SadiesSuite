import test from 'node:test';
import assert from 'node:assert/strict';
import {halfExtents} from '../packages/model/index.js';
import {aabbGridSeparated} from '../packages/model/aabb-certificate.js';
import {CONTACT_EPS as eps} from '../packages/model/solid-overlap.js';
const broad=(a,b,h=halfExtents(a))=>{const bh=halfExtents(b);return h.every((x,i)=>x+bh[i]-Math.abs(a.position[i]-b.position[i])>eps)};
const exact=pieces=>pieces.every((p,i)=>pieces.slice(0,i).every(q=>!broad(p,q)));
const separated=pieces=>aabbGridSeparated(pieces,halfExtents,broad,eps);
const p=(position,size=[.5,.5,.5],rotation=0,tilt=0)=>({position,size,rotation,tilt});
test('unit grid certificate exactly matches all-pairs broad predicate including near-boundary contacts',()=>{
 for(const base of [-100,-3,-1,0,1,25,99])for(const axis of [0,1,2])for(const delta of [-eps*2,-eps,-eps*.999,0,eps,eps*2]){
  const a=[base,.5,base],b=[...a];b[axis]+=.5+delta;
  const pieces=[p(a),p(b)];assert.equal(separated(pieces),exact(pieces),[base,axis,delta].join('/'));
 }
 let state=52391;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 for(let sample=0;sample<400;sample++){
  const n=8+Math.floor(rand()*35),pieces=Array.from({length:n},()=>p(Array.from({length:3},()=>Math.floor(rand()*40)-20+rand()),Array.from({length:3},()=>.125+rand()*4),Math.floor(rand()*4),Math.floor(rand()*4)));
  if(sample%2===0){const a=pieces[0],b=pieces[1];b.position=[...a.position]}
  assert.equal(separated(pieces),exact(pieces),String(sample));
 }
});
test('grid handles negative squares, large footprints, duplicate bucket visits and widely spaced pieces',()=>{
 const a=p([-3,1,-3],[5,.5,5]),b=p([-3,2,-3],[5,.5,5]);let calls=0;
 assert.equal(aabbGridSeparated([a,b],halfExtents,(...args)=>{calls++;return broad(...args)},eps),true);assert.equal(calls,1);
 assert.equal(separated([a,p([-5,1,-5])]),false);
 assert.equal(separated([]),true);
 const corridor=Array.from({length:3000},(_,i)=>p([0,(i%15)*.4+.2,(Math.floor(i/15)-100)*.4],[.3,.3,.3]));
 assert.equal(separated(corridor),true);
 corridor[2999]=p(corridor[0].position,[.3,.3,.3]);assert.equal(separated(corridor),false);
});

test('story bands reject vertically remote pairs without changing touching/overlap candidates',()=>{
 const tower=Array.from({length:45},(_,i)=>p([0,1+i*2,0],[.5,.5,.5]));
 let calls=0;assert.equal(aabbGridSeparated(tower,halfExtents,(...v)=>{calls++;return broad(...v)},eps),true);
 assert.equal(calls,0,'well-separated stories have no candidate pair');
 const a=p([0,1.999999,0],[.5,.5,.5]),b=p([0,2.000001,0],[.5,.5,.5]);
 assert.equal(separated([a,b]),false);
 assert.equal(separated([...tower,p(tower[26].position)]),false);
});
