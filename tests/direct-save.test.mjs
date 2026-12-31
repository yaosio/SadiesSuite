import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,packDirectSave,unpackDirectSave,directDoor,createWeightedCache} from '../packages/model/index.js';
function roundtrip(p){const packed=packDirectSave(p),s=JSON.stringify(packed);assert.deepEqual(loadDirectPlan(unpackDirectSave(JSON.parse(s))),p);return Buffer.byteLength(s)}
test('packed transport preserves every canonical field, older raw documents and sparse IDs',()=>{
 const raw=JSON.parse(readFileSync(new URL('../content/examples/direct-town-v1.json',import.meta.url))),sample=loadDirectPlan(raw);assert.deepEqual(loadDirectPlan(unpackDirectSave(raw)),sample);assert.ok(roundtrip(sample)<JSON.stringify(sample).length*.85);
 const house={id:'p7',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:16},(_,i)=>[i,0]),entry:{cell:[7,0],face:'2:-1'}};
 const door=directDoor(house),road={id:'r23',a:door.approach,b:[door.approach[0],door.approach[1]-2.5],autoFor:['p7']};
 const doc={type:'direct-town',version:3,seed:4294967295,nextRoad:40,nextPlace:40,roads:[road],places:[{...house,link:'r23'},{id:'p9',kind:'garden',anchor:[20,20],yaw:0,asset:sample.places.find(p=>p.kind==='garden').asset,scale:1}]};
 const e=createDirectEditor(loadDirectPlan(doc));e.begin('shape',[27.5,0],{houseId:'p7',shapeMode:'edge',edge:{axis:1,sign:1,cell:[11,0]}});for(let i=1;i<=16;i++)e.extend([27.5,5.5*i/16],{clay:true});const bent=e.end();assert.ok(bent.places[0].joints);roundtrip(bent);roundtrip(e.toggleAnchor('p7'));
 const upper={...house,cells:[[0,0],[1,0],[2,0]],upper:[[0,0,1],[0,0,2]],entry:{cell:[0,0],face:'2:-1'},entryPinned:true};roundtrip(loadDirectPlan({...doc,roads:[],places:[upper]}));
 const flex={...upper,flexNodes:[[0,0,.05,.05]],bend:.01};roundtrip(loadDirectPlan({...doc,roads:[],places:[flex]}));
});
test('packed transport is compact for actual generated houses and rejects malformed IDs and flag data',()=>{
 const e=createDirectEditor(emptyDirectPlan(12345));for(let i=0;i<200;i++){e.begin('building',[-220+(i%20)*23,-220+Math.floor(i/20)*9]);e.end({tap:true})}
 const p=e.snapshot(),packed=packDirectSave(p);assert.ok(roundtrip(p)<JSON.stringify(p).length*.2);
 for(const bad of [[],['DT3-packed-1',0,0,0,[],[[1.2,0,0,0,0]]],['DT3-packed-1',0,0,0,[],[[1,0,0,0,0,null,[1]]]]])assert.throws(()=>unpackDirectSave(bad));
 const overlapping=structuredClone(packed);overlapping[5][1][1]=overlapping[5][0][1];overlapping[5][1][2]=overlapping[5][0][2];assert.throws(()=>loadDirectPlan(unpackDirectSave(overlapping)));
});
test('weighted cache retains recent small entries, evicts large accumulated costs, and never owns authority',()=>{
 const c=createWeightedCache({maxWeight:10,maxEntries:3,weight:v=>v.n}),a={n:2},b={n:3},d={n:7};c.set('a',a);c.set('b',b);assert.equal(c.get('a'),a);c.set('d',d);assert.equal(c.has('b'),false);assert.equal(c.get('a'),a);assert.deepEqual(c.stats(),{entries:2,weight:9});assert.equal(c.set('huge',{n:11}).n,11);assert.equal(c.has('huge'),false);c.clear();assert.deepEqual(c.stats(),{entries:0,weight:0})
});
