// Isolate broad-phase certificate work from rendering and generation.
// Optional argument: previous checkout root for full builder comparison.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {buildToyTown,halfExtents} from '../packages/model/index.js';
import {aabbGridSeparated} from '../packages/model/aabb-certificate.js';
import {CONTACT_EPS as eps} from '../packages/model/solid-overlap.js';
const fixture=name=>JSON.parse(readFileSync(new URL('../content/examples/'+name,import.meta.url))).cells;
const reference=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2],'packages/model/index.js'))):null;
function timed(fn,n=25){const ts=[];let value;for(let i=0;i<n+5;i++){const t=performance.now();value=fn();if(i>=5)ts.push(performance.now()-t)}return {value,median:+ts.sort((a,b)=>a-b)[Math.floor(n/2)].toFixed(3)}}
function xSweep(pieces,halfOf,broad){const ordered=pieces.map(p=>{const h=halfOf(p);return {p,h,lo:p.position[0]-h[0],hi:p.position[0]+h[0]}}).sort((a,b)=>a.lo-b.lo);let active=[];
 for(const q of ordered){active=active.filter(p=>p.hi>=q.lo-eps);for(const p of active)if(broad(q.p,p.p,q.h))return false;active.push(q)}return true}
const corridor=Array.from({length:3000},(_,i)=>({position:[0,(i%15)*.4+.2,(Math.floor(i/15)-100)*.4],size:[.3,.3,.3],rotation:0,tilt:0}));
for(const [name,cells] of [['stress',fixture('toy-stress-plan.json')],['storybook',fixture('storybook-village-plan.json')],['synthetic corridor',null]]){
 const pieces=cells?buildToyTown(cells).model.pieces:corridor,halves=new Map(pieces.map(p=>[p,halfExtents(p)])),half=p=>halves.get(p);let calls=0;
 const broad=(a,b,h)=>{calls++;const bh=half(b),ap=a.position,bp=b.position;return !(h[0]+bh[0]-Math.abs(ap[0]-bp[0])<=eps||h[1]+bh[1]-Math.abs(ap[1]-bp[1])<=eps||h[2]+bh[2]-Math.abs(ap[2]-bp[2])<=eps)};
 const before=timed(()=>{calls=0;const success=xSweep(pieces,half,broad);return {success,calls}},name==='synthetic corridor'?9:25);
 const after=timed(()=>{calls=0;const success=aabbGridSeparated(pieces,half,broad,eps);return {success,calls}});
 assert.equal(after.value.success,before.value.success);
 console.log(JSON.stringify({name,pieces:pieces.length,before,after}));
 if(cells&&reference){
  const a=timed(()=>reference.buildToyTown(cells),9),b=timed(()=>buildToyTown(cells),9);
  assert.deepEqual(a.value,b.value);console.log(JSON.stringify({name,fullBuildBefore:a.median,fullBuildAfter:b.median}));
 }
}
