// Compare full derived join state with a previous checkout; warm geometry
// caches identically while deliberately avoiding the per-document cache.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {buildToyTown,deriveJoinState,halfExtents} from '../packages/model/index.js';
import {potentialNeighbors,curvedCandidates} from '../packages/model/join-neighbors.js';
import {CONTACT_EPS as eps} from '../packages/model/solid-overlap.js';
import {visitGridPairs} from '../packages/model/aabb-certificate.js';
const ref=await import(pathToFileURL(resolve(process.argv[2],'packages/model/index.js')));
const fixture=name=>JSON.parse(readFileSync(new URL('../content/examples/'+name,import.meta.url))).cells;
function timedPair(a,b,n=15){let av,bv,at=[],bt=[];for(let i=0;i<n+5;i++){for(const [f,t,old] of i%2?[[b,bt,false],[a,at,true]]:[[a,at,true],[b,bt,false]]){const start=performance.now(),v=f(),ms=performance.now()-start;if(old)av=v;else bv=v;if(i>=5)t.push(ms)}}assert.deepEqual(av,bv);return [at,bt].map(t=>+t.sort((a,b)=>a-b)[Math.floor(n/2)].toFixed(3))}
const eligible=p=>['sphere','block','slab'].includes(p.shape)&&!p.art?.length,finish=p=>[p.color,p.material,p.tint].join('|');
const boxes=pieces=>pieces.map(p=>{const h=halfExtents(p);return {p,min:p.position.map((v,i)=>v-h[i]),max:p.position.map((v,i)=>v+h[i])}}).sort((a,b)=>a.min[0]-b.min[0]);
function previous(pieces,curved=false){
 const list=boxes(curved?pieces.filter(eligible):pieces).map(e=>curved?{...e,finish:finish(e.p)}:e),pairs=[],neighbors=new Map(pieces.map(p=>[p.id,[]]));let active=[];
 for(const a of list){active=active.filter(b=>curved?b.max[0]+eps>=a.min[0]:b.max[0]-a.min[0]>eps);for(const b of active)if(curved?(a.p.shape==='sphere'||b.p.shape==='sphere')&&a.finish===b.finish&&[1,2].every(i=>Math.min(a.max[i],b.max[i])+eps>=Math.max(a.min[i],b.min[i])):[1,2].every(i=>Math.min(a.max[i],b.max[i])-Math.max(a.min[i],b.min[i])>eps)){if(curved)pairs.push([b.p,a.p]);else{neighbors.get(a.p.id).push(b.p);neighbors.get(b.p.id).push(a.p)}}active.push(a)}
 return curved?pairs.sort((a,b)=>a[0].id.localeCompare(b[0].id)||a[1].id.localeCompare(b[1].id)):neighbors;
}
function counts(pieces){const list=boxes(pieces);let active=[],before=0,after=0;for(const a of list){active=active.filter(b=>b.max[0]-a.min[0]>eps);before+=active.length;active.push(a)}visitGridPairs(list.map(e=>[e.min,e.max]),eps,()=>{after++});return [before,after]}
const corridor=Array.from({length:3000},(_,i)=>({id:'p'+i,shape:'sphere',color:'sage',position:[0,(i%15)*.4+.2,(Math.floor(i/15)-100)*.4],size:[.3,.3,.3],rotation:0,tilt:0}));
for(const [name,pieces] of [['stress',buildToyTown(fixture('toy-stress-plan.json')).model.pieces],['storybook',buildToyTown(fixture('storybook-village-plan.json')).model.pieces],['corridor',corridor]]){
 const n=name==='corridor'?7:15;
 const neighbors=timedPair(()=>previous(pieces),()=>potentialNeighbors(pieces,halfExtents,eps),n);
 const curved=timedPair(()=>previous(pieces,true),()=>curvedCandidates(pieces,halfExtents,eligible,finish,eps),n);
 const joins=name==='corridor'?null:timedPair(()=>ref.deriveJoinState([...pieces]),()=>deriveJoinState([...pieces]),n);
 console.log(JSON.stringify({name,pieces:pieces.length,checks:counts(pieces),neighbors,curved,joins}));
}
