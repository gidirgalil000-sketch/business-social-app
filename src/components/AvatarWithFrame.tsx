import React, { useEffect, useState } from 'react';
import { FrameId, VipTierId } from '../types/app';
import { Crown, Flame, Gem, ShieldCheck, Sparkles } from 'lucide-react';

interface AvatarWithFrameProps {
  src: string;
  name: string;
  frame?: FrameId;
  vipTier?: VipTierId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  showOfflineDot?: boolean;
  isOfficialSupport?: boolean;
  animatedVipFrame?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-9 h-9 text-xs',
  sm: 'w-11 h-11 text-sm',
  md: 'w-14 h-14 text-base',
  lg: 'w-20 h-20 text-xl',
  xl: 'w-24 h-24 text-2xl',
};

const BG_PALETTES = [
  'from-rose-400 to-pink-500',
  'from-amber-400 to-orange-500',
  'from-sky-400 to-indigo-500',
  'from-emerald-400 to-teal-500',
  'from-violet-400 to-purple-500',
];

function getPaletteForName(name: string) {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return BG_PALETTES[sum % BG_PALETTES.length];
}

const TwinkleStarSvg: React.FC<{ className?: string }> = ({ className = 'w-2.5 h-2.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 1.5l2.35 7.15L21.5 11l-7.15 2.35L12 20.5l-2.35-7.15L2.5 11l7.15-2.35L12 1.5z" />
  </svg>
);

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = ({
  src,
  name,
  frame = 'none',
  vipTier = 'none',
  size = 'md',
  online = false,
  showOfflineDot = false,
  isOfficialSupport = false,
  animatedVipFrame = true,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [src]);
  const isImageUrl = src.startsWith('/') || src.startsWith('http') || src.startsWith('data:');

  const storeFrame = !isOfficialSupport && frame && frame !== 'none' ? frame : null;
  const hasVipTierFrame =
    !isOfficialSupport &&
    !storeFrame &&
    (vipTier === 'ultimate' || vipTier === 'svip' || vipTier === 'vip');

  const isCompact = size === 'xs' || size === 'sm';
  const isLarge = size === 'lg' || size === 'xl';

  const isAnimatedConicStoreFrame =
    storeFrame === 'flame-vip' ||
    storeFrame === 'gold-crown' ||
    storeFrame === 'royal-galaxy' ||
    storeFrame === 'royal-diamond';

  const useConicOverlay = isAnimatedConicStoreFrame || hasVipTierFrame;

  const ringPadding = useConicOverlay
    ? isCompact
      ? 'p-[2.5px]'
      : isLarge
      ? 'p-[3.5px]'
      : 'p-[3px]'
    : storeFrame
    ? isCompact
      ? 'p-[2px]'
      : 'p-[2.5px]'
    : 'p-[1.5px]';

  const frameRingClass = (() => {
    if (storeFrame) {
      switch (storeFrame) {
        case 'pink-rose':
          return `${ringPadding} bg-gradient-to-tr from-[#FF6B8B] via-pink-300 to-rose-500 shadow-[0_0_8px_rgba(255,107,139,0.28)]`;
        case 'emerald-glow':
          return `${ringPadding} bg-gradient-to-tr from-emerald-500 via-teal-200 to-green-500 shadow-[0_0_8px_rgba(16,185,129,0.28)]`;
        case 'flame-vip':
          return `${ringPadding} shadow-[0_0_13px_rgba(249,115,22,0.5)]`;
        case 'gold-crown':
          return `${ringPadding} shadow-[0_0_14px_rgba(245,158,11,0.48)]`;
        case 'royal-galaxy':
          return `${ringPadding} shadow-[0_0_15px_rgba(168,85,247,0.52)]`;
        case 'royal-diamond':
          return `${ringPadding} shadow-[0_0_16px_rgba(56,189,248,0.55)]`;
        default:
          return 'p-[1.5px] bg-neutral-200 dark:bg-neutral-700';
      }
    }

    if (hasVipTierFrame) {
      if (vipTier === 'ultimate') {
        return `${ringPadding} shadow-[0_0_14px_rgba(245,158,11,0.45)]`;
      }
      if (vipTier === 'svip') {
        return `${ringPadding} shadow-[0_0_12px_rgba(244,63,94,0.35)]`;
      }
      return `${ringPadding} shadow-[0_0_8px_rgba(16,185,129,0.28)]`;
    }

    return 'p-[1.5px] bg-neutral-200 dark:bg-neutral-700';
  })();

  const conicOverlayClass = (() => {
    if (storeFrame === 'flame-vip') {
      return 'bg-[conic-gradient(from_0deg,#dc2626,#f97316,#facc15,#fb7185,#ea580c,#dc2626)] animate-frame-flame-spin';
    }
    if (storeFrame === 'gold-crown') {
      return 'bg-[conic-gradient(from_0deg,#b45309,#fef08a,#f59e0b,#fde047,#d97706,#b45309)] animate-frame-gold-spin';
    }
    if (storeFrame === 'royal-galaxy') {
      return 'bg-[conic-gradient(from_0deg,#6d28d9,#ec4899,#22d3ee,#a855f7,#4338ca,#6d28d9)] animate-frame-galaxy-spin';
    }
    if (storeFrame === 'royal-diamond') {
      return 'bg-[conic-gradient(from_0deg,#0284c7,#e0f2fe,#38bdf8,#6366f1,#bae6fd,#0284c7)] animate-frame-diamond-spin';
    }
    if (hasVipTierFrame) {
      const grad =
        vipTier === 'ultimate'
          ? 'bg-[conic-gradient(from_0deg,#f59e0b,#fef08a,#d97706,#fbbf24,#f59e0b)]'
          : vipTier === 'svip'
          ? 'bg-[conic-gradient(from_0deg,#f97316,#fb7185,#e11d48,#f43f5e,#f97316)]'
          : 'bg-[conic-gradient(from_0deg,#10b981,#bef264,#14b8a6,#34d399,#10b981)]';
      return `${grad} ${animatedVipFrame ? 'animate-vip-frame-spin' : ''}`;
    }
    return '';
  })();

  const outerAuraClass = (() => {
    if (storeFrame === 'pink-rose') {
      return 'bg-rose-400/35 blur-[2px] animate-frame-gentle-shimmer';
    }
    if (storeFrame === 'emerald-glow') {
      return 'bg-emerald-400/35 blur-[2px] animate-frame-gentle-shimmer';
    }
    if (storeFrame === 'flame-vip') {
      return 'bg-gradient-to-tr from-red-600/60 via-orange-500/55 to-amber-400/60 blur-[3px] animate-frame-flame-aura';
    }
    if (storeFrame === 'gold-crown') {
      return 'bg-amber-400/50 blur-[3px] animate-vip-frame-pulse';
    }
    if (storeFrame === 'royal-galaxy') {
      return 'bg-gradient-to-tr from-violet-600/55 via-fuchsia-500/50 to-cyan-400/55 blur-[3px] animate-vip-frame-pulse';
    }
    if (storeFrame === 'royal-diamond') {
      return 'bg-gradient-to-tr from-sky-400/60 via-cyan-200/55 to-indigo-500/60 blur-[3px] animate-vip-frame-pulse';
    }
    if (hasVipTierFrame && animatedVipFrame) {
      return `${
        vipTier === 'ultimate'
          ? 'bg-amber-400/50'
          : vipTier === 'svip'
          ? 'bg-rose-500/45'
          : 'bg-emerald-400/40'
      } blur-[2px] animate-vip-frame-pulse`;
    }
    return null;
  })();

  const crestIconSize = isCompact ? 'w-3 h-3' : isLarge ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const miniStarSize = isCompact ? 'w-2 h-2' : isLarge ? 'w-3 h-3' : 'w-2.5 h-2.5';

  const showGoldCrownAccent =
    !isOfficialSupport &&
    (storeFrame === 'gold-crown' || (!storeFrame && vipTier === 'ultimate'));
  const showFlameAccent = !isOfficialSupport && storeFrame === 'flame-vip';
  const showGalaxyAccent = !isOfficialSupport && storeFrame === 'royal-galaxy';
  const showDiamondAccent = !isOfficialSupport && storeFrame === 'royal-diamond';
  const showSvipSparkAccent =
    !isOfficialSupport && !storeFrame && vipTier === 'svip';

  const initials = name.trim().slice(0, 2);

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${className}`}>
      {showGoldCrownAccent && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 text-amber-400 drop-shadow animate-frame-crest-float"
          >
            <Crown
              className={`${crestIconSize} fill-amber-300 stroke-amber-700`}
              strokeWidth={1.8}
            />
          </span>
          {storeFrame === 'gold-crown' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 -right-0.5 z-10 text-yellow-200 drop-shadow animate-frame-star-twinkle"
            >
              <TwinkleStarSvg className={miniStarSize} />
            </span>
          )}
        </>
      )}

      {showFlameAccent && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-10 text-orange-400 drop-shadow animate-frame-crest-float"
        >
          <Flame
            className={`${crestIconSize} fill-amber-400 text-red-500`}
            strokeWidth={1.8}
          />
        </span>
      )}

      {showGalaxyAccent && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -left-0.5 z-10 text-cyan-300 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 right-0.5 z-10 text-fuchsia-300 drop-shadow animate-frame-star-twinkle-delay"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 -left-1 z-10 text-violet-300 drop-shadow animate-frame-star-twinkle"
            >
              <TwinkleStarSvg className="w-2 h-2" />
            </span>
          )}
        </>
      )}

      {showDiamondAccent && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 text-sky-400 drop-shadow animate-frame-crest-float"
          >
            <Gem
              className={`${crestIconSize} fill-cyan-200 text-sky-500`}
              strokeWidth={1.8}
            />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-0.5 -right-1 z-10 text-cyan-200 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 -left-1 z-10 text-sky-300 drop-shadow animate-frame-star-twinkle-delay"
            >
              <TwinkleStarSvg className="w-2 h-2" />
            </span>
          )}
        </>
      )}

      {showSvipSparkAccent && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -left-1 z-10 text-rose-500 drop-shadow animate-vip-frame-pulse"
        >
          <Sparkles className="w-3 h-3 fill-amber-300 text-rose-500" />
        </span>
      )}

      {outerAuraClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[2px] rounded-full ${outerAuraClass}`}
        />
      )}

      <div className={`relative rounded-full overflow-hidden ${frameRingClass}`}>
        {useConicOverlay && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full ${conicOverlayClass}`}
          />
        )}
        <div
          className={`relative z-[1] rounded-full ${
            useConicOverlay ? 'p-[1.5px] bg-white dark:bg-[#1E1E1E]' : ''
          }`}
        >
          <div
            className={`${SIZE_MAP[size]} rounded-full overflow-hidden bg-white dark:bg-[#1E1E1E] flex items-center justify-center`}
          >
            {isOfficialSupport ? (
              <div className="w-full h-full bg-gradient-to-br from-[#FF6B8B] to-rose-500 flex items-center justify-center text-white">
                <ShieldCheck className="w-1/2 h-1/2" strokeWidth={2.2} />
              </div>
            ) : isImageUrl && !imgError ? (
              <img
                src={src}
                alt={name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className={`w-full h-full bg-gradient-to-br ${getPaletteForName(
                  name
                )} flex items-center justify-center text-white font-bold select-none`}
              >
                {initials}
              </div>
            )}
          </div>
        </div>
      </div>

      {online === true ? (
        <span
          className="absolute bottom-0.5 right-0.5 z-10 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#1E1E1E]"
          title="متصل الآن"
        />
      ) : showOfflineDot ? (
        <span
          className="absolute bottom-0.5 right-0.5 z-10 w-3 h-3 rounded-full bg-neutral-400 border-2 border-white dark:border-[#1E1E1E]"
          title="غير متصل"
        />
      ) : null}
    </div>
  );
};
