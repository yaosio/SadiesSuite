import test from 'node:test';import assert from 'node:assert/strict';
import {hierarchyCut,residentHierarchyCut,translatedBoundsVisible} from '../packages/view3d/geometry-hierarchy-cut.js';
import {readFile} from 'node:fs/promises';
const meta=JSON.parse(await readFile(new URL('../content/hierarchy-study/greenhouse-hierarchy.json',import.meta.url)));
const {nodes,root}=meta;
function parts(id){const n=nodes[id];return n.parts??n.children.flatMap(parts)}
function check(cut){const p=cut.flatMap(x=>parts(x.id)).sort((a,b)=>a-b);assert.equal(new Set(p).size,p.length);assert.deepEqual(p,[...meta.opaqueParts].sort((a,b)=>a-b));}
test('adaptive cut partitions all opaque source parts at every scale',()=>{let prev=null;for(let scale=.2;scale<3000;scale*=1.12){const t=hierarchyCut(nodes,root,scale,{previous:prev});check(t.out);prev=t.split}const low=hierarchyCut(nodes,root,.01),high=hierarchyCut(nodes,root,1e6);assert.deepEqual(low.out,[{id:root,kind:'proxy'}]);assert.ok(high.out.every(x=>x.kind==='full'));assert.ok(nodes[root].triangles<meta.opaqueTriangles/3)})
test('residency fallback preserves coverage regardless of async ordering',()=>{for(const px of [1,4,12,40,150,1000]){const t=hierarchyCut(nodes,root,px);for(let mask=0;mask<128;mask++){const c=residentHierarchyCut(nodes,root,t.out,p=>p===0||!!(mask&(1<<(p==='master'?6:p))));assert.ok(c.length);check(c)}}})
test('translated bounds are conservatively frustum tested',()=>{const b=[-1,-1,-1,1,1,1],p=[[1,0,0,2],[-1,0,0,2],[0,1,0,2],[0,-1,0,2],[0,0,1,2],[0,0,-1,2]];assert.ok(translatedBoundsVisible(b,2.99,0,0,p));assert.ok(!translatedBoundsVisible(b,3.01,0,0,p))})
test('compressed packs cover all proxy and fine geometry with valid fixed mesh ranges',async()=>{
 const {gunzipSync}=await import('node:zlib'),packs=[];
 for(const p of meta.packs){const buffer=await readFile(new URL('../content/hierarchy-study/'+p.file,import.meta.url));assert.equal(buffer.length,p.packedBytes);const raw=gunzipSync(buffer);assert.equal(raw.length,p.bytes);packs.push(raw)}
 const checkMesh=d=>{const p=packs[d.pack],n=d.vertices*3;assert.ok(d.offsets[0]+n*2<=p.length);assert.ok(d.offsets[1]+n<=p.length);assert.ok(d.offsets[2]+n<=p.length);assert.ok(d.offsets[3]+d.indices*(d.index32?4:2)<=p.length);assert.equal(d.indices%3,0);for(let i=0;i<d.indices;i++){assert.ok((d.index32?p.readUInt32LE(d.offsets[3]+i*4):p.readUInt16LE(d.offsets[3]+i*2))<d.vertices)}};
 for(const n of nodes)checkMesh(n.geometry);for(const m of [...meta.glass,...meta.fine.filter(Boolean)])checkMesh(m);
 const table=packs[meta.sourceMapPack],count=meta.partCount;assert.equal(table.length,count*(64+2));
 for(let i=0;i<count*16;i++)assert.ok(Number.isFinite(table.readFloatLE(i*4)));
 for(const n of nodes.filter(n=>n.parts)){assert.deepEqual(n.fineMeshes,[...new Set(n.parts.map(i=>table.readUInt16LE(count*64+i*2)))].sort((a,b)=>a-b))}
})
