import React, { useEffect, useState } from 'react';
import { FrameId, VipTierId } from '../types/app';
import { Crown, Sparkles, ShieldCheck } from 'lucide-react';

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

  const hasVipTierFrame =
    !isOfficialSupport &&
    (vipTier === 'ultimate' || vipTier === 'svip' || vipTier === 'vip');

  const frameRingClass = (() => {
    if (!isOfficialSupport) {
      if (vipTier === 'ultimate') {
        return 'p-[3px] shadow-[0_0_14px_rgba(245,158,11,0.45)]';
      }
      if (vipTier === 'svip') {
        return 'p-[3px] shadow-[0_0_12px_rgba(244,63,94,0.35)]';
      }
      if (vipTier === 'vip') {
        return 'p-[2.5px] shadow-[0_0_8px_rgba(16,185,129,0.28)]';
      }
    }

    switch (frame) {
      case 'gold-crown':
        return 'p-[2.5px] bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-600 shadow-sm';
      case 'pink-rose':
        return 'p-[2.5px] bg-gradient-to-tr from-[#FF6B8B] via-pink-300 to-rose-500 shadow-sm';
      case 'royal-diamond':
        return 'p-[2.5px] bg-gradient-to-tr from-sky-400 via-cyan-200 to-indigo-500 shadow-sm';
      case 'emerald-glow':
        return 'p-[2.5px] bg-gradient-to-tr from-emerald-500 via-teal-300 to-green-500 shadow-sm';
      case 'flame-vip':
        return 'p-[2.5px] bg-gradient-to-tr from-orange-500 via-rose-400 to-red-600 shadow-sm';
      default:
        return 'p-[1.5px] bg-neutral-200 dark:bg-neutral-700';
    }
  })();

  const vipGradientClass =
    vipTier === 'ultimate'
      ? 'bg-[conic-gradient(from_0deg,#f59e0b,#fef08a,#d97706,#fbbf24,#f59e0b)]'
      : vipTier === 'svip'
      ? 'bg-[conic-gradient(from_0deg,#f97316,#fb7185,#e11d48,#f43f5e,#f97316)]'
      : 'bg-[conic-gradient(from_0deg,#10b981,#bef264,#14b8a6,#34d399,#10b981)]';

  const showGoldCrownAccent =
    !isOfficialSupport && (vipTier === 'ultimate' || (vipTier === 'none' && frame === 'gold-crown'));
  const showSvipSparkAccent = !isOfficialSupport && vipTier === 'svip';
  const showDiamondAccent =
    !isOfficialSupport && vipTier === 'none' && frame === 'royal-diamond';

  const initials = name.trim().slice(0, 2);

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${className}`}>
      {showGoldCrownAccent && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 text-amber-400 drop-shadow">
          <Crown className="w-3.5 h-3.5 fill-amber-400 stroke-amber-700" strokeWidth={1.8} />
        </span>
      )}
      {showSvipSparkAccent && (
        <span className="absolute -top-1.5 -left-1 z-10 text-rose-500 drop-shadow animate-vip-frame-pulse">
          <Sparkles className="w-3 h-3 fill-amber-300 text-rose-500" />
        </span>
      )}
      {showDiamondAccent && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 text-sky-400 drop-shadow">
          <Sparkles className="w-3.5 h-3.5 fill-sky-300" />
        </span>
      )}

      {hasVipTierFrame && animatedVipFrame && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[2px] rounded-full opacity-45 blur-[2px] animate-vip-frame-pulse ${
            vipTier === 'ultimate'
              ? 'bg-amber-400/50'
              : vipTier === 'svip'
              ? 'bg-rose-500/45'
              : 'bg-emerald-400/40'
          }`}
        />
      )}

      <div className={`relative rounded-full overflow-hidden ${frameRingClass}`}>
        {hasVipTierFrame && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full ${vipGradientClass} ${
              animatedVipFrame ? 'animate-vip-frame-spin' : ''
            }`}
          />
        )}
        <div
          className={`relative z-[1] rounded-full ${
            hasVipTierFrame ? 'p-[1.5px] bg-white dark:bg-[#1E1E1E]' : ''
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
