// Optional cloud integration. The only network path is the pinned SDK adapter;
// the builder, locally saved document and portable-file codec remain independent.
import {createCloudSync} from './cloud-sync-core.js?v=0.17.11';
import {firebaseConfig} from './firebase-config.js?v=0.17.11';
import {decodeProjectFile} from '../../packages/model/index.js?v=0.17.11';

const enabledKey='sadies-suite-cloud-enabled-v1',metaKey='sadies-suite-cloud-meta-v3',legacyMetaKey='sadies-suite-cloud-meta-v1';
export function createWorkshopCloud({readBody,hasLocalPieces,applyRemote,onState=()=>{},onNotice=()=>{},
 storage=globalThis.localStorage,online=()=>globalThis.navigator?.onLine!==false,eventTarget=globalThis,
 newId=()=>crypto.randomUUID(),syncDelay=1200,config=firebaseConfig,legacyMetaMigration=false,
 serviceFactory=async()=>{const sdk=await import('./firebase-cloud.js?v=0.17.11');return sdk.createFirebaseCloud(config)}
}){
 function stored(key){try{return JSON.parse(storage.getItem(key)||'null')}catch{return null}}
 function write(key,value){try{if(value==null)storage.removeItem(key);else storage.setItem(key,JSON.stringify(value))}catch{}}
 let service=null,preparePromise=null,user=null,sync=null,generation=0,meta=stored(metaKey)??(legacyMetaMigration?stored(legacyMetaKey):null),status=null,loading=true,applying=false;
 const configured=!!config;
 let outstandingRestore=null;
 function signal(message=null){onState({configured,ready:!!service&&!loading,signedIn:!!user,status:status?.state??'idle',dirty:!!status?.dirty,message:message??status?.message??null})}
 function setMeta(value){meta=value;
 try{if(value==null)storage.removeItem(metaKey);else storage.setItem(metaKey,JSON.stringify(value))}
 catch{try{storage.removeItem(metaKey)}catch{}}
 }
 function clearBinding(){if(configured)storage.removeItem(metaKey);meta=null}
 function stopSync(){generation++;outstandingRestore=null;sync?.close();sync=null;status=null}
 function startSync(body,record=null,saved=false){
  if(!user||!service)return;
  stopSync();
  const gen=generation,uid=user.uid;
  sync=createCloudSync({backend:service.backendFor(uid),createId:newId,delay:syncDelay,isOnline:online,onStatus:s=>{
   if(gen!==generation||user?.uid!==uid)return;
   const oldId=meta?.id;status=s;
   if(s.id)setMeta({uid,id:s.id,revision:s.revision,dirty:s.dirty||s.state==='error'||s.state==='offline',body:readBody()});
   if(s.copiedFrom&&oldId&&s.id!==oldId)onNotice('A newer cloud version was kept. Your edits were saved as a separate copy.');
   signal();
  }});
  sync.open({id:record?.id??newId(),revision:record?.revision??null,body,saved});
 }
 async function authChanged(account){
  stopSync();user=account;loading=false;signal();
  if(!account)return;
  write(enabledKey,true);const original=readBody(),currentMeta=meta,gen=generation;
  if(currentMeta?.uid===account.uid&&currentMeta.id){
   if(!currentMeta.dirty&&currentMeta.revision!==null&&currentMeta.body===original){
    // Recheck a known clean document. Only replace it if the person hasn't
    // edited or switched while the asynchronous read was in flight.
    outstandingRestore={gen,body:original};
    try{
     const remote=await service.read(account.uid,currentMeta.id);
     if(gen!==generation||user?.uid!==account.uid)return;
     outstandingRestore=null;
     const now=readBody();
     if(remote&&remote.revision!==currentMeta.revision&&now===original){
      applying=true;try{await applyRemote(decodeProjectFile(remote.body))}finally{applying=false}
      if(gen!==generation||user?.uid!==account.uid)return;
      startSync(readBody(),remote,true);onNotice('Opened the newer cloud creation.');return;
     }
     if(remote&&now===original&&remote.revision===currentMeta.revision){startSync(now,currentMeta,true);return}
     // If edited locally or the remote was deleted, a create-only conflict
     // copy ensures the remote is never silently overwritten.
     startSync(now,currentMeta,false);return;
    }catch(error){
     if(gen!==generation)return;outstandingRestore=null;
     startSync(readBody(),currentMeta,readBody()===original&&!currentMeta.dirty);
     signal('Cloud could not be checked. Local saving remains active.');return;
    }
   }
   startSync(original,currentMeta,false);
  }else if(hasLocalPieces()){
   // A local creation that hasn't been associated with this account becomes
   // a new private cloud creation, never an overwrite of a remote one.
   startSync(original,null,false);
  }else{
   signal('Open a cloud creation or build something new.');
  }
 }
 async function prepare(){
  if(!configured)return null;
  if(service)return service;
  if(!preparePromise){loading=true;signal('Preparing cloud saving…');
   preparePromise=Promise.resolve().then(serviceFactory).then(client=>{
    service=client;service.subscribe(account=>{authChanged(account).catch(error=>{loading=false;signal(error.message)})});return service
   }).catch(error=>{loading=false;preparePromise=null;signal('Cloud setup failed: '+error.message);throw error});
  }
  return preparePromise
 }
 async function connect(){
  const client=service??await prepare();if(!client)throw Error('Cloud project is not configured.');
  await client.signIn()
 }
 async function disconnect(){
  if(!service||!user)return;
  try{await beforeSwitch()}catch{}await service.signOut();write(enabledKey,false);stopSync();user=null;signal('Cloud disconnected. Local saving is still on.')
 }
 function changed(){
  if(applying||!user)return;
  const body=readBody();
  if(outstandingRestore){if(meta)setMeta({...meta,dirty:true,body});return} // authChanged compares newest body
  if(!sync){if(hasLocalPieces())startSync(body,null,false);return}
  sync.change(body)
 }
 async function beforeSwitch(){
  if(applying||!sync)return true;
  if(sync.status().dirty){
   const result=await sync.flush();
   if(result.dirty)throw Error('Cloud save is pending. Reconnect and retry, or save a file and disconnect cloud before switching.');
  }
  return true
 }
 function switched(remote=null){
  if(applying)return;
  outstandingRestore=null;stopSync();setMeta(null);
  if(user&&remote)startSync(readBody(),remote,true);
  else if(user&&hasLocalPieces())startSync(readBody(),null,false);
  else signal();
 }
 async function openRemote(id){
  if(!user||!service)throw Error('Sign in first.');
  await beforeSwitch();const uid=user.uid,localBefore=readBody();
  const remote=await service.read(uid,id);
  if(user?.uid!==uid)throw Error('Cloud sign-in has changed.');
  if(!remote)throw Error('This cloud creation is no longer available.');
  if(readBody()!==localBefore)throw Error('Your local creation changed while loading. Try again.');
  applying=true;try{await applyRemote(decodeProjectFile(remote.body))}finally{applying=false}
  switched(remote)
 }
 async function list(){if(!user||!service)return [];return service.list(user.uid)}
 async function retry(){if(sync)return sync.retry();return prepare()}
 async function remove(id,revision){
  if(!user||!service)throw Error('Sign in first.');
  if(sync?.status().id===id)throw Error('Open another creation before removing this cloud copy.');
  return service.remove(user.uid,id,revision)
 }
 function init(){if(configured&&stored(enabledKey)===true)prepare().catch(()=>{});else signal()}
 eventTarget.addEventListener?.('online',()=>{if(sync?.status().dirty)sync.retry().catch(()=>{})});
 return Object.freeze({init,prepare,connect,disconnect,changed,beforeSwitch,clearBinding,switched,openRemote,list,retry,remove,configured})
}
