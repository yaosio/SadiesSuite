import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL,fileURLToPath} from 'node:url';import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url)),base=process.env.BASELINE_ROOT;if(!base)throw Error('Set BASELINE_ROOT to the unchanged checkout');
const models=await Promise.all([base,root].map(p=>import(pathToFileURL(resolve(p,'packages/model/index.js')).href)));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const sizes=[[6,6],[8,8],[12,8],[16,16],[16,20]];
for(const [w,h] of sizes){
 const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:Array.from({length:w*h},(_,i)=>[i%w-Math.floor(w/2),Math.floor(i/w)-Math.floor(h/2)])};
 const values=[[],[]],hashes=[];
 // Bypass whole-result cache so this measures actual derivation.
 for(let repeat=0;repeat<5;repeat++)for(const i of repeat%2?[1,0]:[0,1]){
  global.gc?.();const t=performance.now(),d=models[i].buildDirectAssetDetails(p,{furnished:true,cacheResult:false});values[i].push(performance.now()-t);const digest=hash(d);if(!hashes.length)hashes.push(digest);assert.equal(digest,hashes[0]);
 }
 console.log(JSON.stringify({rooms:w*h,baseMs:median(values[0]),optimizedMs:median(values[1]),base:values[0],optimized:values[1],hash:hashes[0]}));
}
