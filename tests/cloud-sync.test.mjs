import test from 'node:test';
import assert from 'node:assert/strict';
import {createCloudSync} from '../apps/workshop/cloud-sync-core.js';
import {emptyDocument,encodeProjectFile,applyCommand} from '../packages/model/index.js';
const body=name=>encodeProjectFile(name,emptyDocument());
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {resolve,reject,promise}}
function fakeStore(initial=[]){
 const data=new Map(initial.map(r=>[r.id,{revision:r.revision,body:r.body}])),calls=[];
 return {data,calls,async compareAndSet(id,expectedRevision,bodyText){
  calls.push({id,expectedRevision,body:bodyText});
  const previous=data.get(id)??{revision:null,body:null};
  if(previous.revision!==expectedRevision)return {ok:false,...previous};
  const revision=(previous.revision??0)+1;data.set(id,{revision,body:bodyText});return {ok:true,revision};
 }};
}
const ids=(...values)=>{let i=0;return ()=>values[i++]??'generated-'+i};
function setup(backend,extra={}){
 const events=[];
 const sync=createCloudSync({backend,createId:ids('copy-1','copy-2','copy-3'),delay:10000,onStatus:s=>events.push(s),...extra});
 return {sync,events};
}

test('rapid committed edits debounce to one canonical create-only upload',async()=>{
 const store=fakeStore(),{sync}=setup(store,{delay:25});
 try{
  sync.open({id:'project-1',body:body('First')});
  sync.change(body('Second'));sync.change(body('Third'));sync.change(body('Final'));
  assert.equal(store.calls.length,0);assert.equal(sync.status().state,'pending');
  await wait(40);await sync.flush();
  assert.deepEqual(store.calls,[{id:'project-1',expectedRevision:null,body:body('Final')}]);
  assert.equal(sync.status().revision,1);assert.equal(sync.status().state,'saved');assert.equal(sync.status().dirty,false);
 }finally{sync.close()}
});

test('serial uploads keep only the newest pending edit and acknowledge the correct revision',async()=>{
 const store=fakeStore(),gate=deferred(),started=deferred();
 const backend={async compareAndSet(...args){started.resolve();await gate.promise;return store.compareAndSet(...args)}};
 const {sync,events}=setup(backend);
 try{
  sync.open({id:'p',body:body('A')});const saving=sync.flush();await started.promise;
  sync.change(body('B'));sync.change(body('C'));
  gate.resolve();await saving;
  assert.deepEqual(store.calls.map(c=>[c.expectedRevision,c.body]),[[null,body('A')],[1,body('C')]]);
  assert.equal(sync.status().revision,2);assert.equal(sync.status().dirty,false);
  assert.ok(events.filter(s=>s.state==='saving').length>=2);
 }finally{sync.close()}
});

test('an identical conflicting snapshot adopts its remote revision without any extra write',async()=>{
 const current=body('Same'),store=fakeStore([{id:'p',revision:7,body:current}]),{sync}=setup(store);
 try{
  sync.open({id:'p',revision:2,body:current,saved:false});await sync.flush();
  assert.equal(sync.status().revision,7);assert.equal(sync.status().id,'p');
  assert.equal(sync.status().copiedFrom,null);assert.equal(store.calls.length,1);
  assert.deepEqual(store.data.get('p'),{revision:7,body:current});
 }finally{sync.close()}
});

test('divergent revision preserves remote and creates a bounded fresh conflict copy, then edits that copy',async()=>{
 const remote=body('Remote'),local=body('Local'),store=fakeStore([
  {id:'p',revision:4,body:remote},{id:'copy-1',revision:1,body:body('Unrelated copy collision')},
 ]),{sync}=setup(store);
 try{
  sync.open({id:'p',revision:2,body:local,saved:false});await sync.flush();
  assert.equal(sync.status().id,'copy-2');assert.equal(sync.status().copiedFrom,'p');
  assert.deepEqual(store.data.get('p'),{revision:4,body:remote});
  assert.deepEqual(store.data.get('copy-1'),{revision:1,body:body('Unrelated copy collision')});
  assert.deepEqual(store.data.get('copy-2'),{revision:1,body:local});
  assert.deepEqual(store.calls.map(c=>[c.id,c.expectedRevision]),[['p',2],['copy-1',null],['copy-2',null]]);
  sync.change(body('Next local edit'));await sync.flush();
  assert.deepEqual(store.data.get('copy-2'),{revision:2,body:body('Next local edit')});
 }finally{sync.close()}
});

