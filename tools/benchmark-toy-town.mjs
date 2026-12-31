// Run: node tools/benchmark-toy-town.mjs [absolute path to old model/index.js]
// Optional baseline should be a local checkout of the old version. Every
// timed output is compared exactly; timings are reported, not flaky CI gates.
import {buildToyTown} from '../packages/model/index.js';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const old=process.argv[2]?(await import(pathToFileURL(resolve(process.argv[2])).href)).buildToyTown:null;
const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
for(const n of [1,4,8,12,18]){
 const cells=Array.from({length:n},(_,i)=>({x:i%5,y:0,z:Math.floor(i/5),color:'cream',seed:12345+i,house:'h'+i}));
 const previous=[],current=[];
 buildToyTown(cells);if(old)assert.deepEqual(old(cells),buildToyTown(cells));
 for(let i=0;i<5;i++){
  let baseline;if(old){const t=performance.now();baseline=old(cells);previous.push(performance.now()-t)}
  const t=performance.now(),result=buildToyTown(cells);current.push(performance.now()-t);
  if(old)assert.deepEqual(result,baseline);
 }
 const ms=median(current);
 console.log(n+' rooms, '+(old?median(previous).toFixed(1)+' → ':'')+ms.toFixed(1)+' ms'+(old?' ('+(median(previous)/ms).toFixed(1)+'x; exact same output)':''));
}
