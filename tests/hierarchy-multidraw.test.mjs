import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {packSharedSources,sharedDrawTables,createSharedDraw} from '../packages/view3d/hierarchy-multidraw.js';
function source(v,offset=0){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Uint16Array.from({length:v*3},(_,i)=>i+offset),3,true));g.setAttribute('normal',new T.BufferAttribute(Int8Array.from({length:v*3},(_,i)=>i%127),3,true));g.setIndex(new T.BufferAttribute(Uint16Array.from([0,1,2,v-1,1,0]),1));return {geo:g,fine:true,bounds:[0,0,0,1,1,1],color:[.25,.5,.75]}}
test('shared packed source ranges preserve attributes and every local index, including uint32 offsets',()=>{
 for(const big of [false,true]){const a=source(big?65535:3),b=source(4,21),p=packSharedSources([a,b]);assert.ok(p.ix instanceof (big?Uint32Array:Uint16Array));assert.equal(p.records.length,2);
 for(const r of p.records){const g=r.data.geo;assert.deepEqual(p.p.subarray(r.v*3,(r.v+r.vertices)*3),g.attributes.position.array);assert.deepEqual(p.n.subarray(r.v*3,(r.v+r.vertices)*3),g.attributes.normal.array);assert.deepEqual(Array.from(p.ix.subarray(r.i,r.i+r.count),x=>x-r.v),Array.from(g.index.array))}
 }
});
test('draw ID / instance ID table matches per-source owner and part ranges',()=>{
 const a=source(4),b=source(5),p=packSharedSources([a,b]);
 const groups=new Map([[a,{count:3,spans:[{parts:[5,7],owner:2},{parts:[4],owner:9}]}],[b,{count:2,spans:[{parts:[8,3],owner:6}]}]]);
 const t=sharedDrawTables(p.records,groups,4);assert.deepEqual([...t.counts],[6,6]);assert.deepEqual([...t.starts],[0,6]);assert.deepEqual([...t.instances],[3,2]);assert.equal(t.bounds[3],0);assert.equal(t.bounds[15],3);assert.equal(t.width,4);assert.equal(t.height,2);assert.deepEqual([...t.poses.slice(0,10)],[5,2,7,2,4,9,8,6,3,6]);assert.throws(()=>sharedDrawTables(p.records,groups,1),/capacity/);
});
test('shared geometry aliases original buffers, repacks with local indices and releases inactive data',()=>{
 const scene=new T.Scene(),palette={poses:{value:null},owners:{value:null}},s=createSharedDraw(scene,palette,{capabilities:{maxTextureSize:512}}),a=source(4),b=source(5),known=[a,b],group=d=>({data:d,count:1,spans:[{parts:[0],owner:0}]});
 const original=[...b.geo.index.array];s.sync(new Map([[0,group(a)],[1,group(b)]]),known);assert.equal(a.geo.attributes.position.array.buffer,b.geo.attributes.position.array.buffer);assert.equal(b.poolBase,4);assert.deepEqual([...b.geo.index.array].map(v=>v-4),original);assert.equal(s.stats().logicalFineDraws,2);assert.equal(scene.children.length,1);
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader};scene.children[0].material.onBeforeCompile(shader);assert.ok(shader.vertexShader.includes('gl_DrawID'));assert.ok(shader.vertexShader.includes('gl_InstanceID'));assert.ok(shader.vertexShader.includes('#undef USE_BATCHING'));
 s.sync(new Map([[1,group(b)]]),known);assert.equal(b.poolBase,0);assert.equal(a.poolBase,undefined);assert.deepEqual([...b.geo.index.array],original);assert.notEqual(a.geo.attributes.position.array.buffer,b.geo.attributes.position.array.buffer);s.clear(known);assert.equal(scene.children.length,0);assert.equal(b.poolBase,undefined);assert.deepEqual([...b.geo.index.array],original);
});