test('retry exhaustion is explicit and never overwrites a remote or collided copy',async()=>{
 const store=fakeStore([{id:'p',revision:2,body:body('Remote')},{id:'a',revision:1,body:body('A')},{id:'b',revision:1,body:body('B')}]);
 const {sync}=setup(store,{createId:ids('a','b','fresh'),maxConflictRetries:2});
 try{
  sync.open({id:'p',revision:1,body:body('Local'),saved:false});await sync.flush();
  assert.equal(sync.status().state,'error');assert.equal(sync.status().dirty,true);
  assert.equal(store.calls.length,3);assert.equal(store.data.get('p').body,body('Remote'));
  await sync.retry();assert.equal(sync.status().state,'saved');assert.equal(sync.status().id,'fresh');
 }finally{sync.close()}
});

test('offline and failed writes retain newest local snapshot and retry only on explicit action',async()=>{
 let isOnline=false,fail=true;const store=fakeStore();
 const backend={async compareAndSet(...args){if(fail)throw Object.assign(Error('network down'),{code:'unavailable'});return store.compareAndSet(...args)}};
 const {sync}=setup(backend,{isOnline:()=>isOnline,delay:5});
 try{
  sync.open({id:'p',body:body('First')});await sync.flush();
  assert.equal(sync.status().state,'offline');assert.equal(store.calls.length,0);
  sync.change(body('Second'));await wait(15);
  assert.equal(store.calls.length,0);assert.equal(sync.status().dirty,true);
  isOnline=true;await sync.retry();assert.equal(sync.status().state,'offline');
  sync.change(body('Third'));fail=false;await sync.retry();
  assert.deepEqual(store.data.get('p'),{revision:1,body:body('Third')});
 }finally{sync.close()}
});

test('a project switch during an in-flight save serializes the new upload and ignores the old acknowledgement',async()=>{
 const store=fakeStore(),gate=deferred(),started=deferred();let first=true;
 const backend={async compareAndSet(...args){if(first){first=false;started.resolve();await gate.promise}return store.compareAndSet(...args)}};
 const {sync,events}=setup(backend);
 try{
  sync.open({id:'old',body:body('Old')});const old=sync.flush();await started.promise;
  sync.open({id:'new',body:body('New')});const fresh=sync.flush();
  assert.equal(sync.status().id,'new');assert.equal(sync.status().revision,null);
  gate.resolve();await old;await fresh;
  assert.equal(sync.status().id,'new');assert.equal(sync.status().revision,1);
  assert.deepEqual(store.calls.map(c=>c.id),['old','new']);
  assert.equal(events.filter(s=>s.id==='old'&&s.state==='saved').length,0);
 }finally{sync.close()}
});

test('switching before a divergent old acknowledgement cannot create a stale conflict copy',async()=>{
 const gate=deferred(),started=deferred(),store=fakeStore([{id:'old',revision:8,body:body('Other device')}]);let first=true;
 const backend={async compareAndSet(...args){if(first){first=false;started.resolve();await gate.promise}return store.compareAndSet(...args)}};
 const {sync}=setup(backend);
 try{
  sync.open({id:'old',revision:2,body:body('Old local'),saved:false});const a=sync.flush();await started.promise;
  sync.open({id:'new',body:body('New')});const b=sync.flush();
  gate.resolve();await a;await b;
  assert.deepEqual(store.calls.map(c=>c.id),['old','new']);assert.equal(sync.status().copiedFrom,null);
 }finally{sync.close()}
});

test('a reverted edit during an earlier write is still saved when the earlier write acknowledges',async()=>{
 const original=body('Original'),store=fakeStore([{id:'p',revision:1,body:original}]);
 const gate=deferred(),started=deferred();
 const backend={async compareAndSet(...args){started.resolve();await gate.promise;return store.compareAndSet(...args)}};
 const {sync}=setup(backend);
 try{
  sync.open({id:'p',revision:1,body:original});
  sync.change(body('Change'));const work=sync.flush();await started.promise;
  sync.change(original);gate.resolve();await work;
  assert.deepEqual(store.calls.map(c=>c.body),[body('Change'),original]);
  assert.equal(sync.status().dirty,false);
 }finally{sync.close()}
});

test('malformed bodies and IDs cannot reach backend, and closing invalidates queued work',async()=>{
 const store=fakeStore(),{sync}=setup(store);
 try{
  assert.throws(()=>sync.open({id:'bad/path',body:body('x')}));
  assert.throws(()=>sync.open({id:'p',body:'not JSON'}));
  sync.open({id:'p',body:body('Valid')});assert.throws(()=>sync.change('invalid'));
  const pending=sync.flush();sync.close();await pending;
  assert.equal(sync.status().state,'idle');assert.equal(store.calls.length,0);
 }finally{sync.close()}
});
