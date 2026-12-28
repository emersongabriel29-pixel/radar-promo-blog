import 'dotenv/config';
import { createRadarFeed, DEFAULT_FEED_URL, FeedError } from './lib/radar-feed.js';
import { robotsTxt, sitemapXml, injectSeo } from './lib/seo.js';
import express from 'express';
import { legalPage } from './lib/legal-pages.js';
import { appDownloadPage } from './lib/app-download.js';
import { loadVapidKeys } from './lib/vapid-keys.js';
import { sameSecret, pushOwner, readCookie, allowedRequestOrigin } from './lib/site-security.js';
import * as webpush from 'web-push';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
// Na EC2 o deploy define HOST=127.0.0.1: só o Caddy (reverse proxy) alcança o Node.
const HOST = process.env.HOST || '0.0.0.0';
const FEED_URL = process.env.RADAR_OFFERS_FEED_URL || DEFAULT_FEED_URL;
const readRadarFeed = createRadarFeed({ url: FEED_URL, token: process.env.RADAR_OFFERS_FEED_TOKEN || '' });

const DEFAULT_TRENDING_TERMS = [
  'PlayStation 5',
  'Air Fryer',
  'SSD NVMe',
  'iPhone',
  'Smart TV 4K',
];

interface TrendRecord {
  slug: string;
  term: string;
  count: number;
  lastSearchedAt: number;
}

const searchTrendStore = new Map<string, TrendRecord>();

interface InstagramSession {
  uid: string;
  displayName: string;
  username: string;
  expiresAt: number;
}

const instagramOAuthStates = new Map<string, number>();
const instagramSessions = new Map<string, InstagramSession>();

interface PushAlertRule {
  id: string;
  term: string;
  maxPrice: number | null;
  store: string;
}

interface StoredPushSubscriber {
  subscription: webpush.PushSubscription;
  alerts: PushAlertRule[];
  notifiedKeys: Set<string>;
  lastTestAt: number;
  updatedAt: number;
}

const SERVER_STARTED_AT = Date.now();
// Release em execução, para provar qual commit está no ar (health). O deploy
// grava .release-sha na release; RADAR_RELEASE_SHA permite sobrescrever.
// Sem isto era impossível distinguir EC2 atualizada de versão antiga.
const RELEASE_SHA = (() => {
  const fromEnv = String(process.env.RADAR_RELEASE_SHA || '').trim().toLowerCase();
  if (/^[0-9a-f]{7,40}$/.test(fromEnv)) return fromEnv;
  try {
    const fromFile = fs.readFileSync(path.join(__dirname, '.release-sha'), 'utf8').trim().toLowerCase();
    if (/^[0-9a-f]{7,40}$/.test(fromFile)) return fromFile;
  } catch {}
  return null;
})();
const RAW_DATA_DIR = (process.env.RADAR_DATA_DIR || '.radar-runtime').trim();
const DATA_DIR = path.resolve(__dirname, RAW_DATA_DIR);
const PUBLIC_DIR_RESOLVED = path.resolve(__dirname, 'public');
const DIST_DIR_RESOLVED = path.resolve(__dirname, 'dist');
const SAFE_DATA_DIR =
  DATA_DIR.startsWith(PUBLIC_DIR_RESOLVED + path.sep) ||
  DATA_DIR === PUBLIC_DIR_RESOLVED ||
  DATA_DIR.startsWith(DIST_DIR_RESOLVED + path.sep) ||
  DATA_DIR === DIST_DIR_RESOLVED
    ? path.resolve(__dirname, '.radar-runtime')
    : DATA_DIR;
const STATE_FILE_PATH = path.join(SAFE_DATA_DIR, 'state.json');

interface PersistedPushRecord {
  subscription: webpush.PushSubscription;
  alerts: PushAlertRule[];
  notifiedKeys: string[];
  updatedAt: number;
}

interface PersistedServerState {
  version: 1;
  savedAt: number;
  pushSubscribers: PersistedPushRecord[];
  searchTrends: TrendRecord[];
}

let persistTimer: NodeJS.Timeout | null = null;

