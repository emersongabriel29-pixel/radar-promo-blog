import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Search,
  ShieldCheck,
  GitBranch,
} from 'lucide-react';
import type { IntegrationGroup, MarketplaceIntegration } from '../types/radar';

interface IntegrationsPanelProps {
  items: MarketplaceIntegration[];
  repositoryUrl: string;
  feedEndpoint: string;
  selectedIntegrationId: string | null;
  onSelectStoreFilter: (storeName: string) => void;
  onCopyText: (value: string, label: string) => Promise<boolean>;
}

const GROUPS: Array<'Todas' | IntegrationGroup> = [
  'Todas',
  'API Oficial',
  'Importação de Link',
  'Rede de Afiliados',
  'Infraestrutura & Feed',
];

export function IntegrationsPanel({
  items,
  repositoryUrl,
  feedEndpoint,
  selectedIntegrationId,
  onSelectStoreFilter,
  onCopyText,
}: IntegrationsPanelProps) {
  const [activeGroup, setActiveGroup] = useState<'Todas' | IntegrationGroup>('Todas');
  const [filterText, setFilterText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    return items.filter((item) => {
      if (activeGroup !== 'Todas' && item.group !== activeGroup) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.route.toLowerCase().includes(term) ||
        item.authModel.toLowerCase().includes(term) ||
        item.capabilities.some((c) => c.toLowerCase().includes(term))
      );
    });
  }, [items, activeGroup, filterText]);

  const handleCopyRoute = async (id: string, route: string) => {
    if (!(await onCopyText(route, 'Rota da integração copiada'))) return;
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <section aria-labelledby="integrations-heading" className="space-y-6">
      <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 sm:p-7 shadow-[0_1px_3px_rgba(15,30,54,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2
              id="integrations-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tracking-tight text-balance"
            >
              Integrações oficiais do Radar Promo Brasil
            </h2>
            <p className="text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
              Conectores previstos no sistema principal. A presença neste catálogo não confirma
              que uma loja esteja configurada ou com ofertas disponíveis.
            </p>
          </div>
          <a
            href={repositoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] text-sm font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:border-[#1769E0] dark:hover:border-[#38BDF8] hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
          >
            <GitBranch className="w-4 h-4 text-[#1769E0] dark:text-[#38BDF8]" />
            <span>Ver repositório</span>
          </a>
        </div>

        <div className="mt-6 pt-5 border-t border-[#DCE4F0] dark:border-[#1E3552] grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div>
            <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">Conectores mapeados</p>
            <p className="text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums mt-0.5">
              {items.length} integrações
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">Fonte das ofertas</p>
            <p className="text-sm font-mono font-medium text-[#0F1E36] dark:text-[#F3F7FC] truncate mt-1">
              {feedEndpoint.replace('https://', '')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">Segurança de credenciais</p>
            <p className="text-sm font-semibold text-[#087D5B] dark:text-[#22C98B] inline-flex items-center gap-1.5 mt-1">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>AES-GCM no backend</span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EDF2F9] dark:bg-[#0D1B30] border border-[#DCE4F0] dark:border-[#1E3552] overflow-x-auto no-scrollbar max-w-full"
          role="tablist"
          aria-label="Filtrar integrações por tipo"
        >
          {GROUPS.map((group) => {
            const active = activeGroup === group;
            return (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveGroup(group)}
                className={`h-9 px-3.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] ${
                  active
                    ? 'bg-white dark:bg-[#1769E0] text-[#0F1E36] dark:text-white shadow-xs'
                    : 'text-[#4C607A] dark:text-[#9CB1C9] hover:text-[#0F1E36] dark:hover:text-white'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-4 h-4 text-[#4C607A] dark:text-[#9CB1C9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filtrar loja ou rota..."
            aria-label="Filtrar integrações"
            className="w-full h-10 pl-10 pr-3.5 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] text-sm text-[#0F1E36] dark:text-[#F3F7FC] placeholder:text-[#4C607A] dark:placeholder:text-[#9CB1C9] focus:outline-none focus:border-[#1769E0] dark:focus:border-[#38BDF8]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const highlighted = selectedIntegrationId === item.id;
          return (
            <article
              key={item.id}
              className={`bg-white dark:bg-[#102036] border rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,30,54,0.04)] transition-all duration-200 hover:-translate-y-0.5 ${
                highlighted
                  ? 'border-[#1769E0] dark:border-[#38BDF8] ring-2 ring-[#1769E0]/20 dark:ring-[#38BDF8]/25'
                  : 'border-[#DCE4F0] dark:border-[#1E3552] hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#4C607A] dark:text-[#9CB1C9] flex items-center gap-1.5">
                      <span>{item.group}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{item.id}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#0F1E36] dark:text-[#F3F7FC] mt-0.5">
                      {item.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyRoute(item.id, item.route)}
                    title="Copiar rota"
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] text-xs font-mono text-[#0F1E36] dark:text-[#F3F7FC] hover:border-[#1769E0] dark:hover:border-[#38BDF8] hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-[#087D5B] dark:text-[#22C98B]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span className="max-w-[140px] truncate">{item.route.replace('https://', '')}</span>
                  </button>
                </div>

                <div className="text-xs sm:text-sm text-[#0F1E36] dark:text-[#DCE8F5] space-y-2 leading-relaxed">
                  <p>
                    <strong className="font-semibold">Autenticação:</strong> {item.authModel}
                  </p>
                  <p className="text-[#4C607A] dark:text-[#9CB1C9]">
                    <strong className="font-semibold text-[#0F1E36] dark:text-[#F3F7FC]">
                      Limites reais:
                    </strong>{' '}
                    {item.limits}
                  </p>
                </div>

                <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                  {item.capabilities.join(' · ')}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-[#DCE4F0] dark:border-[#1E3552]">
                <button
                  type="button"
                  onClick={() => onSelectStoreFilter(item.name.split(' ')[0])}
                  className="text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:text-[#1152B8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Filtrar ofertas desta loja
                </button>
                <a
                  href={item.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F1E36] dark:text-[#F3F7FC] hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap"
                >
                  <span>Portal oficial</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC]">
            Nenhuma integração encontrada para “{filterText}”.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterText('');
              setActiveGroup('Todas');
            }}
            className="mt-3 text-sm font-bold text-[#1769E0] dark:text-[#38BDF8] hover:underline cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      )}
    </section>
  );
}
