import React, { useEffect, useId, useState } from 'react';
import { FrameId, VipTierId } from '../types/app';
import { Flame, Gem, Crown, ShieldCheck } from 'lucide-react';
import { isExclusiveVipWingFrame, resolveEffectiveDisplayFrame } from '../utils/vipPriority';

interface AvatarWithFrameProps {
  src: string;
  name: string;
  frame?: FrameId;
  vipTier?: VipTierId;
  hasCustomStoreFrame?: boolean;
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

const VipSilverGoldWing: React.FC<{
  side: 'left' | 'right';
  uid: string;
  className?: string;
}> = ({ side, uid, className = '' }) => {
  const gradId = `vipWing-${side}-${uid}`;
  const tipId = `vipWingTip-${side}-${uid}`;
  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      aria-hidden="true"
      className={className}
      style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <defs>
        <linearGradient id={gradId} x1="60" y1="30" x2="4" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="40%" stopColor="#FDE68A" />
          <stop offset="78%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={tipId} x1="56" y1="34" x2="10" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#FEF3C7" />
        </linearGradient>
      </defs>
      {/* Primary silver-gold wing */}
      <path
        d="M61 32C49 28 38 20 26 9C17 2 8 3 4 9C10 11 16 14 23 19C14 15 8 15 4 19C11 21 18 24 26 28C17 26 11 26 7 30C15 31 23 33 31 35C23 35 17 36 14 40C24 40 36 40 59 38L61 32Z"
        fill={`url(#${gradId})`}
        stroke="#FDE68A"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Inner champagne filigree feather */}
      <path
        d="M58 34C47 32 37 26 27 19C35 28 45 34 57 36L58 34Z"
        fill={`url(#${tipId})`}
        opacity="0.92"
      />
    </svg>
  );
};

