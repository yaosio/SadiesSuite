import test from 'node:test';import assert from 'node:assert/strict';
import {createOwnerBVH} from '../packages/view3d/hierarchy-spatial.js';
import {translatedBoundsClass} from '../packages/view3d/geometry-hierarchy-cut.js';
test('plane-mask hierarchy agrees with exhaustive independent owner classification after moves',()=>{
 const records=[];let seed=9128;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
 for(let i=0;i<2000;i++){let x=rand()*400-200,y=rand()*20,z=rand()*400-200;records.push({index:i,bounds:[x,y,z,x+rand()*12+.1,y+rand()*28+.1,z+rand()*12+.1]})}
 const t=createOwnerBVH(records);
 for(let k=0;k<50;k++){let a=rand()*80-40,b=rand()*80-40;const planes=[[1,0,0,40-a],[-1,0,0,40+a],[0,1,0,1],[0,-1,0,30],[0,0,1,40-b],[0,0,-1,40+b]];if(k%2){const r=records[k];r.bounds=r.bounds.map((v,i)=>v+(i%3===0?30:0));t.update(r.index,r.bounds)}
  const q=t.query(planes),oracle=records.map(r=>({...r,cls:translatedBoundsClass(r.bounds,0,0,0,planes)})).filter(r=>r.cls);assert.deepEqual(q.visible,oracle);assert.ok(q.planes<records.length*6)
 }
});
