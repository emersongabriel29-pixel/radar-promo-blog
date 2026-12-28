import { readLocalList } from './lib/localData';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Baby,
  Bell,
  BellOff,
  BellPlus,
  BellRing,
  Bookmark,
  Car,
  Dumbbell,
  ExternalLink,
  Gamepad2,
  Globe,
  Home,
  Laptop,
  Moon,
  PawPrint,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Shirt,
  Sofa,
  Store,
  Sun,
  Ticket,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  AppView,
  FeedSort,
  FeedStatus,
  FeedTab,
  IntegrationsResponse,
  Offer,
  OffersResponse,
  PriceAlert,
  SavedCoupon,
  ThemeMode,
} from './types/radar';
import {
  ALL_DIRECTORY_STORES,
  FEATURED_STORES,
  STORE_TRUTH,
  storeStatusLabel,
  RADAR_CATEGORIES,
  formatBrl,
  formatSyncTimestamp,
  offerMatchesAlert,
  type RadarCategoryIconKey,
} from './data/stores';
import { RadarBrandIcon, StoreBadge, StoreWordmark } from './components/BrandMarks';
import { AccountAuthModal, AccountHeaderButton } from './components/AccountMenu';
import { CouponsPage } from './components/CouponsPage';
import { DealCard } from './components/DealCard';
import { IntegrationsPanel } from './components/IntegrationsPanel';
import {
  CreateAlertModal,
  EcosystemSidebarCard,
  PriceAlertsSidebar,
  StoreFilterSidebar,
} from './components/SidebarWidgets';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  createUserAlertDoc,
  createUserCouponDoc,
  deleteUserAlertDoc,
  deleteUserCouponDoc,
  fetchFirestoreTrendingSearches,
  recordFirestoreSearchTrend,
  signInWithProvider,
  signOutFirebase,
  subscribeAuthState,
  subscribeUserAlerts,
  subscribeUserCoupons,
  updateUserAlertDoc,
  type AccountUser,
  type AuthProviderId,
  type TrendingSearchItem,
} from './lib/firebase';
import {
  getChromeNotificationPermission,
  isRunningInIframe,
  readChromeNotifEnabled,
  readNotifiedOfferKeys,
  registerNotificationServiceWorker,
  requestChromeNotificationPermission,
  saveChromeNotifEnabled,
  saveNotifiedOfferKeys,
  sendChromeNotification,
  sendServerTestPush,
  subscribeChromeWebPush,
  syncAlertsToPushServer,
  unsubscribeChromeWebPush,
  type ChromeNotificationPermission,
} from './lib/chromeNotifications';

const HERO_ART_SRC = '/src/assets/images/hero_radar_showcase_1795814146043.jpg';
const EDITORIAL_RADAR_SRC = '/src/assets/images/editorial_price_radar_1795814151522.jpg';

const INITIAL_TRENDING_ITEMS: TrendingSearchItem[] = [
  { slug: 'playstation-5', term: 'PlayStation 5', count: 0 },
  { slug: 'air-fryer', term: 'Air Fryer', count: 0 },
  { slug: 'ssd-nvme', term: 'SSD NVMe', count: 0 },
  { slug: 'iphone', term: 'iPhone', count: 0 },
  { slug: 'smart-tv-4k', term: 'Smart TV 4K', count: 0 },
];
const QUICK_ALERT_PRESETS = [
  { term: 'PlayStation 5', price: '3200', store: 'Amazon' },
  { term: 'Air Fryer', price: '350', store: 'Mercado Livre' },
  { term: 'SSD NVMe 1TB', price: '420', store: 'KaBuM!' },
  { term: 'Smart TV 4K 55', price: '2300', store: 'Magalu' },
];

const CATEGORY_ICON_MAP: Record<RadarCategoryIconKey, React.ComponentType<{ className?: string }>> = {
  food: UtensilsCrossed,
  auto: Car,
  baby: Baby,
  home: Sofa,
  sports: Dumbbell,
  games: Gamepad2,
  fashion: Shirt,
  pet: PawPrint,
  imported: Globe,
  tech: Laptop,
};

