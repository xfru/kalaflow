import React, { useEffect, useRef, useState } from 'react';
import { haptic } from '../lib/mobile.js';

const CREATOR_TIPS = [
  'Hook 3 detik pertama paling nentuin FYP! Cek sampul & frame awal dulu ya.',
  'Konsisten posting jam 12:00 & 19:00 bantu algoritma kenali jadwal audiensmu.',
  'Mau repost video YT ke IG/TikTok? Klik tombol Post Lagi di kartu video!',
  'Jangan lupa pakai Bank Template Caption biar nggak capek ngetik hashtag.',
  'Kamu bisa geser banyak jadwal sekaligus (+1/-1 hari) pakai checkbox bulk!',
];

export function KalaFlowWordmark({ className = '' }) {
  return (
    <div className={`inline-flex flex-col leading-none select-none ${className}`}>
      <div className="inline-flex items-baseline tracking-[-0.04em] font-bold text-[20px]">
        <span className="text-ink">Kala</span>
        <span className="text-[#69BD14]">Flow</span>
        <span className="inline-block w-1.5 h-1.5 rounded-[2px] bg-[#FF7B54] ml-0.5 mb-0.5" />
      </div>
      <a
        href="https://inkscod.com"
        target="_blank"
        rel="noreferrer"
        className="text-[10.5px] font-medium text-slate hover:text-link mt-1 transition-colors"
      >
        from inkscod.com
      </a>
    </div>
  );
}

