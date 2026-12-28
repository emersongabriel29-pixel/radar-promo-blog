import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  STORE_TRUTH,
  storeTruthForSource,
  storePromisesCatalog,
  storeAcceptsAlertOnly,
  offerTrustSeal,
} from '../lib/store-truth.js';
import { normalizeFeed } from '../lib/radar-feed.js';

test('cadastro da verdade: só Shopee/AliExpress/Lomadee prometem catálogo', () => {
  const integrated = STORE_TRUTH.filter(storePromisesCatalog).map((s) => s.name).sort();
  assert.deepEqual(integrated, ['AliExpress', 'Lomadee', 'Shopee']);
  assert.equal(storeTruthForSource('Mercado Livre').status, 'em-correcao');
  assert.equal(storeTruthForSource('SHEIN').status, 'em-breve');
  assert.equal(storeTruthForSource('Amazon').status, 'em-breve');
  assert.equal(storeTruthForSource('KaBuM!').status, 'em-breve');
  assert.equal(storeTruthForSource('Magalu').status, 'manual');
  assert.equal(storeTruthForSource('Temu').status, 'manual');
  for (const name of ['Amazon', 'Magalu', 'KaBuM!', 'SHEIN', 'Temu', 'Casas Bahia']) {
    assert.equal(storeAcceptsAlertOnly(storeTruthForSource(name)), true, name);
  }
  assert.equal(storeTruthForSource('Loja Desconhecida XYZ'), null);
  assert.equal(new Set(STORE_TRUTH.map((s) => s.id)).size, STORE_TRUTH.length);
});

test('selo sem priceVerifiedAt não inventa hora: diz a regra 24h/48h', () => {
  const seal = offerTrustSeal(
    { source: 'Shopee', currentPrice: 80, originalPrice: 100, discountPercent: 20 },
    { catalogGeneratedAt: '2026-12-28T02:00:00.000Z', feedStatus: 'live' },
  );
  assert.equal(seal.sourceLabel, 'Shopee · Integrada');
  assert.equal(seal.verifiedAt, null);
  assert.equal(seal.expiresAt, null);
  assert.match(seal.validityLabel, /24h/);
  assert.match(seal.validityLabel, /48h/);
  assert.match(seal.discountBasis, /preço de referência/);
  assert.equal(seal.stale, false);
});

test('selo com priceVerifiedAt mostra expiração de 48h e stale não finge vivo', () => {
  const seal = offerTrustSeal(
    {
      source: 'AliExpress', currentPrice: 50, originalPrice: 0, discountPercent: 10,
      priceVerifiedAt: '2026-12-27T12:00:00.000Z',
    },
    { feedStatus: 'stale' },
  );
  assert.equal(seal.expiresAt, '2026-12-29T12:00:00.000Z');
  assert.match(seal.discountBasis, /sem preço de referência/);
  assert.equal(seal.stale, true);
});

test('feed repassa priceVerifiedAt e aliases, sem inventar quando ausente', () => {
  const base = {
    total: 1, priceUnit: 'BRL',
    offers: [{
      id: '1', title: 'X', source: 'Shopee', currentPrice: 10, originalPrice: 20,
      affiliateUrl: 'https://example.org/x', discountPercent: 50,
      lastValidatedAt: '2026-12-27T12:00:00.000Z',
    }],
  };
  const out = normalizeFeed(base, { page: 1, limit: 30, sort: 'recent' }, { warn() {} });
  assert.equal(out.offers[0].priceVerifiedAt, '2026-12-27T12:00:00.000Z');
  delete base.offers[0].lastValidatedAt;
  const out2 = normalizeFeed(base, { page: 1, limit: 30, sort: 'recent' }, { warn() {} });
  assert.equal(out2.offers[0].priceVerifiedAt, null);
});

test('superfícies consomem o cadastro único, sem estado declarado à parte', () => {
  const app = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const stores = fs.readFileSync(new URL('../src/data/stores.ts', import.meta.url), 'utf8');
  const deal = fs.readFileSync(new URL('../src/components/DealCard.tsx', import.meta.url), 'utf8');
  assert.match(stores, /lib\/store-truth\.js/);
  assert.match(app, /Lojas integradas/);
  assert.match(app, /Em breve \/ manual \(só alerta\)/);
  assert.doesNotMatch(app, /Principais lojas/);
  assert.match(deal, /Selo de confiança da oferta/);
});
