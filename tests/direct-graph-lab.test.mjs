import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBuildingCage,beginCagePull,cageGrip,cagePoint,advanceCagePull,validCage} from '../packages/model/direct-graph-lab.js';
const line=Array.from({length:24},(_,i)=>[i-12,0]);
const branch=[...Array.from({length:13},(_,i)=>[i-6,0]),...Array.from({length:7},(_,i)=>[-4,i+1]),...Array.from({length:6},(_,i)=>[3,-i-1])];
const court=Array.from({length:81},(_,i)=>[i%9-4,Math.floor(i/9)-4]).filter(([x,z])=>Math.abs(x)>=3||Math.abs(z)>=3);
const wide=Array.from({length:48},(_,i)=>[i%8-4,Math.floor(i/8)-3]);
test('one graph solver pulls arbitrary connected footprints without inverted or overlapping cells',()=>{
 for(const cells of [line,branch,court,wide]){
  const cage=makeBuildingCage(cells),grip=cageGrip(cage,cells.length-2,.55,.65),state=beginCagePull(cage,cage.initial,grip),start=cagePoint(cage.initial,grip);
  const far=cage.initial.length/2-1;let travel=0;for(let i=1;i<=40;i++){const p=advanceCagePull(state,[start[0]+Math.sin(i*.08)*3,start[1]+i*.1]);assert.ok(validCage(cage,p.positions));travel+=p.moved}
  assert.ok(travel>2,JSON.stringify({cells:cells.length,travel}));const d=state.positions.map((n,i)=>n-cage.initial[i]);assert.ok(Math.max(...d)-Math.min(...d)>.5,'not a rigid translation')
 }
});
test('a real barycentric doorway pin stays exactly fixed during a branch pull',()=>{
 const cage=makeBuildingCage(branch),grip=cageGrip(cage,branch.length-1),pin=cageGrip(cage,0,.5,0),state=beginCagePull(cage,cage.initial,grip,pin),before=cagePoint(cage.initial,pin),start=cagePoint(cage.initial,grip);
 let travel=0;for(let i=1;i<=50;i++){const q=advanceCagePull(state,[start[0]+4*Math.sin(i/50),start[1]+i*.065]);assert.ok(validCage(cage,q.positions));const now=cagePoint(q.positions,pin);assert.ok(Math.hypot(now[0]-before[0],now[1]-before[1])<1e-5);travel+=q.moved}
 assert.ok(travel>2)
});
test('a curving strip uses the same cage and maintains its contact certificate over a hook sweep',()=>{
 const k=.044,cage=makeBuildingCage(Array.from({length:35},(_,i)=>[i-17,0]),(x,z)=>[Math.sin(k*x)/k+z*Math.sin(k*x),(Math.cos(k*x)-1)/k+z*Math.cos(k*x)]),grip=cageGrip(cage,34),state=beginCagePull(cage,cage.initial,grip),start=cagePoint(cage.initial,grip);
 let travel=0;for(let i=1;i<=100;i++){const a=i*.07,q=advanceCagePull(state,[start[0]-7*Math.sin(a),start[1]+7*(1-Math.cos(a))]);assert.ok(validCage(cage,q.positions));travel+=q.moved}assert.ok(travel>5)
});

test('a U-shaped building guides its grabbed end around live self-contact using the same mesh constraints',()=>{
 const cells=[...Array.from({length:12},(_,i)=>[i,0]),[11,1],[11,2],...Array.from({length:11},(_,i)=>[10-i,2])],cage=makeBuildingCage(cells),grip=cageGrip(cage,cells.length-1),state=beginCagePull(cage,cage.initial,grip),start=cagePoint(cage.initial,grip);
 let contacts=0,travel=0,blocked=0;
 for(let i=1;i<=100;i++){const target=[start[0]+(i>40?(i-40)*.14:0),start[1]-Math.min(i,40)*.13],q=advanceCagePull(state,target);contacts+=q.contacts;travel+=q.moved;blocked+=+q.blocked;assert.ok(validCage(cage,q.positions))}
 assert.ok(contacts>100);assert.ok(travel>9);assert.equal(blocked,0)
});

test('repeated tight looping pulls on a long building remain movable instead of permanently jamming',()=>{
 let seed=0x33a1;const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32;
 const cage=makeBuildingCage(line);let positions=cage.initial;
 // The original solver became stuck in every direction on the fourth
 // gesture of this deterministic randomized sequence.
 for(let n=0;n<10;n++){
  const cell=n%3===0?23:n%3===1?0:Math.floor(rand()*24),grip=cageGrip(cage,cell,.3+rand()*.4,.3+rand()*.4),state=beginCagePull(cage,positions,grip),start=cagePoint(positions,grip),angle=rand()*Math.PI*2,radius=5+rand()*13;
  for(let i=1;i<=65;i++){const a=angle+i*.1,q=advanceCagePull(state,[start[0]+radius*(Math.sin(a)-Math.sin(angle)),start[1]+radius*(Math.cos(a)-Math.cos(angle))]);assert.ok(validCage(cage,q.positions))}
  positions=state.positions;
  const directions=[];
  for(let k=0;k<8;k++){const trial=beginCagePull(cage,positions,grip),at=cagePoint(positions,grip);let moved=0;for(let j=1;j<=12;j++){const a=k*Math.PI/4,q=advanceCagePull(trial,[at[0]+Math.cos(a)*j*.15,at[1]+Math.sin(a)*j*.15]);moved+=q.moved;assert.ok(validCage(cage,q.positions))}directions.push(moved)}
  assert.ok(Math.max(...directions)>.08,'All eight recovery directions were jammed after gesture '+n);
 }
});

test('swept cage pair reuse produces exact baseline motion, including contacts and pin',()=>{
 for(const cells of [line,branch,wide,[...Array.from({length:12},(_,i)=>[i,0]),[11,1],[11,2],...Array.from({length:11},(_,i)=>[10-i,2])]]){
  const cage=makeBuildingCage(cells),grip=cageGrip(cage,cells.length-1),pin=cageGrip(cage,0,.5,0),a=beginCagePull(cage,cage.initial,grip,pin),b=beginCagePull(cage,cage.initial,grip,pin),at=cagePoint(a.positions,grip);a.contactCache=null;
  for(let i=1;i<=60;i++){const point=[at[0]+4*Math.sin(i*.07),at[1]-5*(1-Math.cos(i*.07))];assert.deepEqual(advanceCagePull(a,point),advanceCagePull(b,point));assert.ok(validCage(cage,b.positions))}
  assert.ok(b.contactCache.stats().rebuilds<60*26)
 }
});
