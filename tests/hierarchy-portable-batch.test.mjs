import test from 'node:test';import assert from 'node:assert/strict';import * as T from '../vendor/three.module.min.js';
import {packPortableAtlas,planPortableBatches,createPortableBatch} from '../packages/view3d/hierarchy-portable-batch.js';
function source(n,offset=0){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Uint16Array.from({length:n*3},(_,i)=>offset+i),3,true));g.setAttribute('normal',new T.BufferAttribute(Int8Array.from({length:n*3},(_,i)=>i%127-63),3,true));g.setIndex(new T.BufferAttribute(Uint16Array.from([0,1,2,n-1,1,0]),1));return {geo:g,fine:true,bounds:[0,0,0,2,3,4],color:[.2,.4,.6]}}
function verify(records,atlas,p){const expected=[],got=[];for(const g of records)for(const s of g.spans)for(const id of s.parts){const r=atlas.records.get(g.data);for(const j of g.data.geo.index.array)expected.push([id,s.owner,r.v+j-(g.data.portableBase??0),r.id].join(':'))}
 for(const b of p.plans)for(let k=0;k<b.owners.length;k++)for(const j of b.index){assert.ok(j<65535);const shift=p.directory.shift,a=p.pageTable[b.offset+(j>>>shift)],id=a>>>16,r=p.directory.map.get(id).source,v=r.v+(a&65535)+(j&(p.directory.size-1));got.push([id,b.owners[k],v,r.id].join(':'))}
 assert.deepEqual(got.sort(),expected.sort());
}
test('paged indexed topology matches source/part/owner exactly with different visibility masks',()=>{
 const a=source(35),b=source(65,300),atlas=packPortableAtlas([a,b],512);
 const records=[{data:a,count:4,spans:[{owner:1,parts:[3,5]},{owner:4,parts:[3,6]}]},{data:b,count:3,spans:[{owner:1,parts:[7,8]},{owner:4,parts:[7]}]}];
 const p=planPortableBatches(records,atlas,512);verify(records,atlas,p);assert.equal(p.plans.length,3);assert.equal(p.triangleInstances,14);for(const d of [a,b]){const r=atlas.records.get(d),p=d.geo.attributes.position.array,n=d.geo.attributes.normal.array;for(let i=0;i<r.vertices;i++){const k=r.v+i,packed=atlas.position[k*4+3];assert.deepEqual(atlas.position.subarray(k*4,k*4+3),p.subarray(i*3,i*3+3));assert.equal((packed&255)<<24>>24,n[i*3]);assert.equal((packed>>>8)<<24>>24,n[i*3+1]);assert.equal(atlas.normal[k],n[i*3+2])}}
});
test('portable batches split before the fixed primitive restart index, including pathological large parts',()=>{
 const a=source(65504),atlas=packPortableAtlas([a],2048),records=[{data:a,count:2,spans:[{owner:0,parts:[0,1]}]}],p=planPortableBatches(records,atlas,2048);
 assert.equal(p.plans.length,2);assert.ok(p.plans.every(g=>Math.max(...g.index)<65535));verify(records,atlas,p);
});
test('source aliases survive changed visibility, and fallback restores independent local indices',()=>{
 const a=source(33),b=source(51,200),all=[a,b],scene=new T.Scene(),p={poses:{value:null},owners:{value:null}},r=createPortableBatch(scene,p,{capabilities:{maxTextureSize:2048}}),g=(data,parts,owner)=>({data,count:parts.length,spans:[{parts,owner}]});
 const originalA=[...a.geo.index.array],originalB=[...b.geo.index.array];r.sync(new Map([['a',g(a,[2,4],1)],['b',g(b,[3],1)]]),all);assert.equal(a.geo.attributes.position.array.buffer,b.geo.attributes.position.array.buffer);assert.equal(a.geo.index.array.buffer,b.geo.index.array.buffer);assert.equal(r.stats().portableBatches,1);
 r.sync(new Map([['b',g(b,[3],2)]]),all);assert.equal(a.portableBase,undefined);assert.deepEqual([...a.geo.index.array],originalA);assert.equal(b.portableBase,0);assert.deepEqual([...b.geo.index.array],originalB);
 r.clear(all);assert.equal(scene.children.length,0);assert.deepEqual([...b.geo.index.array],originalB);assert.equal(b.portableBase,undefined);
});

test('stable directory and part ranges reuse buffer identities when owner masks change',()=>{
 const a=source(65),b=source(34,200),atlas=packPortableAtlas([a,b],512);
 const allParts=[{id:0,data:a},{id:1,data:a},{id:2,data:b}];
 const x=[{data:a,count:3,spans:[{owner:0,parts:[0,1]},{owner:1,parts:[0]}]},{data:b,count:1,spans:[{owner:1,parts:[2]}]}];
 const p=planPortableBatches(x,atlas,512,{allParts});verify(x,atlas,p);
 const y=[{data:a,count:3,spans:[{owner:2,parts:[0,1]},{owner:3,parts:[0]}]},{data:b,count:1,spans:[{owner:3,parts:[2]}]}];
 const q=planPortableBatches(y,atlas,512,{allParts,previous:p});verify(y,atlas,q);assert.equal(q.directory,p.directory);assert.equal(q.reusedGroups,3);assert.deepEqual(q.plans.map(b=>b.index),p.plans.map(b=>b.index));
 const z=[{data:a,count:2,spans:[{owner:1,parts:[0,1]}]},{data:b,count:1,spans:[{owner:1,parts:[2]}]}];const r=planPortableBatches(z,atlas,512,{allParts,previous:q});verify(z,atlas,r);assert.equal(r.directory,q.directory);assert.equal(r.plans.length,1);assert.equal(r.reusedRanges,3)
});