export function KaloInteractiveCard({
  botEnabled,
  isDryRun,
  scheduledCount,
  failedCount,
  onQuickAction,
}) {
  const svgRef = useRef(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [excited, setExcited] = useState(false);
  const [tipIdx, setTipIdx] = useState(-1);

  // Subtle eye-tracking following mouse cursor
  useEffect(() => {
    const onMove = (e) => {
      const el = svgRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(3.2, Math.hypot(dx, dy) / 70);
      setEyeOffset({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const mood = !botEnabled
    ? 'sleepy'
    : excited
      ? 'excited'
      : failedCount > 0
        ? 'alert'
        : 'happy';

  const defaultMessage = !botEnabled
    ? 'Bot lagi Paused nih... klik buat aktifin atau cek jadwal.'
    : failedCount > 0
      ? `Ups, ada ${failedCount} post gagal/partial. Yuk cek log-nya!`
      : scheduledCount > 0
        ? `Aman! ${scheduledCount} video siap meluncur otomatis.`
        : 'Antrian kosong nih. Yuk tambah jadwal video baru!';

  const bubbleText = tipIdx >= 0 ? CREATOR_TIPS[tipIdx] : defaultMessage;

  const handlePet = () => {
    haptic([10, 25, 10]);
    setExcited(true);
    setTipIdx((prev) => (prev + 1) % CREATOR_TIPS.length);
    clearTimeout(window.__kaloExcited);
    window.__kaloExcited = setTimeout(() => setExcited(false), 1400);
  };

  return (
    <div className="mascot-card">
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={handlePet}
          title="Klik Kalo untuk interaksi & tips FYP!"
          className={`kalo-avatar-btn ${excited ? 'kalo-bounce' : ''}`}
        >
          <svg
            ref={svgRef}
            viewBox="0 0 120 120"
            fill="none"
            className="w-[52px] h-[52px] block"
            aria-label="Kalo Interactive Mascot"
          >
            {/* Background flat tint matching mood */}
            <rect
              width="120"
              height="120"
              rx="10"
              fill={
                mood === 'alert'
                  ? '#FFECE6'
                  : mood === 'sleepy'
                    ? '#EEF4FA'
                    : mood === 'excited'
                      ? '#FFF5D6'
                      : '#EBF6DF'
              }
            />

            {/* Floating sky-blue play spark */}
            <g className={excited ? 'kalo-spark-pop' : ''}>
              <rect x="92" y="12" width="18" height="18" rx="5" fill="#25B4E8" />
              <path d="M98.5 17L105 21L98.5 25V17Z" fill="#FFFFFF" />
            </g>

            {/* Hoodie shoulders */}
            <path d="M26 96C28 84 42 79 60 79C78 79 92 84 94 96L96 120H24L26 96Z" fill="#7ED321" />
            <path d="M46 84H74L60 99L46 84Z" fill="#FFFFFF" />

            {/* Waving paw when happy/excited */}
            <g className={excited ? 'kalo-wave' : ''}>
              <path
                d="M92 94L104 82C107 79 112 81 112 85C112 88 110 90 108 92L96 104L92 94Z"
                fill="#FF7B54"
              />
            </g>

            {/* Ears (wiggle on click) */}
            <g className={excited ? 'kalo-ears' : ''}>
              <path d="M26 22L48 34L32 54L26 22Z" fill="#FF7B54" />
              <path d="M94 22L72 34L88 54L94 22Z" fill="#FF7B54" />
              <path d="M31 30L43 37L34 48L31 30Z" fill="#FFC125" />
              <path d="M89 30L77 37L86 48L89 30Z" fill="#FFC125" />
            </g>

            {/* Flat Geometric Fox Head */}
            <path
              d="M26 52C26 37 40 31 60 31C80 31 94 37 94 52L89 72C85 83 72 89 60 90C48 89 35 83 31 72L26 52Z"
              fill="#FF7B54"
            />
            {/* Flat Sunny Cheeks */}
            <path d="M28 64C32 80 46 89 60 90V70C46 70 36 67 28 64Z" fill="#FFC125" />
            <path d="M92 64C88 80 74 89 60 90V70C74 70 84 67 92 64Z" fill="#FFD24C" />

            {/* Eyes — interactive tracking or mood expression */}
            {mood === 'sleepy' ? (
              <>
                <path d="M37 56C40 60 47 60 50 56" stroke="#1F2328" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M70 56C73 60 80 60 83 56" stroke="#1F2328" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : excited ? (
              <>
                <path d="M37 58C40 52 47 52 50 58" stroke="#1F2328" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M70 58C73 52 80 52 83 58" stroke="#1F2328" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <rect x="36" y="47" width="16" height="16" rx="8" fill="#FFFFFF" />
                <rect x="68" y="47" width="16" height="16" rx="8" fill="#FFFFFF" />
                <circle
                  cx={44 + eyeOffset.x}
                  cy={55 + eyeOffset.y}
                  r="4.8"
                  fill="#1F2328"
                />
                <circle
                  cx={76 + eyeOffset.x}
                  cy={55 + eyeOffset.y}
                  r="4.8"
                  fill="#1F2328"
                />
                <circle
                  cx={45.8 + eyeOffset.x}
                  cy={53.2 + eyeOffset.y}
                  r="1.6"
                  fill="#FFFFFF"
                />
                <circle
                  cx={77.8 + eyeOffset.x}
                  cy={53.2 + eyeOffset.y}
                  r="1.6"
                  fill="#FFFFFF"
                />
                {mood === 'alert' && (
                  <>
                    <path d="M36 45L50 48" stroke="#1F2328" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M84 45L70 48" stroke="#1F2328" strokeWidth="2.5" strokeLinecap="round" />
                  </>
                )}
              </>
            )}

            {/* Play-Triangle Nose & Smile */}
            <path d="M55 68H65L60 74L55 68Z" fill="#1F2328" />
            {mood === 'alert' ? (
              <path d="M54 80C57 77 63 77 66 80" stroke="#1F2328" strokeWidth="2.5" strokeLinecap="round" />
            ) : (
              <path d="M53 77C56 82 64 82 67 77" stroke="#1F2328" strokeWidth="2.5" strokeLinecap="round" />
            )}
          </svg>
        </button>

        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[12px] font-bold text-ink">Kalo</span>
            <button
              type="button"
              onClick={handlePet}
              className="text-[10.5px] font-semibold text-link bg-transparent border-none p-0 cursor-pointer"
            >
              {tipIdx >= 0 ? 'Tips lain' : 'Sapa Kalo'}
            </button>
          </div>
          <div className="mascot-bubble">{bubbleText}</div>
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-[var(--divider)] flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate">
          <span className={`status-dot ${botEnabled ? 'dot-green' : 'dot-amber'}`} />
          <span>{botEnabled ? 'Bot Aktif' : 'Paused'}</span>
        </span>
        <div className="flex items-center gap-1.5">
          {failedCount > 0 && onQuickAction && (
            <button
              type="button"
              onClick={() => onQuickAction('activity')}
              className="pill pill-red border-none cursor-pointer"
            >
              Cek Log
            </button>
          )}
          <span className={`pill ${isDryRun ? 'pill-amber' : 'pill-green'}`}>
            {isDryRun ? 'DRY-RUN' : 'LIVE'}
          </span>
        </div>
      </div>
    </div>
  );
}
