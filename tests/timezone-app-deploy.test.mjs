import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { formatSyncTimestamp, formatRelativeTime, RADAR_TIME_ZONE } from '../lib/format-time.js';

test('última verificação é America/Sao_Paulo mesmo com processo em UTC, sem virar o dia', () => {
  assert.equal(RADAR_TIME_ZONE, 'America/Sao_Paulo');
  // 00:48Z de 28/12 é 21:48 de 27/12 em Brasília — não 28/12 00:48.
  assert.equal(formatSyncTimestamp('2026-12-28T00:48:00Z'), '27/12, 21:48:00');
  assert.equal(formatSyncTimestamp('2026-12-27T03:00:00Z'), '27/12, 00:00:00');
  assert.equal(formatSyncTimestamp(null), '—');
  assert.equal(formatSyncTimestamp('lixo'), '—');
  assert.equal(formatRelativeTime('2026-11-01T01:00:00Z', Date.parse('2026-12-27T12:00:00Z')), '31/10/2026');
});

test('service worker não serve a home em /app, /privacidade, /termos nem /downloads', () => {
  const vite = fs.readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
  assert.match(vite, /navigateFallbackDenylist:.*app\|privacidade\|termos/);
  assert.match(vite, /navigateFallbackDenylist:.*downloads/);
  const server = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
  assert.match(server, /app\.get\(\['\/app', '\/app\/'\]/);
  assert.match(server, /'\/privacidade\/'.*'\/termos\/'/s);
});

test('health expõe a release e o deploy só aceita a release alvo no ar', () => {
  const server = fs.readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
  assert.match(server, /release: RELEASE_SHA/);
  assert.match(server, /\.release-sha/);
  const install = fs.readFileSync(new URL('../deploy/install.sh', import.meta.url), 'utf8');
  assert.match(install, /\.release-sha/);
  assert.match(install, /grep -q .*release.*\$SHA/);
  const rollback = fs.readFileSync(new URL('../deploy/rollback.sh', import.meta.url), 'utf8');
  assert.match(rollback, /EXPECTED.*basename/);
});