function flushStateToDiskSync(): void {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    fs.mkdirSync(SAFE_DATA_DIR, { recursive: true, mode: 0o700 });
    const payload: PersistedServerState = {
      version: 1,
      savedAt: Date.now(),
      pushSubscribers: Array.from(pushSubscribers.values()).map((sub) => ({
        subscription: sub.subscription,
        alerts: sub.alerts,
        notifiedKeys: Array.from(sub.notifiedKeys).slice(-300),
        updatedAt: sub.updatedAt,
      })),
      searchTrends: Array.from(searchTrendStore.values()).slice(-500),
    };
    const tmpFile = `${STATE_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload), { mode: 0o600, encoding: 'utf8' });
    fs.renameSync(tmpFile, STATE_FILE_PATH);
  } catch (err) {
    console.warn('Unable to persist runtime state to disk:', err instanceof Error ? err.message : err);
  }
}

function scheduleStatePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushStateToDiskSync();
  }, 400);
  persistTimer.unref();
}

function loadPersistedStateFromDisk(): void {
  try {
    if (!fs.existsSync(STATE_FILE_PATH)) return;
    const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedServerState>;
    if (!parsed || typeof parsed !== 'object') return;

    if (Array.isArray(parsed.pushSubscribers)) {
      for (const item of parsed.pushSubscribers.slice(0, 500)) {
        if (!item || typeof item !== 'object') continue;
        const subscription = sanitizePushSubscription(item.subscription);
        if (!subscription) continue;
        const alerts = sanitizePushAlerts(item.alerts);
        const notifiedKeys = new Set(
          Array.isArray(item.notifiedKeys)
            ? item.notifiedKeys
                .filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= 200)
                .slice(-300)
            : []
        );
        pushSubscribers.set(subscription.endpoint, {
          subscription,
          alerts,
          notifiedKeys,
          lastTestAt: 0,
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
        });
      }
    }

    if (Array.isArray(parsed.searchTrends)) {
      for (const rec of parsed.searchTrends.slice(0, 500)) {
        if (!rec || typeof rec !== 'object') continue;
        const term = typeof rec.term === 'string' ? rec.term.trim().slice(0, 80) : '';
        const slug = normalizeTermSlug(term);
        const count =
          typeof rec.count === 'number' && Number.isFinite(rec.count) && rec.count > 0
            ? Math.min(Math.floor(rec.count), 1_000_000)
            : 0;
        if (!slug || count <= 0) continue;
        searchTrendStore.set(slug, {
          slug,
          term,
          count,
          lastSearchedAt: typeof rec.lastSearchedAt === 'number' ? rec.lastSearchedAt : Date.now(),
        });
      }
    }
  } catch (err) {
    console.warn('Unable to load persisted runtime state:', err instanceof Error ? err.message : err);
  }
}

const ipRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(
  req: express.Request,
  bucketPrefix: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const key = `${bucketPrefix}:${ip}`;
  const now = Date.now();
  if (ipRateBuckets.size > 2000) {
    for (const [k, v] of ipRateBuckets.entries()) {
      if (v.resetAt <= now) ipRateBuckets.delete(k);
    }
  }
  const existing = ipRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (ipRateBuckets.size >= 10000 && !existing) return false;
    ipRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

const ALLOWED_PUSH_HOST_EXACT = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

const ALLOWED_PUSH_HOST_SUFFIXES = ['.notify.windows.com', '.push.apple.com'];

function isAllowedPushEndpoint(rawEndpoint: unknown): rawEndpoint is string {
  if (typeof rawEndpoint !== 'string' || rawEndpoint.length < 16 || rawEndpoint.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_PUSH_HOST_EXACT.has(host)) return true;
    return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
  } catch {
    return false;
  }
}

function isValidPushKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 16 &&
    value.length <= 200 &&
    /^[A-Za-z0-9_-]+={0,2}$/.test(value)
  );
}

function sanitizePushSubscription(raw: unknown): webpush.PushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (!isAllowedPushEndpoint(candidate.endpoint)) return null;
  if (!candidate.keys || typeof candidate.keys !== 'object') return null;
  if (!isValidPushKey(candidate.keys.p256dh) || !isValidPushKey(candidate.keys.auth)) return null;
  return {
    endpoint: candidate.endpoint,
    keys: {
      p256dh: candidate.keys.p256dh,
      auth: candidate.keys.auth,
    },
  };
}

function sanitizePushAlerts(raw: unknown): PushAlertRule[] {
  if (!Array.isArray(raw)) return [];
  const list: PushAlertRule[] = [];
  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as { id?: unknown; term?: unknown; maxPrice?: unknown; store?: unknown };
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 80) : '';
    const term = typeof rec.term === 'string' ? rec.term.trim().slice(0, 120) : '';
    if (!id || term.length < 2) continue;
    const maxPrice =
      typeof rec.maxPrice === 'number' && Number.isFinite(rec.maxPrice) && rec.maxPrice > 0
        ? Math.min(rec.maxPrice, 1_000_000)
        : null;
    const store = typeof rec.store === 'string' ? rec.store.trim().slice(0, 80) : '';
    list.push({ id, term, maxPrice, store });
  }
  return list;
}

const envVapidPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
const envVapidPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
const vapidSubject = (process.env.VAPID_SUBJECT || 'mailto:contato@radarpromobrasil.com.br').trim();

const activeVapidKeys = loadVapidKeys({ publicKey: envVapidPublic, privateKey: envVapidPrivate, directory: SAFE_DATA_DIR, generate: webpush.generateVAPIDKeys });

webpush.setVapidDetails(vapidSubject, activeVapidKeys.publicKey, activeVapidKeys.privateKey);

const pushSubscribers = new Map<string, StoredPushSubscriber>();

function formatBrlServer(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function offerMatchesRuleServer(
  offer: { title: string; source: string; category: string; currentPrice: number },
  rule: PushAlertRule
): boolean {
  const haystack = `${offer.title} ${offer.source} ${offer.category}`.toLowerCase();
  if (!haystack.includes(rule.term.toLowerCase())) return false;
  if (rule.store && !offer.source.toLowerCase().includes(rule.store.toLowerCase())) return false;
  if (rule.maxPrice !== null && offer.currentPrice > rule.maxPrice) return false;
  return true;
}

async function runBackgroundPushCheck(): Promise<void> {
  const activeSubs = Array.from(pushSubscribers.values()).filter((sub) => sub.alerts.length > 0);
  if (activeSubs.length === 0) return;

  try {
    const { offers } = await readRadarFeed({ page: 1, limit: 50, sort: 'recent' });
    if (offers.length === 0) return;

    for (const sub of activeSubs) {
      let sentForSub = 0;
      for (const rule of sub.alerts) {
        if (sentForSub >= 3) break;
        for (const offer of offers) {
          if (sentForSub >= 3) break;
          if (!offerMatchesRuleServer(offer, rule)) continue;
          const dedupeKey = `${rule.id}::${offer.id}`;
          if (sub.notifiedKeys.has(dedupeKey)) continue;

          const couponText = offer.couponCode ? ` · Cupom: ${offer.couponCode}` : '';
          const messagePayload = JSON.stringify({
            title: `Alerta de preço: ${rule.term}`,
            body: `${offer.title} por ${formatBrlServer(offer.currentPrice)} na ${offer.source}${couponText}`,
            url: offer.affiliateUrl || '/',
            tag: `radar-push-${rule.id}-${offer.id}`,
            icon: '/pwa-192x192.png',
          });

          try {
            await webpush.sendNotification(sub.subscription, messagePayload);
            sub.notifiedKeys.add(dedupeKey);
            if (sub.notifiedKeys.size > 300) sub.notifiedKeys.delete(sub.notifiedKeys.values().next().value!);
            sentForSub += 1;
            scheduleStatePersist();
          } catch (err: unknown) {
            const statusCode =
              typeof err === 'object' && err !== null && 'statusCode' in err
                ? Number((err as { statusCode?: unknown }).statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              pushSubscribers.delete(sub.subscription.endpoint);
              scheduleStatePersist();
              break;
            }
          }
        }
      }
    }
  } catch {
    // The feed client applies timeout and backoff. Retry on the next scheduled check.
  }
}

function normalizeTermSlug(term: string): string {
  return term
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function recordServerSearchTerm(rawTerm: string): TrendRecord | null {
  const cleaned = rawTerm.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (cleaned.length < 2) return null;
  const slug = normalizeTermSlug(cleaned);
  if (!slug) return null;

  const existing = searchTrendStore.get(slug);
  const now = Date.now();
  if (existing) {
    existing.count += 1;
    existing.lastSearchedAt = now;
    scheduleStatePersist();
    return existing;
  }

  if (searchTrendStore.size >= 500) {
    const oldestKey = searchTrendStore.keys().next().value;
    if (oldestKey) searchTrendStore.delete(oldestKey);
  }
  const created: TrendRecord = { slug, term: cleaned, count: 1, lastSearchedAt: now };
  searchTrendStore.set(slug, created);
  scheduleStatePersist();
  return created;
}

function getRankedTrendingSearches() {
  const now = Date.now();
  const ranked = Array.from(searchTrendStore.values())
    .sort((a, b) => {
      const ageHoursA = Math.max(0, (now - a.lastSearchedAt) / 3_600_000);
      const ageHoursB = Math.max(0, (now - b.lastSearchedAt) / 3_600_000);
      const scoreA = a.count * (1 + 1 / (1 + ageHoursA / 12));
      const scoreB = b.count * (1 + 1 / (1 + ageHoursB / 12));
      return scoreB - scoreA;
    })
    .slice(0, 5)
    .map(({ slug, term, count }) => ({ slug, term, count }));

  if (ranked.length === 0) {
    return {
      mode: 'initial' as const,
      items: DEFAULT_TRENDING_TERMS.map((term) => ({
        slug: normalizeTermSlug(term),
        term,
        count: 0,
      })),
    };
  }

  const seen = new Set(ranked.map((r) => r.slug));
  const padded = [...ranked];
  for (const fallbackTerm of DEFAULT_TRENDING_TERMS) {
    if (padded.length >= 5) break;
    const slug = normalizeTermSlug(fallbackTerm);
    if (!seen.has(slug)) {
      seen.add(slug);
      padded.push({ slug, term: fallbackTerm, count: 0 });
    }
  }

  return {
    mode: 'live' as const,
    items: padded.slice(0, 5),
  };
}

function getInstagramCallbackUrl(): string {
  const base = (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
  return `${base}/auth/callback/instagram`;
}

function pruneExpiredOAuthMaps() {
  const now = Date.now();
  for (const [state, exp] of instagramOAuthStates.entries()) {
    if (exp <= now) instagramOAuthStates.delete(state);
  }
  for (const [token, session] of instagramSessions.entries()) {
    if (session.expiresAt <= now) instagramSessions.delete(token);
  }
}

function safeHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

function safeImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function safeNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

const MARKETPLACE_INTEGRATIONS = [
  {
    id: 'AMAZON',
    name: 'Amazon Brasil',
    group: 'API Oficial',
    route: '/api/integrations/amazon',
    portalUrl:
      'https://associados.amazon.com.br/creatorsapi/docs/en-us/onboarding/register-for-creators-api',
    capabilities: ['Verificação de conexão', 'Busca de produtos', 'Geração de detailPageURL'],
    authModel: 'Creators API: Credential ID, Credential Secret, versão da credencial e Partner Tag.',
    limits:
      'Disponibilidade sujeita à elegibilidade e cotas da conta de Associado Amazon. Credenciais ficam criptografadas com AES-GCM no backend.',
    accent: '#222222',
    storeKey: 'amazon',
  },
  {
    id: 'SHOPEE',
    name: 'Shopee Afiliados',
    group: 'API Oficial',
    route: '/api/integrations/shopee',
    portalUrl: 'https://affiliate.shopee.com.br/',
    capabilities: ['Consulta de ofertas', 'Geração de link (create_link)', 'Inteligência de produtos'],
    authModel: 'App ID e App Secret da Open API de Afiliados Shopee.',
    limits:
      'Requer habilitação ativa da Open API de Afiliados junto à Shopee. O job /api/jobs/shopee sincroniza ofertas aprovadas.',
    accent: '#F6412E',
    storeKey: 'shopee',
  },
  {
    id: 'LOMADEE',
    name: 'Lomadee',
    group: 'Rede de Afiliados',
    route: '/api/integrations/lomadee',
    portalUrl: 'https://docs.lomadee.com.br/llms.txt',
    capabilities: ['Descoberta de produtos', 'Campanhas e canais', 'Encurtamento rastreável'],
    authModel: 'API Key affiliate via cabeçalho x-api-key (products:read, campaigns:read, channels:read, shortener:write).',
    limits:
      'Nunca usa senha do portal. Suporta filas dedicadas de descoberta, geração de links e reconciliação (/api/jobs/lomadee-*).',
    accent: '#1D4ED8',
    storeKey: 'lomadee',
  },
  {
    id: 'MERCADOLIVRE',
    name: 'Mercado Livre',
    group: 'Importação de Link',
    route: '/api/integrations/marketplaces',
    portalUrl: 'https://www.mercadolivre.com.br/afiliados',
    capabilities: ['OAuth de catálogo (/api/mercadolivre/connect)', 'Parse de link oficial', 'Notificações de itens'],
    authModel: 'OAuth 2.0 para catálogo é separado do Programa de Afiliados.',
    limits:
      'Conversão automática de link do Programa de Afiliados permanece desativada por regra do projeto; links oficiais são importados sem alterar parâmetros.',
    accent: '#FFE600',
    storeKey: 'mercado-livre',
  },
  {
    id: 'ALIEXPRESS',
    name: 'AliExpress',
    group: 'API Oficial',
    route: '/api/integrations/aliexpress',
    portalUrl: 'https://portals.aliexpress.com/',
    capabilities: ['Busca de produtos', 'generateLink', 'Métricas de afiliado'],
    authModel: 'Open Platform (legada): App Key, App Secret, Tracking ID e App Signature.',
    limits:
      'Métodos da Affiliate API aparecem como legados/descontinuados na documentação pública; o backend exige confirmação explícita e teste real da conta.',
    accent: '#FF2651',
    storeKey: 'aliexpress',
  },
  {
    id: 'MAGALU',
    name: 'Magalu / Parceiro Magalu',
    group: 'Importação de Link',
    route: '/api/integrations/magalu',
    portalUrl: 'https://developers.magalu.com/docs/',
    capabilities: ['OAuth 2.0 Grupo Magalu', 'Validação de link Parceiro Magalu', 'Status de conexão'],
    authModel: 'OAuth 2.0 Authorization Code (client_id, client_secret) + fluxo separado para Parceiro Magalu.',
    limits:
      'Sem API pública confirmada de afiliados para geração automática; links do Parceiro Magalu seguem fluxo oficial importado.',
    accent: '#0E89FF',
    storeKey: 'magalu',
  },
  {
    id: 'SHEIN',
    name: 'SHEIN Brasil',
    group: 'Importação de Link',
    route: '/api/integrations/shein',
    portalUrl: 'https://m.shein.com/br/affiliate/',
    capabilities: ['Validação de link oficial', 'Importação de campanhas'],
    authModel: 'Links gerados no Centro de Afiliados SHEIN Brasil.',
    limits: 'Sem API pública de afiliados confirmada para geração automática; importação validada pelo backend.',
    accent: '#18181B',
    storeKey: 'shein',
  },
  {
    id: 'TEMU',
    name: 'Temu Afiliados',
    group: 'Importação de Link',
    route: '/api/integrations/temu',
    portalUrl: 'https://www.temu.com/',
    capabilities: ['Validação de links e códigos oficiais', 'Importação de ofertas'],
    authModel: 'Links e códigos gerados no portal oficial do Programa de Afiliados Temu.',
    limits: 'Não usa API de seller como substituto; sem API pública de afiliados validada no projeto.',
    accent: '#FB7701',
    storeKey: 'temu',
  },
  {
    id: 'AWIN',
    name: 'Awin',
    group: 'Rede de Afiliados',
    route: '/api/integrations/awin',
    portalUrl: 'https://www.awin.com/br',
    capabilities: ['Integração de rede de afiliados', 'Sincronização de campanhas'],
    authModel: 'Credenciais oficiais de publisher Awin protegidas no servidor.',
    limits: 'Dependente dos programas aprovados para a conta de publisher.',
    accent: '#0F172A',
    storeKey: 'awin',
  },
  {
    id: 'ADMITAD',
    name: 'Admitad & Rakuten',
    group: 'Rede de Afiliados',
    route: '/api/integrations/admitad',
    portalUrl: 'https://www.admitad.com/br/',
    capabilities: ['Conectores Admitad (/api/integrations/admitad)', 'Conector Rakuten (/api/integrations/rakuten)'],
    authModel: 'Tokens/chaves de rede armazenados com criptografia AES-GCM no servidor.',
    limits: 'Programas sujeitos à aprovação de cada anunciante na rede.',
    accent: '#334155',
    storeKey: 'admitad',
  },
  {
    id: 'RETAIL_PARTNERS',
    name: 'KaBuM!, Casas Bahia, Americanas & Hotmart',
    group: 'Rede de Afiliados',
    route: '/api/integrations/marketplaces',
    portalUrl: 'https://radar-promo-brasil.hatchable.site',
    capabilities: ['Cadastro de programas parceiros', 'Normalização de catálogo e preços'],
    authModel: 'Credenciais da rede de afiliados contratada ou API oficial da plataforma.',
    limits: 'Disponibilidade condicionada ao contrato ativo na rede de afiliados.',
    accent: '#1769E0',
    storeKey: 'parceiros',
  },
  {
    id: 'HATCHABLE_FEED',
    name: 'Hatchable (Feed público de ofertas)',
    group: 'Infraestrutura & Feed',
    route: 'https://radar-promo-brasil.hatchable.site/api/public/app-feed',
    portalUrl: 'https://github.com/emersongabriel29-pixel/radar-promo-brasil',
    capabilities: ['GET público JSON (page, limit, q, category, sort)', 'Somente ofertas aprovadas com preço oficial recente', 'Sem exposição de segredos no cliente'],
    authModel: 'Endpoint público somente leitura; tokens RADAR_API_TOKEN e RADAR_OFFERS_FEED_TOKEN ficam exclusivamente no servidor.',
    limits:
      'Exibe ofertas públicas com histórico de preço oficial verificado. O backend principal Hatchable alimenta a sincronização.',
    accent: '#087D5B',
    storeKey: 'hatchable',
  },
];

async function createServer() {
  loadPersistedStateFromDisk();

  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  // Explicit proxy configuration prevents spoofing X-Forwarded-For on direct deployments.
  app.set('trust proxy', process.env.TRUST_PROXY || false);
  app.use(express.json({ limit: '64kb' }));

  // Browser policy permits existing Firebase OAuth and fonts without inline scripts.
  app.use((req, res, next) => {
    const nonce = crypto.randomBytes(18).toString('base64');
    res.locals.cspNonce = nonce;
    res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}' https://apis.google.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://*.cloudfunctions.net; frame-src https://*.firebaseapp.com https://*.web.app https://accounts.google.com; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isProd && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !allowedRequestOrigin(req, process.env.APP_URL)) {
      return res.status(403).json({ error: 'Origem não autorizada.' });
    }
    if (!checkIpRateLimit(req, 'api', 180, 60_000)) {
      res.setHeader('Retry-After', '60');
      return res.status(429).json({ error: 'Muitas consultas. Aguarde um minuto.' });
    }
    next();
  });

  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('text/plain').send(robotsTxt(process.env));
  });

  app.get('/sitemap.xml', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('application/xml').send(sitemapXml(process.env));
  });

  app.get(['/privacidade', '/privacidade/', '/termos', '/termos/'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const html=legalPage(req.path.startsWith('/privacidade')?'privacy':'terms',process.env);
    if(!html)return res.status(503).type('text/plain').send('As informações de contato do responsável ainda estão sendo configuradas.');
    return res.type('html').send(html);
  });

  app.get(['/app', '/app/'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.type('html').send(appDownloadPage(process.env));
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      status: 'ok',
      environment: isProd ? 'production' : 'development',
      uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
      vapidPersistedInEnv: activeVapidKeys.persistedInEnv,
      release: RELEASE_SHA,
    });
  });

  app.get('/api/offers', async (req, res) => {
    try {
      const payload = await readRadarFeed(req.query);
      res.setHeader('Cache-Control', 'public, max-age=30');
      return res.json(payload);
    } catch (error) {
      const failure = error instanceof FeedError ? error : new FeedError('Feed indisponível.');
      res.setHeader('Cache-Control', 'no-store');
      if (failure.retryAfter) res.setHeader('Retry-After', failure.retryAfter);
      return res.status(failure.status).json({ error: failure.message, message: failure.message, code: failure.code, status: 'unavailable', offers: [], total: null, hasMore: false, generatedAt: new Date().toISOString(), ...(failure.retryAfter ? { retryAfterSeconds: Number(failure.retryAfter) } : {}) });
    }
  });

  app.get('/api/catalog', async (req, res) => {
    try {
      const data = await readRadarFeed({ page: req.query.page, limit: 60, catalog: '1' });
      res.setHeader('Cache-Control', 'public, max-age=30');
      return res.json({ source: data.source, generatedAt: data.generatedAt, categories: data.categories, stores: data.stores, page: data.page, hasMore: data.hasMore, status: data.status, ...(data.stale ? { stale: true, staleUntil: data.staleUntil, servedAt: data.servedAt } : {}), ...(data.retryAfterSeconds ? { retryAfterSeconds: data.retryAfterSeconds } : {}), ...(data.message ? { message: data.message } : {}) });
    } catch (error) {
      const failure = error instanceof FeedError ? error : new FeedError('Catálogo indisponível.');
      if (failure.retryAfter) res.setHeader('Retry-After', failure.retryAfter);
      return res.status(failure.status).json({ error: failure.message, message: failure.message, code: failure.code, status: 'unavailable', categories: [], stores: [], total: null, generatedAt: new Date().toISOString(), ...(failure.retryAfter ? { retryAfterSeconds: Number(failure.retryAfter) } : {}) });
    }
  });

  app.get('/api/integrations', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({
      repository: 'https://github.com/emersongabriel29-pixel/radar-promo-brasil',
      publicSiteRepository: 'https://github.com/emersongabriel29-pixel/radar-promo-blog',
      audience: 'public',
      status: 'mapped_not_validated',
      mainSystemUrl: 'https://radar-promo-brasil.hatchable.site',
      // Publica só o feed público padrão; RADAR_OFFERS_FEED_URL (override
      // possivelmente interno/protegido) nunca sai nesta resposta pública.
      feedEndpoint: DEFAULT_FEED_URL,
      items: MARKETPLACE_INTEGRATIONS,
    });
  });

  app.get('/api/trending-searches', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(getRankedTrendingSearches());
  });

  app.post('/api/trending-searches', (req, res) => {
    if (!checkIpRateLimit(req, 'trends', 40, 60_000)) {
      return res.status(429).json({ error: 'Muitas requisições. Tente novamente em instantes.' });
    }
    const rawTerm = typeof req.body?.term === 'string' ? req.body.term : '';
    const recorded = recordServerSearchTerm(rawTerm);
    if (!recorded) {
      return res.status(400).json({ error: 'Termo de busca inválido.' });
    }
    return res.json(getRankedTrendingSearches());
  });

  app.get('/api/auth/instagram/url', (req, res) => {
    pruneExpiredOAuthMaps();
    const clientId = (process.env.INSTAGRAM_CLIENT_ID || '').trim();
    const clientSecret = (process.env.INSTAGRAM_CLIENT_SECRET || '').trim();
    const callbackUrl = getInstagramCallbackUrl();

    if (!clientId || !clientSecret) {
      return res.json({
        configured: false,
        callbackUrl,
        message:
          'Configure INSTAGRAM_CLIENT_ID e INSTAGRAM_CLIENT_SECRET nos segredos do app para habilitar o login oficial com Instagram.',
      });
    }

    if (!checkIpRateLimit(req, 'oauth', 10, 60_000)) return res.status(429).json({ error: 'Aguarde antes de tentar entrar novamente.' });
    const state = crypto.randomBytes(24).toString('hex');
    if (instagramOAuthStates.size >= 1000) return res.status(503).json({ error: 'Login temporariamente indisponível.' });
    res.cookie('radar_ig_state', state, { httpOnly: true, sameSite: 'lax', secure: new URL(callbackUrl).protocol === 'https:', maxAge: 600_000, path: '/auth/callback/instagram' });
    instagramOAuthStates.set(state, Date.now() + 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'instagram_business_basic',
      state,
    });

    return res.json({
      configured: true,
      url: `https://www.instagram.com/oauth/authorize?${params.toString()}`,
    });
  });

  app.get(['/auth/callback/instagram', '/auth/callback/instagram/'], async (req, res) => {
    pruneExpiredOAuthMaps();
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const clientId = (process.env.INSTAGRAM_CLIENT_ID || '').trim();
    const clientSecret = (process.env.INSTAGRAM_CLIENT_SECRET || '').trim();
    const callbackUrl = getInstagramCallbackUrl();

    const sendPopupPayload = (payload: Record<string, unknown>, statusMessage: string) => {
      const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(`<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;padding:24px;background:#091322;color:#f3f7fc;">
        <p>${statusMessage}</p>
        <script nonce="${res.locals.cspNonce}">
          if (window.opener) {
            window.opener.postMessage(${safeJson}, ${JSON.stringify(new URL(callbackUrl).origin)});
            window.close();
          } else {
            window.location.href = '/';
          }
        </script>
      </body></html>`);
    };

    if (!code || !state || !instagramOAuthStates.has(state) || !sameSecret(readCookie(req.headers.cookie, 'radar_ig_state'), state) || !clientId || !clientSecret) {
      return sendPopupPayload(
        { type: 'OAUTH_AUTH_ERROR', provider: 'instagram', error: 'Sessão OAuth inválida ou expirada.' },
        'Não foi possível concluir a autenticação com Instagram.'
      );
    }

    instagramOAuthStates.delete(state);
    res.clearCookie('radar_ig_state', { httpOnly: true, sameSite: 'lax', secure: new URL(callbackUrl).protocol === 'https:', path: '/auth/callback/instagram' });

    try {
      const tokenBody = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: callbackUrl,
        code,
      });

      const tokenRes = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
        signal: AbortSignal.timeout(15000),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string; user_id?: string | number };

      if (!tokenRes.ok || !tokenJson.access_token) {
        return sendPopupPayload(
          { type: 'OAUTH_AUTH_ERROR', provider: 'instagram', error: 'Falha ao trocar código com o Instagram.' },
          'Falha na troca de credenciais com Instagram.'
        );
      }

      const profileRes = await fetch(
        'https://graph.instagram.com/me?fields=id,username',
        { headers: { Authorization: `Bearer ${tokenJson.access_token}` }, signal: AbortSignal.timeout(15000) }
      );
      const profileJson = (await profileRes.json()) as { id?: string; username?: string };
      if (!profileRes.ok || !profileJson.id || !profileJson.username) throw new Error('PROFILE_UNAVAILABLE');
      const username = typeof profileJson.username === 'string' && profileJson.username ? profileJson.username : 'usuario_instagram';
      const uid = `ig_${String(profileJson.id || tokenJson.user_id || crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g, '')}`;

      const sessionToken = crypto.randomBytes(32).toString('hex');
      if (instagramSessions.size >= 1000) return sendPopupPayload({ type: 'OAUTH_AUTH_ERROR', provider: 'instagram', error: 'Login temporariamente indisponível.' }, 'Tente novamente mais tarde.');
      instagramSessions.set(sessionToken, {
        uid,
        displayName: `@${username}`,
        username,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      });

      return sendPopupPayload(
        { type: 'OAUTH_AUTH_SUCCESS', provider: 'instagram', sessionToken },
        'Autenticação concluída. Esta janela será fechada automaticamente.'
      );
    } catch {
      return sendPopupPayload(
        { type: 'OAUTH_AUTH_ERROR', provider: 'instagram', error: 'Erro de comunicação com os servidores do Instagram.' },
        'Erro ao conectar com Instagram.'
      );
    }
  });

  app.get('/api/auth/instagram/me', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneExpiredOAuthMaps();
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Token ausente.' });
    }
    const session = instagramSessions.get(token);
    if (!session) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    }
    return res.json({
      user: {
        uid: session.uid,
        displayName: session.displayName,
        email: '',
        photoUrl: '',
        provider: 'instagram',
      },
    });
  });

  app.post('/api/auth/instagram/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) instagramSessions.delete(token);
    return res.json({ ok: true });
  });

  // Web Push (VAPID) endpoints for Chrome background notifications even with tab closed
  app.get('/api/push/public-key', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      supported: true,
      publicKey: activeVapidKeys.publicKey,
      persistedInEnv: activeVapidKeys.persistedInEnv,
    });
  });

  app.post('/api/push/subscribe', (req, res) => {
    if (!checkIpRateLimit(req, 'push-sub', 30, 60_000)) {
      return res.status(429).json({ error: 'Muitas tentativas. Aguarde um momento.' });
    }
    const subscription = sanitizePushSubscription(req.body?.subscription);
    if (!subscription) {
      return res.status(400).json({ error: 'Inscrição Web Push inválida ou endpoint não permitido.' });
    }
    const alerts = sanitizePushAlerts(req.body?.alerts);
    const registered = pushSubscribers.get(subscription.endpoint);
    if (registered && (!pushOwner(registered.subscription, req.headers.authorization) || !sameSecret(registered.subscription.keys.p256dh, subscription.keys.p256dh))) {
      return res.status(403).json({ error: 'Inscrição de push não autorizada.' });
    }

    if (!pushSubscribers.has(subscription.endpoint) && pushSubscribers.size >= 500) {
      return res.status(503).json({ error: 'Capacidade de notificações atingida. Tente novamente mais tarde.' });
    }

    const existing = pushSubscribers.get(subscription.endpoint);
    pushSubscribers.set(subscription.endpoint, {
      subscription,
      alerts,
      notifiedKeys: existing?.notifiedKeys || new Set<string>(),
      lastTestAt: existing?.lastTestAt || 0,
      updatedAt: Date.now(),
    });
    scheduleStatePersist();

    return res.json({ ok: true, alertsCount: alerts.length });
  });

  app.post('/api/push/sync-alerts', (req, res) => {
    if (!checkIpRateLimit(req, 'push-sync', 60, 60_000)) {
      return res.status(429).json({ error: 'Muitas sincronizações em sequência.' });
    }
    const endpoint = req.body?.endpoint;
    if (!isAllowedPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Endpoint de push inválido.' });
    }
    const existing = pushSubscribers.get(endpoint);
    if (!existing) {
      return res.status(404).json({ error: 'Inscrição de push não encontrada no servidor.' });
    }
    if (!pushOwner(existing.subscription, req.headers.authorization)) return res.status(403).json({ error: 'Inscrição de push não autorizada.' });
    existing.alerts = sanitizePushAlerts(req.body?.alerts);
    existing.updatedAt = Date.now();
    scheduleStatePersist();
    return res.json({ ok: true, alertsCount: existing.alerts.length });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    if (!checkIpRateLimit(req, 'push-unsub', 30, 60_000)) {
      return res.status(429).json({ error: 'Muitas tentativas. Aguarde um momento.' });
    }
    const endpoint = req.body?.endpoint;
    if (isAllowedPushEndpoint(endpoint)) {
      const existing = pushSubscribers.get(endpoint);
      if (existing && !pushOwner(existing.subscription, req.headers.authorization)) return res.status(403).json({ error: 'Inscrição de push não autorizada.' });
      pushSubscribers.delete(endpoint);
      scheduleStatePersist();
    }
    return res.json({ ok: true });
  });

  app.post('/api/push/test', async (req, res) => {
    if (!checkIpRateLimit(req, 'push-test', 12, 60_000)) {
      return res.status(429).json({ error: 'Aguarde um minuto antes de enviar novos testes.' });
    }
    const endpoint = req.body?.endpoint;
    if (!isAllowedPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Endpoint de push inválido.' });
    }
    const subscriber = pushSubscribers.get(endpoint);
    if (!subscriber) {
      return res.status(404).json({ error: 'Ative as notificações no Chrome novamente para testar.' });
    }
    if (!pushOwner(subscriber.subscription, req.headers.authorization)) return res.status(403).json({ error: 'Inscrição de push não autorizada.' });
    const now = Date.now();
    if (now - subscriber.lastTestAt < 4000) {
      return res.status(429).json({ error: 'Aguarde alguns segundos antes de enviar outro teste.' });
    }
    subscriber.lastTestAt = now;

    const alertLabel =
      typeof req.body?.alertLabel === 'string' ? req.body.alertLabel.trim().slice(0, 80) : '';
    const payload = JSON.stringify({
      title: alertLabel
        ? `Web Push ativo: ${alertLabel}`
        : 'Radar Promo Brasil — Web Push ativo',
      body: alertLabel
        ? `Notificações em segundo plano confirmadas! Avisaremos no Chrome mesmo com a aba fechada.`
        : 'Notificações em segundo plano confirmadas! Você receberá alertas no Chrome mesmo com a aba fechada.',
      url: '/',
      tag: `radar-push-test-${now}`,
      icon: '/pwa-192x192.png',
    });

    try {
      await webpush.sendNotification(subscriber.subscription, payload);
      return res.json({ ok: true });
    } catch (err: unknown) {
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: unknown }).statusCode)
          : 500;
      if (statusCode === 404 || statusCode === 410) {
        pushSubscribers.delete(endpoint);
        scheduleStatePersist();
        return res.status(410).json({ error: 'Inscrição expirada. Ative novamente no Chrome.' });
      }
      return res.status(502).json({ error: 'Não foi possível entregar o push para o navegador.' });
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use((error: { status?: number; type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(status).json({ error: status === 413 ? 'Requisição muito grande.' : status === 400 ? 'JSON inválido.' : 'Não foi possível concluir a requisição.' });
  });

  let pushCheckInFlight = false;
  const pushInterval = setInterval(() => {
    if (pushCheckInFlight) return;
    pushCheckInFlight = true;
    void runBackgroundPushCheck().finally(() => { pushCheckInFlight = false; });
  }, 180_000);
  pushInterval.unref();

  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            normalized.endsWith('/index.html') ||
            normalized.endsWith('/sw.js') ||
            normalized.endsWith('/sw-notifications.js') ||
            normalized.endsWith('/manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get(/\.[a-z0-9]+$/i, (_req, res) => res.status(404).type('text/plain').send('Arquivo não encontrado.'));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      const indexPath = path.join(distDir, 'index.html');
      try {
        return res.type('html').send(injectSeo(fs.readFileSync(indexPath, 'utf8'), process.env, req.path));
      } catch {
        return res.sendFile(indexPath);
      }
    });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Radar Promo Brasil server listening on http://${HOST}:${PORT}`);
  });

  const gracefulShutdown = () => {
    clearInterval(pushInterval);
    flushStateToDiskSync();
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
