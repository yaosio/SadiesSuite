import test from 'node:test';import assert from 'node:assert/strict';
import {makeBenchmarkTown,benchmarkCounts} from '../apps/workshop/benchmark-fixture.js';
import {loadDirectPlan,packDirectSave,unpackDirectSave,directTop} from '../packages/model/index.js';
test('public large device benchmark is deterministic, checked, and portable',()=>{
 const p=makeBenchmarkTown();assert.deepEqual(benchmarkCounts(p),{houses:43,rooms:490,gardens:84,roads:422});
 assert.ok(p.places[0].cage);assert.ok(Math.max(...p.places[0].cells.map(c=>directTop(p.places[0],c)))>=30);
 assert.deepEqual(loadDirectPlan(unpackDirectSave(packDirectSave(p))),p);
 assert.deepEqual(makeBenchmarkTown(),p);
});
