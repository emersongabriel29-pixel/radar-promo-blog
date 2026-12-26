import test from 'node:test';
import assert from 'node:assert/strict';
import { robotsTxt, sitemapXml, injectSeo, publicOrigin } from '../lib/seo.js';
import { createRadarFeed, DEFAULT_FEED_URL } from '../lib/radar-feed.js';

test('sem APP_URL real nao inventa dominio', () => {
  assert.equal(publicOrigin({}), '');
  assert.equal(publicOrigin({ APP_URL: 'http://exemplo.com' }), '');
  assert.ok(!robotsTxt({}).includes('Sitemap:'));
  assert.ok(!sitemapXml({}).includes('<loc>'));
  assert.equal(injectSeo('<head></head>', {}), '<head></head>');
});

test('com APP_URL emite robots, sitemap e canonical/OG/JSON-LD', () => {
  const env = { APP_URL: 'https://ofertas.exemplo.com.br' };
  assert.match(robotsTxt(env), /Sitemap: https:\/\/ofertas\.exemplo\.com\.br\/sitemap\.xml/);
  assert.match(sitemapXml(env, '2026-12-26'), /<loc>https:\/\/ofertas\.exemplo\.com\.br\/<\/loc>/);
  const html = injectSeo('<html><head><title>x</title></head></html>', env, '/');
  assert.match(html, /rel="canonical" href="https:\/\/ofertas\.exemplo\.com\.br\/"/);
  assert.match(html, /application\/ld\+json/);
});

test('feed padrao e o Hatchable real, nao o Supabase pausado', () => {
  assert.match(DEFAULT_FEED_URL, /radar-promo-brasil\.hatchable\.site\/api\/public\/app-feed/);
});

test('feed ainda nao implantado vira catalogo vazio honesto (preparing), sem oferta falsa', async () => {
  for (const upstream of [
    () => new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { 'content-type': 'application/json' } }),
    () => Response.json({ error: 'Feed externo ainda não configurado.', code: 'FEED_NOT_CONFIGURED' }, { status: 503 }),
  ]) {
    const read = createRadarFeed({ fetchImpl: async () => upstream() });
    const data = await read();
    assert.deepEqual(data.offers, []);
    assert.equal(data.total, 0);
    assert.equal(data.status, 'preparing');
  }
  const readCatalog = createRadarFeed({ fetchImpl: async () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } }) });
  const catalog = await readCatalog({ catalog: '1' });
  assert.deepEqual(catalog.categories, []);
  assert.equal(catalog.status, 'preparing');
});

test('token do feed vai so no header do servidor', async () => {
  let headers;
  const read = createRadarFeed({ token: 'segredo-de-teste', fetchImpl: async (_url, opts) => { headers = opts.headers; return Response.json({ offers: [], total: 0 }); } });
  await read();
  assert.equal(headers.Authorization, 'Bearer segredo-de-teste');
});