const SvipDoubleGoldWing: React.FC<{
  side: 'left' | 'right';
  uid: string;
  className?: string;
}> = ({ side, uid, className = '' }) => {
  const outerId = `svipWingOuter-${side}-${uid}`;
  const innerId = `svipWingInner-${side}-${uid}`;
  return (
    <svg
      viewBox="0 0 72 64"
      fill="none"
      aria-hidden="true"
      className={className}
      style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <defs>
        <linearGradient id={outerId} x1="68" y1="38" x2="4" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#92400E" />
          <stop offset="35%" stopColor="#F59E0B" />
          <stop offset="72%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#FFFBEB" />
        </linearGradient>
        <linearGradient id={innerId} x1="64" y1="42" x2="18" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="50%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
      </defs>
      {/* Upper majestic golden wing */}
      <path
        d="M68 34C54 27 41 17 27 5C17 -1 8 1 3 8C11 9 19 13 28 20C16 14 8 14 4 19C13 21 22 25 32 30C21 27 12 27 8 32C18 33 28 36 39 38C28 38 20 40 16 45C28 45 43 44 66 40L68 34Z"
        fill={`url(#${outerId})`}
        stroke="#FEF9C3"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Lower layered golden wing tier */}
      <path
        d="M65 39C53 38 41 34 29 27C23 24 17 24 14 28C22 30 30 34 38 38C29 37 22 38 19 42C28 43 37 44 46 44C37 46 31 48 28 52C40 51 52 48 64 43L65 39Z"
        fill={`url(#${innerId})`}
        stroke="#FDE68A"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const SvipGoldCrownSvg: React.FC<{ uid: string; className?: string }> = ({
  uid,
  className = '',
}) => {
  const crownGrad = `svipCrown-${uid}`;
  return (
    <svg viewBox="0 0 40 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={crownGrad} x1="4" y1="22" x2="36" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="42%" stopColor="#FBBF24" />
          <stop offset="72%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path
        d="M6 19L4 8L12.5 13L20 3.5L27.5 13L36 8L34 19H6Z"
        fill={`url(#${crownGrad})`}
        stroke="#FFFBEB"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="6" y="19" width="28" height="3" rx="1.5" fill="#D97706" stroke="#FEF08A" strokeWidth="0.9" />
      <circle cx="20" cy="3.5" r="2" fill="#FEF08A" stroke="#B45309" strokeWidth="0.8" />
      <circle cx="4" cy="7.5" r="1.5" fill="#FEF08A" />
      <circle cx="36" cy="7.5" r="1.5" fill="#FEF08A" />
      <circle cx="20" cy="14" r="1.8" fill="#F43F5E" stroke="#FFFBEB" strokeWidth="0.7" />
    </svg>
  );
};

const UltimatePhoenixWing: React.FC<{
  side: 'left' | 'right';
  uid: string;
  className?: string;
}> = ({ side, uid, className = '' }) => {
  const plumeId = `phxPlume-${side}-${uid}`;
  const veinId = `phxVein-${side}-${uid}`;
  const neonEdgeId = `phxEdge-${side}-${uid}`;
  return (
    <svg
      viewBox="0 0 84 72"
      fill="none"
      aria-hidden="true"
      className={className}
      style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <defs>
        <linearGradient id={plumeId} x1="78" y1="44" x2="4" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="28%" stopColor="#FDE047" />
          <stop offset="62%" stopColor="#E879F9" />
          <stop offset="100%" stopColor="#7E22CE" />
        </linearGradient>
        <linearGradient id={veinId} x1="74" y1="46" x2="14" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D946EF" />
        </linearGradient>
        <linearGradient id={neonEdgeId} x1="6" y1="8" x2="78" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0ABFC" />
          <stop offset="50%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Grand sweeping phoenix main plumage */}
      <path
        d="M80 40C65 30 48 16 32 3C21 -2 10 0 3 7C13 9 23 14 34 22C19 14 9 13 2 19C14 21 26 26 39 33C24 28 13 27 7 33C19 35 32 39 45 43C31 41 21 43 16 49C30 50 48 49 77 45L80 40Z"
        fill={`url(#${plumeId})`}
        stroke={`url(#${neonEdgeId})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Lower tail phoenix flare */}
      <path
        d="M75 46C61 46 47 41 33 34C26 31 19 32 16 37C25 39 35 43 44 47C34 47 26 49 22 54C33 55 44 55 54 53C44 56 37 59 34 64C48 62 62 56 74 49L75 46Z"
        fill={`url(#${veinId})`}
        stroke="#FEF08A"
        strokeWidth="1"
        strokeLinejoin="round"
        opacity="0.96"
      />
    </svg>
  );
};

const UltimateImperialDiamondCrown: React.FC<{ uid: string; className?: string }> = ({
  uid,
  className = '',
}) => {
  const goldGrad = `impGold-${uid}`;
  const gemGrad = `impGem-${uid}`;
  return (
    <svg viewBox="0 0 48 28" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={goldGrad} x1="4" y1="24" x2="44" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="35%" stopColor="#FBBF24" />
          <stop offset="68%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={gemGrad} x1="20" y1="10" x2="28" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      {/* Imperial outer spikes + purple crest backing */}
      <path
        d="M11 22L8 10L16 14L24 3L32 14L40 10L37 22H11Z"
        fill={`url(#${goldGrad})`}
        stroke="#FEF9C3"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Side royal arches */}
      <path
        d="M7 22L3 13L11 16L13 22H7ZM41 22L45 13L37 16L35 22H41Z"
        fill="#F59E0B"
        stroke="#FEF08A"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Crown base band */}
      <rect x="8" y="21.5" width="32" height="3.5" rx="1.75" fill="#B45309" stroke="#FEF08A" strokeWidth="1" />
      {/* Center faceted diamond */}
      <path
        d="M24 11.5L28 15.5L24 19.5L20 15.5L24 11.5Z"
        fill={`url(#${gemGrad})`}
        stroke="#FFFFFF"
        strokeWidth="1"
      />
      {/* Side amethyst & diamond inlays */}
      <path d="M14.5 16.5L16.5 18.5L14.5 20.5L12.5 18.5L14.5 16.5Z" fill="#E879F9" stroke="#FFF" strokeWidth="0.6" />
      <path d="M33.5 16.5L35.5 18.5L33.5 20.5L31.5 18.5L33.5 16.5Z" fill="#E879F9" stroke="#FFF" strokeWidth="0.6" />
      {/* Crown tip diamonds */}
      <circle cx="24" cy="3" r="2.2" fill="#E0F2FE" stroke="#FFFFFF" strokeWidth="0.9" />
      <circle cx="8" cy="9.5" r="1.5" fill="#FDE047" />
      <circle cx="40" cy="9.5" r="1.5" fill="#FDE047" />
    </svg>
  );
};

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = ({
  src,
  name,
  frame = 'none',
  vipTier = 'none',
  hasCustomStoreFrame = false,
  size = 'md',
  online = false,
  showOfflineDot = false,
  isOfficialSupport = false,
  animatedVipFrame = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [src]);
  const isImageUrl = src.startsWith('/') || src.startsWith('http') || src.startsWith('data:');

  const effectiveFrame = resolveEffectiveDisplayFrame({
    frame,
    vipTier,
    hasCustomStoreFrame,
    isOfficialSupport,
  });

  const activeWingFrame: 'none' | 'vip-wings' | 'svip-wings' | 'ultimate-wings' =
    !isOfficialSupport && isExclusiveVipWingFrame(effectiveFrame)
      ? (effectiveFrame as 'vip-wings' | 'svip-wings' | 'ultimate-wings')
      : 'none';

  const storeFrame =
    !isOfficialSupport &&
    activeWingFrame === 'none' &&
    effectiveFrame &&
    effectiveFrame !== 'none'
      ? effectiveFrame
      : null;

  const isCompact = size === 'xs' || size === 'sm';
  const isLarge = size === 'lg' || size === 'xl';

  const isAnimatedConicStoreFrame =
    storeFrame === 'flame-vip' ||
    storeFrame === 'gold-crown' ||
    storeFrame === 'royal-galaxy' ||
    storeFrame === 'royal-diamond';

  const hasExclusiveWings = activeWingFrame !== 'none';
  const useConicOverlay = isAnimatedConicStoreFrame || hasExclusiveWings;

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
    if (activeWingFrame === 'ultimate-wings') {
      return `${ringPadding} shadow-[0_0_16px_rgba(232,121,249,0.58)]`;
    }
    if (activeWingFrame === 'svip-wings') {
      return `${ringPadding} shadow-[0_0_14px_rgba(245,158,11,0.55)]`;
    }
    if (activeWingFrame === 'vip-wings') {
      return `${ringPadding} shadow-[0_0_10px_rgba(251,191,36,0.42)]`;
    }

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

    return 'p-[1.5px] bg-neutral-200 dark:bg-neutral-700';
  })();

  const conicOverlayClass = (() => {
    if (activeWingFrame === 'ultimate-wings') {
      return `bg-[conic-gradient(from_0deg,#fde047,#f59e0b,#e879f9,#9333ea,#fef08a,#c026d3,#fde047)] ${
        animatedVipFrame ? 'animate-frame-gold-spin' : ''
      }`;
    }
    if (activeWingFrame === 'svip-wings') {
      return `bg-[conic-gradient(from_0deg,#92400e,#fef08a,#f59e0b,#fffbeb,#d97706,#92400e)] ${
        animatedVipFrame ? 'animate-frame-gold-spin' : ''
      }`;
    }
    if (activeWingFrame === 'vip-wings') {
      return `bg-[conic-gradient(from_0deg,#b45309,#fde68a,#f8fafc,#f59e0b,#fef3c7,#b45309)] ${
        animatedVipFrame ? 'animate-vip-frame-spin' : ''
      }`;
    }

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
    return '';
  })();

  const outerAuraClass = (() => {
    if (activeWingFrame === 'ultimate-wings') {
      return `bg-gradient-to-tr from-amber-400/70 via-fuchsia-500/60 to-purple-600/70 blur-[4px] ${
        animatedVipFrame ? 'animate-ultimate-phoenix-aura' : ''
      }`;
    }
    if (activeWingFrame === 'svip-wings') {
      return `bg-gradient-to-tr from-amber-500/60 via-yellow-300/55 to-orange-500/55 blur-[3px] ${
        animatedVipFrame ? 'animate-svip-gold-halo' : ''
      }`;
    }
    if (activeWingFrame === 'vip-wings') {
      return `bg-gradient-to-tr from-amber-300/45 via-slate-100/40 to-amber-400/45 blur-[2.5px] ${
        animatedVipFrame ? 'animate-frame-gentle-shimmer' : ''
      }`;
    }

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
    return null;
  })();

  const crestIconSize = isCompact ? 'w-3 h-3' : isLarge ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const miniStarSize = isCompact ? 'w-2 h-2' : isLarge ? 'w-3 h-3' : 'w-2.5 h-2.5';

  // Wing scaling per avatar size so lists & room grids stay crisp without clipping or overlapping text
  const wingWidthClass =
    activeWingFrame === 'ultimate-wings'
      ? size === 'xs'
        ? 'w-[158%] h-[120%]'
        : size === 'sm'
        ? 'w-[164%] h-[124%]'
        : size === 'md'
        ? 'w-[174%] h-[132%]'
        : size === 'lg'
        ? 'w-[184%] h-[138%]'
        : 'w-[190%] h-[142%]'
      : size === 'xs'
      ? 'w-[148%] h-[112%]'
      : size === 'sm'
      ? 'w-[154%] h-[116%]'
      : size === 'md'
      ? 'w-[164%] h-[122%]'
      : size === 'lg'
      ? 'w-[172%] h-[128%]'
      : 'w-[178%] h-[132%]';

  const wingSpacingClass =
    activeWingFrame === 'none'
      ? ''
      : size === 'md'
      ? 'mx-2'
      : size === 'lg'
      ? 'mx-3'
      : size === 'xl'
      ? 'mx-4'
      : '';

  const svipCrownSize =
    size === 'xs'
      ? 'w-4 h-2.5 -top-2'
      : size === 'sm'
      ? 'w-5 h-3 -top-2.5'
      : size === 'md'
      ? 'w-6 h-3.5 -top-3'
      : size === 'lg'
      ? 'w-7 h-4 -top-3.5'
      : 'w-8 h-5 -top-4';

  const ultimateCrownSize =
    size === 'xs'
      ? 'w-5 h-3 -top-2.5'
      : size === 'sm'
      ? 'w-6 h-3.5 -top-3'
      : size === 'md'
      ? 'w-7 h-4 -top-3.5'
      : size === 'lg'
      ? 'w-8 h-5 -top-4'
      : 'w-9 h-5.5 -top-4.5';

  const showGoldCrownAccent = !isOfficialSupport && storeFrame === 'gold-crown';
  const showFlameAccent = !isOfficialSupport && storeFrame === 'flame-vip';
  const showGalaxyAccent = !isOfficialSupport && storeFrame === 'royal-galaxy';
  const showDiamondAccent = !isOfficialSupport && storeFrame === 'royal-diamond';

  const initials = name.trim().slice(0, 2);

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${wingSpacingClass} ${className}`}>
      {/* Exclusive VIP / SVIP / Ultimate Animated Side Wings (behind circular frame) */}
      {activeWingFrame === 'vip-wings' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[52%] z-0 flex items-center justify-between ${wingWidthClass}`}
        >
          <VipSilverGoldWing
            side="left"
            uid={uid}
            className={`w-[36%] h-full drop-shadow-[0_1px_4px_rgba(251,191,36,0.45)] ${
              animatedVipFrame ? 'animate-vip-wing-left' : ''
            }`}
          />
          <VipSilverGoldWing
            side="right"
            uid={uid}
            className={`w-[36%] h-full drop-shadow-[0_1px_4px_rgba(251,191,36,0.45)] ${
              animatedVipFrame ? 'animate-vip-wing-right' : ''
            }`}
          />
        </div>
      )}

      {activeWingFrame === 'svip-wings' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[52%] z-0 flex items-center justify-between ${wingWidthClass}`}
        >
          <SvipDoubleGoldWing
            side="left"
            uid={uid}
            className={`w-[39%] h-full drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)] ${
              animatedVipFrame ? 'animate-svip-wing-left' : ''
            }`}
          />
          <SvipDoubleGoldWing
            side="right"
            uid={uid}
            className={`w-[39%] h-full drop-shadow-[0_2px_6px_rgba(245,158,11,0.55)] ${
              animatedVipFrame ? 'animate-svip-wing-right' : ''
            }`}
          />
        </div>
      )}

      {activeWingFrame === 'ultimate-wings' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[54%] z-0 flex items-center justify-between ${wingWidthClass}`}
        >
          <UltimatePhoenixWing
            side="left"
            uid={uid}
            className={`w-[42%] h-full ${animatedVipFrame ? 'animate-phoenix-wing-left' : ''}`}
          />
          <UltimatePhoenixWing
            side="right"
            uid={uid}
            className={`w-[42%] h-full ${animatedVipFrame ? 'animate-phoenix-wing-right' : ''}`}
          />
        </div>
      )}

      {/* Exclusive VIP Sparkles & Crowns */}
      {activeWingFrame === 'vip-wings' && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-0.5 z-20 text-amber-200 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 -left-1 z-20 text-slate-100 drop-shadow animate-frame-star-twinkle-delay"
            >
              <TwinkleStarSvg className="w-2 h-2" />
            </span>
          )}
        </>
      )}

      {activeWingFrame === 'svip-wings' && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_2px_5px_rgba(245,158,11,0.7)] ${svipCrownSize} ${
              animatedVipFrame ? 'animate-frame-crest-float' : ''
            }`}
          >
            <SvipGoldCrownSvg uid={uid} className="w-full h-full" />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-1 z-20 text-yellow-200 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-0.5 -left-1 z-20 text-amber-300 drop-shadow animate-frame-star-twinkle-delay"
            >
              <TwinkleStarSvg className={miniStarSize} />
            </span>
          )}
        </>
      )}

      {activeWingFrame === 'ultimate-wings' && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_2px_7px_rgba(232,121,249,0.75)] ${ultimateCrownSize} ${
              animatedVipFrame ? 'animate-frame-crest-float' : ''
            }`}
          >
            <UltimateImperialDiamondCrown uid={uid} className="w-full h-full" />
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-1.5 -right-1 z-20 text-cyan-200 drop-shadow-[0_0_5px_rgba(56,189,248,0.9)] ${
              animatedVipFrame ? 'animate-imperial-glint' : ''
            }`}
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-1 -left-1.5 z-20 text-fuchsia-200 drop-shadow-[0_0_5px_rgba(232,121,249,0.9)] ${
              animatedVipFrame ? 'animate-frame-star-twinkle-delay' : ''
            }`}
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0 -left-1.5 z-20 text-amber-200 drop-shadow ${
                animatedVipFrame ? 'animate-frame-star-twinkle' : ''
              }`}
            >
              <TwinkleStarSvg className="w-2.5 h-2.5" />
            </span>
          )}
        </>
      )}

      {/* Store Frame Accents */}
      {showGoldCrownAccent && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 text-amber-400 drop-shadow animate-frame-crest-float"
          >
            <Crown
              className={`${crestIconSize} fill-amber-300 stroke-amber-700`}
              strokeWidth={1.8}
            />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-0.5 z-20 text-yellow-200 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
        </>
      )}

      {showFlameAccent && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 text-orange-400 drop-shadow animate-frame-crest-float"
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
            className="pointer-events-none absolute -top-1.5 -left-0.5 z-20 text-cyan-300 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 right-0.5 z-20 text-fuchsia-300 drop-shadow animate-frame-star-twinkle-delay"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 -left-1 z-20 text-violet-300 drop-shadow animate-frame-star-twinkle"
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
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 text-sky-400 drop-shadow animate-frame-crest-float"
          >
            <Gem
              className={`${crestIconSize} fill-cyan-200 text-sky-500`}
              strokeWidth={1.8}
            />
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-0.5 -right-1 z-20 text-cyan-200 drop-shadow animate-frame-star-twinkle"
          >
            <TwinkleStarSvg className={miniStarSize} />
          </span>
          {!isCompact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 -left-1 z-20 text-sky-300 drop-shadow animate-frame-star-twinkle-delay"
            >
              <TwinkleStarSvg className="w-2 h-2" />
            </span>
          )}
        </>
      )}

      {outerAuraClass && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[2px] z-[1] rounded-full ${outerAuraClass}`}
        />
      )}

      <div className={`relative z-10 rounded-full overflow-hidden ${frameRingClass}`}>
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
          className="absolute bottom-0.5 right-0.5 z-20 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#1E1E1E]"
          title="متصل الآن"
        />
      ) : showOfflineDot ? (
        <span
          className="absolute bottom-0.5 right-0.5 z-20 w-3 h-3 rounded-full bg-neutral-400 border-2 border-white dark:border-[#1E1E1E]"
          title="غير متصل"
        />
      ) : null}
    </div>
  );
};
