// Fase G (2026-12-26): the real Radar database lives in Hatchable; the legacy
// Supabase project is paused, so its feed is dead. Default to the public
// read-only Hatchable feed (approved + official price <=24h, empty until
// collection is re-enabled). RADAR_OFFERS_FEED_URL can override (e.g. the
// token-protected offers-feed, with RADAR_OFFERS_FEED_TOKEN server-side only).
export const DEFAULT_FEED_URL = 'https://radar-promo-brasil.hatchable.site/api/public/app-feed';
const SORTS = new Set(['recent', 'discount', 'score']);

export class FeedError extends Error {
  constructor(message, status = 502, code = 'FEED_UNAVAILABLE', retryAfter = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function httpsUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? value : '';
  } catch { return ''; }
}

function price(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

export function normalizeFeed(payload, query) {
  if (query.catalog === '1') {
    if (!payload || !Array.isArray(payload.categories) || !Array.isArray(payload.stores) || [...payload.categories, ...payload.stores].some(value => typeof value !== 'string' || value.length > 128)) throw new FeedError('Catálogo oficial inválido.', 502, 'INVALID_CATALOG');
    return { source: 'Radar Promo Brasil', generatedAt: payload.generatedAt, ...query, categories: payload.categories, stores: payload.stores, hasMore: payload.hasMore === true, offers: [], total: 0, upstreamStatus: 200 };
  }
  if (!payload || !Array.isArray(payload.offers) || !Number.isInteger(Number(payload.total)) || Number(payload.total) < 0) {
    throw new FeedError('O feed oficial retornou uma resposta inválida.', 502, 'INVALID_FEED');
  }
  const priceUnit = payload.priceUnit || 'BRL_CENTS';
  if (!['BRL_CENTS', 'BRL'].includes(priceUnit)) throw new FeedError('Unidade monetária desconhecida no feed oficial.', 502, 'INVALID_PRICE_UNIT');
  const amount = value => price(value) / (priceUnit === 'BRL_CENTS' ? 100 : 1);
  const offers = payload.offers.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) {
      throw new FeedError('O feed oficial retornou uma oferta inválida.', 502, 'INVALID_FEED');
    }
    return {
      id: item.id, title: String(item.title || 'Oferta'), source: String(item.source || ''),
      currentPrice: amount(item.currentPrice), originalPrice: amount(item.originalPrice),
      imageUrl: httpsUrl(item.imageUrl), affiliateUrl: httpsUrl(item.affiliateUrl),
      discountPercent: Math.min(100, Math.round(price(item.discountPercent))),
      category: String(item.category || ''), couponCode: String(item.couponCode || ''),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : null,
    };
  });
  return {
    source: 'Radar Promo Brasil', generatedAt: typeof payload.generatedAt === 'string' ? payload.generatedAt : new Date().toISOString(),
    ...query, priceUnit: 'BRL', currency: 'BRL', capabilities: { globalStoreFilter: Number(payload.contractVersion) >= 4 }, total: Number(payload.total), offers,
    hasMore: payload.hasMore === true && offers.length > 0, upstreamStatus: 200, status: typeof payload.status === 'string' ? payload.status : (Number(payload.total) > 0 ? 'live' : 'empty'), ...(typeof payload.message === 'string' ? { message: payload.message.slice(0, 300) } : {}),
  };
}

