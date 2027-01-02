import {decodeProjectFile,encodeProjectFile} from '../../packages/model/index.js?v=0.17.38';

// A private creation autosave coordinator. The backend owns authentication,
// storage and atomic compare-and-set; this module never performs network IO.
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
const validRevision=r=>Number.isSafeInteger(r)&&r>0;
const asMessage=error=>typeof error?.message==='string'?error.message.slice(0,200):'Cloud save could not complete.';

function validatedBody(body){
 if(typeof body!=='string')throw Error('Cloud save requires a portable project file.');
 const parsed=decodeProjectFile(body);
 // A canonical portable envelope also gives a reliable equality comparison
 // even across older model versions, property ordering and JSON whitespace.
 return encodeProjectFile(parsed.name,parsed.model);
}
function sameBody(remote,local){
 if(remote===local)return true;
 try{return validatedBody(remote)===local}catch{return false}
}
function offlineError(error){
 return /(?:^|[/_-])(unavailable|network-request-failed|network-error|deadline-exceeded)$/.test(String(error?.code??''))||
  error?.name==='NetworkError';
}

export function createCloudSync({backend,createId,onStatus=()=>{},delay=800,isOnline=()=>true,maxConflictRetries=4}){
 if(typeof backend?.compareAndSet!=='function'||typeof createId!=='function'||
    typeof onStatus!=='function'||typeof isOnline!=='function'||!Number.isFinite(delay)||delay<0||
    !Number.isInteger(maxConflictRetries)||maxConflictRetries<1||maxConflictRetries>10)
  throw Error('Invalid cloud save configuration.');
 let current=null,generation=0,timer=null,running=null,runningGen=null,ready=false,blocked=false;

 const dirty=()=>!!current&&current.body!==current.ackBody;
 const status=()=>Object.freeze({
  state:current?.state??'idle',id:current?.id??null,revision:current?.revision??null,
  dirty:dirty(),copiedFrom:current?.copiedFrom??null,message:current?.message??null,
 });
 function report(state,message=null){
  if(current){current.state=state;current.message=message}
  // UI notifications may not interrupt the queue or alter a confirmed save.
  try{onStatus(status())}catch{}
 }
 function clearPendingTimer(){
  if(timer!==null){clearTimeout(timer);timer=null}
 }
 function online(){
  try{return isOnline()!==false}catch{return true}
 }
 function schedule(){
  clearPendingTimer();ready=false;
  if(!dirty()||blocked)return;
  const gen=generation;
  timer=setTimeout(()=>{
   timer=null;
   if(gen!==generation)return;
   ready=true;pump();
  },delay);
 }
 function errorState(error){
  clearPendingTimer();ready=false;blocked=true;
  // A failed acknowledgement may follow a committed remote write. Force
  // a create/update-only retry even if the user has since reverted to the
  // previously acknowledged local body; CAS will safely reconcile it.
  if(current)current.ackBody=null;
  if(!online()||offlineError(error))report('offline','Cloud is offline. Your local changes are still available; retry when connected.');
  else report('error',asMessage(error));
 }
 function checkResult(result){
  if(!result||typeof result.ok!=='boolean'||
     (result.ok?!validRevision(result.revision):!(result.revision===null||validRevision(result.revision))))
   throw Error('Cloud storage returned an invalid revision.');
  return result;
 }
 async function upload(job){
  if(job.gen!==generation)return null;
  const result=checkResult(await backend.compareAndSet(job.id,job.revision,job.body));
  if(job.gen!==generation)return null;
  if(result.ok)return {id:job.id,revision:result.revision,body:job.body};
  // An identical remote snapshot isn't a divergent edit. Adopt its newer
  // revision without another write.
  if(validRevision(result.revision)&&sameBody(result.body,job.body))
   return {id:job.id,revision:result.revision,body:job.body};
  // Keep the remote record untouched. Every copy attempt is create-only,
  // including collisions on supposedly fresh generated IDs.
  const attempted=new Set([job.id]);
  for(let i=0;i<maxConflictRetries;i++){
   if(job.gen!==generation)return null;
   const id=createId();
   if(!validId(id))throw Error('Cloud storage generated an invalid creation ID.');
   if(attempted.has(id))continue;
   attempted.add(id);
   const copy=checkResult(await backend.compareAndSet(id,null,job.body));
   if(job.gen!==generation)return null;
   if(copy.ok)return {id,revision:copy.revision,body:job.body,copiedFrom:job.id};
  }
  throw Error('Could not create a conflict copy. Your local changes have not been lost; retry to save them.');
 }
 function pump(){
  if(running||!ready||!current||blocked||!dirty())return;
  ready=false;
  if(!online()){errorState({code:'unavailable'});return}
  const job={gen:generation,id:current.id,revision:current.revision,body:current.body};
  // The async job is serial across projects/sessions, even if a previous
  // project is closed while its backend request is in flight.
  runningGen=job.gen;
  running=Promise.resolve().then(()=>upload(job)).then(result=>{
   if(!result||job.gen!==generation||!current)return;
   current.id=result.id;current.revision=result.revision;current.ackBody=result.body;
   if(result.copiedFrom)current.copiedFrom=result.copiedFrom;
   if(dirty()){
    report('pending');
    if(!ready&&timer===null)schedule();
   }else{
    clearPendingTimer();ready=false;report('saved');
   }
  }).catch(error=>{
   if(job.gen===generation&&current)errorState(error);
  }).finally(()=>{
   running=null;runningGen=null;
   // A newer project's debounce can expire while an older write is
   // outstanding. It starts only after the previous write settles.
   pump();
  });
  report('saving');
 }
 function open({id,revision=null,body,saved=revision!==null}){
  if(!validId(id)||!(revision===null||validRevision(revision)))throw Error('Invalid cloud creation.');
  const normalized=validatedBody(body);
  clearPendingTimer();generation++;ready=false;blocked=false;
  current={id,revision,body:normalized,ackBody:saved&&revision!==null?normalized:null,
   state:'pending',copiedFrom:null,message:null};
  report(dirty()?'pending':'saved');
  if(dirty())schedule();
  return status();
 }
 function change(body){
  if(!current)throw Error('No cloud creation is open.');
  const normalized=validatedBody(body);
  if(normalized===current.body)return status();
  current.body=normalized;
  if(blocked){report(current.state,current.message);return status()}
  // If the current body reverts to the last ack during an in-flight write,
  // the job may still change that ack. The success path will queue the
  // reverted snapshot afterward if necessary.
  if(dirty()){report(runningGen===generation?'saving':'pending');schedule()}
  else{
   clearPendingTimer();ready=false;
   report(runningGen===generation?'saving':'saved');
  }
  return status();
 }
 async function flush(){
  if(!current)return status();
  const gen=generation;
  blocked=false;clearPendingTimer();ready=true;pump();
  while(current&&gen===generation&&!blocked&&(running||dirty())){
   if(!running){ready=true;pump();if(!running)break}
   await running;
   // A newer edit can have scheduled another debounce while flush was
   // waiting. Flush means save the newest committed snapshot now.
   if(current&&gen===generation&&!blocked&&dirty()){
    clearPendingTimer();ready=true;pump();
   }
  }
  return status();
 }
 function close(){
  clearPendingTimer();generation++;current=null;ready=false;blocked=false;report('idle');
 }
 return Object.freeze({open,change,flush,retry:flush,close,dispose:close,status});
}
