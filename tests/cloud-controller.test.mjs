import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkshopCloud} from '../apps/workshop/cloud-controller.js';
import {emptyDocument,applyCommand,encodeProjectFile,decodeProjectFile} from '../packages/model/index.js';
const record=(name,x=0)=>encodeProjectFile(name,applyCommand(emptyDocument(),{type:'add',shape:'block',position:[x,.5,0]}));
function fixture(initial=record('Local'),seed={},legacyMetaMigration=false){
 let body=initial,online=true,subscriber=null,i=0,lastState,notice='';
 const docs=new Map(),store=new Map(Object.entries(seed));
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const service={
  subscribe(fn){subscriber=fn;fn(null)},
  async signIn(){subscriber({uid:'owner'})},
  async signOut(){subscriber(null)},
  backendFor(uid){assert.equal(uid,'owner');return {async compareAndSet(id,expected,body){
   if(!online){const e=Error('offline');e.code='unavailable';throw e}
   const old=docs.get(id);if((old?.revision??null)!==expected)return {ok:false,revision:old?.revision??null,body:old?.body??null};
   const revision=(old?.revision??0)+1;docs.set(id,{id,revision,body,name:decodeProjectFile(body).name});return {ok:true,revision}
  }}},
  async list(){return [...docs.values()]},async read(uid,id){return docs.get(id)??null},async remove(uid,id){return docs.delete(id)}
 };
 const cloud=createWorkshopCloud({readBody:()=>body,hasLocalPieces:()=>decodeProjectFile(body).model.pieces.length>0,applyRemote:p=>{body=encodeProjectFile(p.name,p.model)},onState:s=>lastState=s,onNotice:s=>notice=s,storage,online:()=>online,eventTarget:{},newId:()=> 'id'+ ++i,syncDelay:3,config:{projectId:'test'},legacyMetaMigration,serviceFactory:async()=>service});
 return {cloud,docs,store,service,body:()=>body,change(value){body=value;cloud.changed()},state:()=>lastState,notice:()=>notice,setOnline:v=>online=v};
}
test('first parent sign-in saves a local creation and opens another cloud project without overwriting it',async()=>{
 const f=fixture();await f.cloud.prepare();await f.cloud.connect();await f.cloud.beforeSwitch();assert.equal(f.docs.size,1);assert.equal(f.docs.get('id1').body,f.body());
 f.docs.set('other',{id:'other',revision:4,body:record('Other',2),name:'Other'});
 await f.cloud.openRemote('other');assert.equal(f.body(),record('Other',2));assert.equal(f.docs.get('other').revision,4);
 f.change(record('Other',3));await f.cloud.beforeSwitch();assert.equal(f.docs.get('other').revision,5);
 assert.equal(f.docs.get('id1').body,record('Local'));await f.cloud.disconnect()
});
test('divergent cloud revisions preserve both copies and offline changes stay local',async()=>{
 const f=fixture();await f.cloud.prepare();await f.cloud.connect();await f.cloud.beforeSwitch();
 f.docs.set('id1',{id:'id1',revision:2,body:record('Remote',4),name:'Remote'});
 f.change(record('Local changed',2));await f.cloud.beforeSwitch();
 assert.equal(f.docs.get('id1').body,record('Remote',4));assert.equal(f.docs.get('id2').body,record('Local changed',2));assert.match(f.notice(),/newer cloud version/);
 f.setOnline(false);f.change(record('Still local',3));await assert.rejects(f.cloud.beforeSwitch(),/pending/);
 assert.equal(f.body(),record('Still local',3));f.setOnline(true);await f.cloud.retry();assert.equal(f.docs.get('id2').body,f.body());
 f.cloud.clearBinding();f.cloud.switched();await f.cloud.beforeSwitch();assert.equal(f.docs.size,3);await f.cloud.disconnect()
});

test('art schema migration keeps the same cloud creation and leaves older cached metadata isolated',async()=>{
 const body=record('Old creation'),envelope=JSON.parse(body);
 const legacy=JSON.stringify({...envelope,model:{...envelope.model,version:2,pieces:envelope.model.pieces.map(({art,...p})=>p)}});
 const meta={uid:'owner',id:'old-creation',revision:1,dirty:false,body:legacy};
 const f=fixture(body,{'sadies-suite-cloud-meta-v1':JSON.stringify(meta)},true);
 f.docs.set('old-creation',{id:'old-creation',name:'Old creation',revision:1,body:legacy});
 await f.cloud.prepare();await f.cloud.connect();await f.cloud.beforeSwitch();
 assert.equal(f.docs.size,1);assert.equal(f.docs.get('old-creation').body,body);assert.equal(f.docs.get('old-creation').revision,2);
 assert.deepEqual(JSON.parse(f.store.get('sadies-suite-cloud-meta-v1')),meta);
 assert.equal(JSON.parse(f.store.get('sadies-suite-cloud-meta-v3')).revision,2);
 await f.cloud.disconnect()
});
