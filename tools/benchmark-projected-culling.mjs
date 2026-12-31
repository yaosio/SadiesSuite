// Compare a previous checkout with this checkout, preserving every output.
// Usage: node tools/benchmark-projected-culling.mjs /absolute/old/checkout
import {visibleToyIds as now} from '../packages/view3d/visible-set.js';
import {buildToyTown} from '../packages/model/index.js';
import {townRecipe as currentRecipe} from '../packages/model/toy-town.js';
import {initialView,viewCommand,cameraFrame} from '../packages/camera/index.js';
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const baseline=process.argv[2];if(!baseline)throw Error('Provide the previous checkout directory.');
const {visibleToyIds:old}=await import(pathToFileURL(resolve(baseline,'packages/view3d/visible-set.js')).href);
const {townRecipe:oldRecipe}=await import(pathToFileURL(resolve(baseline,'packages/model/toy-town.js')).href);
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
const queries=[];for(let angle=0;angle<4;angle++)for(let i=0;i<100;i++){
 const state=viewCommand(viewCommand(initialView(),{type:'turn',steps:angle}),{type:'focus',x:Math.sin(i)*20,z:Math.cos(i)*18,height:i%4,zoom:.4+(i%30)/5,range:'toy'}),frame=cameraFrame(state,.45+(i%7)/7),options={padding:i%3,hidden:i%3?[]:['p1','p250'],force:i%4?[]:['p2','p500']};queries.push([state,frame,options]);
}
const fixtures=[];
for(const file of ['storybook-village-plan.json','toy-stress-plan.json']){
 const p=JSON.parse(readFileSync(new URL('../content/examples/'+file,import.meta.url),'utf8')),cells=p.cells??p,snapshot=buildToyTown(cells).model;fixtures.push(cells);
 for(const q of queries)assert.deepEqual(now(snapshot,...q),old(snapshot,...q));
 const measure=fn=>{let sum=0;const t=performance.now();for(const q of queries)sum+=fn(snapshot,...q).length;return [performance.now()-t,sum]},before=[],after=[];
 for(let i=0;i<9;i++){const [a,sa]=measure(old),[b,sb]=measure(now);assert.equal(sa,sb);before.push(a);after.push(b)}
 console.log(file,snapshot.pieces.length,'pieces; 400 exact selection queries; median milliseconds',med(before),med(after),'ratio',med(before)/med(after));
}
fixtures.push(Array.from({length:625},(_,i)=>({x:i%25-12,z:Math.floor(i/25)-12,y:0,color:'cream',seed:i,house:'path'+i,kind:'path',kit:2})));
for(const cells of fixtures){assert.deepEqual(currentRecipe(cells),oldRecipe(cells));const before=[],after=[];
 for(let i=0;i<13;i++){let t=performance.now();oldRecipe(cells);before.push(performance.now()-t);t=performance.now();currentRecipe(cells);after.push(performance.now()-t)}
 console.log(cells.length,'plots; exact entire recipe; median milliseconds',med(before),med(after),'ratio',med(before)/med(after));
}
