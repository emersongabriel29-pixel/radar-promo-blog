export type FeedSort = 'score' | 'recent' | 'discount';
export type FeedTab = 'score' | 'recent' | 'discount' | 'coupons' | 'saved';
export type AppView = 'ofertas' | 'lojas' | 'cupons' | 'integracoes' | 'alertas';
export type ThemeMode = 'light' | 'dark' | 'system';
export type FeedStatus = 'live' | 'empty' | 'preparing' | 'stale' | 'unavailable';

export interface Offer {
  id: string;
  title: string;
  source: string;
  currentPrice: number;
  originalPrice: number;
  imageUrl: string;
  affiliateUrl: string;
  discountPercent: number;
  category: string;
  couponCode: string;
  createdAt: string | null;
  priceVerifiedAt?: string | null;
}

export interface OffersResponse {
  capabilities?: { globalStoreFilter?: boolean };
  source: string;
  generatedAt: string;
  page: number;
  limit: number;
  sort: FeedSort;
  total: number | null;
  hasMore: boolean;
  status?: FeedStatus;
  stale?: boolean;
  staleUntil?: string | null;
  servedAt?: string;
  retryAfterSeconds?: number;
  filteredOut?: number;
  message?: string;
  offers: Offer[];
  upstreamStatus: number;
  error?: string;
  code?: string;
}

export type IntegrationGroup =
  | 'API Oficial'
  | 'Importação de Link'
  | 'Rede de Afiliados'
  | 'Infraestrutura & Feed';

export interface MarketplaceIntegration {
  id: string;
  name: string;
  group: IntegrationGroup;
  route: string;
  portalUrl: string;
  capabilities: string[];
  authModel: string;
  limits: string;
  accent: string;
  storeKey: string;
}

export interface IntegrationsResponse {
  repository: string;
  mainSystemUrl: string;
  feedEndpoint: string;
  items: MarketplaceIntegration[];
}

export interface PriceAlert {
  id: string;
  term: string;
  maxPrice: number | null;
  store: string;
  createdAt: string;
}

export interface SavedCoupon {
  id: string;
  code: string;
  store: string;
  description: string;
  url: string;
  createdAt: string;
}
