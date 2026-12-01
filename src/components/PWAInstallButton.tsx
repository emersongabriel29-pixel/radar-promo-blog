import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
  onInstalled?: () => void;
}

export function PWAInstallButton({ variant = 'header', onInstalled }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const accepted = await install();
    if (accepted && onInstalled) {
      onInstalled();
    }
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full h-10 px-4 rounded-full border border-[#1769E0]/35 dark:border-[#38BDF8]/40 bg-[#EDF4FF] dark:bg-[#162B47] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-xs font-bold text-[#1152B8] dark:text-[#60A5FA] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer'
      : 'h-10 px-3.5 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#102036] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Instalar aplicativo Radar Promo"
        className={buttonClass}
      >
        <Download className="w-3.5 h-3.5 text-[#1769E0] dark:text-[#38BDF8] shrink-0" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Instalar Radar Promo no iPhone ou iPad"
          className={buttonClass}
        >
          <Download className="w-3.5 h-3.5 text-[#1769E0] dark:text-[#38BDF8] shrink-0" />
          <span>Instalar no iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-50 bg-[#091322]/65 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="text-base font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]"
                >
                  Instalar no iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar instruções"
                  className="p-1 rounded-lg text-[#4C607A] hover:text-[#0F1E36] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-[#4C607A] dark:text-[#9CB1C9] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#1769E0] dark:text-[#38BDF8]">1.</span>
                  <span>
                    Toque no botão <strong className="text-[#0F1E36] dark:text-white inline-flex items-center gap-1">Compartilhar <Share className="w-3.5 h-3.5 inline" /></strong> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#1769E0] dark:text-[#38BDF8]">2.</span>
                  <span>
                    Role e toque em <strong className="text-[#0F1E36] dark:text-white">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-full bg-[#1769E0] hover:bg-[#1152B8] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[76px] md:bottom-6 left-4 z-50 inline-flex items-center gap-2 rounded-full bg-[#B45309] text-white px-4 py-2 text-xs font-bold shadow-xl border border-white/15"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sem conexão — exibindo dados salvos</span>
    </div>
  );
}
