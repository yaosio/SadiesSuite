import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {gunzipSync} from 'node:zlib';
import {decodeHierarchyPack} from '../packages/view3d/hierarchy-codec.js';import {MeshoptDecoder} from '../vendor/meshopt_decoder.mjs';
const base=new URL('../content/storybook-assets/tableware-hierarchy/',import.meta.url);
function triangleKeys(b,d){const a=new Uint8Array(b),view=new DataView(b),o=d.offsets,keys=[];const vertices=Array.from({length:d.vertices},(_,i)=>Array.from([...a.subarray(o[0]+i*6,o[0]+i*6+6),...a.subarray(o[1]+i*3,o[1]+i*3+3),...a.subarray(o[2]+i*3,o[2]+i*3+3)]).join(','));const vertex=i=>{assert.ok(i<vertices.length);return vertices[i]};
 for(let i=0;i<d.indices;i+=3){const f=j=>d.index32?view.getUint32(o[3]+j*4,true):view.getUint16(o[3]+j*2,true),v=[vertex(f(i)),vertex(f(i+1)),vertex(f(i+2))];keys.push([v.join('/'),[v[1],v[2],v[0]].join('/'),[v[2],v[0],v[1]].join('/')].sort()[0])}return keys.sort()
}
test('all codec packets decode through browser decoder with unchanged attributed oriented triangles',async()=>{
 const manifest=JSON.parse(await readFile(new URL('tableware-hierarchy.json',base),'utf8')),spec=JSON.parse(await readFile(new URL('tableware-codec.json',base),'utf8'));assert.equal(spec.sourceHash,manifest.sourceHash);await MeshoptDecoder.ready;assert.ok(MeshoptDecoder.supported);
 const descriptors=[...manifest.nodes.map(n=>n.geometry),...manifest.fine.filter(Boolean),...Object.values(manifest.leafExact)];
 for(const [id,p] of Object.entries(spec.packs)){const original=Uint8Array.from(gunzipSync(await readFile(new URL(manifest.packs[id].file.split('?')[0],base)))).buffer,encoded=Uint8Array.from(gunzipSync(await readFile(new URL(p.file.split('?')[0],base)))).buffer,decoded=decodeHierarchyPack(encoded,p,MeshoptDecoder);assert.equal(decoded.byteLength,original.byteLength);
  for(const d of descriptors.filter(d=>d.pack===+id))assert.deepEqual(triangleKeys(decoded,d),triangleKeys(original,d))
 }
});
test('codec rejects bad length and invalid output bounds',()=>{
 assert.throws(()=>decodeHierarchyPack(new ArrayBuffer(2),{encodedBytes:1},MeshoptDecoder),/length/);
 assert.throws(()=>decodeHierarchyPack(new ArrayBuffer(4),{encodedBytes:4,decodedBytes:4,records:[[[0,2,3,4],3,3,2,0,2,2]]},MeshoptDecoder),/outside/)
});
