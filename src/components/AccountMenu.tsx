import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  ChevronDown,
  LogOut,
  ShieldCheck,
  Ticket,
  UserCircle2,
  X,
} from 'lucide-react';
import type { AccountUser, AuthProviderId } from '../lib/firebase';
import { isSafeHttpsUrl } from '../data/stores';

function GoogleGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function FacebookGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07Z" />
    </svg>
  );
}

function InstagramGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.43.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.43.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.43-.36-1.06-.41-2.23-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.43-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07ZM12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.31-1.46.72-2.12 1.39A5.87 5.87 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.31.79.72 1.46 1.39 2.12.66.67 1.33 1.08 2.12 1.39.76.3 1.64.5 2.91.56 1.28.06 1.69.07 4.95.07s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.87 5.87 0 0 0 2.12-1.39 5.87 5.87 0 0 0 1.39-2.12c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.87 5.87 0 0 0-1.39-2.12A5.87 5.87 0 0 0 19.86.63c-.76-.3-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84ZM12 16a4 4 0 1 1 4-4 4 4 0 0 1-4 4Zm6.41-11.85a1.44 1.44 0 1 0 1.44 1.44 1.44 1.44 0 0 0-1.44-1.44Z" />
    </svg>
  );
}

function XGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

const PROVIDER_LABELS: Record<AuthProviderId, string> = {
  google: 'Google',
  facebook: 'Facebook',
  instagram: 'Instagram',
  x: 'X',
};

interface AccountHeaderButtonProps {
  user: AccountUser | null;
  alertsCount: number;
  couponsCount: number;
  onOpenAuthModal: () => void;
  onGoToAlerts: () => void;
  onGoToCoupons: () => void;
  onSignOut: () => void;
}

export function AccountHeaderButton({
  user,
  alertsCount,
  couponsCount,
  onOpenAuthModal,
  onGoToAlerts,
  onGoToCoupons,
  onSignOut,
}: AccountHeaderButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenAuthModal}
        aria-label="Entrar na sua conta"
        className="h-10 px-3 sm:px-4 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-[#0F1E36] dark:text-[#F3F7FC] text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
      >
        <UserCircle2 className="w-5 h-5 text-[#1769E0] dark:text-[#38BDF8]" />
        <span className="hidden sm:inline">Entrar</span>
      </button>
    );
  }

  const firstName = user.displayName.split(' ')[0] || 'Conta';
  const initials = user.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  const safePhoto = user.photoUrl && isSafeHttpsUrl(user.photoUrl) && !avatarFailed ? user.photoUrl : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={`Conta de ${user.displayName}`}
        className="h-10 pl-1.5 pr-3 rounded-full border border-[#DCE4F0] dark:border-[#1E3552] bg-[#F4F7FB] dark:bg-[#091322] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-[#0F1E36] dark:text-[#F3F7FC] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769E0]"
      >
        {safePhoto ? (
          <img
            src={safePhoto}
            alt={user.displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-7 h-7 rounded-full object-cover"
          />
        ) : (
          <span className="w-7 h-7 rounded-full bg-[#1769E0] text-white text-xs font-extrabold inline-flex items-center justify-center">
            {initials || 'RP'}
          </span>
        )}
        <span className="hidden sm:inline text-xs font-bold max-w-[96px] truncate">
          {firstName}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#4C607A] dark:text-[#9CB1C9]" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-64 bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl shadow-2xl overflow-hidden z-50"
        >
          <div className="p-4 border-b border-[#DCE4F0] dark:border-[#1E3552] space-y-1">
            <p className="text-sm font-extrabold text-[#0F1E36] dark:text-[#F3F7FC] truncate">
              {user.displayName}
            </p>
            {user.email && (
              <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] truncate">{user.email}</p>
            )}
            <p className="text-[11px] font-semibold text-[#058C64] dark:text-[#22C98B] pt-0.5">
              Conectado via {PROVIDER_LABELS[user.provider]}
            </p>
          </div>

          <div className="p-2 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onGoToAlerts();
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#B45309] dark:text-[#F6C945]" />
                <span>Meus alertas</span>
              </span>
              <span className="font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                {alertsCount}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onGoToCoupons();
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#0F1E36] dark:text-[#F3F7FC] hover:bg-[#EDF2F9] dark:hover:bg-[#162B47] flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#058C64] dark:text-[#22C98B]" />
                <span>Meus cupons salvos</span>
              </span>
              <span className="font-mono text-[#4C607A] dark:text-[#9CB1C9] tabular-nums">
                {couponsCount}
              </span>
            </button>

            <div className="my-1 border-t border-[#DCE4F0] dark:border-[#1E3552]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#A62632] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2B151D] flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair da conta</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface AccountAuthModalProps {
  open: boolean;
  loadingProvider: AuthProviderId | null;
  errorMessage: string | null;
  onClose: () => void;
  onLogin: (provider: AuthProviderId) => void;
}

