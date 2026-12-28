import { parseBrazilianPrice } from '../lib/price';
import { useDialogFocus } from '../hooks/useDialogFocus';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellPlus,
  BellRing,
  ExternalLink,
  Search,
  Store,
  Ticket,
  Trash2,
  X,
  RefreshCw,
} from 'lucide-react';
import type { Offer, PriceAlert } from '../types/radar';
import {
  isRunningInIframe,
  type ChromeNotificationPermission,
} from '../lib/chromeNotifications';
import {
  ALL_DIRECTORY_STORES,
  formatBrl,
  offerMatchesAlert,
  storeStatusLabel,
  storeTruthForSource,
} from '../data/stores';
import { PWAInstallButton } from './PWAInstallButton';

interface StoreFilterSidebarProps {
  globalStoreFilter?: boolean;
  selectedStores: string[];
  availableStores: string[];
  onToggleStore: (store: string) => void;
  onClearStores: () => void;
}

export function StoreFilterSidebar({
  globalStoreFilter = false,
  selectedStores,
  availableStores,
  onToggleStore,
  onClearStores,
}: StoreFilterSidebarProps) {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);

  const stores = useMemo(() => {
    const set = new Set<string>([...ALL_DIRECTORY_STORES, ...availableStores]);
    const list = Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const term = search.trim().toLowerCase();
    return term ? list.filter((s) => s.toLowerCase().includes(term)) : list;
  }, [availableStores, search]);

  const visibleStores = expanded ? stores : stores.slice(0, 8);

  return (
    <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-2">
          <Store className="w-4 h-4 text-[#1769E0] dark:text-[#38BDF8]" />
          <span>Filtrar por loja</span>
        </h3>
        {selectedStores.length > 0 && (
          <button
            type="button"
            onClick={onClearStores}
            className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
          >
            Limpar ({selectedStores.length})
          </button>
        )}
      </div>

      <div className="relative mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-describedby="store-filter-scope"
          placeholder="Buscar loja..."
          aria-label="Buscar loja no filtro"
          className="w-full h-10 pl-3.5 pr-9 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] text-sm text-[#0F1E36] dark:text-[#F3F7FC] placeholder:text-[#4C607A] dark:placeholder:text-[#9CB1C9] focus:outline-none focus:border-[#1769E0] dark:focus:border-[#38BDF8]"
        />
        <Search className="w-4 h-4 text-[#4C607A] dark:text-[#9CB1C9] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {visibleStores.map((store) => {
          const checked = selectedStores.includes(store);
          return (
            <label
              key={store}
              className="flex items-center gap-2 text-xs font-medium text-[#0F1E36] dark:text-[#F3F7FC] cursor-pointer min-w-0 py-0.5 select-none"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleStore(store)}
                className="w-4 h-4 rounded accent-[#1769E0] shrink-0 cursor-pointer"
              />
              <span className="truncate">
                {store}
                {(() => {
                  const truth = storeTruthForSource(store);
                  return truth && truth.status !== 'integrada' ? ` (${storeStatusLabel(truth).toLowerCase()})` : '';
                })()}
              </span>
            </label>
          );
        })}
      </div>

      {stores.length === 0 && (
        <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] text-center py-3">
          Nenhuma loja encontrada.
        </p>
      )}

      {stores.length > 8 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-4 text-sm font-bold text-[#1769E0] dark:text-[#38BDF8] hover:text-[#1152B8] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
        >
          {expanded ? 'Mostrar menos' : `Ver todas (${stores.length})`}
        </button>
      )}
      <p id="store-filter-scope" className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">{globalStoreFilter ? 'O filtro consulta as lojas selecionadas em todo o catálogo público do Radar.' : 'Nesta conexão, o filtro considera as ofertas carregadas. Carregue mais resultados para ampliar a seleção.'}</p>
    </div>
  );
}

