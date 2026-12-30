// Optional Firestore emulator security regression. No real project or account.
// Prerequisites: Java + firebase-tools + firebase + @firebase/rules-unit-testing
// installed in a disposable npm directory (not mandatory repository deps).
// Run:
//   FIREBASE_TEST_DEPS=/path/to/temp/npm/project \
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8087 node tools/firestore-rules-emulator.mjs
// In the disposable npm directory, install with:
//   npm install firebase-tools@14.0.0 firebase@13.5.1 @firebase/rules-unit-testing
// Save firebase.json there as:
//   {"emulators":{"firestore":{"host":"127.0.0.1","port":8087},"ui":{"enabled":false}}}
// Then start locally (CLI 14 works on Java 21; current CLI may require Java 25):
//   npx firebase emulators:start --only firestore --project demo-sadie-rules
// The test environment installs the template with a dummy owner email.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const deps=process.env.FIREBASE_TEST_DEPS;
const host=process.env.FIRESTORE_EMULATOR_HOST;
if(!deps||!/^127\.0\.0\.1:\d+$/.test(host??''))throw Error('Set FIREBASE_TEST_DEPS and a local loopback FIRESTORE_EMULATOR_HOST.');
const port=Number(host.split(':')[1]);
const require=createRequire(resolve(deps,'package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,serverTimestamp,Timestamp}=require('firebase/firestore');
const template=await readFile(new URL('../docs/firestore.rules.template',import.meta.url),'utf8');
const ownerEmail='owner@example.invalid';
const env=await initializeTestEnvironment({projectId:'demo-sadie-rules',firestore:{
 host:'127.0.0.1',port,rules:template.replaceAll('OWNER_EMAIL',ownerEmail),
}});
try{
 await env.clearFirestore();
 const owner=env.authenticatedContext('owner-uid',{email:ownerEmail,email_verified:true}).firestore();
 const other=env.authenticatedContext('other-uid',{email:ownerEmail,email_verified:true}).firestore();
 const wrongEmail=env.authenticatedContext('owner-uid',{email:'other@example.invalid',email_verified:true}).firestore();
 const unverified=env.authenticatedContext('owner-uid',{email:ownerEmail,email_verified:false}).firestore();
 const anonymous=env.unauthenticatedContext().firestore();
 const creation=(db,id='test')=>doc(db,'users','owner-uid','creations',id);
 const record=(revision=1,extra={})=>({name:'Dummy project',body:'{"format":"sadies-workshop-project"}',revision,updatedAt:serverTimestamp(),...extra});
 await assertSucceeds(setDoc(creation(owner),record()));
 assert.equal((await assertSucceeds(getDoc(creation(owner)))).data().revision,1);
 assert.equal((await assertSucceeds(getDocs(collection(owner,'users','owner-uid','creations')))).size,1);
 await assertSucceeds(setDoc(creation(owner),record(2,{name:'Edited'})));
 assert.equal((await getDoc(creation(owner))).data().revision,2);

 for(const db of [other,wrongEmail,unverified,anonymous]){
  await assertFails(getDoc(creation(db)));
  await assertFails(getDocs(collection(db,'users','owner-uid','creations')));
  await assertFails(setDoc(creation(db),record(3)));
  await assertFails(setDoc(creation(db,'new'),record()));
  await assertFails(deleteDoc(creation(db)));
 }
 await assertFails(setDoc(doc(owner,'users','other-uid','creations','cross'),record()));
 await assertFails(setDoc(doc(owner,'public','test'),record()));
 await assertFails(setDoc(creation(owner,'invalid id'),record()));
 await assertFails(setDoc(doc(owner,'users','owner-uid'),record()));

 for(const revision of [0,2,-1,1.5,'1'])await assertFails(setDoc(creation(owner,'bad-revision'),record(revision)));
 for(const revision of [1,2,4,-1,3.5,'3'])await assertFails(setDoc(creation(owner),record(revision)));
 for(const bad of [
  record(1,{name:''}),record(1,{name:'x'.repeat(161)}),record(1,{name:7}),
  record(1,{body:8}),record(1,{body:''}),record(1,{body:'x'.repeat(900001)}),
  record(1,{extra:'unapproved'}),record(1,{updatedAt:Timestamp.fromMillis(0)}),
  {name:'Missing body',revision:1,updatedAt:serverTimestamp()},
  {name:'Missing timestamp',body:'{}',revision:1},
 ])await assertFails(setDoc(creation(owner,'bad-fields'),bad));
 await assertFails(updateDoc(creation(owner),{body:'new without revision'}));
 await assertSucceeds(updateDoc(creation(owner),{body:'new',revision:3,updatedAt:serverTimestamp()}));
 await assertSucceeds(deleteDoc(creation(owner)));
 assert.equal((await getDoc(creation(owner))).exists(),false);
 console.log('Firestore emulator rules: owner create/read/list/update/delete; cross-UID, wrong-email, unverified and anonymous denied; exact revision increments and schema/timestamp checks passed.');
}finally{await env.cleanup()}