const SAVED_STORAGE_KEY = 'radar_promo_saved_v1';
const ALERTS_STORAGE_KEY = 'radar_promo_alerts_v1';
const COUPONS_STORAGE_KEY = 'radar_promo_coupons_v1';
const SEARCH_HISTORY_KEY = 'radar_promo_recent_searches_v1';
const THEME_STORAGE_KEY = 'radar_promo_theme';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    return readLocalList(key) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const feedRequest = useRef(0);
  const feedController = useRef<AbortController | null>(null);
  const instagramPopup = useRef<Window | null>(null);
  const authUid = useRef<string | null>(null);
  const [view, setView] = useState<AppView>('ofertas');
  const [activeTab, setActiveTab] = useState<FeedTab>('score');
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStores, setSelectedStores] = useState<string[]>([]);
  const [selectedIntegrationId, setSelectedIntegrationId] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<{ categories: string[]; stores: string[] }>({ categories: [], stores: [] });
  const [globalStoreFilter, setGlobalStoreFilter] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [totalOffers, setTotalOffers] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedStatus, setFeedStatus] = useState<FeedStatus | null>(null);
  const [feedMessage, setFeedMessage] = useState<string | null>(null);
  const [staleUntil, setStaleUntil] = useState<string | null>(null);
  const [filteredOut, setFilteredOut] = useState(0);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [retryNow, setRetryNow] = useState(() => Date.now());
  const retrySecondsLeft = retryAt ? Math.max(0, Math.ceil((retryAt - retryNow) / 1000)) : 0;

  const [integrationsData, setIntegrationsData] = useState<IntegrationsResponse | null>(null);

  const [savedOffers, setSavedOffers] = useState<Offer[]>(() =>
    readStorageJson<Offer[]>(SAVED_STORAGE_KEY, [])
  );
  const [alerts, setAlerts] = useState<PriceAlert[]>(() =>
    readStorageJson<PriceAlert[]>(ALERTS_STORAGE_KEY, [])
  );
  const [savedCoupons, setSavedCoupons] = useState<SavedCoupon[]>(() =>
    readStorageJson<SavedCoupon[]>(COUPONS_STORAGE_KEY, [])
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStorageJson<string[]>(SEARCH_HISTORY_KEY, [])
  );
  const [searchFocused, setSearchFocused] = useState(false);

  const [showTopBanner, setShowTopBanner] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      return stored === 'dark' || stored === 'light' || stored === 'system' ? stored : 'light';
    } catch {
      return 'light';
    }
  });

  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [editingAlertId, setEditingAlertId] = useState<string | null>(null);
  const [alertDraft, setAlertDraft] = useState({ term: '', price: '', store: '' });
  const [toast, setToast] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [editorialImgFailed, setEditorialImgFailed] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<AccountUser | null>(null);
  const [instagramUser, setInstagramUser] = useState<AccountUser | null>(null);
  const [instagramBearerToken, setInstagramBearerToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authLoadingProvider, setAuthLoadingProvider] = useState<AuthProviderId | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [trendingItems, setTrendingItems] = useState<TrendingSearchItem[]>(INITIAL_TRENDING_ITEMS);

  const [chromeNotifPermission, setChromeNotifPermission] = useState<ChromeNotificationPermission>(
    () => getChromeNotificationPermission()
  );
  const [chromeNotifEnabled, setChromeNotifEnabled] = useState<boolean>(() => {
    const permission = getChromeNotificationPermission();
    return permission === 'granted' && readChromeNotifEnabled();
  });
  const [chromeNotifBusy, setChromeNotifBusy] = useState(false);
  const [webPushActive, setWebPushActive] = useState(false);
  const embeddedInPreview = isRunningInIframe();

  const chromeNotifActive = chromeNotifPermission === 'granted' && chromeNotifEnabled;

  const activeUser = firebaseUser || instagramUser;

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!retryAt) return;
    const id = window.setInterval(() => setRetryNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [retryAt]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedOffers));
    } catch {}
  }, [savedOffers]);

  useEffect(() => {
    if (firebaseUser?.emailVerified) return;
    try {
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
    } catch {}
  }, [alerts, firebaseUser]);

  useEffect(() => {
    if (firebaseUser?.emailVerified) return;
    try {
      localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(savedCoupons));
    } catch {}
  }, [savedCoupons, firebaseUser]);

  useEffect(() => {
    try {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(recentSearches));
    } catch {}
  }, [recentSearches]);

  const apiSort: FeedSort =
    activeTab === 'recent' ? 'recent' : activeTab === 'discount' ? 'discount' : 'score';

  const fetchOffers = useCallback(
    async (targetPage: number, append: boolean) => {
      if (retryAt && Date.now() < retryAt) return;
      const requestId = ++feedRequest.current;
      feedController.current?.abort();
      const controller = new AbortController();
      feedController.current = controller;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingFeed(true);
        setFeedError(null);
      }

      const params = new URLSearchParams({
        page: String(targetPage),
        limit: '30',
        sort: apiSort,
      });
      selectedStores.forEach(store => params.append('store', store));
      if (submittedQuery) params.set('q', submittedQuery);
      if (selectedCategory) params.set('category', selectedCategory);

      try {
        const res = await fetch(`/api/offers?${params.toString()}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        const data = (await res.json()) as OffersResponse;
        if (!res.ok || data.status === 'unavailable') {
          const headerRetry = Number(res.headers.get('retry-after'));
          const retry = Number(data.retryAfterSeconds) > 0 ? Number(data.retryAfterSeconds) : headerRetry > 0 ? headerRetry : 60;
          setRetryAt(Date.now() + Math.min(3600, Math.ceil(retry)) * 1000);
          setRetryNow(Date.now());
          setFeedStatus('unavailable');
          setTotalOffers(null);
          throw new Error(data.message || data.error || 'Catálogo indisponível no momento. Isto não significa catálogo vazio.');
        }
        if (requestId !== feedRequest.current) return;
        if (!Array.isArray(data.offers)) throw new Error('Resposta inválida ao consultar ofertas.');
        setOffers((prev) => {
          if (!append) return data.offers;
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...data.offers.filter((o) => !seen.has(o.id))];
        });
        setGlobalStoreFilter(data.capabilities?.globalStoreFilter === true);
        setTotalOffers(data.total);
        setHasMore(data.hasMore);
        setPage(targetPage);
        setGeneratedAt(data.generatedAt);
        setFeedStatus(data.status || (data.total && data.total > 0 ? 'live' : 'empty'));
        setFeedMessage(data.message || null);
        setStaleUntil(data.staleUntil || null);
        setFilteredOut(Number(data.filteredOut) > 0 ? Number(data.filteredOut) : 0);
        if (data.status === 'stale' && Number(data.retryAfterSeconds) > 0) {
          setRetryAt(Date.now() + Math.min(3600, Math.ceil(Number(data.retryAfterSeconds))) * 1000);
          setRetryNow(Date.now());
        } else setRetryAt(null);
      } catch (err) {
        if (controller.signal.aborted || requestId !== feedRequest.current) return;
        setFeedError(
          err instanceof Error ? err.message : 'Não foi possível carregar o feed de ofertas.'
        );
      } finally {
        if (requestId === feedRequest.current) {
          setLoadingFeed(false);
          setLoadingMore(false);
        }
      }
    },
    [apiSort, submittedQuery, selectedCategory, selectedStores, retryAt]
  );

  useEffect(() => {
    void fetchOffers(1, false);
    return () => feedController.current?.abort();
  }, [fetchOffers]);

  // Scroll to top cleanly when switching main views (mobile & desktop)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view]);

  // Register Service Worker & ensure Web Push VAPID subscription is synced when granted
  useEffect(() => {
    if (chromeNotifPermission !== 'granted') return;
    void registerNotificationServiceWorker();
    if (chromeNotifEnabled) {
      subscribeChromeWebPush(alerts)
        .then((ok) => setWebPushActive(ok))
        .catch(() => setWebPushActive(false));
    }
  }, [chromeNotifPermission, chromeNotifEnabled]);

  // Keep server-side Web Push alerts in sync whenever the user adds, edits, or removes alerts
  useEffect(() => {
    if (!chromeNotifActive) return;
    void syncAlertsToPushServer(alerts);
  }, [chromeNotifActive, alerts]);

  // Keep permission state in sync if the user changes it in Chrome site settings
  useEffect(() => {
    const syncPermission = () => {
      const current = getChromeNotificationPermission();
      setChromeNotifPermission(current);
      if (current !== 'granted') {
        setChromeNotifEnabled(false);
        setWebPushActive(false);
      }
    };
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
    };
  }, []);

  // Automatically notify in Chrome whenever live offers match user alerts
  useEffect(() => {
    if (!chromeNotifActive || offers.length === 0 || alerts.length === 0) return;

    const notifiedKeys = readNotifiedOfferKeys();
    const newMatches: Array<{ key: string; alert: PriceAlert; offer: Offer }> = [];

    for (const alert of alerts) {
      for (const offer of offers) {
        if (!offerMatchesAlert(offer, alert)) continue;
        const key = `${alert.id}::${offer.id}`;
        if (!notifiedKeys.has(key)) {
          notifiedKeys.add(key);
          newMatches.push({ key, alert, offer });
        }
      }
    }

    if (newMatches.length === 0) return;
    saveNotifiedOfferKeys(notifiedKeys);

    const toNotify = newMatches.slice(0, 3);
    void Promise.all(
      toNotify.map(({ alert, offer }) => {
        const couponText = offer.couponCode ? ` · Cupom: ${offer.couponCode}` : '';
        return sendChromeNotification({
          title: `Alerta de preço: ${alert.term}`,
          body: `${offer.title} por ${formatBrl(offer.currentPrice)} na ${offer.source}${couponText}`,
          url: offer.affiliateUrl || window.location.href,
          tag: `radar-alert-${alert.id}-${offer.id}`,
        });
      })
    );
  }, [chromeNotifActive, offers, alerts]);

  // Periodic background feed check (every 3 min) while Chrome notifications are active
  useEffect(() => {
    if (!chromeNotifActive || alerts.length === 0) return;
    const intervalId = window.setInterval(() => {
      void fetchOffers(1, false);
    }, 180_000);
    return () => window.clearInterval(intervalId);
  }, [chromeNotifActive, alerts.length, fetchOffers]);

  useEffect(() => {
    let active = true;
    fetch('/api/integrations', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IntegrationsResponse | null) => {
        if (active && data) setIntegrationsData(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load real trending search ranking (Firestore + Server frequency tracker)
  const loadTrendingSearches = useCallback(async () => {
    try {
      const [serverRes, firestoreItems] = await Promise.all([
        fetch('/api/trending-searches', { headers: { Accept: 'application/json' } })
          .then((r) => (r.ok ? (r.json() as Promise<{ items?: TrendingSearchItem[] }>) : null))
          .catch(() => null),
        fetchFirestoreTrendingSearches(),
      ]);

      const merged = new Map<string, TrendingSearchItem>();
      for (const item of serverRes?.items || []) {
        merged.set(item.slug, { ...item });
      }
      for (const item of firestoreItems) {
        const existing = merged.get(item.slug);
        if (existing) {
          existing.count = Math.max(existing.count, item.count);
        } else {
          merged.set(item.slug, { ...item });
        }
      }

      const ranked = Array.from(merged.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      if (ranked.length > 0) {
        setTrendingItems(ranked);
      }
    } catch {
      // Keep current list on transient network issue
    }
  }, []);

  useEffect(() => {
    void loadTrendingSearches();
  }, [loadTrendingSearches]);

  const recordSearchTrend = useCallback(
    async (term: string) => {
      const cleaned = term.trim();
      if (cleaned.length < 2) return;
      try {
        const res = await fetch('/api/trending-searches', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ term: cleaned }),
        });
        if (res.ok) {
          const data = (await res.json()) as { items?: TrendingSearchItem[] };
          if (Array.isArray(data.items) && data.items.length > 0) {
            setTrendingItems(data.items.slice(0, 5));
          }
        }
      } catch {
        // Non-blocking analytics failure
      }
      if (firebaseUser?.emailVerified) {
        recordFirestoreSearchTrend(cleaned)
          .then(() => loadTrendingSearches())
          .catch(() => {});
      }
    },
    [firebaseUser, loadTrendingSearches]
  );

  // Firebase Auth listener
  useEffect(() => {
    return subscribeAuthState((user) => {
      const nextUid = user?.emailVerified ? user.uid : null;
      if (nextUid !== authUid.current) {
        setAlerts(nextUid ? [] : readLocalList(ALERTS_STORAGE_KEY) as PriceAlert[]);
        setSavedCoupons(nextUid ? [] : readLocalList(COUPONS_STORAGE_KEY) as SavedCoupon[]);
        authUid.current = nextUid;
      }
      setFirebaseUser(user);
    });
  }, []);

  // Firestore real-time sync for user-owned alerts & saved coupons
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    let active = true;
    const unsubAlerts = subscribeUserAlerts(firebaseUser.uid, (cloudAlerts) => {
      if (active) setAlerts(cloudAlerts);
    });
    const unsubCoupons = subscribeUserCoupons(firebaseUser.uid, (cloudCoupons) => {
      if (active) setSavedCoupons(cloudCoupons);
    });
    return () => {
      active = false;
      unsubAlerts();
      unsubCoupons();
    };
  }, [firebaseUser]);

  // Listen for Instagram OAuth 2.0 popup postMessage completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== instagramPopup.current || !instagramPopup.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.provider === 'instagram') {
        const token = typeof event.data.sessionToken === 'string' ? event.data.sessionToken : '';
        if (!token) return;
        setInstagramBearerToken(token);
        fetch('/api/auth/instagram/me', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { user?: { uid: string; displayName: string; email: string; photoUrl: string } } | null) => {
            if (!data?.user) throw new Error('Sessão do Instagram inválida.');
            if (data?.user) {
              setInstagramUser({
                uid: data.user.uid,
                displayName: data.user.displayName,
                email: data.user.email || '',
                photoUrl: data.user.photoUrl || '',
                provider: 'instagram',
                emailVerified: false,
                isFirebase: false,
              });
              setAuthModalOpen(false);
              setAuthLoadingProvider(null);
              setAuthError(null);
              showToast(`Conectado como ${data.user.displayName}`);
            }
          })
          .catch(() => {
            setAuthLoadingProvider(null);
            setAuthError('Não foi possível validar a sessão do Instagram.');
          });
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR' && event.data?.provider === 'instagram') {
        setAuthLoadingProvider(null);
        setAuthError(
          typeof event.data.error === 'string'
            ? event.data.error
            : 'Não foi possível concluir o login com Instagram.'
        );
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [showToast]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const all = { categories: new Set<string>(), stores: new Set<string>() };
      try {
        for (let page = 1; page <= 100; page++) {
          const response = await fetch(`/api/catalog?page=${page}`, { signal: controller.signal });
          if (!response.ok) throw new Error('Catálogo indisponível');
          const data = await response.json();
          for (const field of ['categories', 'stores'] as const) {
            if (!Array.isArray(data[field])) throw new Error('Catálogo inválido');
            data[field].filter((value: unknown): value is string => typeof value === 'string').forEach((value: string) => all[field].add(value));
          }
          if (!data.hasMore) break;
        }
        if (!controller.signal.aborted) setCatalog({ categories: [...all.categories], stores: [...all.stores] });
      } catch { /* Keep loaded offer metadata as a fallback; do not fabricate catalog items. */ }
    })();
    return () => controller.abort();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(catalog.categories);
    for (const o of offers) {
      if (o.category.trim()) set.add(o.category.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [offers, catalog.categories]);

  const availableStores = useMemo(() => {
    const set = new Set<string>(catalog.stores);
    for (const o of offers) {
      if (o.source.trim()) set.add(o.source.trim());
    }
    return Array.from(set);
  }, [offers, catalog.stores]);

  const savedIds = useMemo(() => new Set(savedOffers.map((o) => o.id)), [savedOffers]);

  const visibleOffers = useMemo(() => {
    const base = activeTab === 'saved' ? savedOffers : offers;
    return base.filter((offer) => {
      if (activeTab === 'coupons' && !offer.couponCode.trim()) return false;
      if ((activeTab === 'saved' || !globalStoreFilter) && selectedStores.length > 0) {
        const src = offer.source.toLowerCase();
        const matchesAny = selectedStores.some((st) => src.includes(st.toLowerCase()));
        if (!matchesAny) return false;
      }
      if (activeTab === 'saved' && selectedCategory) {
        const cat = offer.category.toLowerCase();
        if (!cat.includes(selectedCategory.toLowerCase())) return false;
      }
      if (activeTab === 'saved' && submittedQuery) {
        const hay = `${offer.title} ${offer.source} ${offer.category}`.toLowerCase();
        if (!hay.includes(submittedQuery.toLowerCase())) return false;
      }
      return true;
    });
  }, [activeTab, offers, savedOffers, selectedCategory, selectedStores, submittedQuery, globalStoreFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    setSubmittedQuery(cleaned);
    setSearchFocused(false);
    setView('ofertas');
    if (cleaned) {
      setRecentSearches((prev) => [cleaned, ...prev.filter((item) => item !== cleaned)].slice(0, 6));
      void recordSearchTrend(cleaned);
    }
  };

  const handleApplyTerm = (term: string) => {
    setSearchInput(term);
    setSubmittedQuery(term);
    setSearchFocused(false);
    setView('ofertas');
    void recordSearchTrend(term);
  };

  const handleToggleStore = (store: string) => {
    setSelectedStores((prev) =>
      prev.includes(store) ? prev.filter((item) => item !== store) : [...prev, store]
    );
    setView('ofertas');
  };

  const handleSelectFeaturedStore = (storeName: string) => {
    setSelectedStores((prev) =>
      prev.length === 1 && prev[0] === storeName ? [] : [storeName]
    );
    setView('ofertas');
    showToast(`Filtro de loja: ${storeName}`);
  };

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory((prev) => {
      const next = prev === categoryName ? '' : categoryName;
      showToast(next ? `Categoria: ${next}` : 'Filtro de categoria removido');
      return next;
    });
    setView('ofertas');
  };

  const handleToggleSave = (offer: Offer) => {
    setSavedOffers((prev) => {
      const exists = prev.some((item) => item.id === offer.id);
      if (exists) {
        showToast('Oferta removida das salvas');
        return prev.filter((item) => item.id !== offer.id);
      }
      showToast('Oferta salva com sucesso');
      return [offer, ...prev];
    });
  };

  const copyToClipboard = async (text: string, message: string): Promise<boolean> => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      showToast(message);
      return true;
    } catch {
      showToast('Não foi possível copiar. Selecione o texto e copie manualmente.');
      return false;
    }
  };

  const handleShareOffer = (offer: Offer) => {
    const shareText = `${offer.title} — ${formatBrl(offer.currentPrice)} ${offer.affiliateUrl}`;
    copyToClipboard(shareText, 'Link da oferta copiado');
  };

  const handleSaveAlert = async (term: string, maxPrice: number | null, store: string): Promise<boolean> => {
    try {
      const id = editingAlertId || crypto.randomUUID();
      if (firebaseUser?.emailVerified) {
        if (editingAlertId) await updateUserAlertDoc(firebaseUser.uid, id, term, maxPrice, store);
        else await createUserAlertDoc(firebaseUser.uid, id, term, maxPrice, store);
      } else if (editingAlertId) {
        setAlerts(previous => previous.map(item => item.id === id ? { ...item, term, maxPrice, store } : item));
      } else {
        setAlerts(previous => [{ id, term, maxPrice, store, createdAt: new Date().toISOString() }, ...previous]);
      }
      setEditingAlertId(null);
      showToast(`Alerta salvo para "${term}"`);
      return true;
    } catch {
      showToast('Não foi possível salvar o alerta. Seus campos foram mantidos para tentar novamente.');
      return false;
    }
  };

  const handleRemoveAlert = (id: string) => {
    if (firebaseUser?.emailVerified) {
      deleteUserAlertDoc(firebaseUser.uid, id)
        .then(() => showToast('Alerta removido'))
        .catch(() => showToast('Erro ao remover alerta.'));
      return;
    }
    setAlerts((prev) => prev.filter((item) => item.id !== id));
    showToast('Alerta removido');
  };

  const handleAddPersonalCoupon = async (coupon: Omit<SavedCoupon, 'id' | 'createdAt'>): Promise<boolean> => {
    const id = crypto.randomUUID();
    try {
      if (firebaseUser?.emailVerified) await createUserCouponDoc(firebaseUser.uid, id, coupon);
      else setSavedCoupons(previous => [{ ...coupon, id, createdAt: new Date().toISOString() }, ...previous]);
      showToast(`Cupom ${coupon.code} salvo na sua carteira`);
      return true;
    } catch {
      showToast('Não foi possível salvar o cupom. Seus campos foram mantidos.');
      return false;
    }
  };

  const handleRemovePersonalCoupon = (id: string) => {
    if (firebaseUser?.emailVerified) {
      deleteUserCouponDoc(firebaseUser.uid, id)
        .then(() => showToast('Cupom removido da carteira'))
        .catch(() => showToast('Erro ao remover cupom.'));
      return;
    }
    setSavedCoupons((prev) => prev.filter((item) => item.id !== id));
    showToast('Cupom removido da carteira');
  };

  const handleSocialLogin = async (provider: AuthProviderId) => {
    setAuthError(null);
    setAuthLoadingProvider(provider);

    if (provider === 'instagram') {
      try {
        const res = await fetch('/api/auth/instagram/url', { headers: { Accept: 'application/json' } });
        const data = (await res.json()) as {
          configured?: boolean;
          url?: string;
          callbackUrl?: string;
          message?: string;
        };
        if (!data.configured || !data.url) {
          setAuthError(
                          'O login com Instagram ainda não está disponível. Use outro provedor.'
          );
          setAuthLoadingProvider(null);
          return;
        }
        const popup = window.open(data.url, 'radar_instagram_oauth', 'width=560,height=680');
        instagramPopup.current = popup;
        if (!popup) {
          setAuthError('Permita popups no navegador para concluir o login com Instagram.');
          setAuthLoadingProvider(null);
        }
      } catch {
        setAuthError('Não foi possível iniciar o login com Instagram.');
        setAuthLoadingProvider(null);
      }
      return;
    }

    try {
      const loggedUser = await signInWithProvider(provider);
      setAuthModalOpen(false);
      setAuthError(null);
      showToast(`Bem-vindo, ${loggedUser.displayName}!`);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/operation-not-allowed') {
        const label = provider === 'facebook' ? 'Facebook' : provider === 'x' ? 'X (Twitter)' : 'Google';
        setAuthError(
          `O login com ${label} ainda não está disponível. Use outro provedor.`
        );
      } else if (code === 'auth/account-exists-with-different-credential') {
        setAuthError(
          'Este e-mail já está conectado com outro provedor. Entre com a rede usada anteriormente.'
        );
      } else {
        setAuthError('Não foi possível concluir o login agora. Tente novamente ou use o Google.');
      }
    } finally {
      setAuthLoadingProvider(null);
    }
  };

  const handleSignOut = async () => {
    try {
      if (firebaseUser) {
        await signOutFirebase();
      }
      if (instagramBearerToken) {
        await fetch('/api/auth/instagram/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${instagramBearerToken}` },
        }).catch(() => {});
        setInstagramBearerToken(null);
        setInstagramUser(null);
      }
      showToast('Você saiu da sua conta');
    } catch {
      showToast('Não foi possível encerrar a sessão.');
    }
  };

  const openNewAlertModal = (draft?: { term?: string; price?: string; store?: string }) => {
    setEditingAlertId(null);
    setAlertDraft({
      term: draft?.term || '',
      price: draft?.price || '',
      store: draft?.store || '',
    });
    setAlertModalOpen(true);
  };

  const openEditAlertModal = (alert: PriceAlert) => {
    setEditingAlertId(alert.id);
    setAlertDraft({
      term: alert.term,
      price: alert.maxPrice ? String(alert.maxPrice).replace('.', ',') : '',
      store: alert.store,
    });
    setAlertModalOpen(true);
  };

  const handleToggleChromeNotifications = async () => {
    if (chromeNotifPermission === 'unsupported') {
      showToast('Este navegador não suporta notificações do Chrome.');
      return;
    }

    if (chromeNotifActive) {
      setChromeNotifBusy(true);
      try {
        await unsubscribeChromeWebPush();
        setChromeNotifEnabled(false);
        setWebPushActive(false);
        saveChromeNotifEnabled(false);
        showToast('Notificações do Chrome pausadas');
      } finally {
        setChromeNotifBusy(false);
      }
      return;
    }

    setChromeNotifBusy(true);
    try {
      const permission = await requestChromeNotificationPermission();
      setChromeNotifPermission(permission);

      if (permission === 'granted') {
        setChromeNotifEnabled(true);
        saveChromeNotifEnabled(true);
        const pushSubscribed = await subscribeChromeWebPush(alerts);
        setWebPushActive(pushSubscribed);

        if (pushSubscribed) {
          const sentPush = await sendServerTestPush(alerts[0]?.term);
          showToast(
            sentPush
              ? 'Web Push do Chrome ativado! Avisaremos até com a aba fechada.'
              : 'Notificações do Chrome ativadas com Web Push!'
          );
        } else {
          const sent = await sendChromeNotification({
            title: 'Radar Promo Brasil conectado ao Chrome',
            body: 'Tudo pronto! Você será avisado aqui sempre que uma oferta atingir o preço dos seus alertas.',
            url: window.location.href,
            tag: 'radar-promo-welcome',
          });
          showToast(
            sent
              ? 'Notificações do Chrome ativadas com sucesso!'
              : 'Notificações do Chrome ativadas neste navegador.'
          );
        }
      } else if (permission === 'denied') {
        setChromeNotifEnabled(false);
        setWebPushActive(false);
        saveChromeNotifEnabled(false);
        showToast(
          isRunningInIframe()
            ? 'Toque em "Abrir no Chrome" para liberar as notificações fora da pré-visualização.'
            : 'Permissão bloqueada no Chrome. Libere em Configurações do site -> Notificações.'
        );
      } else {
        showToast('Permissão de notificação não confirmada no Chrome.');
      }
    } finally {
      setChromeNotifBusy(false);
    }
  };

  const handleSendTestChromeNotification = async () => {
    if (!chromeNotifActive) {
      await handleToggleChromeNotifications();
      return;
    }
    const sampleAlert = alerts[0];
    if (webPushActive) {
      const sentViaServer = await sendServerTestPush(sampleAlert?.term);
      if (sentViaServer) {
        showToast('Notificação Web Push enviada pelo servidor para o Chrome!');
        return;
      }
    }
    const sent = await sendChromeNotification({
      title: sampleAlert
        ? `Teste de alerta: ${sampleAlert.term}`
        : 'Teste de notificação — Radar Promo Brasil',
      body: sampleAlert
        ? `Notificações do Chrome funcionando! Monitorando "${sampleAlert.term}"${sampleAlert.maxPrice ? ` até ${formatBrl(sampleAlert.maxPrice)}` : ''}.`
        : 'As notificações do Google Chrome estão funcionando corretamente para seus alertas de preço.',
      url: window.location.href,
      tag: `radar-promo-test-${Date.now()}`,
    });
    showToast(
      sent
        ? 'Notificação de teste enviada para o Chrome!'
        : 'Não foi possível exibir a notificação. Verifique as permissões do Chrome.'
    );
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const feedTabs: Array<{ id: FeedTab; label: string; count?: number }> = [
    { id: 'score', label: 'Destaques' },
    { id: 'recent', label: 'Recentes' },
    { id: 'discount', label: 'Maior desconto' },
    { id: 'coupons', label: 'Com cupom' },
    { id: 'saved', label: 'Salvas', count: savedOffers.length },
  ];

  const isDarkActive =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-screen pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 flex flex-col bg-[#F4F7FB] dark:bg-[#091322] text-[#0F1E36] dark:text-[#F3F7FC]">
      {/* Slim Dismissible Top Strip (<= 38px) */}
      {showTopBanner && (
        <div className="bg-[#0B172B] text-white h-[38px] px-4 flex items-center justify-center gap-3 relative text-xs sm:text-sm border-b border-[#1E3552]">
          <a
            href="https://radar-promo-brasil.hatchable.site"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 hover:text-[#93C5FD] transition-colors truncate pr-8 sm:pr-0"
          >
            <span className="font-bold text-[#22C98B] whitespace-nowrap">Radar Promo Brasil</span>
            <span className="text-[#C8D7E8] truncate">
              {chromeNotifActive
                ? 'Notificações do Chrome ativas · Avisamos na hora quando o preço baixar'
                : 'Ofertas, cupons e alertas de preço no navegador'}
            </span>
          </a>
          {chromeNotifPermission !== 'unsupported' && (
            <button
              type="button"
              disabled={chromeNotifBusy}
              onClick={() => void handleToggleChromeNotifications()}
              className={`hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 mr-6 transition-colors cursor-pointer disabled:opacity-60 ${
                chromeNotifActive
                  ? 'bg-[#058C64]/25 text-[#22C98B] border border-[#22C98B]/40 hover:bg-[#058C64]/35'
                  : 'bg-[#1769E0] hover:bg-[#1152B8] text-white'
              }`}
            >
              <BellRing className="w-3 h-3" />
              <span>{chromeNotifActive ? 'Chrome ativo' : 'Ativar no Chrome'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTopBanner(false)}
            aria-label="Fechar aviso"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9CB1C9] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/92 dark:bg-[#102036]/92 backdrop-blur-md border-b border-[#DCE4F0] dark:border-[#1E3552]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('ofertas');
              setSelectedStores([]);
              setSelectedCategory('');
              setSubmittedQuery('');
              setSearchInput('');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0F1E36] dark:text-[#F3F7FC] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] rounded-lg"
          >
            <RadarBrandIcon className="w-8 h-8 shrink-0" />
            <span>
              Radar <span className="text-[#1769E0] dark:text-[#38BDF8]">Promo</span>
            </span>
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-8 text-sm font-semibold"
          >
            {(
              [
                { id: 'ofertas', label: 'Ofertas' },
                { id: 'lojas', label: 'Lojas' },
                { id: 'cupons', label: 'Cupons' },
                { id: 'alertas', label: 'Alertas' },
              ] as Array<{ id: AppView; label: string }>
            ).map((navItem) => {
              const active = view === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => setView(navItem.id)}
                  className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer focus-visible:outline-none focus-visible:text-[#1769E0] ${
                    active
                      ? 'text-[#1769E0] dark:text-[#38BDF8] border-[#1769E0] dark:border-[#38BDF8]'
                      : 'text-[#0F1E36] dark:text-[#F3F7FC] border-transparent hover:text-[#1769E0] dark:hover:text-[#38BDF8]'
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action + PWA Install + Account Login */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton
              variant="header"
              onInstalled={() => showToast('Radar Promo instalado com sucesso!')}
            />
            <button
              type="button"
              onClick={() => openNewAlertModal()}
              className="h-10 px-4 sm:px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
            >
              Criar alerta
            </button>
            <AccountHeaderButton
              user={activeUser}
              alertsCount={alerts.length}
              couponsCount={savedCoupons.length}
              onOpenAuthModal={() => {
                setAuthError(null);
                setAuthModalOpen(true);
              }}
              onGoToAlerts={() => setView('alertas')}
              onGoToCoupons={() => setView('cupons')}
              onSignOut={() => void handleSignOut()}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-16 space-y-7">
        {/* Editorial Storefront Hero (Focal Anchor on Ofertas view) */}
        {view === 'ofertas' && (
          <section
            aria-label="Radar Promo Brasil — Busca e seleção automática de ofertas"
            className="relative overflow-hidden rounded-[22px] bg-[#071426] border border-[#17304F] shadow-[0_20px_48px_-24px_rgba(7,20,38,0.55)]"
          >
            {!heroImgFailed && (
              <img
                src={HERO_ART_SRC}
                alt="Seleção automática de produtos de tecnologia e casa no Radar Promo Brasil"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-right opacity-90 select-none pointer-events-none"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#071426] via-[#071426]/92 lg:via-[#071426]/82 to-[#071426]/20"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#071426]/85 via-transparent to-[#071426]/25"
            />

            <div className="relative z-10 px-6 py-8 sm:px-9 sm:py-11 lg:py-12 max-w-2xl space-y-5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#9CC2EC]">
                <span className="text-[#22C98B]">Ofertas selecionadas pelo Radar</span>
                <span aria-hidden="true" className="text-[#4E6B8F]">
                  ·
                </span>
                <span>Cupons disponíveis nas ofertas</span>
                <span aria-hidden="true" className="text-[#4E6B8F]">
                  ·
                </span>
                <span>As maiores lojas do Brasil</span>
              </div>

              <div className="space-y-3">
                <h1 className="text-[clamp(1.75rem,3.1vw,2.65rem)] font-extrabold leading-[1.12] tracking-tight text-white text-balance">
                  Economize de verdade antes que a oferta acabe.
                </h1>
                <p className="text-sm sm:text-[15px] text-[#C8D7E8] leading-relaxed max-w-xl">
                  Encontre as ofertas e cupons disponíveis no Radar e acompanhe seus produtos
                  com alertas de preço no navegador.
                </p>
              </div>

              {/* Integrated Hero Search */}
              <div className="relative max-w-xl pt-1">
                <form
                  role="search"
                  onSubmit={handleSearchSubmit}
                  className="flex items-center h-12 rounded-full bg-white text-[#0F1E36] pl-4 pr-1.5 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)] focus-within:ring-2 focus-within:ring-[#38BDF8] transition-shadow"
                >
                  <Search className="w-4 h-4 text-[#4C607A] shrink-0 mr-2.5" />
                  <input
                    type="search"
                    value={searchInput}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Busque por produto, cupom, loja ou categoria..."
                    aria-label="Busque promoções, lojas, cupons ou categorias"
                    className="w-full bg-transparent text-sm text-[#0F1E36] placeholder:text-[#5C708A] focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setSubmittedQuery('');
                      }}
                      aria-label="Limpar busca"
                      className="p-1.5 text-[#5C708A] hover:text-[#0F1E36] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-9 px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Buscar
                  </button>
                </form>

                {searchFocused && recentSearches.length > 0 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-20 bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-3 shadow-2xl">
                    <div className="flex items-center justify-between px-2 pb-2">
                      <span className="text-xs font-bold text-[#4C607A] dark:text-[#9CB1C9]">
                        Buscas recentes
                      </span>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setRecentSearches([]);
                        }}
                        className="text-xs font-semibold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        Limpar
                      </button>
                    </div>
                    <div className="space-y-1">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleApplyTerm(term);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-sm text-[#0F1E36] dark:text-[#F3F7FC] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] flex items-center gap-2 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5 text-[#1769E0] dark:text-[#38BDF8]" />
                          <span className="truncate">{term}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dynamic Most Searched Ranking */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#9CB7D6]">
                <span className="text-[#7B98BA]">{trendingItems.some(item => item.count > 0) ? 'Mais buscados:' : 'Sugestões de busca:'}</span>
                {trendingItems.slice(0, 5).map((item, idx) => (
                  <React.Fragment key={item.slug}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#3C587A]">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleApplyTerm(item.term)}
                      title={
                        item.count > 0
                          ? `${item.count} ${item.count === 1 ? 'busca registrada' : 'buscas registradas'}`
                          : 'Sugestão inicial do Radar'
                      }
                      className="text-[#D4E4F7] hover:text-[#22C98B] underline-offset-4 hover:underline transition-colors cursor-pointer"
                    >
                      {item.term}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Calm Store Filter Strip + Workspace Controls */}
        <section aria-label="Lojas conectadas e preferências" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                Lojas no Radar
              </h2>
              {selectedStores.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedStores([])}
                  className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Limpar seleção ({selectedStores.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Alternar tema claro e escuro"
                className="h-10 px-3.5 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] text-xs sm:text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
              >
                {isDarkActive ? (
                  <>
                    <Sun className="w-4 h-4 text-[#F6C945]" />
                    <span>Tema claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#1769E0]" />
                    <span>Tema escuro</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => fetchOffers(1, false)}
                aria-label="Atualizar ofertas"
                disabled={loadingFeed || retrySecondsLeft > 0}
                className="h-10 px-3.5 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-xs sm:text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#1769E0] dark:text-[#38BDF8] ${loadingFeed ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Sincronizar</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {FEATURED_STORES.map((store) => {
              const isSelected = selectedStores.includes(store.queryTerm);
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => handleSelectFeaturedStore(store.queryTerm)}
                  aria-pressed={isSelected}
                  aria-label={`Filtrar ofertas de ${store.name}`}
                  className={`py-3 px-3 rounded-xl border flex flex-col items-center justify-center gap-2 text-center transition-all duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] ${
                    isSelected
                      ? 'bg-[#EDF4FF] dark:bg-[#162B47] border-[#1769E0] dark:border-[#38BDF8] shadow-xs'
                      : 'bg-white dark:bg-[#102036] border-[#DCE4F0] dark:border-[#1E3552] hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F] shadow-[0_1px_2px_rgba(15,30,54,0.03)]'
                  }`}
                >
                  <StoreBadge storeId={store.id} />
                  <p className="text-xs sm:text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate w-full text-center leading-tight">
                    {store.name}
                  </p>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#4C607A] dark:text-[#9CB1C9]">
                    {storeStatusLabel(store)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Explore by Category Section (Radar Promo Brasil) */}
        {view === 'ofertas' && (
          <section aria-labelledby="explore-categories-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-0.5">
                <h2
                  id="explore-categories-heading"
                  className="text-base sm:text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight"
                >
                  Explore por categoria
                </h2>
                <p className="text-xs sm:text-sm text-[#4C607A] dark:text-[#9CB1C9]">
                  Escolha uma categoria para filtrar as ofertas do Radar Promo Brasil.
                </p>
              </div>
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('');
                    showToast('Filtro de categoria removido');
                  }}
                  className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Todas as categorias
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {RADAR_CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICON_MAP[category.icon];
                const isSelected = selectedCategory === category.name;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleSelectCategory(category.name)}
                    aria-pressed={isSelected}
                    className={`min-h-[56px] px-3.5 py-3 rounded-xl border flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] ${
                      isSelected
                        ? 'bg-[#EDF4FF] dark:bg-[#162B47] border-[#1769E0] dark:border-[#38BDF8] shadow-xs'
                        : 'bg-white dark:bg-[#102036] border-[#DCE4F0] dark:border-[#1E3552] hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F] shadow-[0_1px_2px_rgba(15,30,54,0.03)]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#1769E0] text-white'
                          : 'bg-[#F4F7FB] dark:bg-[#091322] text-[#1769E0] dark:text-[#38BDF8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-[#0F1E36] dark:text-[#F3F7FC] leading-snug line-clamp-2">
                      {category.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Main Content Switcher */}
        {view === 'ofertas' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_328px] gap-7 items-start">
            {/* Feed Main Column */}
            <div className="min-w-0 space-y-5">
              {/* Clean Underline Feed Sort Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DCE4F0] dark:border-[#1E3552]">
                <nav
                  role="tablist"
                  aria-label="Ordenar ofertas"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                >
                  {feedTabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-2.5 text-sm sm:text-[15px] whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                          active
                            ? 'font-bold text-[#1769E0] dark:text-[#38BDF8] border-[#1769E0] dark:border-[#38BDF8]'
                            : 'font-medium text-[#4C607A] dark:text-[#9CB1C9] border-transparent hover:text-[#0F1E36] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                        {typeof tab.count === 'number' && tab.count > 0 ? ` (${tab.count})` : ''}
                      </button>
                    );
                  })}
                </nav>

                <div className="text-xs font-mono text-[#4C607A] dark:text-[#9CB1C9] pb-2 sm:pb-0 tabular-nums whitespace-nowrap">
                  {activeTab === 'saved'
                    ? `${visibleOffers.length} salvas`
                    : totalOffers === null ? 'Total indisponível' : `${totalOffers} ofertas no feed`}
                </div>
              </div>

              {/* Dynamic Category Filters (only when live offers return categories) */}
              {categories.length > 0 && activeTab !== 'saved' && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('')}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategory === ''
                        ? 'bg-[#1769E0] text-white'
                        : 'bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] text-[#0F1E36] dark:text-[#F3F7FC]'
                    }`}
                  >
                    Todas as categorias
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat === selectedCategory ? '' : cat)}
                      className={`h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#1769E0] text-white'
                          : 'bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] text-[#0F1E36] dark:text-[#F3F7FC]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {/* Active Search / Store Filter Context Bar */}
              {(submittedQuery || selectedStores.length > 0 || selectedCategory) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C607A] dark:text-[#9CB1C9] px-1">
                  <div>
                    Filtros ativos:{' '}
                    <strong className="text-[#0F1E36] dark:text-[#F3F7FC]">
                      {[
                        submittedQuery ? `busca "${submittedQuery}"` : '',
                        selectedCategory ? `categoria ${selectedCategory}` : '',
                        selectedStores.length > 0 ? `lojas: ${selectedStores.join(', ')}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setSubmittedQuery('');
                      setSelectedCategory('');
                      setSelectedStores([]);
                    }}
                    className="font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    Limpar tudo
                  </button>
                </div>
              )}

              {activeTab !== 'saved' && (feedStatus === 'stale' || filteredOut > 0) && (
                <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
                  {feedStatus === 'stale' && <p><strong>Catálogo temporariamente desatualizado.</strong> Último catálogo verificado em {formatSyncTimestamp(generatedAt)}{staleUntil ? `, válido até ${formatSyncTimestamp(staleUntil)}` : ''} (horário de Brasília). {retrySecondsLeft > 0 ? `Nova tentativa em ${retrySecondsLeft}s.` : 'Tentando recuperar o feed.'}</p>}
                  {filteredOut > 0 && <p>{filteredOut} {filteredOut === 1 ? 'item foi filtrado' : 'itens foram filtrados'} por preço ou link inválido e o registro foi feito no servidor.</p>}
                </div>
              )}

              {/* Loading Skeletons */}
              {loadingFeed && activeTab !== 'saved' ? (
                <div className="space-y-3.5" aria-busy="true" aria-label="Carregando ofertas">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 animate-pulse"
                    >
                      <div className="grid grid-cols-[104px_1fr] sm:grid-cols-[148px_1fr] gap-5">
                        <div className="w-[104px] h-[104px] sm:w-[148px] sm:h-[148px] rounded-xl bg-[#E4ECF6] dark:bg-[#162B47]" />
                        <div className="space-y-3 py-1">
                          <div className="h-3.5 w-1/3 rounded bg-[#E4ECF6] dark:bg-[#162B47]" />
                          <div className="h-5 w-4/5 rounded bg-[#E4ECF6] dark:bg-[#162B47]" />
                          <div className="h-6 w-28 rounded bg-[#E4ECF6] dark:bg-[#162B47]" />
                          <div className="flex justify-between pt-2">
                            <div className="h-10 w-24 rounded-full bg-[#E4ECF6] dark:bg-[#162B47]" />
                            <div className="h-10 w-32 rounded-full bg-[#E4ECF6] dark:bg-[#162B47]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : feedError && activeTab !== 'saved' ? (
                <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-8 text-center space-y-3 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
                  <h2 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                    Catálogo indisponível no momento
                  </h2>
                  <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] max-w-md mx-auto">
                    {feedError} Isto não significa que o catálogo esteja vazio.
                    {retrySecondsLeft > 0 ? ` Nova tentativa liberada em ${retrySecondsLeft}s.` : ''}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => fetchOffers(1, false)}
                      disabled={retrySecondsLeft > 0}
                      className="h-10 px-6 disabled:opacity-60 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      {retrySecondsLeft > 0 ? `Tentar em ${retrySecondsLeft}s` : 'Tentar novamente'}
                    </button>
                  </div>
                </div>
              ) : visibleOffers.length > 0 ? (
                <div className="space-y-3.5">
                  {visibleOffers.map((offer) => (
                    <DealCard
                      key={offer.id}
                      offer={offer}
                      isSaved={savedIds.has(offer.id)}
                      matchesAlert={alerts.some((a) => offerMatchesAlert(offer, a))}
                      onToggleSave={handleToggleSave}
                      onCopyCoupon={(code) =>
                        copyToClipboard(code, `Cupom ${code} copiado para a área de transferência`)
                      }
                      catalogGeneratedAt={generatedAt}
                      feedStatus={feedStatus}
                      onShare={handleShareOffer}
                      onCreateAlertFromOffer={(o) =>
                        openNewAlertModal({
                          term: o.title.split(' ').slice(0, 4).join(' '),
                          price: o.currentPrice > 0 ? String(Math.floor(o.currentPrice)) : '',
                          store: ALL_DIRECTORY_STORES.includes(o.source) ? o.source : '',
                        })
                      }
                    />
                  ))}

                  {activeTab !== 'saved' && hasMore && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        disabled={loadingMore || retrySecondsLeft > 0}
                        onClick={() => fetchOffers(page + 1, true)}
                        className="h-11 px-8 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {loadingMore ? 'Carregando mais...' : 'Carregar mais ofertas'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Art-Directed Honest Empty State (Zero Fake Data, High-Craft Presentation) */
                <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(15,30,54,0.04)] grid grid-cols-1 md:grid-cols-[1.25fr_0.75fr] items-stretch">
                  <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#087D5B] dark:text-[#22C98B]">
                        {activeTab === 'saved' ? (
                          <Bookmark className="w-4 h-4 shrink-0" />
                        ) : (
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {activeTab === 'saved'
                            ? 'Sua lista pessoal'
                            : 'Radar de ofertas ativo agora'}
                        </span>
                      </div>

                      <h2 className="text-xl font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight text-balance">
                        {activeTab === 'saved'
                          ? 'Você ainda não salvou ofertas'
                          : submittedQuery || selectedStores.length > 0 || selectedCategory
                            ? 'Nenhuma oferta encontrada com esses filtros'
                            : feedStatus === 'preparing' ? 'Catálogo em preparação' : 'Nenhuma oferta verificada no momento'}
                      </h2>

                      <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                        {activeTab === 'saved'
                          ? 'Clique em "Salvar" em qualquer oferta para montar sua lista pessoal neste navegador.'
                          : submittedQuery || selectedStores.length > 0 || selectedCategory
                            ? 'Nenhuma promoção ativa corresponde a esse filtro agora. Limpe os filtros ou crie um alerta para ser avisado no Chrome assim que aparecer.'
                            : feedMessage || 'O catálogo foi consultado e está vazio agora. Exibimos apenas promoções reais e verificadas — crie seus alertas de preço ou explore os cupons.'}
                      </p>

                      {generatedAt && activeTab !== 'saved' && (
                        <p className="text-xs font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                          Última verificação: {formatSyncTimestamp(generatedAt)} (horário de Brasília)
                        </p>
                      )}
                    </div>

                    {activeTab !== 'saved' && (
                      <div className="space-y-2.5 pt-4 border-t border-[#DCE4F0] dark:border-[#1E3552]">
                        <p className="text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                          Comece um alerta em 1 clique:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {QUICK_ALERT_PRESETS.map((preset) => (
                            <button
                              key={preset.term}
                              type="button"
                              onClick={() =>
                                openNewAlertModal({
                                  term: preset.term,
                                  price: preset.price,
                                  store: preset.store,
                                })
                              }
                              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-left transition-colors cursor-pointer group"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] group-hover:text-[#1769E0] dark:group-hover:text-[#38BDF8] truncate">
                                  {preset.term}
                                </p>
                                <p className="text-[11px] font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                                  Até R$ {preset.price} · {preset.store}
                                </p>
                              </div>
                              <BellPlus className="w-4 h-4 text-[#B45309] dark:text-[#F6C945] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => fetchOffers(1, false)}
                        className="h-10 px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Atualizar ofertas</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setView('cupons')}
                        className="h-10 px-5 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>Explorar cupons</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="relative min-h-[220px] bg-[#0B172B]">
                    {!editorialImgFailed ? (
                      <img
                        src={EDITORIAL_RADAR_SRC}
                        alt="Mostrador de precisão azul-marinho e prisma esmeralda representando o monitoramento do Radar Promo Brasil"
                        referrerPolicy="no-referrer"
                        onError={() => setEditorialImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0F2745] to-[#1769E0]/40 p-6">
                        <RadarBrandIcon className="w-16 h-16" />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#071426]/95 via-[#071426]/55 to-transparent"
                    />
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <p className="text-xs font-semibold text-[#22C98B]">Monitoramento contínuo</p>
                      <p className="text-sm font-bold leading-snug mt-0.5">
                        Histórico de preço verificado antes de cada publicação.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Clean 3-Pillar Editorial Trust Strip (Whitespace + Hairline Dividers, Zero Card-in-Card) */}
              <section
                aria-label="Como o Radar Promo Brasil funciona"
                className="pt-5 border-t border-[#DCE4F0] dark:border-[#1E3552] grid grid-cols-1 sm:grid-cols-3 gap-6"
              >
                <div className="space-y-1.5">
                  <p className="text-xs font-mono font-semibold text-[#1769E0] dark:text-[#38BDF8]">
                    01. Lojas confiáveis
                  </p>
                  <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                    Compre sempre com segurança
                  </h3>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                    Você vai direto para a página oficial da loja escolhida, sem pegadinhas nem
                    links duvidosos.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-mono font-semibold text-[#087D5B] dark:text-[#22C98B]">
                    02. Desconto de verdade
                  </p>
                  <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                    Preços baixos e cupons ativos
                  </h3>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                    Acompanhamos o histórico de preços para destacar promoções que realmente valem a
                    pena e cupons fáceis de copiar.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#F6C945]">
                    03. Alerta no seu preço
                  </p>
                  <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                    Compre na hora certa
                  </h3>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                    Escolha o produto que você quer e o valor ideal para ser avisado assim que
                    surgir uma oferta dentro do seu orçamento.
                  </p>
                </div>
              </section>
            </div>

            {/* Right Sidebar */}
            <aside className="space-y-5">
              <PriceAlertsSidebar
                alerts={alerts}
                offers={offers}
                chromeNotifPermission={chromeNotifPermission}
                chromeNotifEnabled={chromeNotifEnabled}
                onToggleChromeNotif={() => void handleToggleChromeNotifications()}
                onOpenCreateModal={() => openNewAlertModal()}
                onRemoveAlert={handleRemoveAlert}
                onApplyAlertSearch={handleApplyTerm}
              />

              <StoreFilterSidebar
                globalStoreFilter={globalStoreFilter}
                selectedStores={selectedStores}
                availableStores={availableStores}
                onToggleStore={handleToggleStore}
                onClearStores={() => setSelectedStores([])}
              />

              <EcosystemSidebarCard
                lastSync={formatSyncTimestamp(generatedAt)}
                totalOffers={totalOffers}
                loading={loadingFeed}
                onRefresh={() => fetchOffers(1, false)}
                onOpenCoupons={() => setView('cupons')}
                onOpenStores={() => setView('lojas')}
              />
            </aside>
          </div>
        )}

        {view === 'lojas' && (
          <section aria-labelledby="stores-directory-heading" className="space-y-6">
            <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 sm:p-7 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
              <h2
                id="stores-directory-heading"
                className="text-xl sm:text-2xl font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight"
              >
                Lojas e estado real
              </h2>
              <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] mt-1.5 max-w-2xl leading-relaxed">
                Estado real de cada loja, num cadastro único: integrada alimenta o catálogo;
                em correção, em breve e manual ainda não prometem oferta — crie um alerta e
                sinalize demanda.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURED_STORES.map((store) => {
                const storeOffers = offers.filter((o) =>
                  o.source.toLowerCase().includes(store.queryTerm.toLowerCase())
                );
                const couponCount = storeOffers.filter((o) => o.couponCode.trim().length > 0).length;

                return (
                  <article
                    key={store.id}
                    className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_3px_rgba(15,30,54,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F]"
                  >
                    <div>
                      <div className="h-24 px-6 bg-white border-b border-[#DCE4F0] dark:border-[#1E3552] flex items-center justify-center">
                        <StoreWordmark storeId={store.id} />
                      </div>
                      <div className="p-5 space-y-1.5">
                        <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                          {store.name}
                        </h3>
                        <p className="text-xs font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                          {storeOffers.length} ofertas carregadas · {couponCount} com cupom
                        </p>
                        <p className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8]">
                          {storeStatusLabel(store)} · {store.modeLabel}
                        </p>
                        <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                          {store.note}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3.5 border-t border-[#DCE4F0] dark:border-[#1E3552] flex items-center justify-between gap-2">
                      {store.status === 'integrada' || store.status === 'em-correcao' ? (
                        <button
                          type="button"
                          onClick={() => handleSelectFeaturedStore(store.queryTerm)}
                          className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
                        >
                          Ver ofertas
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openNewAlertModal({ term: '', price: '', store: store.name })}
                          className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
                        >
                          Criar alerta (só alerta por enquanto)
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {view === 'lojas' && (
          <section aria-labelledby="stores-soon-heading" className="space-y-3">
            <h3 id="stores-soon-heading" className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
              Demais lojas do cadastro
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STORE_TRUTH.filter((store) => !FEATURED_STORES.some((f) => f.id === store.id)).map((store) => (
                <li key={store.id} className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-4 space-y-1">
                  <p className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                    {store.name} <span className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8]">· {storeStatusLabel(store)}</span>
                  </p>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">{store.note}</p>
                  {store.status === 'integrada' ? (
                    <button type="button" onClick={() => handleSelectFeaturedStore(store.queryTerm)} className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer">Ver ofertas</button>
                  ) : (
                    <button type="button" onClick={() => openNewAlertModal({ term: '', price: '', store: store.name })} className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer">Criar alerta</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {view === 'cupons' && (
          <CouponsPage
            offers={offers}
            savedIds={savedIds}
            savedCoupons={savedCoupons}
            loading={loadingFeed}
            lastSync={formatSyncTimestamp(generatedAt)}
            onRefresh={() => fetchOffers(1, false)}
            onCopyCode={(code) => copyToClipboard(code, `Cupom ${code} copiado`)}
            onToggleSaveOffer={handleToggleSave}
            onAddPersonalCoupon={handleAddPersonalCoupon}
            onRemovePersonalCoupon={handleRemovePersonalCoupon}
            onCreateCouponAlert={(store) =>
              openNewAlertModal({ term: '', price: '', store: store || '' })
            }
          />
        )}

        {view === 'integracoes' && (
          <IntegrationsPanel
            items={integrationsData?.items || []}
            repositoryUrl={
              integrationsData?.repository ||
              'https://github.com/emersongabriel29-pixel/radar-promo-brasil'
            }
            feedEndpoint={
              integrationsData?.feedEndpoint ||
              'https://radar-promo-brasil.hatchable.site/api/public/app-feed'
            }
            selectedIntegrationId={selectedIntegrationId}
            onSelectStoreFilter={(storeName) => {
              setSelectedStores([storeName]);
              setView('ofertas');
              showToast(`Filtrando ofertas por ${storeName}`);
            }}
            onCopyText={copyToClipboard}
          />
        )}

        {view === 'alertas' && (
          <section aria-labelledby="alerts-view-heading" className="max-w-4xl space-y-6">
            <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
              <div>
                <h2
                  id="alerts-view-heading"
                  className="text-xl sm:text-2xl font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight"
                >
                  Meus alertas de preço
                </h2>
                <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] mt-1">
                  Acompanhe o preço ideal dos produtos desejados e receba avisos automáticos no
                  Google Chrome.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openNewAlertModal()}
                className="h-10 px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                Novo alerta
              </button>
            </div>

            {/* Chrome Web Push Notifications Integration Card */}
            <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    chromeNotifActive
                      ? 'bg-[#058C64]/12 dark:bg-[#22C98B]/15 text-[#087D5B] dark:text-[#22C98B]'
                      : 'bg-[#1769E0]/10 dark:bg-[#38BDF8]/15 text-[#1769E0] dark:text-[#38BDF8]'
                  }`}
                >
                  {chromeNotifActive ? (
                    <BellRing className="w-5 h-5" />
                  ) : (
                    <BellOff className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                      Notificações no Google Chrome
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        chromeNotifActive
                          ? 'bg-[#058C64]/12 dark:bg-[#22C98B]/15 text-[#087D5B] dark:text-[#22C98B]'
                          : chromeNotifPermission === 'denied' && embeddedInPreview
                            ? 'bg-[#B45309]/12 dark:bg-[#F6C945]/15 text-[#B45309] dark:text-[#F6C945]'
                            : chromeNotifPermission === 'denied'
                              ? 'bg-[#A62632]/12 dark:bg-[#F87171]/15 text-[#A62632] dark:text-[#F87171]'
                              : 'bg-[#EDF2F9] dark:bg-[#162B47] text-[#4C607A] dark:text-[#9CB1C9]'
                      }`}
                    >
                      {chromeNotifActive
                        ? webPushActive
                          ? 'Web Push ativo'
                          : 'Ativas'
                        : chromeNotifPermission === 'denied' && embeddedInPreview
                          ? 'Abrir no Chrome'
                          : chromeNotifPermission === 'denied'
                            ? 'Bloqueadas'
                            : chromeNotifPermission === 'unsupported'
                              ? 'Indisponível'
                              : 'Desativadas'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                    {chromeNotifActive
                      ? webPushActive
                        ? 'Web Push com VAPID ativo! Você receberá alertas nativos no Chrome mesmo quando a aba do Radar Promo estiver fechada.'
                        : 'Conectado ao Chrome! Sempre que uma nova oferta corresponder aos seus alertas, exibiremos um aviso nativo no navegador.'
                      : chromeNotifPermission === 'denied' && embeddedInPreview
                        ? 'Na pré-visualização embutida o Chrome bloqueia o pedido de permissão. Toque no botão abaixo para abrir o site direto no Chrome e ativar o Web Push (funciona até com a aba fechada).'
                        : chromeNotifPermission === 'denied'
                          ? 'As notificações estão bloqueadas nas configurações do Chrome. Clique no ícone de configurações ao lado do endereço do site e permita Notificações.'
                          : chromeNotifPermission === 'unsupported'
                            ? 'Seu navegador atual não suporta notificações nativas. Abra no Google Chrome para receber alertas na tela.'
                            : 'Ative o Web Push no Chrome para ser notificado na hora quando um produto baixar de preço — mesmo com a aba fechada.'}
                  </p>
                </div>
              </div>

              {chromeNotifPermission !== 'unsupported' && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {chromeNotifPermission === 'denied' && embeddedInPreview ? (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-4 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Abrir no Chrome para ativar</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <>
                      {chromeNotifActive && (
                        <button
                          type="button"
                          onClick={() => void handleSendTestChromeNotification()}
                          className="h-9 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:border-[#1769E0] dark:hover:border-[#38BDF8] hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                        >
                          Testar notificação
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={chromeNotifBusy}
                        onClick={() => void handleToggleChromeNotifications()}
                        className={`h-9 px-4 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
                          chromeNotifActive
                            ? 'border border-[#DCE4F0] dark:border-[#1E3552] text-[#4C607A] dark:text-[#9CB1C9] hover:border-[#A62632] hover:text-[#A62632] dark:hover:border-[#F87171] dark:hover:text-[#F87171]'
                            : 'bg-[#1769E0] hover:bg-[#1152B8] text-white'
                        }`}
                      >
                        {chromeNotifBusy
                          ? 'Solicitando...'
                          : chromeNotifActive
                            ? 'Pausar no Chrome'
                            : 'Ativar no Chrome'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {alerts.length > 0 ? (
              <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl divide-y divide-[#DCE4F0] dark:divide-[#1E3552] shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
                {alerts.map((alert) => {
                  const matches = offers.filter((o) => offerMatchesAlert(o, alert));
                  return (
                    <div
                      key={alert.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                          {alert.term}
                        </h3>
                        <p className="text-xs font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                          {alert.maxPrice ? `Alvo: até ${formatBrl(alert.maxPrice)}` : 'Sem limite de preço'}
                          {alert.store ? ` · Loja: ${alert.store}` : ' · Todas as lojas'}
                          {' · '}
                          {matches.length} correspondências no feed atual
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleApplyTerm(alert.term)}
                          className="h-9 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:border-[#1769E0] dark:hover:border-[#38BDF8] hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                        >
                          Buscar no feed
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAlertModal(alert)}
                          aria-label={`Editar alerta ${alert.term}`}
                          title="Editar alerta"
                          className="h-9 w-9 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] inline-flex items-center justify-center text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#1769E0] dark:hover:text-[#38BDF8] hover:border-[#1769E0] dark:hover:border-[#38BDF8] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveAlert(alert.id)}
                          aria-label={`Remover alerta ${alert.term}`}
                          title="Remover alerta"
                          className="h-9 w-9 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] inline-flex items-center justify-center text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#A62632] dark:hover:text-[#F87171] hover:border-[#A62632] dark:hover:border-[#F87171] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] items-stretch shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
                <div className="p-6 sm:p-8 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <Bell className="w-7 h-7 text-[#B45309] dark:text-[#F6C945]" />
                    <h3 className="text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
                      Nenhum alerta cadastrado ainda
                    </h3>
                    <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                      Cadastre palavras-chave com um teto de preço para destacar ofertas
                      compatíveis automaticamente assim que aparecerem no feed.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUICK_ALERT_PRESETS.map((preset) => (
                      <button
                        key={preset.term}
                        type="button"
                        onClick={() =>
                          openNewAlertModal({
                            term: preset.term,
                            price: preset.price,
                            store: preset.store,
                          })
                        }
                        className="px-3.5 py-2.5 rounded-xl border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-left transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                          {preset.term}
                        </p>
                        <p className="text-[11px] font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                          Até R$ {preset.price}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => openNewAlertModal()}
                      className="h-10 px-6 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold cursor-pointer"
                    >
                      Criar alerta personalizado
                    </button>
                  </div>
                </div>

                <div className="relative min-h-[220px] bg-[#0B172B]">
                  {!editorialImgFailed ? (
                    <img
                      src={EDITORIAL_RADAR_SRC}
                      alt="Monitoramento inteligente de alertas de preço Radar Promo Brasil"
                      referrerPolicy="no-referrer"
                      onError={() => setEditorialImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#0F2745] p-6">
                      <RadarBrandIcon className="w-16 h-16" />
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Structured Footer (100% Radar Promo Brasil) */}
      <footer className="bg-white dark:bg-[#102036] border-t border-[#DCE4F0] dark:border-[#1E3552] mt-auto">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5 text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
              <RadarBrandIcon className="w-7 h-7" />
              <span>
                Radar <span className="text-[#1769E0] dark:text-[#38BDF8]">Promo</span>
              </span>
            </div>
            <p className="text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] max-w-xs leading-snug">
              Seleção automática de ofertas por score, cupons e monitoramento de preços do Radar Promo Brasil.
            </p>
            <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">
              Acesso gratuito com links oficiais e transparência nas integrações.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-3">
              Navegação
            </h3>
            <ul className="space-y-2 text-sm text-[#4C607A] dark:text-[#9CB1C9]">
              <li>
                <button
                  type="button"
                  onClick={() => setView('ofertas')}
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  Feed de ofertas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setView('lojas')}
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  Lojas integradas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setView('cupons')}
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  Cupons de desconto
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setView('integracoes')}
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  Mapa de integrações
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setView('alertas')}
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  Meus alertas de preço
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-3">
              Lojas integradas
            </h3>
            <ul className="space-y-2 text-sm text-[#4C607A] dark:text-[#9CB1C9]">
              {STORE_TRUTH.filter((store) => store.status === 'integrada' || store.status === 'em-correcao').map((store) => (
                <li key={store.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectFeaturedStore(store.queryTerm)}
                    className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                  >
                    {store.name}
                    {store.status === 'em-correcao' ? ' (em correção)' : ''}
                  </button>
                </li>
              ))}
            </ul>
            <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mt-5 mb-3">
              Em breve / manual (só alerta)
            </h3>
            <ul className="space-y-2 text-sm text-[#4C607A] dark:text-[#9CB1C9]">
              {STORE_TRUTH.filter((store) => store.status !== 'integrada' && store.status !== 'em-correcao').map((store) => (
                <li key={store.id}>
                  <button
                    type="button"
                    onClick={() => openNewAlertModal({ term: '', price: '', store: store.name })}
                    className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                  >
                    {store.name} ({storeStatusLabel(store).toLowerCase()})
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-3">
              Ecossistema
            </h3>
            <ul className="space-y-2 text-sm text-[#4C607A] dark:text-[#9CB1C9]">
              <li>
                <a
                  href="https://radar-promo-brasil.hatchable.site"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1769E0] dark:hover:text-[#38BDF8]"
                >
                  <span>Sistema principal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/emersongabriel29-pixel/radar-promo-brasil"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1769E0] dark:hover:text-[#38BDF8]"
                >
                  <span>Repositório GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://radar-promo-brasil.hatchable.site/api/public/app-feed"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1769E0] dark:hover:text-[#38BDF8]"
                >
                  <span>Feed JSON de ofertas</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="bg-[#F4F7FB] dark:bg-[#091322] border-t border-[#DCE4F0] dark:border-[#1E3552] py-5 px-4 text-center text-xs text-[#4C607A] dark:text-[#9CB1C9]">
          Radar Promo Brasil · Preços, estoques e cupons podem mudar. Confirme as condições na loja.
          Podemos receber comissão pelas compras realizadas por nossos links de afiliados, sem custo adicional para você.
        </div>
        <div className="text-center py-4 flex gap-6 justify-center text-sm"><a href="/app" className="underline text-[#1769E0] dark:text-[#60A5FA]">Aplicativo Android</a><a href="/privacidade" className="underline text-[#1769E0] dark:text-[#60A5FA]">Privacidade e seus dados</a><a href="/termos" className="underline text-[#1769E0] dark:text-[#60A5FA]">Condições de uso</a></div>
      </footer>

      {/* Mobile Bottom Navigation (56px, respects 15% mobile sticky cap) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-[#102036]/95 backdrop-blur-md border-t border-[#DCE4F0] dark:border-[#1E3552] grid grid-cols-4"
      >
        {(
          [
            { id: 'ofertas', label: 'Ofertas', icon: Home },
            { id: 'lojas', label: 'Lojas', icon: Store },
            { id: 'cupons', label: 'Cupons', icon: Ticket },
            { id: 'alertas', label: 'Alertas', icon: Bell },
          ] as Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                active
                  ? 'text-[#1769E0] dark:text-[#38BDF8]'
                  : 'text-[#4C607A] dark:text-[#9CB1C9]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Create / Edit Price Alert Modal */}
      <CreateAlertModal
        open={alertModalOpen}
        mode={editingAlertId ? 'edit' : 'create'}
        initialTerm={alertDraft.term}
        initialPrice={alertDraft.price}
        initialStore={alertDraft.store}
        chromeNotifActive={chromeNotifActive}
        onEnableChromeNotif={
          chromeNotifPermission !== 'unsupported'
            ? () => void handleToggleChromeNotifications()
            : undefined
        }
        onClose={() => {
          setAlertModalOpen(false);
          setEditingAlertId(null);
        }}
        onSave={handleSaveAlert}
      />

      {/* Social Account Login Modal */}
      <AccountAuthModal
        open={authModalOpen}
        loadingProvider={authLoadingProvider}
        errorMessage={authError}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthError(null);
        }}
        onLogin={(provider) => void handleSocialLogin(provider)}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[72px] md:bottom-6 right-4 left-4 sm:left-auto z-50 bg-[#0B172B] dark:bg-[#F3F7FC] text-white dark:text-[#091322] px-4 py-2.5 rounded-xl text-sm font-semibold shadow-xl border border-[#1E3552] dark:border-[#DCE4F0] flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar notificação"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
