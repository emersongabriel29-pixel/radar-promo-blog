import { before, after, test } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc,setDoc,getDoc,getDocs,collection,deleteDoc,updateDoc,serverTimestamp,Timestamp } from 'firebase/firestore';
let env;
const projectId='demo-radar-audit';
const profile=(uid='userA')=>({uid,displayName:'Audit User',email:'audit@example.invalid',photoUrl:'',provider:'google',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
const alert=(userId='userA')=>({userId,term:'Contract test',maxPrice:100,store:'',createdAt:serverTimestamp()});
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8089,rules:fs.readFileSync('firestore.rules','utf8')}});});
after(async()=>{await env?.cleanup();});
const user=(uid='userA',verified=true)=>env.authenticatedContext(uid,{email_verified:verified}).firestore();
test('isolamento de perfil, sem listagem e sem leitura anônima',async()=>{
 const a=user();await assertSucceeds(setDoc(doc(a,'users/userA'),profile()));
 await assertFails(getDoc(doc(user('userB'),'users/userA')));await assertFails(getDocs(collection(a,'users')));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'users/userA')));
});
test('nega perfil com campo extra, email não verificado e alteração de ownership',async()=>{
 const a=user('extra');await assertFails(setDoc(doc(a,'users/extra'),{...profile('extra'),isAdmin:true}));
 await assertFails(setDoc(doc(user('unverified',false),'users/unverified'),profile('unverified')));
 await assertFails(updateDoc(doc(user(),'users/userA'),{uid:'userB'}));
});
test('alertas privados exigem pai, owner e timestamp do servidor',async()=>{
 const a=user();await assertSucceeds(setDoc(doc(a,'users/userA/alerts/valid'),alert()));
 await assertFails(getDoc(doc(user('userB'),'users/userA/alerts/valid')));
 await assertFails(setDoc(doc(a,'users/userA/alerts/spoof'),alert('userB')));
 await assertFails(setDoc(doc(user('orphan'),'users/orphan/alerts/a1'),alert('orphan')));
 await assertFails(setDoc(doc(a,'users/userA/alerts/time'),{...alert(),createdAt:Timestamp.fromMillis(0)}));
 await assertFails(setDoc(doc(a,'users/userA/alerts/size'),{...alert(),term:'x'.repeat(121)}));
});
test('cupons privados e remoção preservam isolamento',async()=>{
 const a=user();await assertSucceeds(setDoc(doc(a,'users/userA/coupons/c1'),{userId:'userA',code:'CONTRACT',store:'Audit',description:'Emulator only',url:'https://example.invalid',createdAt:serverTimestamp()}));
 await assertFails(deleteDoc(doc(user('userB'),'users/userA/coupons/c1')));await assertSucceeds(deleteDoc(doc(a,'users/userA/coupons/c1')));
});
test('contador público só incrementa um, não permite troca de termo ou exclusão',async()=>{
 const a=user();const ref=doc(a,'searchTrends/contract');
 await assertSucceeds(setDoc(ref,{slug:'contract',term:'Contract',count:1,isPublic:true,createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
 await assertSucceeds(updateDoc(ref,{count:2,updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(ref,{count:9999,updatedAt:serverTimestamp()}));await assertFails(updateDoc(ref,{term:'spam',count:3,updatedAt:serverTimestamp()}));await assertFails(deleteDoc(ref));
});
