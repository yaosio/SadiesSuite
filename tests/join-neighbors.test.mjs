import test from 'node:test';import assert from 'node:assert/strict';
import {halfExtents} from '../packages/model/index.js';
import {CONTACT_EPS as eps} from '../packages/model/solid-overlap.js';
import {potentialNeighbors,curvedCandidates} from '../packages/model/join-neighbors.js';
const eligible=p=>['sphere','block','slab'].includes(p.shape)&&!p.art?.length,finish=p=>p.color;
const boxes=pieces=>pieces.map(p=>{const h=halfExtents(p);return {p,min:p.position.map((v,i)=>v-h[i]),max:p.position.map((v,i)=>v+h[i])}}).sort((a,b)=>a.min[0]-b.min[0]);
function previousNeighbors(pieces){
 const list=boxes(pieces),neighbors=new Map(pieces.map(p=>[p.id,[]]));let active=[];
 for(const a of list){active=active.filter(b=>b.max[0]-a.min[0]>eps);for(const b of active)if([1,2].every(i=>Math.min(a.max[i],b.max[i])-Math.max(a.min[i],b.min[i])>eps)){neighbors.get(a.p.id).push(b.p);neighbors.get(b.p.id).push(a.p)}active.push(a)}
 return neighbors;
}
function previousCurved(pieces){
 const list=boxes(pieces.filter(eligible)),pairs=[];let active=[];
 for(const a of list){active=active.filter(b=>b.max[0]+eps>=a.min[0]);for(const b of active)if((a.p.shape==='sphere'||b.p.shape==='sphere')&&finish(a.p)===finish(b.p)&&[1,2].every(i=>Math.min(a.max[i],b.max[i])+eps>=Math.max(a.min[i],b.min[i])))pairs.push([b.p,a.p]);active.push(a)}
 return pairs.sort((a,b)=>a[0].id.localeCompare(b[0].id)||a[1].id.localeCompare(b[1].id));
}
const check=pieces=>{
 assert.deepEqual(potentialNeighbors(pieces,halfExtents,eps),previousNeighbors(pieces));
 assert.deepEqual(curvedCandidates(pieces,halfExtents,eligible,finish,eps),previousCurved(pieces));
};
test('grid join candidates preserve exact original X-sweep pairs, orientation and ordering',()=>{
 let seed=31221;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let sample=0;sample<400;sample++){
  const pieces=Array.from({length:8+Math.floor(rand()*40)},(_,i)=>({id:'p'+i,position:Array.from({length:3},()=>Math.floor(rand()*9)-4+rand()),size:Array.from({length:3},()=>.125+rand()*3),shape:['sphere','block','slab','cylinder'][Math.floor(rand()*4)],color:rand()<.8?'sage':'wood',rotation:Math.floor(rand()*4),tilt:Math.floor(rand()*4),art:rand()<.1?[{}]:[]}));
  if(sample%2===0){pieces[1].position=[...pieces[0].position];pieces[1].shape='sphere'}
  check(pieces);
 }
 for(const base of [-100,-3,-1,0,1,25,99])for(const axis of [0,1,2])for(const delta of [-eps*2,-eps,-eps*.999,0,eps,eps*2]){
  const a=[base,.5,base],b=[...a];b[axis]+=.5+delta;
  check([a,b,a].map((position,i)=>({id:'p'+i,position,size:[.5,.5,.5],shape:i===1?'block':'sphere',color:'sage',rotation:0,tilt:0})));
 }
});
