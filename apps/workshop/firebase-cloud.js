import {initializeApp} from '../../vendor/firebase-app.js?v=13.5.1';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from '../../vendor/firebase-auth.js?v=13.5.1';
import {getFirestore,doc,collection,getDoc,getDocs,query,orderBy,limit,runTransaction,serverTimestamp} from '../../vendor/firebase-firestore-lite.js?v=13.5.1';
import {decodeProjectFile} from '../../packages/model/index.js?v=0.17.19';

const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
const checkRevision=r=>Number.isSafeInteger(r)&&r>=1;
const maxCloudBytes=900_000;
export function createFirebaseCloud(config){
 if(!config||typeof config.projectId!=='string'||typeof config.apiKey!=='string'||typeof config.authDomain!=='string')throw Error('Cloud setup is not complete.');
 const app=initializeApp(config,'sadies-workshop'),auth=getAuth(app),db=getFirestore(app);
 const requireUid=uid=>{if(auth.currentUser?.uid!==uid)throw Error('Cloud sign-in has changed.');return uid};
 function reference(uid,id){
  requireUid(uid);if(!validId(id))throw Error('Invalid creation ID.');
  return doc(db,'users',uid,'creations',id)
 }
 function validatedRecord(raw,id){
  if(!raw||!checkRevision(raw.revision)||typeof raw.body!=='string'||new TextEncoder().encode(raw.body).byteLength>maxCloudBytes)throw Error('Invalid cloud creation.');
  const project=decodeProjectFile(raw.body);
  return {id,revision:raw.revision,body:raw.body,name:project.name,updatedAt:raw.updatedAt?.toMillis?.()??0}
 }
 function backendFor(uid){
  return {async compareAndSet(id,expectedRevision,body){
   if(!(expectedRevision===null||checkRevision(expectedRevision)))throw Error('Invalid cloud revision.');
   if(typeof body!=='string'||new TextEncoder().encode(body).byteLength>maxCloudBytes)throw Error('This creation is too large for cloud sync. Save a file instead.');
   const project=decodeProjectFile(body),ref=reference(uid,id);
   return runTransaction(db,async tx=>{
    requireUid(uid);const snap=await tx.get(ref);requireUid(uid);
    const old=snap.exists()?validatedRecord(snap.data(),id):null;
    if((old?.revision??null)!==expectedRevision)return {ok:false,revision:old?.revision??null,body:old?.body??null};
    const revision=(old?.revision??0)+1;
    tx.set(ref,{name:project.name,body,revision,updatedAt:serverTimestamp()});
    return {ok:true,revision}
   })
  }}
 }
 return Object.freeze({
  subscribe(fn){return onAuthStateChanged(auth,u=>fn(u?{uid:u.uid,displayName:u.displayName??''}:null))},
  signIn(){const provider=new GoogleAuthProvider();return signInWithPopup(auth,provider)},
  signOut:()=>signOut(auth),
  backendFor,
  async list(uid){
   requireUid(uid);const q=query(collection(db,'users',uid,'creations'),orderBy('updatedAt','desc'),limit(25));
   const results=await getDocs(q);requireUid(uid);
   return results.docs.map(s=>{const r=validatedRecord(s.data(),s.id);return {id:r.id,name:r.name,revision:r.revision,updatedAt:r.updatedAt}})
  },
  async read(uid,id){const s=await getDoc(reference(uid,id));requireUid(uid);return s.exists()?validatedRecord(s.data(),id):null},
  async remove(uid,id,revision){
   const ref=reference(uid,id);
   return runTransaction(db,async tx=>{requireUid(uid);const snap=await tx.get(ref);if(!snap.exists())return false;
    if(validatedRecord(snap.data(),id).revision!==revision)throw Error('This creation changed. Refresh the cloud list before deleting.');
    requireUid(uid);tx.delete(ref);return true})
  }
 })
}
