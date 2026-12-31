import React from 'react';

/* Custom Flat Clean Geometric SVG Icons & Illustrations for KalaFlow */

export function IconTrophyFlat({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path d="M22 24C22 17 30 13 40 13C50 13 58 17 58 24H22Z" fill="#FFD3B6" />
      <circle cx="40" cy="11" r="3.5" fill="#FF7B54" />
      <path d="M22 27H14C14 38 18 44 25 45" stroke="#FF7B54" strokeWidth="4" strokeLinecap="round" />
      <path d="M58 27H66C66 38 62 44 55 45" stroke="#FF7B54" strokeWidth="4" strokeLinecap="round" />
      <path d="M22 24H58L54 45C52.5 52 47 56 40 56C33 56 27.5 52 26 45L22 24Z" fill="#7ED321" />
      <path d="M36 33L47 39.5L36 46V33Z" fill="#FFFFFF" />
      <rect x="35" y="56" width="10" height="10" fill="#6BBF18" />
      <rect x="26" y="65" width="28" height="6" rx="3" fill="#7ED321" />
    </svg>
  );
}

export function IconBubbleRingFlat({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 84 84" fill="none" className={className} aria-hidden="true">
      <circle cx="42" cy="14" r="7" fill="#7ED321" />
      <circle cx="58" cy="18" r="5" fill="#A5E34B" />
      <circle cx="68" cy="31" r="8" fill="#FFC125" />
      <circle cx="69" cy="48" r="5.5" fill="#FF7B54" />
      <circle cx="59" cy="63" r="7.5" fill="#FFC125" />
      <circle cx="42" cy="69" r="6" fill="#FFD966" />
      <circle cx="25" cy="63" r="7" fill="#7ED321" />
      <circle cx="15" cy="48" r="6" fill="#A5E34B" />
      <circle cx="16" cy="31" r="7.5" fill="#7ED321" />
      <circle cx="27" cy="18" r="4.5" fill="#25B4E8" />
      <circle cx="42" cy="42" r="14" fill="#7ED321" />
      <path d="M38 35.5L49 42L38 48.5V35.5Z" fill="#FFFFFF" />
    </svg>
  );
}

