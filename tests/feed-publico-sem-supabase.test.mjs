import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_FEED_URL } from '../lib/radar-feed.js';

// Regressão (auditoria 2026-12-26): o rodapé e o painel de integrações
// linkavam o feed morto do Supabase pausado. O feed público real é o
// app-feed do Hatchable; nenhum link público pode voltar ao Supabase.
const publicSurfaces = ['src/App.tsx', 'server.ts', 'metadata.json'];

test('nenhuma superfície pública linka o feed morto do Supabase', () => {
  for (const file of publicSurfaces) {
    const content = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.ok(!content.includes('supabase.co'), `${file} ainda referencia supabase.co`);
    assert.ok(!content.includes('Feed JSON Supabase'), `${file} ainda rotula o feed como Supabase`);
  }
});

test('rodapé e fallback do painel apontam para o app-feed real', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.ok(app.includes(`href="${DEFAULT_FEED_URL}"`), 'rodapé sem link para o app-feed');
  assert.ok(app.includes(`'${DEFAULT_FEED_URL}'`), 'fallback do painel sem o app-feed');
});

test('/api/integrations publica só o feed padrão, nunca o override de env', () => {
  const server = readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
  assert.match(server, /feedEndpoint: DEFAULT_FEED_URL/);
  assert.ok(!/feedEndpoint: FEED_URL/.test(server), 'override de env vazando na resposta pública');
});
