import test from 'node:test';import assert from 'node:assert/strict';
import {createConservativeOcclusion} from '../packages/view3d/conservative-occlusion.js';
test('complete depth coverage only; never hides partially visible or near geometry',()=>{
 const o=createConservativeOcclusion(32,32);o.face([[2,2,1],[28,2,1],[28,28,2],[2,28,2]]);
 assert.equal(o.hidden(6,6,24,24,3),true);assert.equal(o.hidden(1,6,24,24,3),false);assert.equal(o.hidden(6,6,24,24,1.7),false);assert.equal(o.hidden(6,6,24,24,1.9),true);o.clear();assert.equal(o.hidden(6,6,24,24,3),false)
});
test('holes, triangles, and convexity are conservative',()=>{
 const o=createConservativeOcclusion(32,32);o.face([[1,1,1],[31,1,1],[1,31,1]]);assert.equal(o.hidden(4,4,8,8,2),true);assert.equal(o.hidden(18,18,28,28,2),false);
 o.clear();assert.equal(o.face([[1,1,1],[31,1,1],[18,18,1],[31,31,1],[1,31,1]]),0);assert.equal(o.hidden(3,3,9,9,2),false)
});