interface PriceAlertsSidebarProps {
  alerts: PriceAlert[];
  offers: Offer[];
  chromeNotifPermission: ChromeNotificationPermission;
  chromeNotifEnabled: boolean;
  onToggleChromeNotif: () => void;
  onOpenCreateModal: () => void;
  onRemoveAlert: (id: string) => void;
  onApplyAlertSearch: (term: string) => void;
}

export function PriceAlertsSidebar({
  alerts,
  offers,
  chromeNotifPermission,
  chromeNotifEnabled,
  onToggleChromeNotif,
  onOpenCreateModal,
  onRemoveAlert,
  onApplyAlertSearch,
}: PriceAlertsSidebarProps) {
  const chromeActive = chromeNotifPermission === 'granted' && chromeNotifEnabled;

  return (
    <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-2">
          <BellPlus className="w-4 h-4 text-[#B45309] dark:text-[#F6C945]" />
          <span>Alertas de preço</span>
        </h3>
        <span className="text-xs font-semibold text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
          {alerts.length} ativos
        </span>
      </div>
      <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed mb-4">
        Monitore termos e preço alvo e receba avisos direto no Google Chrome assim que surgir uma
        oferta compatível.
      </p>

      {alerts.length > 0 ? (
        <ul className="space-y-2 mb-4">
          {alerts.slice(0, 4).map((alert) => {
            const matches = offers.filter((o) => offerMatchesAlert(o, alert)).length;
            return (
              <li
                key={alert.id}
                className="flex items-center justify-between gap-2 py-2 border-b border-[#DCE4F0] dark:border-[#1E3552] last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => onApplyAlertSearch(alert.term)}
                  className="text-left min-w-0 flex-1 cursor-pointer group"
                >
                  <p className="text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] group-hover:text-[#1769E0] dark:group-hover:text-[#38BDF8] truncate">
                    {alert.term}
                  </p>
                  <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                    {alert.maxPrice ? `Até ${formatBrl(alert.maxPrice)}` : 'Qualquer preço'}
                    {alert.store ? ` · ${alert.store}` : ''}
                    {matches > 0 ? ` · ${matches} no feed` : ''}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveAlert(alert.id)}
                  aria-label={`Remover alerta ${alert.term}`}
                  className="p-1.5 text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#A62632] dark:hover:text-[#F87171] transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] py-2 mb-3">
          Nenhum alerta configurado ainda.
        </p>
      )}

      {chromeNotifPermission !== 'unsupported' && (
        <div className="mb-3 p-3 rounded-xl bg-[#F4F7FB] dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing
              className={`w-4 h-4 shrink-0 ${
                chromeActive
                  ? 'text-[#087D5B] dark:text-[#22C98B]'
                  : 'text-[#1769E0] dark:text-[#38BDF8]'
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                Notificações no Chrome
              </p>
              <p className="text-[11px] text-[#4C607A] dark:text-[#9CB1C9] truncate">
                {chromeActive
                  ? 'Web Push ativo (mesmo fechada)'
                  : chromeNotifPermission === 'denied' && isRunningInIframe()
                    ? 'Abra fora da prévia para ativar'
                    : chromeNotifPermission === 'denied'
                      ? 'Bloqueadas no navegador'
                      : 'Receba alertas na tela'}
              </p>
            </div>
          </div>
          {chromeNotifPermission === 'denied' && isRunningInIframe() ? (
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 bg-[#1769E0] hover:bg-[#1152B8] text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>Abrir</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onToggleChromeNotif}
              className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                chromeActive
                  ? 'border border-[#058C64]/35 dark:border-[#22C98B]/40 text-[#087D5B] dark:text-[#22C98B] hover:bg-[#058C64]/10'
                  : 'bg-[#0F1E36] dark:bg-[#F3F7FC] text-white dark:text-[#091322] hover:opacity-90'
              }`}
            >
              {chromeActive ? 'Ativo' : 'Ativar'}
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onOpenCreateModal}
        className="w-full h-10 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
      >
        Criar alerta de preço
      </button>
    </div>
  );
}

interface EcosystemCardProps {
  lastSync: string | null;
  totalOffers: number | null;
  loading: boolean;
  onRefresh: () => void;
  onOpenCoupons: () => void;
  onOpenStores: () => void;
}

export function EcosystemSidebarCard({
  lastSync,
  totalOffers,
  loading,
  onRefresh,
  onOpenCoupons,
  onOpenStores,
}: EcosystemCardProps) {
  return (
    <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-5 space-y-3.5 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
      <div>
        <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC]">
          Ecossistema Radar Promo
        </h3>
        <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] mt-1 leading-relaxed">
          Ofertas atualizadas em conjunto com o aplicativo Radar Promo Ofertas para você economizar
          no celular ou no computador.
        </p>
      </div>

      <div className="text-xs text-[#4C607A] dark:text-[#9CB1C9] space-y-1.5 pt-2.5 border-t border-[#DCE4F0] dark:border-[#1E3552]">
        <div className="flex justify-between gap-2">
          <span>Ofertas no feed</span>
          <strong className="font-mono text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums">
            {totalOffers === null ? "indisponível" : totalOffers}
          </strong>
        </div>
        <div className="flex justify-between gap-2">
          <span>Última consulta</span>
          <strong className="font-mono text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums">
            {lastSync || '—'}
          </strong>
        </div>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="w-full h-10 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#1769E0] dark:text-[#38BDF8] ${loading ? 'animate-spin' : ''}`}
          />
          <span>{loading ? 'Sincronizando...' : 'Atualizar feed agora'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCoupons}
          className="w-full h-10 px-4 rounded-full bg-[#0F1E36] dark:bg-[#F3F7FC] text-white dark:text-[#091322] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Ticket className="w-3.5 h-3.5" />
          <span>Explorar cupons ativos</span>
        </button>

        <PWAInstallButton variant="sidebar" />

        <button
          type="button"
          onClick={onOpenStores}
          className="text-xs font-semibold text-[#1769E0] dark:text-[#38BDF8] hover:underline inline-flex items-center justify-center gap-1 pt-1 cursor-pointer"
        >
          <span>Ver lojas parceiras</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

interface CreateAlertModalProps {
  open: boolean;
  mode?: 'create' | 'edit';
  initialTerm?: string;
  initialPrice?: string;
  initialStore?: string;
  chromeNotifActive?: boolean;
  onEnableChromeNotif?: () => void;
  onClose: () => void;
  onSave: (term: string, maxPrice: number | null, store: string) => Promise<boolean>;
}

export function CreateAlertModal({
  open,
  mode = 'create',
  initialTerm = '',
  initialPrice = '',
  initialStore = '',
  chromeNotifActive = false,
  onEnableChromeNotif,
  onClose,
  onSave,
}: CreateAlertModalProps) {
  const [term, setTerm] = useState(initialTerm);
  const [price, setPrice] = useState(initialPrice);
  const [store, setStore] = useState(initialStore);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) {
      setError(null);
      setTerm(initialTerm);
      setPrice(initialPrice);
      setStore(initialStore);
    }
  }, [open, initialTerm, initialPrice, initialStore]);

  const dialogRef = useDialogFocus(open, onClose);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanedTerm = term.trim();
    if (!cleanedTerm) return;
    const parsedPrice = parseBrazilianPrice(price);
    if (price.trim() && parsedPrice === null) { setError('Informe um preço válido entre R$ 0,01 e R$ 1.000.000,00.'); return; }
    setError(null); setSaving(true);
    try { if (await onSave(cleanedTerm, parsedPrice, store.trim())) onClose(); }
    finally { setSaving(false); }
  };

  const quickTermSuggestions = ['PlayStation 5', 'Air Fryer', 'iPhone', 'Smart TV 4K'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#091322]/70 backdrop-blur-xs p-0 sm:p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-alert-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="create-alert-title" className="text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]">
            {mode === 'edit' ? 'Editar alerta de preço' : 'Novo alerta de preço'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#4C607A] dark:text-[#9CB1C9] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="alert-term"
              className="block text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
            >
              Produto ou palavra-chave
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#5C708A] dark:text-[#7E95B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="alert-term"
                type="text"
                required
                autoFocus
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Ex.: PlayStation 5, Air Fryer, iPhone 15"
                className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#CBD7E6] dark:border-[#243E5E] bg-white dark:bg-[#091322] text-sm font-medium text-[#0F1E36] dark:text-[#F3F7FC] placeholder:text-[#7A8DA6] dark:placeholder:text-[#6B82A0] shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all hover:border-[#9AB1CE] dark:hover:border-[#365985] focus:outline-none focus:border-[#1769E0] dark:focus:border-[#38BDF8] focus:ring-3 focus:ring-[#1769E0]/15 dark:focus:ring-[#38BDF8]/20"
              />
              {term && (
                <button
                  type="button"
                  onClick={() => setTerm('')}
                  aria-label="Limpar produto"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#6A7E97] hover:text-[#0F1E36] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {!term && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-[11px] text-[#5C708A] dark:text-[#8CA3BE]">
                <span>Sugestões:</span>
                {quickTermSuggestions.map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() => setTerm(item)}
                      className="font-semibold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      {item}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="alert-price"
                className="flex items-baseline justify-between text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                <span>Preço máximo</span>
                <span className="text-[11px] font-medium text-[#5C708A] dark:text-[#8CA3BE]">
                  opcional
                </span>
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#4C607A] dark:text-[#9CB1C9] select-none pointer-events-none"
                >
                  R$
                </span>
                <input
                  maxLength={18}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "alert-form-error" : undefined}
                  id="alert-price"
                  type="text"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ''))}
                  placeholder="2.500,00"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#CBD7E6] dark:border-[#243E5E] bg-white dark:bg-[#091322] text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] placeholder:text-[#7A8DA6] dark:placeholder:text-[#6B82A0] font-mono tabular-nums shadow-[0_1px_2px_rgba(15,30,54,0.03)] transition-all hover:border-[#9AB1CE] dark:hover:border-[#365985] focus:outline-none focus:border-[#1769E0] dark:focus:border-[#38BDF8] focus:ring-3 focus:ring-[#1769E0]/15 dark:focus:ring-[#38BDF8]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="alert-store"
                className="block text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] mb-1.5"
              >
                Loja (opcional)
              </label>
              <select
                id="alert-store"
                value={store}
                onChange={(e) => setStore(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] text-sm text-[#0F1E36] dark:text-[#F3F7FC] focus:outline-none focus:border-[#1769E0] dark:focus:border-[#38BDF8]"
              >
                <option value="">Todas as lojas</option>
                {ALL_DIRECTORY_STORES.map((s) => {
                  const truth = storeTruthForSource(s);
                  return (
                    <option key={s} value={s}>
                      {s}
                      {truth && truth.status !== 'integrada' ? ` (${storeStatusLabel(truth).toLowerCase()} — só alerta)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C607A] dark:text-[#9CB1C9]">
            <p className="leading-relaxed">
              {chromeNotifActive
                ? 'Notificações do Chrome ativas: você será avisado assim que uma oferta compatível aparecer.'
                : 'O alerta destaca automaticamente ofertas compatíveis assim que entrarem no Radar.'}
            </p>
            {!chromeNotifActive && onEnableChromeNotif && (
              <button
                type="button"
                onClick={onEnableChromeNotif}
                className="inline-flex items-center gap-1.5 font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Ativar notificações no Chrome</span>
              </button>
            )}
          </div>

          {error && <p role="alert" id="alert-form-error" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-6 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {saving ? 'Salvando...' : mode === 'edit' ? 'Salvar alterações' : 'Salvar alerta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
