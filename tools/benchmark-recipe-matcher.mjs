import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {compileRecipes} from '../packages/model/recipe-matcher.js';
import {DISCOVERY_RECIPES} from '../packages/model/discovery-recipes.js';
import {makeScaleTown} from '../apps/workshop/scale-fixture.js';
import {createNatureContext} from '../packages/model/index.js';
const baseline=process.argv.find(v=>v.startsWith('--baseline='));
if(!baseline)throw Error('Supply --baseline=previous-checkout');
const old=(await import(pathToFileURL(resolve(baseline.slice(11),'packages/model/recipe-matcher.js')).href)).compileRecipes;
const {plan}=makeScaleTown(4000),ctx=createNatureContext({discovery:true});ctx.project(plan,0);
const corpus=[...plan.roads,...plan.places].map(r=>ctx.state(r.id)?.facts).filter(Boolean),before=old(DISCOVERY_RECIPES),after=compileRecipes(DISCOVERY_RECIPES);
for(const f of corpus){const a=before.choose(f.type,f),b=after.choose(f.type,f);assert.deepEqual(a,b);const n={...f,doorDistance:(f.doorDistance??20)+1};assert.deepEqual(before.choose(f.type,n,a),after.choose(f.type,n,b))}
const sample=m=>{const t=performance.now();let sum=0;for(let i=0;i<15;i++)for(const f of corpus)sum+=m.choose(f.type,f).evaluated;return {ms:performance.now()-t,sum}};
sample(before);sample(after);const a=[],b=[];for(let i=0;i<9;i++){globalThis.gc?.();const x=i%2?sample(after):sample(before),y=i%2?sample(before):sample(after);a.push(i%2?y.ms:x.ms);b.push(i%2?x.ms:y.ms);assert.equal(x.sum,y.sum)}
const median=xs=>xs.sort((x,y)=>x-y)[4];console.log(JSON.stringify({facts:corpus.length,choicesPerSample:15*corpus.length,oldMs:median(a),newMs:median(b),matched:true}));
