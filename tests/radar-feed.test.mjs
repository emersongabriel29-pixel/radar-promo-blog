import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadarFeed, DEFAULT_FEED_URL } from '../lib/radar-feed.js';

const fixture = { offers: [{ id: 'contract-fixture', currentPrice: '20.50', affiliateUrl: 'https://example.org/item?subid=a%2Fb&x=1', imageUrl: 'javascript:alert(1)' }], total: 1, hasMore: false };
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
