import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
let child;const dir=fs.mkdtempSync(path.join(os.tmpdir(),'radar-http-audit-'));const base='http://127.0.0.1:3319';
before(async()=>{
 child=spawn(process.execPath,['server.ts'],{env:{...process.env,PORT:'3319',NODE_ENV:'production',APP_URL:base,RADAR_DATA_DIR:dir,INSTAGRAM_CLIENT_ID:'audit-placeholder',INSTAGRAM_CLIENT_SECRET:'audit-placeholder-secret'},stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Server startup timeout')),10000);child.stdout.once('data',()=>{clearTimeout(timer);resolve();});child.once('error',reject);child.once('exit',code=>reject(new Error(`Server stopped ${code}`)));});
});
after(async()=>{child?.kill('SIGTERM');await new Promise(resolve=>child.once('exit',resolve));fs.rmSync(dir,{recursive:true,force:true});});
const post=(route,body,headers={})=>fetch(base+route,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const subscription={endpoint:'https://fcm.googleapis.com/audit-not-a-real-subscription',keys:{p256dh:'B'.repeat(87),auth:'A'.repeat(22)}};

test('API desconhecida e JSON inválido não retornam HTML ou stack',async()=>{
 const asset=await fetch(base+'/assets/missing-contract.js');assert.equal(asset.status,404);
 const missing=await fetch(base+'/api/unknown');assert.equal(missing.status,404);assert.match(missing.headers.get('content-type'),/json/);
 const invalid=await fetch(base+'/api/trending-searches',{method:'POST',headers:{'content-type':'application/json'},body:'{'});assert.equal(invalid.status,400);assert.deepEqual(await invalid.json(),{error:'JSON inválido.'});
 const large=await post('/api/trending-searches',{term:'x'.repeat(70000)});assert.equal(large.status,413);
});
test('origem externa não pode alterar buscas',async()=>{assert.equal((await post('/api/trending-searches',{term:'contract'},{Origin:'https://evil.example'})).status,403);});
test('callback OAuth exige cookie do navegador que iniciou o login',async()=>{
 const start=await fetch(base+'/api/auth/instagram/url');const data=await start.json();const state=new URL(data.url).searchParams.get('state');assert.match(start.headers.get('set-cookie'),/HttpOnly/);
 const callback=await fetch(base+`/auth/callback/instagram?state=${state}&code=invalid-contract-code`);const html=await callback.text();assert.match(html,/inválida ou expirada/);assert.ok(!html.includes('sessionToken'));assert.ok(!html.includes("postMessage("+"'*'"));
});
test('inscrição pública não pode ser sobrescrita, testada ou removida por outro navegador',async()=>{
 assert.equal((await post('/api/push/subscribe',{subscription,alerts:[]})).status,200);
 for(const route of ['/api/push/sync-alerts','/api/push/unsubscribe','/api/push/test']) assert.equal((await post(route,{endpoint:subscription.endpoint,alerts:[]})).status,403,route);
 assert.equal((await post('/api/push/subscribe',{subscription,alerts:[]})).status,403);
 const owner={Authorization:`Bearer ${subscription.keys.auth}`};
 assert.equal((await post('/api/push/sync-alerts',{endpoint:subscription.endpoint,alerts:[]},owner)).status,200);
 assert.equal((await post('/api/push/unsubscribe',{endpoint:subscription.endpoint},owner)).status,200);
});
test('endpoint de rede privada é recusado antes de qualquer envio push',async()=>{assert.equal((await post('/api/push/subscribe',{subscription:{...subscription,endpoint:'https://127.0.0.1/private'}})).status,400);});
test('política CSP, segredo OAuth e cache privado',async()=>{
 const page=await fetch(base+'/api/health');assert.match(page.headers.get('content-security-policy'),/object-src 'none'/);assert.equal(page.headers.get('x-content-type-options'),'nosniff');
 const me=await fetch(base+'/api/auth/instagram/me');assert.equal(me.status,401);assert.equal(me.headers.get('cache-control'),'no-store');
});
