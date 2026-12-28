import type { Offer, PriceAlert } from '../types/radar';
// @ts-ignore lib JS compartilhada com testes Node
import { formatRelativeTime, formatSyncTimestamp } from '../../lib/format-time.js';
// @ts-ignore lib JS compartilhada com testes Node
import {
  STORE_TRUTH as STORE_TRUTH_DATA,
  storeTruthForSource as storeTruthForSourceData,
  storeStatusLabel as storeStatusLabelData,
  offerTrustSeal as offerTrustSealData,
} from '../../lib/store-truth.js';
export { formatRelativeTime, formatSyncTimestamp };

export type StoreStatus = 'integrada' | 'em-correcao' | 'em-breve' | 'manual' | 'vitrine';

export interface StoreTruth {
  id: string;
  name: string;
  queryTerm: string;
  aliases: string[];
  status: StoreStatus;
  modeLabel: string;
  note: string;
  featured: boolean;
}

export interface FeaturedStore extends StoreTruth {
  bgColor: string;
  textColor: string;
  integrationId: string;
  portalUrl: string;
}

const STORE_PRESENTATION: Record<string, { bgColor: string; textColor: string; integrationId: string; portalUrl: string }> = {
  amazon: { bgColor: '#222222', textColor: '#FFFFFF', integrationId: 'AMAZON', portalUrl: 'https://www.amazon.com.br/' },
  'mercado-livre': { bgColor: '#FFE600', textColor: '#1E293B', integrationId: 'MERCADOLIVRE', portalUrl: 'https://www.mercadolivre.com.br/' },
  aliexpress: { bgColor: '#FF2651', textColor: '#FFFFFF', integrationId: 'ALIEXPRESS', portalUrl: 'https://pt.aliexpress.com/' },
  shopee: { bgColor: '#F6412E', textColor: '#FFFFFF', integrationId: 'SHOPEE', portalUrl: 'https://shopee.com.br/' },
  magalu: { bgColor: '#0E89FF', textColor: '#FFFFFF', integrationId: 'MAGALU', portalUrl: 'https://www.magazineluiza.com.br/' },
  kabum: { bgColor: '#FF6500', textColor: '#FFFFFF', integrationId: 'RETAIL_PARTNERS', portalUrl: 'https://www.kabum.com.br/' },
};

// Ordem de vitrine histórica do painel (nenhuma função/loja sai).
const FEATURED_ORDER = ['amazon', 'mercado-livre', 'aliexpress', 'shopee', 'magalu', 'kabum'];

export const STORE_TRUTH: StoreTruth[] = STORE_TRUTH_DATA as StoreTruth[];

export const FEATURED_STORES: FeaturedStore[] = FEATURED_ORDER.map((id) => {
  const store = STORE_TRUTH.find((item) => item.id === id) as StoreTruth;
  return { ...store, ...STORE_PRESENTATION[id] };
});

const DIRECTORY_ORDER = [
  'Amazon', 'Mercado Livre', 'Shopee', 'AliExpress', 'Magalu', 'KaBuM!',
  'Casas Bahia', 'Americanas', 'SHEIN', 'Temu', 'Lomadee', 'Hotmart',
];
export const ALL_DIRECTORY_STORES = DIRECTORY_ORDER.filter((name) =>
  STORE_TRUTH.some((store) => store.name === name),
);

export function storeTruthForSource(source: string): StoreTruth | null {
  return storeTruthForSourceData(source) as StoreTruth | null;
}

export function storeStatusLabel(store: StoreTruth | null | undefined): string {
  return storeStatusLabelData(store);
}

export function offerTrustSeal(
  offer: Offer,
  options: { catalogGeneratedAt?: string | null; feedStatus?: string | null } = {},
) {
  return (offerTrustSealData as (o: Offer, opts: typeof options) => unknown)(offer, options) as {
    store: StoreTruth | null;
    sourceLabel: string;
    verifiedAt: string | null;
    expiresAt: string | null;
    catalogGeneratedAt: string | null;
    discountBasis: string;
    stale: boolean;
    validityLabel: string;
  };
}

export type RadarCategoryIconKey =
  | 'food'
  | 'auto'
  | 'baby'
  | 'home'
  | 'sports'
  | 'games'
  | 'fashion'
  | 'pet'
  | 'imported'
  | 'tech';

export interface RadarCategory {
  id: string;
  name: string;
  icon: RadarCategoryIconKey;
}

export const RADAR_CATEGORIES: RadarCategory[] = [
  { id: 'alimentos-e-bebidas', name: 'Alimentos e bebidas', icon: 'food' },
  { id: 'auto-moto-e-pecas', name: 'Auto, Moto & Peças', icon: 'auto' },
  { id: 'bebes-e-criancas', name: 'Bebês e crianças', icon: 'baby' },
  { id: 'casa-e-lar', name: 'Casa & Lar', icon: 'home' },
  { id: 'esporte-e-lazer', name: 'Esporte e lazer', icon: 'sports' },
  { id: 'games', name: 'Games', icon: 'games' },
  { id: 'moda-e-beleza', name: 'Moda e beleza', icon: 'fashion' },
  { id: 'pet', name: 'Pet', icon: 'pet' },
  { id: 'produtos-importados', name: 'Produtos importados', icon: 'imported' },
  { id: 'tecnologia', name: 'Tecnologia', icon: 'tech' },
];

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBrl(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return 'Consultar preço';
  return brlFormatter.format(value);
}


export function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function offerMatchesAlert(offer: Offer, alert: PriceAlert): boolean {
  const term = alert.term.trim().toLowerCase();
  if (!term) return false;
  const haystack = `${offer.title} ${offer.source} ${offer.category}`.toLowerCase();
  if (!haystack.includes(term)) return false;
  if (alert.store && !offer.source.toLowerCase().includes(alert.store.toLowerCase())) {
    return false;
  }
  if (alert.maxPrice !== null && alert.maxPrice > 0) {
    return offer.currentPrice > 0 && offer.currentPrice <= alert.maxPrice;
  }
  return true;
}
