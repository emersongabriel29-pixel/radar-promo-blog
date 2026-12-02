import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadarFeed, DEFAULT_FEED_URL } from '../lib/radar-feed.js';

const fixture = { offers: [{ id: 'contract-fixture', currentPrice: '2050', affiliateUrl: 'https://example.org/item?subid=a%2Fb&x=1', imageUrl: 'javascript:alert(1)' }], total: 1, hasMore: false };
const response = payload => Response.json(payload);

test('preserva links e SubIDs byte a byte, normaliza preços e bloqueia URLs inseguras', async () => {
  let requested;
  const read = createRadarFeed({ fetchImpl: async url => { requested = new URL(url); return response(fixture); } });
  const data = await read({ q: 'notebook', category: 'Informática', sort: 'discount', page: 2, limit: 20 });
  assert.equal(data.offers[0].affiliateUrl, fixture.offers[0].affiliateUrl);
  assert.equal(data.offers[0].currentPrice, 20.5);
  assert.equal(data.offers[0].imageUrl, '');
  assert.equal(requested.searchParams.get('category'), 'Informática');
  assert.equal(requested.searchParams.get('page'), '2');
  assert.equal(requested.origin, new URL(DEFAULT_FEED_URL).origin);
});

test('compartilha requisições simultâneas e expira o cache', async () => {
  let calls = 0, time = 0;
  const read = createRadarFeed({ now: () => time, fetchImpl: async () => { calls++; return response(fixture); } });
  await Promise.all([read(), read(), read()]);
  assert.equal(calls, 1);
  time = 31000;
  await read();
  assert.equal(calls, 2);
});

test('feed vazio válido continua vazio; HTML e JSON inválido não viram ausência de ofertas', async () => {
  const empty = createRadarFeed({ fetchImpl: async () => response({ offers: [], total: 0 }) });
  assert.deepEqual((await empty()).offers, []);
  for (const invalid of [() => new Response('<html>login</html>'), () => response({}), () => response({offers:[null],total:1}), () => new Response('{', { headers: { 'content-type': 'application/json' } })]) {
    const read = createRadarFeed({ fetchImpl: async () => invalid() });
    await assert.rejects(read(), { code: 'INVALID_FEED', status: 502 });
  }
});

test('respeita Retry-After e não cria tempestade de consultas após 429', async () => {
  let calls = 0, time = 0;
  const read = createRadarFeed({ now: () => time, fetchImpl: async () => { calls++; return calls === 1 ? new Response('', { status: 429, headers: { 'retry-after': '12' } }) : response(fixture); } });
  await assert.rejects(read(), { status: 429, retryAfter: '12' });
  await assert.rejects(read({q:'another'}), { status: 429 });
  assert.equal(calls, 1);
  time = 13000;
  assert.equal((await read()).offers.length, 1);
});

test('timeout e falha de conexão preservam erro explícito', async () => {
  const timeout = createRadarFeed({ timeoutMs: 10, fetchImpl: async (_url, {signal}) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) });
  await assert.rejects(timeout(), { code: 'FEED_TIMEOUT', status: 504 });
  const network = createRadarFeed({ fetchImpl: async () => { throw new Error('private network detail'); } });
  await assert.rejects(network(), { code: 'FEED_UNREACHABLE', status: 502, message: 'Não foi possível consultar o feed oficial.' });
});

test('recusa credenciais e parâmetros na configuração do feed', () => {
  for (const url of ['http://example.org', 'https://user:secret@example.org', 'https://example.org?token=secret']) assert.throws(() => createRadarFeed({ url }));
});

test('catálogo inclui categorias sem depender da página de ofertas', async () => {
 let request;
 const read = createRadarFeed({ fetchImpl: async url => { request = new URL(url);return Response.json({categories:['Fora da página'],stores:['Loja'],hasMore:false}); } });
 const data = await read({catalog:'1'});assert.equal(request.searchParams.get('catalog'),'1');assert.deepEqual(data.categories,['Fora da página']);
});

test('Retry-After em formato de data também é respeitado', async () => {
 const time=Date.parse('2026-12-01T13:00:00Z');
 const read=createRadarFeed({now:()=>time,fetchImpl:async()=>new Response('',{status:503,headers:{'retry-after':'Tue, 01 Dec 2026 13:01:00 GMT'}})});
 await assert.rejects(read(),{status:503,retryAfter:'60'});
});

test('limite de consultas simultâneas evita crescimento ilimitado', async () => {
 const releases=[];
 const read=createRadarFeed({fetchImpl:()=>new Promise(resolve=>releases.push(resolve))});
 const calls=Array.from({length:32},(_,index)=>read({q:`query-${index}`}));
 await assert.rejects(read({q:'overflow'}),{status:503,code:'FEED_CAPACITY'});
 for(const release of releases) release(Response.json(fixture));
 await Promise.all(calls);
});

test('centavos legados e explícitos viram reais exatamente uma vez', async () => {
 for(const metadata of [{},{priceUnit:'BRL_CENTS',currency:'BRL'}]) {
  const read=createRadarFeed({fetchImpl:async()=>Response.json({...fixture,...metadata,offers:[{...fixture.offers[0],currentPrice:19990,originalPrice:24990}]})});
  const data=await read();assert.equal(data.offers[0].currentPrice,199.9);assert.equal(data.offers[0].originalPrice,249.9);assert.equal(data.priceUnit,'BRL');
 }
 const read=createRadarFeed({fetchImpl:async()=>Response.json({...fixture,priceUnit:'BRL',offers:[{...fixture.offers[0],currentPrice:199.9}]})});assert.equal((await read()).offers[0].currentPrice,199.9);
});
test('unidade monetária desconhecida não gera preço inventado',async()=>{
 const read=createRadarFeed({fetchImpl:async()=>Response.json({...fixture,priceUnit:'USD'})});await assert.rejects(read(),{code:'INVALID_PRICE_UNIT'});
});
test('lojas são passadas ao backend junto com termo, categoria e paginação',async()=>{
 let url;
 const read=createRadarFeed({fetchImpl:async value=>{url=new URL(value);return Response.json(fixture);}});
 await read({store:['Shopee','Amazon'],q:'fone',category:'Tecnologia',page:3});
 assert.deepEqual(url.searchParams.getAll('store'),['Amazon','Shopee']);assert.equal(url.searchParams.get('q'),'fone');assert.equal(url.searchParams.get('page'),'3');
 await assert.rejects(read({store:'a'.repeat(81)}),{status:400});
});
