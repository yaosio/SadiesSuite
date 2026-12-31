// Exact cold vs incremental checkpoint replay, on deterministic layout edits.
import {buildToyTown,createToyTownBuilder} from '../packages/model/index.js';
import assert from 'node:assert/strict';
const base=Array.from({length:128},(_,i)=>({x:i%12-5,z:Math.floor(i/12)-5,y:0,color:'cream',seed:i*17731,kit:2,house:'h'+i,kind:['room','garden','fence','path'][i%4]}));
const builder=createToyTownBuilder();builder.build(base);
for(const [step,index] of [125,125,125,125,125,0].entries()){
 const cells=base.map((p,i)=>i===index?{...p,seed:p.seed+37+step*593,color:'sage'}:p);
 let t=performance.now();const cold=buildToyTown(cells);const coldMs=performance.now()-t;
 t=performance.now();const hot=builder.build(cells);const hotMs=performance.now()-t;
 assert.deepEqual(hot,cold);
 console.log('plot',index,'cold',coldMs.toFixed(1),'ms; cached',hotMs.toFixed(1),'ms;',builder.stats().replayed+'/'+builder.stats().total,'commands replayed');
}
