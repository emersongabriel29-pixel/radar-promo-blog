import React, { useMemo, useState } from 'react';
import {
  BellPlus,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import type { Offer, SavedCoupon } from '../types/radar';
import {
  ALL_DIRECTORY_STORES,
  FEATURED_STORES,
  formatBrl,
  formatRelativeTime,
  isSafeHttpsUrl,
  offerTrustSeal,
  storeStatusLabel,
  storeTruthForSource,
} from '../data/stores';
import { StoreBadge } from './BrandMarks';

interface OfficialCouponHub {
  id: string;
  storeId: string;
  storeName: string;
  queryTerm: string;
  subtitle: string;
  hubUrl: string;
}

const OFFICIAL_COUPON_HUBS: OfficialCouponHub[] = [
  {
    id: 'hub-amazon',
    storeId: 'amazon',
    storeName: 'Amazon',
    queryTerm: 'Amazon',
    subtitle: 'Central oficial de cupons recortáveis e descontos Prime.',
    hubUrl: 'https://www.amazon.com.br/gp/coupons',
  },
  {
    id: 'hub-ml',
    storeId: 'mercado-livre',
    storeName: 'Mercado Livre',
    queryTerm: 'Mercado Livre',
    subtitle: 'Cupons ativos para conta logada e campanhas sazonais.',
    hubUrl: 'https://www.mercadolivre.com.br/cupons',
  },
  {
    id: 'hub-shopee',
    storeId: 'shopee',
    storeName: 'Shopee',
    queryTerm: 'Shopee',
    subtitle: 'Cupons diários, frete grátis e campanhas de lojas oficiais.',
    hubUrl: 'https://shopee.com.br/m/cupons-diarios',
  },
  {
    id: 'hub-magalu',
    storeId: 'magalu',
    storeName: 'Magalu',
    queryTerm: 'Magalu',
    subtitle: 'Descontos verificados em eletro, tecnologia e casa.',
    hubUrl: 'https://www.magazineluiza.com.br/cupom-de-desconto/',
  },
  {
    id: 'hub-aliexpress',
    storeId: 'aliexpress',
    storeName: 'AliExpress',
    queryTerm: 'AliExpress',
    subtitle: 'Central de códigos globais e promoções Choice no Brasil.',
    hubUrl: 'https://pt.aliexpress.com/',
  },
  {
    id: 'hub-lomadee',
    storeId: 'lomadee',
    storeName: 'Lomadee',
    queryTerm: 'Lomadee',
    subtitle: 'Rede parceira com campanhas e cupons de grandes varejistas.',
    hubUrl: 'https://www.lomadee.com/',
  },
];

interface CouponsPageProps {
  offers: Offer[];
  savedIds: Set<string>;
  savedCoupons: SavedCoupon[];
  loading: boolean;
  lastSync: string;
  onRefresh: () => void;
  onCopyCode: (code: string) => Promise<boolean>;
  onToggleSaveOffer: (offer: Offer) => void;
  onAddPersonalCoupon: (coupon: Omit<SavedCoupon, 'id' | 'createdAt'>) => Promise<boolean>;
  onRemovePersonalCoupon: (id: string) => void;
  onCreateCouponAlert: (store?: string) => void;
}

export function CouponsPage({
  offers,
  savedIds,
  savedCoupons,
  loading,
  lastSync,
  onRefresh,
  onCopyCode,
  onToggleSaveOffer,
  onAddPersonalCoupon,
  onRemovePersonalCoupon,
  onCreateCouponAlert,
}: CouponsPageProps) {
  const [query, setQuery] = useState('');
  const [selectedStore, setSelectedStore] = useState<string>('ALL');
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [draftCode, setDraftCode] = useState('');
  const [draftStore, setDraftStore] = useState('Amazon');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const feedCouponOffers = useMemo(
    () => offers.filter((offer) => offer.couponCode.trim().length > 0),
    [offers]
  );

  const filteredFeedCoupons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return feedCouponOffers.filter((offer) => {
      if (
        selectedStore !== 'ALL' &&
        !offer.source.toLowerCase().includes(selectedStore.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${offer.couponCode} ${offer.title} ${offer.source} ${offer.category}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [feedCouponOffers, query, selectedStore]);

  const filteredSavedCoupons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedCoupons.filter((item) => {
      if (
        selectedStore !== 'ALL' &&
        !item.store.toLowerCase().includes(selectedStore.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.code} ${item.store} ${item.description}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [savedCoupons, query, selectedStore]);

  const handleCopy = async (key: string, code: string) => {
    if (!(await onCopyCode(code))) return;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    if (savingCoupon) { e.preventDefault(); return; }
    e.preventDefault();
    const cleanedCode = draftCode.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanedCode) {
      setFormError('Informe o código do cupom.');
      return;
    }
    const cleanedUrl = draftUrl.trim();
    if (cleanedUrl && !isSafeHttpsUrl(cleanedUrl)) {
      setFormError('Use um link HTTPS válido (ex.: https://www.amazon.com.br/...).');
      return;
    }

    setSavingCoupon(true);
    const saved = await onAddPersonalCoupon({
      code: cleanedCode,
      store: draftStore.trim() || 'Outra loja',
      description: draftDescription.trim() || 'Cupom salvo na minha carteira pessoal',
      url: cleanedUrl,
    });
    setSavingCoupon(false);
    if (!saved) return;
    setDraftCode('');
    setDraftDescription('');
    setDraftUrl('');
    setFormError(null);
    setShowAddForm(false);
  };

  const storeFilters = ['ALL', ...FEATURED_STORES.map((s) => s.queryTerm)];

  return (
    <section aria-labelledby="coupons-page-heading" className="space-y-6">
      {/* Header & Search Card */}
      <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#087D5B] dark:text-[#22C98B]">
              <Ticket className="w-4 h-4" />
              <span>Central de Cupons · Radar Promo Brasil</span>
            </div>
            <h1
              id="coupons-page-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight"
            >
              Cupons de desconto
            </h1>
            <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] max-w-2xl leading-relaxed">
              Copie os códigos informados nas ofertas do Radar, guarde seus próprios cupons e
              acesse diretamente as centrais oficiais de cada loja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="h-10 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] text-[#0F1E36] dark:text-[#F3F7FC] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sincronizar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="h-10 px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>Salvar meu cupom</span>
            </button>
          </div>
        </div>

        {/* Search + Store Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#4C607A] dark:text-[#9CB1C9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por código, loja ou produto..."
              aria-label="Buscar cupons por código, loja ou produto"
              className="w-full h-10 pl-10 pr-9 rounded-full bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] text-sm text-[#0F1E36] dark:text-[#F3F7FC] placeholder:text-[#5C708A] dark:placeholder:text-[#7E95B3] focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca de cupons"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4C607A] hover:text-[#0F1E36] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filtrar cupons por loja"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
          >
            {storeFilters.map((storeKey) => {
              const active = selectedStore === storeKey;
              return (
                <button
                  key={storeKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedStore(storeKey)}
                  className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F1E36] dark:bg-[#38BDF8] text-white dark:text-[#091322]'
                      : 'bg-[#EDF2F9] dark:bg-[#0D1B30] text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#0F1E36] dark:hover:text-[#F3F7FC]'
                  }`}
                >
                  {storeKey === 'ALL'
                    ? 'Todas as lojas'
                    : (() => {
                        const truth = storeTruthForSource(storeKey);
                        return truth && truth.status !== 'integrada'
                          ? `${storeKey} (${storeStatusLabel(truth).toLowerCase()})`
                          : storeKey;
                      })()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Metrics Summary Row */}
        <div className="pt-3 border-t border-[#DCE4F0] dark:border-[#1E3552] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#4C607A] dark:text-[#9CB1C9]">
          <span>
            Cupons ativos no feed:{' '}
            <strong className="font-mono text-[#087D5B] dark:text-[#22C98B] tabular-nums">
              {feedCouponOffers.length}
            </strong>
          </span>
          <span>
            Meus cupons salvos:{' '}
            <strong className="font-mono text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums">
              {savedCoupons.length}
            </strong>
          </span>
          <span>
            Centrais oficiais:{' '}
            <strong className="font-mono text-[#1769E0] dark:text-[#38BDF8] tabular-nums">
              {OFFICIAL_COUPON_HUBS.length}
            </strong>
          </span>
          <span className="sm:ml-auto font-mono tabular-nums">Sincronizado: {lastSync}</span>
        </div>
      </div>

      {/* Inline Form to Save Personal Coupon */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white dark:bg-[#102036] border border-[#1769E0]/40 dark:border-[#38BDF8]/40 rounded-2xl p-6 space-y-4 shadow-[0_12px_30px_-16px_rgba(23,105,224,0.3)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
                Guardar cupom na minha carteira
              </h2>
              <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] mt-0.5">
                Salvo localmente no navegador para copiar com 1 clique antes de finalizar compras.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              aria-label="Fechar formulário de cupom"
              className="p-1.5 rounded-lg text-[#4C607A] hover:text-[#0F1E36] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label
                htmlFor="coupon-code-input"
                className="block text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                Código do cupom *
              </label>
              <input
                id="coupon-code-input"
                type="text"
                required
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                placeholder="Ex.: RADAR10"
                className="w-full h-10 px-3.5 rounded-xl bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] font-mono text-sm uppercase text-[#0F1E36] dark:text-[#F3F7FC] focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
              />
            </div>

            <div>
              <label
                htmlFor="coupon-store-select"
                className="block text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                Loja
              </label>
              <select
                id="coupon-store-select"
                value={draftStore}
                onChange={(e) => setDraftStore(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] text-sm text-[#0F1E36] dark:text-[#F3F7FC] focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
              >
                {ALL_DIRECTORY_STORES.map((st) => {
                  const truth = storeTruthForSource(st);
                  return (
                    <option key={st} value={st}>
                      {st}
                      {truth && truth.status !== 'integrada' ? ` (${storeStatusLabel(truth).toLowerCase()})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="coupon-desc-input"
                className="block text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                Regra ou desconto (opcional)
              </label>
              <input
                id="coupon-desc-input"
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Ex.: 10% OFF acima de R$ 200"
                className="w-full h-10 px-3.5 rounded-xl bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] text-sm text-[#0F1E36] dark:text-[#F3F7FC] focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
              />
            </div>

            <div>
              <label
                htmlFor="coupon-url-input"
                className="block text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                Link da loja (HTTPS opcional)
              </label>
              <input
                id="coupon-url-input"
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-10 px-3.5 rounded-xl bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] text-sm text-[#0F1E36] dark:text-[#F3F7FC] focus:outline-none focus:ring-2 focus:ring-[#1769E0]"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-[#A62632] dark:text-[#F87171]">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              className="h-9 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] text-xs font-bold text-[#4C607A] dark:text-[#9CB1C9] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit" disabled={savingCoupon}
              className="h-9 px-5 rounded-full bg-[#058C64] hover:bg-[#047452] text-white text-xs font-bold cursor-pointer"
            >
              Guardar cupom
            </button>
          </div>
        </form>
      )}

      {/* Section 1: Live coupons from the Radar feed */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
            Cupons ativos no feed ao vivo
          </h2>
          {filteredFeedCoupons.length > 0 && (
            <span className="text-xs font-mono text-[#087D5B] dark:text-[#22C98B] tabular-nums">
              {filteredFeedCoupons.length} disponíveis
            </span>
          )}
        </div>

        {filteredFeedCoupons.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFeedCoupons.map((offer) => {
              const isSaved = savedIds.has(offer.id);
              const isCopied = copiedKey === `feed-${offer.id}`;
              const safeHref = isSafeHttpsUrl(offer.affiliateUrl) ? offer.affiliateUrl : null;

              return (
                <article
                  key={offer.id}
                  className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-[#4C607A] dark:text-[#9CB1C9] min-w-0">
                        <span className="font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                          {offer.source}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          {formatRelativeTime(offer.createdAt)}
                        </span>
                      </div>
                      {offer.discountPercent > 0 && (
                        <span className="text-xs font-mono font-bold text-[#087D5B] dark:text-[#22C98B] tabular-nums">
                          -{Math.round(offer.discountPercent)}% OFF
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC] leading-snug line-clamp-2">
                      {offer.title}
                    </h3>
                    <p className="flex items-start gap-1.5 text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#087D5B] dark:text-[#22C98B] mt-0.5" />
                      <span>
                        {offerTrustSeal(offer).sourceLabel} · {offerTrustSeal(offer).discountBasis} ·{' '}
                        {offerTrustSeal(offer).validityLabel}
                      </span>
                    </p>

                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-xl font-extrabold font-mono text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums">
                        {formatBrl(offer.currentPrice)}
                      </span>
                      {offer.originalPrice > offer.currentPrice && (
                        <span className="text-xs font-mono line-through text-[#6A7E97] dark:text-[#7E95B3] tabular-nums">
                          {formatBrl(offer.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ticket Code Strip */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#058C64] dark:border-[#22C98B] bg-[#ECFDF5] dark:bg-[#0D2E25]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Ticket className="w-4 h-4 text-[#087D5B] dark:text-[#22C98B] shrink-0" />
                        <span className="font-mono text-sm font-bold tracking-wider text-[#065F46] dark:text-[#6EE7B7] truncate">
                          {offer.couponCode}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`feed-${offer.id}`, offer.couponCode)}
                        className="h-8 px-3 rounded-lg bg-[#058C64] hover:bg-[#047452] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSaveOffer(offer)}
                        className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-[#1769E0] dark:border-[#38BDF8] text-[#1769E0] dark:text-[#38BDF8] bg-[#EFF6FF] dark:bg-[#132946]'
                            : 'border-[#DCE4F0] dark:border-[#1E3552] text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#0F1E36] dark:hover:text-[#F3F7FC]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        <span>{isSaved ? 'Salva' : 'Salvar oferta'}</span>
                      </button>

                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-4 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Usar na loja</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
            <div className="space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087D5B] dark:text-[#22C98B]">
                <ShieldCheck className="w-4 h-4" />
                <span>Sem cupons fictícios · Verificação em tempo real</span>
              </div>
              <h3 className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
                {query || selectedStore !== 'ALL'
                  ? 'Nenhum cupom encontrado para esse filtro'
                  : 'Nenhum cupom ativo retornado no lote atual do feed'}
              </h3>
              <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                {query || selectedStore !== 'ALL'
                  ? 'Tente limpar a busca ou selecionar outra loja para visualizar todos os cupons disponíveis.'
                  : 'Novos códigos promocionais aparecem aqui automaticamente assim que as lojas liberam cupons ativos. Enquanto isso, explore as centrais oficiais abaixo ou guarde seus próprios cupons na carteira.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(query || selectedStore !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedStore('ALL');
                  }}
                  className="h-9 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onCreateCouponAlert(selectedStore === 'ALL' ? '' : selectedStore)
                }
                className="h-9 px-4 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BellPlus className="w-3.5 h-3.5" />
                <span>Criar alerta</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: User Saved Personal Coupons */}
      {filteredSavedCoupons.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
              Minha carteira de cupons salvos
            </h2>
            <span className="text-xs font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
              {filteredSavedCoupons.length} salvos
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSavedCoupons.map((coupon) => {
              const isCopied = copiedKey === `saved-${coupon.id}`;
              const safeUrl = coupon.url && isSafeHttpsUrl(coupon.url) ? coupon.url : null;

              return (
                <article
                  key={coupon.id}
                  className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8]">
                        {coupon.store}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePersonalCoupon(coupon.id)}
                        aria-label={`Remover cupom ${coupon.code}`}
                        className="p-1 text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#A62632] dark:hover:text-[#F87171] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] leading-snug">
                      {coupon.description}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-[#058C64] dark:border-[#22C98B] bg-[#ECFDF5] dark:bg-[#0D2E25]">
                      <span className="font-mono text-sm font-bold tracking-wider text-[#065F46] dark:text-[#6EE7B7] truncate">
                        {coupon.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`saved-${coupon.id}`, coupon.code)}
                        className="h-7 px-2.5 rounded-lg bg-[#058C64] hover:bg-[#047452] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>

                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline"
                      >
                        <span>Abrir loja</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 3: Official Store Coupon Hubs */}
      <div className="space-y-3.5">
        <div>
          <h2 className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
            Centrais oficiais de cupons por loja
          </h2>
          <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] mt-0.5">
            Acesso direto às páginas oficiais de cupons das lojas conectadas ao Radar Promo Brasil.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {OFFICIAL_COUPON_HUBS.map((hub) => {
            const liveCount = feedCouponOffers.filter((o) =>
              o.source.toLowerCase().includes(hub.queryTerm.toLowerCase())
            ).length;

            return (
              <article
                key={hub.id}
                className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F]"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <StoreBadge storeId={hub.storeId} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                        {hub.storeName}
                      </h3>
                      <p className="text-[11px] font-mono text-[#087D5B] dark:text-[#22C98B] tabular-nums">
                        {liveCount} {liveCount === 1 ? 'cupom no feed' : 'cupons no feed'}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                    {hub.subtitle}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#DCE4F0] dark:border-[#1E3552] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedStore(hub.queryTerm)}
                    className="text-xs font-bold text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#1769E0] dark:hover:text-[#38BDF8] cursor-pointer"
                  >
                    Filtrar loja
                  </button>
                  <a
                    href={hub.hubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline"
                  >
                    <span>Abrir central oficial</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
