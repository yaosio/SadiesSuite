import test from 'node:test';import assert from 'node:assert/strict';import * as T from '../vendor/three.module.min.js';
import {planMaskBatches,createMaskBatch} from '../packages/view3d/hierarchy-mask-batch.js';
function source(n){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Uint16Array.from({length:n*3},(_,i)=>i),3,true));g.setAttribute('normal',new T.BufferAttribute(Int8Array.from({length:n*3},(_,i)=>i%127),3,true));g.setAttribute('color',new T.BufferAttribute(Uint8Array.from({length:n*3},(_,i)=>i%255),3,true));g.setIndex(new T.BufferAttribute(Uint16Array.from([0,1,2,n-1,1,0]),1));return {geo:g,exact:true,bounds:[0,0,0,2,3,4]}}
const group=(d,owners)=>({data:d,count:owners.length,spans:owners.map(v=>({owner:v,x:v*10,y:0,z:-v*10}))});
test('mask batching shares exactly matching owner lists with unchanged quantized attributes and topology',()=>{
 const a=source(3),b=source(6),c=source(4),records=[group(a,[2,4]),group(b,[4,2]),group(c,[4])],p=planMaskBatches(records,512);assert.equal(p.groups.length,2);assert.equal(p.triangleInstances,10);
 for(const r of p.sourceRecords){const g=r.data.geo;assert.deepEqual(p.position.subarray(r.offset*3,(r.offset+r.n)*3),g.attributes.position.array);assert.deepEqual(p.normal.subarray(r.offset*3,(r.offset+r.n)*3),g.attributes.normal.array);assert.deepEqual(p.color.subarray(r.offset*3,(r.offset+r.n)*3),g.attributes.color.array);assert.deepEqual([...r.index.subarray(r.start,r.start+r.count)].map(x=>x-r.offset),[...g.index.array])}
 assert.deepEqual([...p.groups[0].instances],[20,0,-20,40,0,-40])
});
test('mask index at uint16 limit upgrades rather than emitting reserved primitive restart vertex',()=>{
 const a=source(65535),b=source(3),p=planMaskBatches([group(a,[0]),group(b,[0])],512);assert.ok(p.groups[0].index instanceof Uint32Array);
});
test('mask pool aliases source arrays, and restores originals on visibility change and fallback',()=>{
 const a=source(4),b=source(5),scene=new T.Scene(),m=createMaskBatch(scene,{}, {capabilities:{maxTextureSize:512}});
 const expected=[...a.geo.index.array],originalB=[...b.geo.index.array];m.sync(new Map([['e1',group(a,[0,1])],['e2',group(b,[1,0])]]),[a,b]);assert.equal(scene.children.length,1);assert.equal(a.geo.attributes.position.array.buffer,b.geo.attributes.position.array.buffer);assert.equal(a.geo.index.array.buffer,b.geo.index.array.buffer);
 m.sync(new Map([['e2',group(b,[0])]]),[a,b]);assert.equal(a.maskBase,undefined);assert.deepEqual([...a.geo.index.array],expected);m.clear([a,b]);assert.deepEqual([...b.geo.index.array],originalB);assert.equal(scene.children.length,0);
});
