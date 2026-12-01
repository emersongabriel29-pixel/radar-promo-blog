import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadVapidKeys } from '../lib/vapid-keys.js';
import { sameSecret, pushOwner, allowedRequestOrigin, readCookie } from '../lib/site-security.js';

test('posse da inscrição de push exige chave correspondente; endpoint não é suficiente',()=>{
 const subscription={keys:{auth:'browser-private-auth-key'}};
 assert.equal(pushOwner(subscription,'Bearer browser-private-auth-key'),true);
 assert.equal(pushOwner(subscription,''),false);assert.equal(pushOwner(subscription,'Bearer other-browser'),false);
 assert.equal(sameSecret('',''),false);assert.equal(readCookie('a=1; radar_ig_state=abc','radar_ig_state'),'abc');
});
test('origem mutante deve corresponder ao site; Fetch Metadata rejeita cross-site',()=>{
 const req={headers:{origin:'https://evil.example'},protocol:'https',get:()=> 'radar.example'};
 assert.equal(allowedRequestOrigin(req,'https://radar.example'),false);
 req.headers.origin='https://radar.example';assert.equal(allowedRequestOrigin(req,'https://radar.example'),true);
 req.headers['sec-fetch-site']='cross-site';assert.equal(allowedRequestOrigin(req,'https://radar.example'),false);
});
test('VAPID permanece estável após reinício e arquivo privado tem permissão restrita',()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'radar-vapid-test-'));let calls=0;
 const options={publicKey:'',privateKey:'',directory,generate:()=>{calls++;return {publicKey:'public-fixture',privateKey:'private-fixture'};}};
 try {assert.deepEqual(loadVapidKeys(options),loadVapidKeys(options));assert.equal(calls,1);assert.equal(fs.statSync(path.join(directory,'vapid-keys.json')).mode&0o777,0o600);assert.throws(()=>loadVapidKeys({...options,publicKey:'only-one-key'}));}
 finally{fs.rmSync(directory,{recursive:true,force:true});}
});
