import type { Offer, PriceAlert } from '../types/radar';

export interface FeaturedStore {
  id: string;
  name: string;
  queryTerm: string;
  bgColor: string;
  textColor: string;
  integrationId: string;
  portalUrl: string;
  modeLabel: string;
}

export const FEATURED_STORES: FeaturedStore[] = [
  {
    id: 'amazon',
    name: 'Amazon',
    queryTerm: 'Amazon',
    bgColor: '#222222',
    textColor: '#FFFFFF',
    integrationId: 'AMAZON',
    portalUrl: 'https://www.amazon.com.br/',
    modeLabel: 'Creators API',
  },
  {
    id: 'mercado-livre',
    name: 'Mercado Livre',
    queryTerm: 'Mercado Livre',
    bgColor: '#FFE600',
    textColor: '#1E293B',
    integrationId: 'MERCADOLIVRE',
    portalUrl: 'https://www.mercadolivre.com.br/',
    modeLabel: 'Link Oficial',
  },
  {
    id: 'aliexpress',
    name: 'AliExpress',
    queryTerm: 'AliExpress',
    bgColor: '#FF2651',
    textColor: '#FFFFFF',
    integrationId: 'ALIEXPRESS',
    portalUrl: 'https://pt.aliexpress.com/',
    modeLabel: 'Open Platform',
  },
  {
    id: 'shopee',
    name: 'Shopee',
    queryTerm: 'Shopee',
    bgColor: '#F6412E',
    textColor: '#FFFFFF',
    integrationId: 'SHOPEE',
    portalUrl: 'https://shopee.com.br/',
    modeLabel: 'Open API',
  },
  {
    id: 'magalu',
    name: 'Magalu',
    queryTerm: 'Magalu',
    bgColor: '#0E89FF',
    textColor: '#FFFFFF',
    integrationId: 'MAGALU',
    portalUrl: 'https://www.magazineluiza.com.br/',
    modeLabel: 'Parceiro Magalu',
  },
  {
    id: 'kabum',
    name: 'KaBuM!',
    queryTerm: 'KaBuM!',
    bgColor: '#FF6500',
    textColor: '#FFFFFF',
    integrationId: 'RETAIL_PARTNERS',
    portalUrl: 'https://www.kabum.com.br/',
    modeLabel: 'API Parceiros',
  },
];

export const ALL_DIRECTORY_STORES = [
  'Amazon',
  'Mercado Livre',
  'Shopee',
  'AliExpress',
  'Magalu',
  'KaBuM!',
  'Casas Bahia',
  'Americanas',
  'SHEIN',
  'Temu',
  'Lomadee',
  'Hotmart',
];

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

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Recente';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recente';
  const diffMs = Date.now() - parsed.getTime();
  if (diffMs < 60_000) return 'agora';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return parsed.toLocaleDateString('pt-BR');
}

export function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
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