export function createRadarFeed({ url = DEFAULT_FEED_URL, token = '', fetchImpl = fetch, now = Date.now, timeoutMs = 15000, ttlMs = 30000 } = {}) {
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error('RADAR_OFFERS_FEED_URL deve ser HTTPS, sem credenciais ou parâmetros.');
  }
  const cache = new Map();
  const pending = new Map();
  let blockedUntil = 0;
  return async function readFeed(input = {}) {
    const integer = (value, fallback, max) => Math.min(max, Math.max(1, Number.parseInt(String(value ?? fallback), 10) || fallback));
    const query = {
      page: integer(input.page, 1, 1000), limit: integer(input.limit, 30, 60),
      sort: SORTS.has(input.sort) ? input.sort : 'recent',
      ...(input.catalog === '1' ? { catalog: '1' } : {}),
    };
    const upstream = new URL(endpoint);
    for (const [key, value] of Object.entries(query)) upstream.searchParams.set(key, String(value));
    for (const [key, size] of [['q', 120], ['category', 128], ['id', 128]]) {
      const value = String(input[key] || '').trim().slice(0, size);
      if (value) upstream.searchParams.set(key, value);
    }
    const stores = input.store == null ? [] : Array.isArray(input.store) ? input.store : [input.store];
    if (stores.length > 20 || stores.some(value => typeof value !== 'string' || !value.trim() || value.length > 80)) throw new FeedError('Seleção de lojas inválida.', 400, 'INVALID_STORES');
    for (const store of [...new Set(stores)].sort()) upstream.searchParams.append('store', store);
    const key = upstream.href;
    const existing = cache.get(key);
    if (existing && existing.expires > now()) return existing.payload;
    if (blockedUntil > now()) throw new FeedError('O feed oficial está temporariamente limitado. Tente novamente em instantes.', 429, 'FEED_RATE_LIMIT', String(Math.ceil((blockedUntil - now()) / 1000)));
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 32) throw new FeedError('Muitas consultas simultâneas. Tente novamente em instantes.', 503, 'FEED_CAPACITY', '5');
    const task = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(upstream.href, { headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: controller.signal, redirect: 'error' });
        if (!response.ok) {
          // Before the public feed is deployed (404) or while the protected
          // feed has no token configured (503 FEED_NOT_CONFIGURED), the honest
          // catalog is empty/preparing -- never fabricated offers, never a
          // fake error page for visitors. Other failures stay explicit.
          let upstreamCode = null;
          try { upstreamCode = (await response.clone().json())?.code || null; } catch { /* non-JSON */ }
          if (response.status === 404 || upstreamCode === 'FEED_NOT_CONFIGURED') {
            const payload = normalizeFeed(
              query.catalog === '1'
                ? { categories: [], stores: [], hasMore: false, generatedAt: new Date(now()).toISOString() }
                : { offers: [], total: 0, hasMore: false, priceUnit: 'BRL_CENTS', generatedAt: new Date(now()).toISOString() },
              query,
            );
            payload.status = 'preparing';
            payload.message = 'Catálogo em preparação: nenhuma oferta verificada foi publicada ainda.';
            if (cache.size >= 100) cache.delete(cache.keys().next().value);
            cache.set(key, { payload, expires: now() + ttlMs });
            return payload;
          }
          const retryValue = response.headers.get('retry-after');
          const seconds = retryValue && /^\d+$/.test(retryValue) ? Number(retryValue) : retryValue ? (Date.parse(retryValue) - now()) / 1000 : 60;
          const retryAfter = String(Number.isFinite(seconds) && seconds > 0 ? Math.min(3600, Math.ceil(seconds)) : 60);
          if (response.status === 429 || response.status === 503) blockedUntil = now() + Number(retryAfter) * 1000;
          throw new FeedError('O feed oficial está temporariamente indisponível.', response.status >= 500 ? 503 : response.status, 'UPSTREAM_ERROR', retryAfter);
        }
        if (!(response.headers.get('content-type') || '').includes('application/json')) throw new FeedError('Resposta inválida do feed oficial.', 502, 'INVALID_FEED');
        let payload;
        try { payload = normalizeFeed(await response.json(), query); }
        catch (error) { if (error instanceof FeedError) throw error; throw new FeedError('Resposta inválida do feed oficial.', 502, 'INVALID_FEED'); }
        if (cache.size >= 100) cache.delete(cache.keys().next().value);
        cache.set(key, { payload, expires: now() + ttlMs });
        return payload;
      } catch (error) {
        if (error instanceof FeedError) throw error;
        throw new FeedError('Não foi possível consultar o feed oficial.', controller.signal.aborted ? 504 : 502, controller.signal.aborted ? 'FEED_TIMEOUT' : 'FEED_UNREACHABLE');
      } finally { clearTimeout(timer); }
    })();
    pending.set(key, task);
    try { return await task; } finally { pending.delete(key); }
  };
}
