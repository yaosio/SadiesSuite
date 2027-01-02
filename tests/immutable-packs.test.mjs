import test from 'node:test';import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
const base=new URL('../content/storybook-assets/',import.meta.url);
test('room pack URLs are canonical, content addressed and reusable between fixtures',async()=>{
 const registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),refs=new Map();
 for(const spec of Object.values(registry)){
  const url=new URL(spec.hierarchy,base),m=JSON.parse(await readFile(url));
  for(const pack of m.packs){assert.match(pack.file,/^\.\.\/pack-store\/[0-9a-f]{64}\.bin\.gz$/);const u=new URL(pack.file,url);if(!refs.has(u.href))refs.set(u.href,{codec:false,bytes:pack.packedBytes,raw:pack.bytes,uses:0});const ref=refs.get(u.href);assert.equal(ref.bytes,pack.packedBytes);assert.equal(ref.raw,pack.bytes);ref.uses++}
  if(spec.exactLeaves){const u=new URL(url);u.pathname=u.pathname.replace(/-hierarchy\.json$/,'-codec.json');const c=JSON.parse(await readFile(u));assert.equal(c.sourceHash,m.sourceHash);for(const pack of Object.values(c.packs)){assert.match(pack.file,/^\.\.\/pack-store\/[0-9a-f]{64}\.meshopt\.gz$/);const key=new URL(pack.file,u).href;if(!refs.has(key))refs.set(key,{codec:true,bytes:pack.packedBytes,uses:0});const ref=refs.get(key);assert.equal(ref.bytes,pack.packedBytes);ref.uses++}}
 }
 const store=new URL('pack-store/',base),all=await readdir(store);assert.deepEqual(all.sort(),[...refs.keys()].map(k=>k.split('/').at(-1)).sort());
 let repeats=0;for(const [key,ref] of refs){const data=await readFile(new URL(key));assert.equal(data.length,ref.bytes);const raw=ref.codec?data:gunzipSync(data);if(!ref.codec)assert.equal(raw.length,ref.raw);assert.equal(createHash('sha256').update(raw).digest('hex'),key.split('/').at(-1).split('.')[0]);repeats+=ref.uses-1}
 assert.ok(repeats>0,'expected duplicate pages to resolve to the same URL');
});
