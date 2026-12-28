import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Share2,
  Tag,
  Bell,
  ShieldCheck,
} from 'lucide-react';
import type { Offer } from '../types/radar';
import {
  formatBrl,
  formatRelativeTime,
  formatSyncTimestamp,
  isSafeHttpsUrl,
  offerTrustSeal,
} from '../data/stores';

interface DealCardProps {
  offer: Offer;
  isSaved: boolean;
  matchesAlert: boolean;
  onToggleSave: (offer: Offer) => void;
  onCopyCoupon: (code: string) => Promise<boolean>;
  onShare: (offer: Offer) => void;
  onCreateAlertFromOffer: (offer: Offer) => void;
  catalogGeneratedAt?: string | null;
  feedStatus?: string | null;
}

export function DealCard({
  offer,
  isSaved,
  matchesAlert,
  onToggleSave,
  onCopyCoupon,
  onShare,
  onCreateAlertFromOffer,
  catalogGeneratedAt = null,
  feedStatus = null,
}: DealCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasValidLink = isSafeHttpsUrl(offer.affiliateUrl);
  const hasDiscount = offer.discountPercent > 0;
  const hasOriginalPrice = offer.originalPrice > offer.currentPrice && offer.originalPrice > 0;
  const seal = offerTrustSeal(offer, { catalogGeneratedAt, feedStatus });

  const handleCopyCoupon = async () => {
    if (!offer.couponCode) return;
    if (!(await onCopyCoupon(offer.couponCode))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="group bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B6C8E2] dark:hover:border-[#2C4B6F] hover:shadow-[0_10px_24px_-12px_rgba(15,30,54,0.14)]">
      {matchesAlert && (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#F6C945] mb-3.5 pb-2.5 border-b border-[#DCE4F0] dark:border-[#1E3552]">
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span>Corresponde ao seu alerta de preço salvo</span>
        </div>
      )}

      <div className="grid grid-cols-[104px_1fr] sm:grid-cols-[148px_1fr] gap-4 sm:gap-5 items-start">
        <div className="w-[104px] h-[104px] sm:w-[148px] sm:h-[148px] rounded-xl bg-white dark:bg-[#091322] border border-[#DCE4F0] dark:border-[#1E3552] overflow-hidden flex items-center justify-center shrink-0">
          {offer.imageUrl && !imageFailed ? (
            <img
              src={offer.imageUrl}
              alt={offer.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-contain p-2.5 transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#F4F7FB] dark:bg-[#0D1B30] text-[#4C607A] dark:text-[#9CB1C9] p-3 text-center">
              <Tag className="w-6 h-6 text-[#1769E0] dark:text-[#38BDF8]" />
              <span className="text-[11px] font-medium leading-tight line-clamp-2">
                {offer.source || 'Radar Promo'}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#4C607A] dark:text-[#9CB1C9] mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <span className="font-semibold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                  {offer.source || 'Loja parceira'}
                </span>
                {offer.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{offer.category}</span>
                  </>
                )}
              </div>
              <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {formatRelativeTime(offer.createdAt)}
              </span>
            </div>

            <h3 className="text-[15px] sm:text-base font-bold leading-snug text-[#0F1E36] dark:text-[#F3F7FC] line-clamp-2">
              {hasValidLink ? (
                <a
                  href={offer.affiliateUrl}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  className="hover:text-[#1769E0] dark:hover:text-[#38BDF8] transition-colors focus-visible:outline-none focus-visible:underline"
                >
                  {offer.title}
                </a>
              ) : (
                offer.title
              )}
            </h3>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-xl sm:text-[22px] font-bold text-[#0F1E36] dark:text-[#F3F7FC] tabular-nums tracking-tight">
                {formatBrl(offer.currentPrice)}
              </span>
              {hasOriginalPrice && (
                <span className="font-mono text-xs sm:text-sm text-[#4C607A] dark:text-[#9CB1C9] line-through tabular-nums">
                  {formatBrl(offer.originalPrice)}
                </span>
              )}
              {hasDiscount && (
                <span className="text-xs font-bold text-[#087D5B] dark:text-[#22C98B] tabular-nums">
                  -{offer.discountPercent}% OFF
                </span>
              )}
            </div>
          </div>

          <div
            aria-label="Selo de confiança da oferta"
            className="flex items-start gap-2 rounded-xl border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] px-3.5 py-2.5 text-xs text-[#4C607A] dark:text-[#9CB1C9]"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#087D5B] dark:text-[#22C98B] mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-bold text-[#0F1E36] dark:text-[#F3F7FC]">{seal.sourceLabel}</span>
              {' · '}
              {seal.verifiedAt
                ? `Preço revalidado em ${formatSyncTimestamp(seal.verifiedAt)} (horário de Brasília)`
                : seal.catalogGeneratedAt
                  ? `Catálogo verificado em ${formatSyncTimestamp(seal.catalogGeneratedAt)} (horário de Brasília)`
                  : 'Preço oficial na publicação'}
              {' · '}
              {seal.discountBasis}
              {' · '}
              {seal.expiresAt
                ? `Válida até ${formatSyncTimestamp(seal.expiresAt)} sem revalidação`
                : seal.validityLabel}
              {seal.stale ? ' · Catálogo desatualizado: confirme o preço na loja.' : ''}
            </p>
          </div>

          {offer.couponCode && (
            <div className="flex items-center justify-between gap-3 border border-dashed border-[#9BB6DC] dark:border-[#2C4B6F] bg-[#F4F7FB] dark:bg-[#091322] rounded-xl px-3.5 py-2 max-w-sm">
              <span className="font-mono text-xs sm:text-sm font-semibold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
                {offer.couponCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCoupon}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769E0] dark:text-[#38BDF8] hover:text-[#1152B8] dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:underline"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#087D5B] dark:text-[#22C98B]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copiado' : 'Copiar cupom'}</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleSave(offer)}
                aria-pressed={isSaved}
                className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] ${
                  isSaved
                    ? 'border-[#1769E0] dark:border-[#38BDF8] bg-[#EDF4FF] dark:bg-[#162B47] text-[#1152B8] dark:text-[#60A5FA]'
                    : 'border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] text-[#0F1E36] dark:text-[#F3F7FC] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                <span>{isSaved ? 'Salva' : 'Salvar'}</span>
              </button>

              <button
                type="button"
                onClick={() => onCreateAlertFromOffer(offer)}
                title="Criar alerta de preço para este produto"
                aria-label="Criar alerta de preço para este produto"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] text-[#B45309] dark:text-[#F6C945] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
              >
                <Bell className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onShare(offer)}
                title="Copiar link da oferta"
                aria-label="Copiar link da oferta"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] text-[#087D5B] dark:text-[#22C98B] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {hasValidLink ? (
              <a
                href={offer.affiliateUrl}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0] focus-visible:ring-offset-2"
              >
                <span>Ir para loja</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span className="text-xs text-[#4C607A] dark:text-[#9CB1C9]">Link indisponível</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