export function IconNavGem({ color = '#7ED321', shape = 'home' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill={color} />

      {/* Dashboard -> Home icon */}
      {shape === 'home' && (
        <path
          d="M12 5.5L5.5 10.8V18C5.5 18.6 6 19 6.6 19H10.2V14.5H13.8V19H17.4C18 19 18.5 18.6 18.5 18V10.8L12 5.5Z"
          fill="#FFFFFF"
        />
      )}

      {/* Kalender -> Calendar icon */}
      {shape === 'cal' && (
        <>
          <rect x="5.5" y="7" width="13" height="11.5" rx="2" fill="#FFFFFF" />
          <rect x="8" y="4.5" width="2" height="3.5" rx="1" fill="#FFFFFF" />
          <rect x="14" y="4.5" width="2" height="3.5" rx="1" fill="#FFFFFF" />
          <rect x="5.5" y="9.8" width="13" height="1.4" fill={color} />
          <rect x="8" y="12.5" width="2.4" height="2.4" rx="0.6" fill={color} />
          <rect x="11.8" y="12.5" width="2.4" height="2.4" rx="0.6" fill={color} />
          <rect x="15.2" y="12.5" width="1.8" height="2.4" rx="0.6" fill={color} />
        </>
      )}

      {/* Tambah Konten -> Plus icon */}
      {shape === 'plus' && (
        <>
          <rect x="10.7" y="5.5" width="2.6" height="13" rx="1.2" fill="#FFFFFF" />
          <rect x="5.5" y="10.7" width="13" height="2.6" rx="1.2" fill="#FFFFFF" />
        </>
      )}

      {/* Media & Template -> Video / Film Reel icon */}
      {shape === 'media' && (
        <>
          <rect x="5" y="6.5" width="14" height="11" rx="2" fill="#FFFFFF" />
          <rect x="6.5" y="8" width="1.8" height="1.8" rx="0.4" fill={color} />
          <rect x="6.5" y="11.1" width="1.8" height="1.8" rx="0.4" fill={color} />
          <rect x="6.5" y="14.2" width="1.8" height="1.8" rx="0.4" fill={color} />
          <rect x="15.7" y="8" width="1.8" height="1.8" rx="0.4" fill={color} />
          <rect x="15.7" y="11.1" width="1.8" height="1.8" rx="0.4" fill={color} />
          <rect x="15.7" y="14.2" width="1.8" height="1.8" rx="0.4" fill={color} />
          <path d="M10.4 9.6L14.2 12L10.4 14.4V9.6Z" fill={color} />
        </>
      )}

      {/* Aktivitas Log -> Pulse Activity icon */}
      {shape === 'pulse' && (
        <path
          d="M4.5 12.5H7.8L9.8 7.5L13 16.5L15.2 12.5H19.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Panduan -> Open Book icon */}
      {shape === 'book' && (
        <>
          <path d="M5.5 7.5C5.5 6.8 6.2 6.3 7 6.5L11.5 7.7V17.5L6.8 16.3C6 16.1 5.5 15.4 5.5 14.6V7.5Z" fill="#FFFFFF" />
          <path d="M18.5 7.5C18.5 6.8 17.8 6.3 17 6.5L12.5 7.7V17.5L17.2 16.3C18 16.1 18.5 15.4 18.5 14.6V7.5Z" fill="#FFFFFF" />
        </>
      )}

      {/* Pengaturan -> Real Gear / Cogwheel icon */}
      {shape === 'gear' && (
        <>
          <path
            d="M10.8 4.8H13.2L13.7 6.7C14.2 6.9 14.7 7.1 15.1 7.4L16.9 6.5L18.5 8.1L17.6 9.9C17.9 10.3 18.1 10.8 18.3 11.3L20.2 11.8V14.2L18.3 14.7C18.1 15.2 17.9 15.7 17.6 16.1L18.5 17.9L16.9 19.5L15.1 18.6C14.7 18.9 14.2 19.1 13.7 19.3L13.2 21.2H10.8L10.3 19.3C9.8 19.1 9.3 18.9 8.9 18.6L7.1 19.5L5.5 17.9L6.4 16.1C6.1 15.7 5.9 15.2 5.7 14.7L3.8 14.2V11.8L5.7 11.3C5.9 10.8 6.1 10.3 6.4 9.9L5.5 8.1L7.1 6.5L8.9 7.4C9.3 7.1 9.8 6.9 10.3 6.7L10.8 4.8Z"
            fill="#FFFFFF"
            transform="scale(0.84) translate(2.3, 1.9)"
          />
          <circle cx="12" cy="12" r="2.5" fill={color} />
        </>
      )}
    </svg>
  );
}

export function BrandFourGems() {
  return (
    <div className="inline-flex items-center gap-1" aria-hidden="true">
      <span className="w-3.5 h-3.5 rounded-[4px] bg-[#FF7B54] inline-grid place-items-center">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
          <path d="M4 3L9 6L4 9V3Z" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="w-3.5 h-3.5 rounded-[4px] bg-[#FFC125] inline-grid place-items-center">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
          <circle cx="6" cy="6" r="3.5" stroke="#1F2328" strokeWidth="1.5" />
          <path d="M6 4V6L7.5 7" stroke="#1F2328" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </span>
      <span className="w-3.5 h-3.5 rounded-[4px] bg-[#7ED321] inline-grid place-items-center">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
          <path d="M2.8 6.2L5 8.4L9.2 3.8" stroke="#1F2328" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="w-3.5 h-3.5 rounded-[4px] bg-[#25B4E8] inline-grid place-items-center">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
          <path d="M6 2L7.2 4.8L10 6L7.2 7.2L6 10L4.8 7.2L2 6L4.8 4.8L6 2Z" fill="#FFFFFF" />
        </svg>
      </span>
    </div>
  );
}