export function AccountAuthModal({
  open,
  loadingProvider,
  errorMessage,
  onClose,
  onLogin,
}: AccountAuthModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#091322]/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#102036] border border-[#DCE4F0] dark:border-[#1E3552] rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#DCE4F0] dark:border-[#1E3552] flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-extrabold text-[#0F1E36] dark:text-[#F3F7FC]"
            >
              Entrar no Radar Promo
            </h2>
            <p className="text-xs text-[#4C607A] dark:text-[#9CB1C9] mt-1">
              Sincronize seus alertas de preço, cupons salvos e preferências entre dispositivos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de login"
            className="p-1.5 rounded-lg text-[#4C607A] hover:text-[#0F1E36] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {/* Google */}
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => onLogin('google')}
            className="w-full h-11 px-4 rounded-xl border border-[#DCE4F0] dark:border-[#1E3552] bg-white dark:bg-[#0D1B30] hover:border-[#1769E0] dark:hover:border-[#38BDF8] text-[#0F1E36] dark:text-[#F3F7FC] text-sm font-bold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <GoogleGlyph className="w-4 h-4 shrink-0" />
            <span>
              {loadingProvider === 'google' ? 'Conectando com Google...' : 'Continuar com Google'}
            </span>
          </button>

          {/* Facebook */}
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => onLogin('facebook')}
            className="w-full h-11 px-4 rounded-xl bg-[#1877F2] hover:bg-[#1464CC] text-white text-sm font-bold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <FacebookGlyph className="w-4 h-4 shrink-0" />
            <span>
              {loadingProvider === 'facebook'
                ? 'Conectando com Facebook...'
                : 'Continuar com Facebook'}
            </span>
          </button>

          {/* Instagram */}
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => onLogin('instagram')}
            className="w-full h-11 px-4 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-3 transition-opacity cursor-pointer disabled:opacity-60"
          >
            <InstagramGlyph className="w-4 h-4 shrink-0" />
            <span>
              {loadingProvider === 'instagram'
                ? 'Conectando com Instagram...'
                : 'Continuar com Instagram'}
            </span>
          </button>

          {/* X */}
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => onLogin('x')}
            className="w-full h-11 px-4 rounded-xl bg-[#0F1419] hover:bg-[#1E2732] dark:bg-[#F3F7FC] dark:hover:bg-[#E2E8F0] text-white dark:text-[#091322] text-sm font-bold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <XGlyph className="w-4 h-4 shrink-0" />
            <span>{loadingProvider === 'x' ? 'Conectando com X...' : 'Continuar com X'}</span>
          </button>

          {errorMessage && (
            <div
              role="alert"
              className="mt-2 p-3.5 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#2A200E] text-xs text-[#92400E] dark:text-[#FDE68A] flex items-start gap-2.5 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="pt-2 flex items-center gap-2 text-[11px] text-[#4C607A] dark:text-[#9CB1C9]">
            <ShieldCheck className="w-4 h-4 text-[#058C64] dark:text-[#22C98B] shrink-0" />
            <span>Autenticação segura por popup OAuth oficial sem armazenar senhas.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
