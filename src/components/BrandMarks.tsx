import React from 'react';

export function RadarBrandIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      className={className}
      role="img"
      aria-label="Radar Promo Brasil"
    >
      <defs>
        <linearGradient id="radar-scan" x1="28" y1="100" x2="101" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="radar-beam" x1="64" y1="64" x2="103" y2="25" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22C98B" stopOpacity="0.95" />
          <stop offset="1" stopColor="#22C98B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="64" cy="64" r="56" fill="#0F2745" />
      <path
        d="M25 82a48 48 0 1 1 21 21"
        fill="none"
        stroke="url(#radar-scan)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M39 87a33 33 0 1 1 17 9"
        fill="none"
        stroke="#60A5FA"
        strokeOpacity="0.8"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M53 79a17 17 0 1 1 14 2"
        fill="none"
        stroke="#93C5FD"
        strokeOpacity="0.9"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M64 64 103 25A55 55 0 0 1 64 64Z" fill="url(#radar-beam)" />
      <circle cx="64" cy="64" r="8" fill="#22C98B" stroke="#F8FAFC" strokeWidth="3" />
      <circle cx="101" cy="27" r="5" fill="#F6C945" />
    </svg>
  );
}

const OFFICIAL_STORE_LOGOS: Record<string, { src: string; alt: string; heightClass: string }> = {
  amazon: {
    src: '/logos/amazon.svg',
    alt: 'Amazon',
    heightClass: 'h-8 max-w-[160px]',
  },
  'mercado-livre': {
    src: '/logos/mercado-livre.svg',
    alt: 'Mercado Livre',
    heightClass: 'h-10 max-w-[180px]',
  },
  aliexpress: {
    src: '/logos/aliexpress.svg',
    alt: 'AliExpress',
    heightClass: 'h-7 max-w-[175px]',
  },
  shopee: {
    src: '/logos/shopee.svg',
    alt: 'Shopee',
    heightClass: 'h-9 max-w-[160px]',
  },
  magalu: {
    src: '/logos/magalu.svg',
    alt: 'Magalu',
    heightClass: 'h-8 max-w-[160px]',
  },
  kabum: {
    src: '/logos/kabum.svg',
    alt: 'KaBuM!',
    heightClass: 'h-8 max-w-[170px]',
  },
};

export function StoreWordmark({ storeId }: { storeId: string }) {
  const logo = OFFICIAL_STORE_LOGOS[storeId];
  if (logo) {
    return (
      <img
        src={logo.src}
        alt={`Logomarca oficial ${logo.alt}`}
        className={`${logo.heightClass} w-auto object-contain select-none`}
        loading="lazy"
      />
    );
  }
  return <span className="font-bold text-[15px] text-[#0F1E36] select-none">{storeId}</span>;
}

export function StoreBadge({ storeId }: { storeId: string }) {
  switch (storeId) {
    case 'amazon':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#131921] text-white inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <text
              x="20"
              y="22.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="21"
            >
              a
            </text>
            <path
              d="M8.5 27.5C15.2 32.2 24.8 32.2 31.2 28.2"
              stroke="#FF9900"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M28.4 26.6L32.4 28.1L30.2 31.6"
              stroke="#FF9900"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );
    case 'mercado-livre':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#FFE600] text-[#2D3277] inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <ellipse
              cx="20"
              cy="20"
              rx="15.5"
              ry="11"
              stroke="#2D3277"
              strokeWidth="2"
              fill="#FFF159"
            />
            <path
              d="M10.5 19.5L15 15.8C16.2 14.9 17.8 14.9 19 15.8L21.5 17.8C22.4 18.5 23.8 18.4 24.6 17.5L26 16L29.5 19.2"
              stroke="#2D3277"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12.5 21.5L16.8 24.6C18.4 25.7 20.6 25.6 22.1 24.4L27.5 20.5"
              stroke="#2D3277"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16.2 20.2L18.5 22M19.2 19.2L21.6 21.1M22 18.5L24.2 20.2"
              stroke="#2D3277"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );
    case 'aliexpress':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#E62E04] text-white inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <path
              d="M14.5 14V12.5C14.5 9.5 17 7.5 20 7.5C23 7.5 25.5 9.5 25.5 12.5V14"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path
              d="M9.5 14H30.5L28.8 30.8C28.6 32.3 27.4 33.4 25.9 33.4H14.1C12.6 33.4 11.4 32.3 11.2 30.8L9.5 14Z"
              fill="#FFFFFF"
            />
            <path
              d="M14.2 21.5C16.2 25.2 23.8 25.2 25.8 21.5"
              stroke="#E62E04"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="15.3" cy="18.2" r="1.4" fill="#FF9900" />
            <circle cx="24.7" cy="18.2" r="1.4" fill="#FF9900" />
          </svg>
        </span>
      );
    case 'shopee':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#EE4D2D] text-white inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <path
              d="M15 13.5V12C15 9.2 17.2 7 20 7C22.8 7 25 9.2 25 12V13.5"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path
              d="M9.5 13.5H30.5L29 31.2C28.9 32.5 27.8 33.5 26.5 33.5H13.5C12.2 33.5 11.1 32.5 11 31.2L9.5 13.5Z"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinejoin="round"
              fill="#EE4D2D"
            />
            <path
              d="M23.8 19.6C23.5 18.2 22 17.3 20 17.3C17.8 17.3 16.4 18.3 16.4 19.8C16.4 21.3 17.7 22 20.1 22.5C22.6 23 24.2 23.8 24.2 25.7C24.2 27.6 22.4 28.9 19.8 28.9C17.5 28.9 15.8 27.8 15.4 26.2"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );
    case 'magalu':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#0086FF] text-white inline-flex flex-col items-center justify-between overflow-hidden shrink-0 select-none shadow-xs pt-1.5"
        >
          <svg viewBox="0 0 40 28" className="w-8 h-6" fill="none">
            <text
              x="20"
              y="21"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="11.5"
              letterSpacing="-0.5"
            >
              magalu
            </text>
          </svg>
          <span className="w-full h-1.5 grid grid-cols-4">
            <span className="bg-[#FFCC00]" />
            <span className="bg-[#FF3B6B]" />
            <span className="bg-[#00D68F]" />
            <span className="bg-[#38BDF8]" />
          </span>
        </span>
      );
    case 'kabum':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#FF6500] text-white inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <rect x="4" y="6" width="32" height="28" rx="8" fill="#0060B1" />
            <path
              d="M12.5 12V28M12.5 20L21.5 12M16.5 18.2L22.5 28"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M27.5 12.5V22.5"
              stroke="#FF6500"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <circle cx="27.5" cy="27.2" r="2" fill="#FF6500" />
          </svg>
        </span>
      );
    case 'lomadee':
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#0F2745] text-white inline-flex items-center justify-center shrink-0 select-none shadow-xs"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
            <path
              d="M13 10V25.5C13 28 15 30 17.5 30H28"
              stroke="#38BDF8"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="26.5" cy="14.5" r="4.5" fill="#22C98B" />
          </svg>
        </span>
      );
    default:
      return (
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-xl bg-[#152B40] text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0 select-none uppercase"
        >
          {storeId.slice(0, 2)}
        </span>
      );
  }
}
