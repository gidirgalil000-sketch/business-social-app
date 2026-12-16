import React, { useEffect, useMemo, useState } from 'react';
import { UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RankCrown } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import {
  ArrowRight,
  Star,
  Crown,
  Sparkles,
  Coins,
  Plus,
  X,
  Clock,
  CalendarDays,
  User as UserIcon,
  Flame,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AppLanguage } from '../i18n/types';
import type { TranslationKey } from '../i18n/translations';
import { useRegisterBackHandler } from '../utils/backNavigation';

export const SUPERSTAR_STAY_DAYS = 7;
export const SUPERSTAR_STAY_MS = SUPERSTAR_STAY_DAYS * 24 * 60 * 60 * 1000;
export const SUPERSTAR_OUTBID_STEP = 50;

export const SUPERSTAR_BASE_COST: Record<1 | 2 | 3, number> = {
  1: 500,
  2: 250,
  3: 100,
};

export interface SuperstarSeatUser {
  seatId: string;
  tier: 1 | 2 | 3;
  slotIndex: number;
  userId: string;
  name: string;
  avatar: string;
  countryCode: string;
  countryFlag: string;
  vipTier: UserProfile['vipTier'];
  frame: UserProfile['frame'];
  cost: number;
  bookedAtMs: number;
  expiresAtMs: number;
  isCurrentUser?: boolean;
}

export interface SuperstarStageState {
  tier1: SuperstarSeatUser | null;
  tier2: (SuperstarSeatUser | null)[];
  tier3: (SuperstarSeatUser | null)[];
}

interface SuperstarScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  stageState: SuperstarStageState;
  onBack: () => void;
  onOpenStore: () => void;
  onSelectUserById: (userId: string) => void;
  onBookSeat: (tier: 1 | 2 | 3, slotIndex: number, cost: number) => Promise<boolean>;
  onCleanupExpiredSeats?: (seatIds: string[]) => void;
}

const TIER_META: Record<1 | 2 | 3, { baseCost: number; titleKey: TranslationKey; subtitleKey: TranslationKey }> = {
  1: {
    baseCost: SUPERSTAR_BASE_COST[1],
    titleKey: 'superstarTierTopTitle',
    subtitleKey: 'superstarTierTopDesc',
  },
  2: {
    baseCost: SUPERSTAR_BASE_COST[2],
    titleKey: 'superstarTierFeaturedTitle',
    subtitleKey: 'superstarTierFeaturedDesc',
  },
  3: {
    baseCost: SUPERSTAR_BASE_COST[3],
    titleKey: 'superstarTierStarsTitle',
    subtitleKey: 'superstarTierStarsDesc',
  },
};

const INTL_LOCALE_BY_LANG: Record<AppLanguage, string> = {
  ar: 'ar-EG',
  en: 'en-US',
  tr: 'tr-TR',
  fr: 'fr-FR',
  es: 'es-ES',
  hi: 'hi-IN',
  zh: 'zh-CN',
  ru: 'ru-RU',
};

const UNIT_LABELS_BY_LANG: Record<AppLanguage, { d: string; h: string; m: string }> = {
  ar: { d: 'يوم', h: 'ساعة', m: 'دقيقة' },
  en: { d: 'd', h: 'h', m: 'm' },
  tr: { d: 'g', h: 'sa', m: 'dk' },
  fr: { d: 'j', h: 'h', m: 'min' },
  es: { d: 'd', h: 'h', m: 'min' },
  hi: { d: 'दि', h: 'घं', m: 'मि' },
  zh: { d: '天', h: '小时', m: '分' },
  ru: { d: 'дн', h: 'ч', m: 'мин' },
};

function getSeatRank(tier: 1 | 2 | 3, slotIndex: number): number {
  if (tier === 1) return 1;
  if (tier === 2) return slotIndex + 2;
  return slotIndex + 4;
}

function formatRemainingTime(
  expiresAtMs: number,
  nowMs: number,
  language: AppLanguage,
  endedLabel: string,
  underMinLabel: string
): string {
  const diff = Math.max(0, expiresAtMs - nowMs);
  if (diff <= 0) return endedLabel;
  const totalMinutes = Math.floor(diff / 60000);
  if (totalMinutes < 1) return underMinLabel;
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const units = UNIT_LABELS_BY_LANG[language] || UNIT_LABELS_BY_LANG.en;
  if (days > 0) {
    return hours > 0 ? `${days}${units.d} ${hours}${units.h}` : `${days}${units.d}`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}${units.h} ${minutes}${units.m}` : `${hours}${units.h}`;
  }
  return `${minutes}${units.m}`;
}

function formatShortDate(ms: number, language: AppLanguage): string {
  const locale = INTL_LOCALE_BY_LANG[language] || 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export const SuperstarScreen: React.FC<SuperstarScreenProps> = ({
  currentUser,
  pointsBalance,
  stageState,
  onBack,
  onOpenStore,
  onSelectUserById,
  onBookSeat,
  onCleanupExpiredSeats,
}) => {
  const { t, dir, isRtl, language } = useI18n();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<1 | 2 | 3>(1);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number>(0);
  const [extraBid, setExtraBid] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useRegisterBackHandler(detailsModalOpen, () => setDetailsModalOpen(false), 62);

  // Periodic timer so remaining durations stay fresh and expired seats clear promptly
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Filter active (unexpired) seats in UI and trigger cleanup if any crossed expiry while open
  const activeStage = useMemo<SuperstarStageState>(() => {
    const expiredIds: string[] = [];
    const filterSeat = (s: SuperstarSeatUser | null): SuperstarSeatUser | null => {
      if (!s) return null;
      if (s.expiresAtMs <= nowMs) {
        expiredIds.push(s.seatId);
        return null;
      }
      return s;
    };
    const nextStage: SuperstarStageState = {
      tier1: filterSeat(stageState.tier1),
      tier2: stageState.tier2.map(filterSeat),
      tier3: stageState.tier3.map(filterSeat),
    };
    if (expiredIds.length > 0 && onCleanupExpiredSeats) {
      onCleanupExpiredSeats(expiredIds);
    }
    return nextStage;
  }, [stageState, nowMs, onCleanupExpiredSeats]);

  const getSeatAt = (tier: 1 | 2 | 3, slotIndex: number): SuperstarSeatUser | null => {
    if (tier === 1) return activeStage.tier1;
    if (tier === 2) return activeStage.tier2[slotIndex] ?? null;
    return activeStage.tier3[slotIndex] ?? null;
  };

  const findPreferredSlotForTier = (tier: 1 | 2 | 3): number => {
    if (tier === 1) return 0;
    const list = tier === 2 ? activeStage.tier2 : activeStage.tier3;
    const emptyIdx = list.findIndex((s) => s === null);
    if (emptyIdx >= 0) return emptyIdx;
    // Otherwise pick the seat with lowest cost so competition cost is minimal
    let minIdx = 0;
    let minCost = Number.MAX_SAFE_INTEGER;
    list.forEach((s, idx) => {
      if (s && s.cost < minCost) {
        minCost = s.cost;
        minIdx = idx;
      }
    });
    return minIdx;
  };

  const openDetailsFor = (tier: 1 | 2 | 3, slotIndex: number) => {
    setNowMs(Date.now());
    setSelectedTier(tier);
    setSelectedSlotIndex(slotIndex);
    setExtraBid(0);
    setDetailsModalOpen(true);
  };

  const selectedSeat = getSeatAt(selectedTier, selectedSlotIndex);
  const selectedRank = getSeatRank(selectedTier, selectedSlotIndex);
  const isOccupiedBySelf = selectedSeat?.userId === currentUser.id;
  const isOccupiedByOther = Boolean(selectedSeat && selectedSeat.userId !== currentUser.id);
  const baseTierCost = TIER_META[selectedTier].baseCost;

  const minRequiredCost = isOccupiedByOther && selectedSeat
    ? Math.max(baseTierCost, selectedSeat.cost + SUPERSTAR_OUTBID_STEP)
    : baseTierCost;
  const totalBidCost = minRequiredCost + extraBid;

  const handleConfirmSeatAction = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await onBookSeat(selectedTier, selectedSlotIndex, totalBidCost);
      if (ok) {
        setDetailsModalOpen(false);
        setExtraBid(0);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderSeatAvatarImg = (seat: SuperstarSeatUser, sizeClass: string) => {
    const isImageUrl =
      seat.avatar.startsWith('/') ||
      seat.avatar.startsWith('http') ||
      seat.avatar.startsWith('data:');
    if (isImageUrl) {
      return (
        <img
          src={seat.avatar}
          alt={seat.name}
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-full object-cover`}
        />
      );
    }
    return (
      <div
        aria-label={seat.name}
        className={`${sizeClass} rounded-full bg-gradient-to-b from-slate-100 via-neutral-200 to-slate-300/90 dark:from-neutral-700 dark:to-neutral-800 flex items-center justify-center text-slate-500 dark:text-neutral-300 select-none`}
      >
        <UserIcon className="w-[54%] h-[54%]" strokeWidth={1.85} />
      </div>
    );
  };

  const topStar = activeStage.tier1;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-40 max-w-[430px] mx-auto flex flex-col bg-gradient-to-b from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white overflow-hidden"
    >
      {/* Subtle Ambient Stage Glows */}
      <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute top-44 right-6 w-24 h-24 rounded-full bg-amber-200/15 blur-2xl" />
      <div className="pointer-events-none absolute bottom-28 left-4 w-32 h-32 rounded-full bg-pink-200/15 blur-2xl" />

      {/* Top Header */}
      <header className="relative z-10 pt-safe-3 px-4 pb-3 flex items-center justify-between shrink-0">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center hover:bg-white/30 active:scale-95 transition-all"
          aria-label={t('back')}
        >
          <ArrowRight className={`w-5 h-5 text-white ${!isRtl ? 'rotate-180' : ''}`} />
        </button>

        <div className="flex flex-col items-center text-center px-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-200 fill-amber-200 shrink-0" />
            <h1 className="text-lg font-black tracking-tight text-white drop-shadow-xs leading-snug">
              {t('superstarCardTitle')}
            </h1>
            <Sparkles className="w-4 h-4 text-amber-200 fill-amber-200 shrink-0" />
          </div>
          <span className="text-[10px] font-bold text-white/85 leading-snug">
            {t('superstarTagline', { days: SUPERSTAR_STAY_DAYS })}
          </span>
        </div>

        <div className="w-10" aria-hidden="true" />
      </header>

      {/* 3-Tier Superstar Stage */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-2 pb-28">
        {/* TIER 1: Rank 1 "نجم القمة" Animated Royal Throne Stage */}
        <div className="relative flex flex-col items-center pt-7 pb-2 overflow-visible">
          {/* Rotating Golden Sunburst Rays + Pulsing Royal Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[-18px] left-1/2 -translate-x-1/2 w-[280px] h-[280px] flex items-center justify-center"
          >
            <div
              className="w-44 h-44 rounded-full blur-2xl animate-royal-halo"
              style={{
                background:
                  'radial-gradient(circle, rgba(254,240,138,0.68) 0%, rgba(251,113,133,0.38) 52%, rgba(232,67,110,0) 78%)',
              }}
            />
            <svg
              viewBox="0 0 240 240"
              className="absolute inset-0 w-full h-full animate-royal-rays opacity-55"
              fill="none"
            >
              <defs>
                <linearGradient id="royalRayGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FEF08A" stopOpacity="0" />
                  <stop offset="55%" stopColor="#FDE047" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </linearGradient>
              </defs>
              {Array.from({ length: 12 }).map((_, rayIdx) => (
                <polygon
                  key={rayIdx}
                  points="114,120 126,120 133,8 107,8"
                  fill="url(#royalRayGrad)"
                  transform={`rotate(${rayIdx * 30} 120 120)`}
                />
              ))}
            </svg>
          </div>

          {/* Ornate Royal Golden Throne & Wings SVG Behind Rank 1 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 340 210"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[312px] h-[192px] animate-royal-wings drop-shadow-[0_8px_22px_rgba(180,83,9,0.45)]"
            fill="none"
          >
            <defs>
              <linearGradient id="throneGoldGrad" x1="170" y1="12" x2="170" y2="188" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="35%" stopColor="#FACC15" />
                <stop offset="72%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
              <linearGradient id="wingGoldLeft" x1="18" y1="45" x2="145" y2="145" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
                <stop offset="48%" stopColor="#F59E0B" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#BE123C" stopOpacity="0.55" />
              </linearGradient>
              <linearGradient id="wingGoldRight" x1="322" y1="45" x2="195" y2="145" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
                <stop offset="48%" stopColor="#F59E0B" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#BE123C" stopOpacity="0.55" />
              </linearGradient>
              <radialGradient id="throneRubyCore" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.92" />
                <stop offset="45%" stopColor="#E11D48" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#881337" stopOpacity="0.9" />
              </radialGradient>
            </defs>

            {/* Left Sweeping Royal Wing (Layered Feathers) */}
            <path
              d="M142 108 C110 86 78 52 20 42 C36 68 58 84 86 94 C54 88 30 82 14 78 C32 102 62 114 96 118 C64 118 42 118 26 116 C48 136 80 142 126 138 Z"
              fill="url(#wingGoldLeft)"
              stroke="#FEF08A"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <path
              d="M138 118 C112 102 82 78 44 68 C62 88 86 102 114 110 C84 110 62 108 46 104 C66 122 92 128 128 128 Z"
              fill="#FEF9C3"
              fillOpacity="0.28"
            />

            {/* Right Sweeping Royal Wing (Layered Feathers) */}
            <path
              d="M198 108 C230 86 262 52 320 42 C304 68 282 84 254 94 C286 88 310 82 326 78 C308 102 278 114 244 118 C276 118 298 118 314 116 C292 136 260 142 214 138 Z"
              fill="url(#wingGoldRight)"
              stroke="#FEF08A"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
            <path
              d="M202 118 C228 102 258 78 296 68 C278 88 254 102 226 110 C256 110 278 108 294 104 C274 122 248 128 212 128 Z"
              fill="#FEF9C3"
              fillOpacity="0.28"
            />

            {/* Royal Throne Backrest Arch */}
            <path
              d="M118 158 L112 86 C112 52 138 28 170 22 C202 28 228 52 228 86 L222 158 Z"
              fill="url(#throneRubyCore)"
              stroke="url(#throneGoldGrad)"
              strokeWidth="5"
            />
            {/* Inner Gold Filigree Arch */}
            <path
              d="M126 150 L122 88 C122 60 143 39 170 34 C197 39 218 60 218 88 L214 150"
              stroke="#FEF08A"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            {/* Ornate Side Throne Pillars & Armrest Scrolls */}
            <path
              d="M104 124 C96 124 92 132 96 142 C100 152 112 156 124 156 L216 156 C228 156 240 152 244 142 C248 132 244 124 236 124 C230 124 226 130 228 136 L112 136 C114 130 110 124 104 124 Z"
              fill="url(#throneGoldGrad)"
              stroke="#FEF9C3"
              strokeOpacity="0.7"
              strokeWidth="1"
            />
            {/* Throne Crest Gem */}
            <circle cx="170" cy="24" r="6" fill="#E11D48" stroke="#FEF08A" strokeWidth="2" />
            <circle cx="114" cy="76" r="3.5" fill="#FDE047" />
            <circle cx="226" cy="76" r="3.5" fill="#FDE047" />
          </svg>

          {/* Twinkling Golden Stars & Sparkle Particles */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-44 max-w-[320px] mx-auto">
            {[
              { top: '12%', left: '16%', size: 'w-3.5 h-3.5', delay: '0s' },
              { top: '18%', right: '15%', size: 'w-3 h-3', delay: '0.6s' },
              { top: '48%', left: '7%', size: 'w-2.5 h-2.5', delay: '1.1s' },
              { top: '44%', right: '8%', size: 'w-3 h-3', delay: '1.7s' },
              { top: '76%', left: '22%', size: 'w-2.5 h-2.5', delay: '0.4s' },
              { top: '74%', right: '21%', size: 'w-2.5 h-2.5', delay: '1.4s' },
            ].map((sp, i) => (
              <svg
                key={i}
                viewBox="0 0 24 24"
                style={{
                  top: sp.top,
                  left: sp.left,
                  right: sp.right,
                  animationDelay: sp.delay,
                }}
                className={`absolute ${sp.size} text-amber-200 animate-royal-sparkle drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]`}
                fill="currentColor"
              >
                <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
              </svg>
            ))}
          </div>

          {topStar ? (
            <button
              onClick={() => openDetailsFor(1, 0)}
              className="relative z-10 group flex flex-col items-center focus:outline-none"
            >
              <div className="relative">
                {/* Floating Glowing Golden Crown */}
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-20 animate-royal-crown drop-shadow-[0_0_14px_rgba(253,224,71,0.9)]">
                  <RankCrown rank={1} className="w-11 h-11" />
                </div>

                <div className="p-[4px] rounded-full bg-gradient-to-tr from-amber-500 via-yellow-200 to-amber-500 shadow-[0_0_32px_rgba(253,224,71,0.78)] group-active:scale-95 transition-transform">
                  <div className="p-[3px] rounded-full bg-[#FB176C]">
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-white">
                      {renderSeatAvatarImg(topStar, 'w-full h-full')}
                    </div>
                  </div>
                </div>

                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-amber-950 text-[10px] font-black shadow-md border border-yellow-100 flex items-center gap-1 max-w-[140px] text-center leading-snug whitespace-nowrap">
                  <Crown className="w-3 h-3 fill-amber-900 shrink-0" />
                  <span>{t('superstarTopStar')}</span>
                </div>
              </div>

              <div className="mt-4 flex flex-col items-center gap-1">
                <span className="text-sm font-black text-white drop-shadow-xs">
                  {topStar.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <CountryFlag
                    code={topStar.countryCode}
                    flag={topStar.countryFlag}
                    size="sm"
                  />
                  <span className="px-2 py-0.5 rounded-full bg-amber-300/25 border border-amber-200/60 text-[10px] font-black text-amber-50 tabular-nums">
                    {topStar.cost}P
                  </span>
                </div>
              </div>
              {topStar.userId === currentUser.id && (
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/25 text-[10px] font-extrabold text-amber-100 leading-snug">
                  {t('superstarYourSeat')}
                </span>
              )}
            </button>
          ) : (
            <button
              onClick={() => openDetailsFor(1, 0)}
              className="relative z-10 flex flex-col items-center group"
            >
              <div className="relative">
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-20 animate-royal-crown drop-shadow-[0_0_12px_rgba(253,224,71,0.85)]">
                  <RankCrown rank={1} className="w-10 h-10" />
                </div>
                <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-200 bg-gradient-to-b from-amber-200/25 to-rose-500/25 backdrop-blur-xs flex flex-col items-center justify-center shadow-[0_0_26px_rgba(255,215,0,0.42)] group-active:scale-95 transition-transform">
                  <Crown className="w-7 h-7 text-amber-200 mb-1" />
                  <span className="text-[11px] font-extrabold leading-snug">{t('superstarAvailable')}</span>
                </div>
              </div>
              <span className="mt-3 text-xs font-extrabold text-amber-100 leading-snug drop-shadow-xs">
                {t('superstarTopStar')} ({SUPERSTAR_BASE_COST[1]}P)
              </span>
            </button>
          )}
        </div>

        {/* TIER 2: Two Featured Seats Below Rank 1 with Subtle Royal Mini-Wings & Breathing Glow */}
        <div className="mt-5 grid grid-cols-2 gap-4 max-w-[290px] mx-auto">
          {activeStage.tier2.map((seat, idx) => {
            const isSilver = idx === 0;
            return (
              <div key={idx} className="relative flex flex-col items-center pt-1">
                {/* Subtle Breathing Aura & Mini Wings Behind Tier 2 Seat */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[134px] h-[72px] flex items-center justify-center"
                >
                  <div
                    className={`w-20 h-20 rounded-full blur-xl animate-tier2-halo ${
                      isSilver ? 'bg-slate-100/40' : 'bg-amber-200/40'
                    }`}
                  />
                  <svg
                    viewBox="0 0 150 76"
                    className="absolute inset-0 w-full h-full animate-tier2-halo"
                    fill="none"
                  >
                    <path
                      d="M48 40 C34 30 22 18 8 16 C16 26 24 32 34 36 C22 36 14 35 10 34 C18 44 30 48 46 48 Z"
                      fill={isSilver ? '#F8FAFC' : '#FDE68A'}
                      fillOpacity="0.38"
                    />
                    <path
                      d="M102 40 C116 30 128 18 142 16 C134 26 126 32 116 36 C128 36 136 35 140 34 C132 44 120 48 104 48 Z"
                      fill={isSilver ? '#F8FAFC' : '#FDE68A'}
                      fillOpacity="0.38"
                    />
                    <path
                      d="M22 12 L23.5 16 L27.5 17.5 L23.5 19 L22 23 L20.5 19 L16.5 17.5 L20.5 16 Z"
                      fill={isSilver ? '#FFFFFF' : '#FEF08A'}
                      fillOpacity="0.7"
                    />
                    <path
                      d="M128 12 L129.2 15.2 L132.5 16.5 L129.2 17.8 L128 21 L126.8 17.8 L123.5 16.5 L126.8 15.2 Z"
                      fill={isSilver ? '#FFFFFF' : '#FEF08A'}
                      fillOpacity="0.7"
                    />
                  </svg>
                </div>

                {seat ? (
                  <button
                    onClick={() => openDetailsFor(2, idx)}
                    className="relative z-10 group flex flex-col items-center"
                  >
                    <div className="relative">
                      <div
                        className={`p-[3px] rounded-full shadow-lg group-active:scale-95 transition-transform ${
                          isSilver
                            ? 'bg-gradient-to-tr from-slate-200 via-white to-slate-400 shadow-[0_0_16px_rgba(241,245,249,0.45)]'
                            : 'bg-gradient-to-tr from-amber-500 via-amber-200 to-amber-600 shadow-[0_0_16px_rgba(253,224,71,0.45)]'
                        }`}
                      >
                        <div className="p-[2px] rounded-full bg-[#FB4E36]">
                          <div className="w-16 h-16 rounded-full overflow-hidden bg-white">
                            {renderSeatAvatarImg(seat, 'w-full h-full')}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[9px] font-black shadow border leading-snug whitespace-nowrap ${
                          isSilver
                            ? 'bg-slate-100 text-slate-800 border-white'
                            : 'bg-amber-200 text-amber-950 border-amber-100'
                        }`}
                      >
                        {t('superstarSeatRankLabel', { rank: idx + 2 })}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-col items-center gap-1 max-w-[120px]">
                      <span className="text-xs font-extrabold text-white truncate max-w-full">
                        {seat.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <CountryFlag code={seat.countryCode} flag={seat.countryFlag} size="xs" />
                        <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-black text-white tabular-nums">
                          {seat.cost}P
                        </span>
                      </div>
                    </div>
                  </button>
                ) : (
                  <button
                    onClick={() => openDetailsFor(2, idx)}
                    className="relative z-10 flex flex-col items-center group"
                  >
                    <div
                      className={`w-16 h-16 rounded-full border-2 border-dashed bg-white/15 flex flex-col items-center justify-center group-active:scale-95 transition-transform ${
                        isSilver
                          ? 'border-slate-100/80 shadow-[0_0_14px_rgba(241,245,249,0.28)]'
                          : 'border-amber-200/80 shadow-[0_0_14px_rgba(253,224,71,0.28)]'
                      }`}
                    >
                      <Star className={`w-5 h-5 ${isSilver ? 'text-slate-100' : 'text-amber-200'}`} />
                      <span className="text-[9px] font-bold mt-0.5 leading-snug">{t('superstarAvailable')}</span>
                    </div>
                    <span className="mt-2 text-[11px] font-bold text-white/90 tabular-nums">
                      {SUPERSTAR_BASE_COST[2]}P
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Section Divider */}
        <div className="mt-7 mb-3.5 flex items-center gap-3 px-2">
          <div className="flex-1 h-px bg-white/25" />
          <span className="text-[11px] font-extrabold text-white/95 flex items-center gap-1 leading-snug">
            <Star className="w-3.5 h-3.5 text-amber-200 fill-amber-200 shrink-0" />
            <span>{t('superstarStarsDivider')}</span>
          </span>
          <div className="flex-1 h-px bg-white/25" />
        </div>

        {/* TIER 3: 5-Column × 3-Row (15-Seat) Grid */}
        <div className="grid grid-cols-5 gap-x-2 gap-y-4 px-1">
          {activeStage.tier3.map((seat, idx) => (
            <div key={idx} className="flex flex-col items-center">
              {seat ? (
                <button
                  onClick={() => openDetailsFor(3, idx)}
                  className="flex flex-col items-center group w-full"
                >
                  <div className="relative">
                    <AvatarWithFrame
                      src={seat.avatar}
                      name={seat.name}
                      frame={
                        seat.userId === currentUser.id
                          ? seat.frame === 'vip-wings' ||
                            seat.frame === 'svip-wings' ||
                            seat.frame === 'ultimate-wings'
                            ? seat.frame
                            : 'gold-crown'
                          : seat.frame
                      }
                      vipTier={seat.vipTier}
                      size="sm"
                    />
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white text-[#FB176C] text-[9px] font-black flex items-center justify-center shadow">
                      {idx + 4}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-col items-center justify-center gap-0.5 w-full">
                    <span className="text-[10px] font-bold text-white truncate max-w-[54px]">
                      {seat.name.split(' ')[0]}
                    </span>
                    <CountryFlag code={seat.countryCode} flag={seat.countryFlag} size="xs" />
                  </div>
                </button>
              ) : (
                <button
                  onClick={() => openDetailsFor(3, idx)}
                  className="flex flex-col items-center group w-full"
                >
                  <div className="w-11 h-11 rounded-full border-2 border-dashed border-white/60 bg-white/15 hover:bg-white/25 flex items-center justify-center group-active:scale-95 transition-all">
                    <Plus className="w-4 h-4 text-white" />
                  </div>
                  <span className="mt-1.5 text-[10px] font-bold text-white/90 leading-snug">{t('superstarAvailable')}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Sticky CTA Bar */}
      <div className="relative z-20 px-4 pt-3 pb-4 pb-safe bg-gradient-to-t from-[#E55B0A] via-[#F26A1B]/95 to-transparent shrink-0">
        <button
          onClick={() => {
            const emptyTier3 = findPreferredSlotForTier(3);
            openDetailsFor(3, emptyTier3);
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-white text-[#FB176C] shadow-xl flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FB176C]/12 flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 text-[#FB176C] fill-[#FB176C]" />
            </div>
            <div className={`${isRtl ? 'text-right' : 'text-left'} min-w-0`}>
              <div className="text-sm font-black leading-snug">{t('superstarCtaTitle')}</div>
              <div className="text-[10px] font-bold text-neutral-500 tabular-nums leading-snug">
                {t('superstarCtaSubtitle', { balance: pointsBalance, days: SUPERSTAR_STAY_DAYS })}
              </div>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-extrabold flex items-center gap-1 tabular-nums shrink-0 leading-snug shadow-xs">
            <Coins className="w-3.5 h-3.5 text-amber-200 shrink-0" />
            <span>{t('superstarFromCost', { cost: SUPERSTAR_BASE_COST[3] })}</span>
          </div>
        </button>
      </div>

      {/* Seat Details Modal */}
      {detailsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => !isSubmitting && setDetailsModalOpen(false)}
        >
          <div
            className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-white rounded-t-3xl sm:rounded-3xl p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-extrabold leading-snug">{t('superstarDetailsTitle')}</h3>
                  <span className="px-2 py-0.5 rounded-lg bg-[#FB176C]/10 text-[#FB176C] text-[11px] font-extrabold leading-snug">
                    {t('superstarSeatRankLabel', { rank: selectedRank })}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums leading-snug">
                  {t('superstarBalanceLabel')}{' '}
                  <span className="font-extrabold text-[#FB176C]">{pointsBalance}P</span>
                </p>
              </div>
              <button
                onClick={() => !isSubmitting && setDetailsModalOpen(false)}
                disabled={isSubmitting}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center disabled:opacity-50 shrink-0"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selected Seat Occupant or Availability Summary */}
            <div className="mt-4">
              {selectedSeat ? (
                <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-100 dark:border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarWithFrame
                        src={selectedSeat.avatar}
                        name={selectedSeat.name}
                        frame={selectedSeat.frame}
                        vipTier={selectedSeat.vipTier}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-black truncate">
                            {selectedSeat.name}
                          </span>
                          <CountryFlag
                            code={selectedSeat.countryCode}
                            flag={selectedSeat.countryFlag}
                            size="xs"
                          />
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5 flex-wrap leading-snug">
                          <span>{t(TIER_META[selectedTier].titleKey)}</span>
                          {isOccupiedBySelf && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                              {t('superstarYourSeat')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setDetailsModalOpen(false);
                        onSelectUserById(selectedSeat.userId);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#FB176C]/10 hover:bg-[#FB176C]/20 text-[#FB176C] text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors leading-snug"
                    >
                      <UserIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('superstarViewProfile')}</span>
                    </button>
                  </div>

                  {/* Seat Stay & Points Stats */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 text-center">
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-1 leading-snug">
                        <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>{t('superstarSeatPoints')}</span>
                      </div>
                      <div className="text-xs font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                        {selectedSeat.cost}P
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 text-center">
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-1 leading-snug">
                        <CalendarDays className="w-3 h-3 text-[#FB176C] shrink-0" />
                        <span>{t('superstarStayDuration')}</span>
                      </div>
                      <div className="text-xs font-black mt-1 leading-snug">
                        {t('superstarStayDays', { days: SUPERSTAR_STAY_DAYS })}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 text-center">
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-1 leading-snug">
                        <Clock className="w-3 h-3 text-sky-500 shrink-0" />
                        <span>{t('superstarRemaining')}</span>
                      </div>
                      <div className="text-[11px] font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums leading-snug">
                        {formatRemainingTime(
                          selectedSeat.expiresAtMs,
                          nowMs,
                          language,
                          t('superstarEnded'),
                          t('superstarUnderMin')
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between gap-2 px-1 leading-snug flex-wrap">
                    <span>{t('superstarStartTime', { date: formatShortDate(selectedSeat.bookedAtMs, language) })}</span>
                    <span>{t('superstarEndTime', { date: formatShortDate(selectedSeat.expiresAtMs, language) })}</span>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/40 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-emerald-800 dark:text-emerald-300 leading-snug">
                      {t('superstarAvailableSeatTitle', { rank: selectedRank })}
                    </div>
                    <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 leading-relaxed">
                      {t('superstarAvailableSeatDesc', { days: SUPERSTAR_STAY_DAYS })}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black tabular-nums shrink-0">
                    {baseTierCost}P
                  </span>
                </div>
              )}
            </div>

            {/* Tier Switcher */}
            <div className="mt-4 space-y-2">
              <div className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 leading-snug">
                {t('superstarChooseTierLabel')}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((tier) => {
                  const info = TIER_META[tier];
                  const isSelected = selectedTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setSelectedTier(tier);
                        setSelectedSlotIndex(findPreferredSlotForTier(tier));
                        setExtraBid(0);
                      }}
                      className={`p-2.5 rounded-2xl border-2 text-center transition-all ${
                        isSelected
                          ? 'border-[#FB176C] bg-[#FB176C]/8 dark:bg-[#FB176C]/15'
                          : 'border-neutral-100 dark:border-neutral-800 hover:border-neutral-200 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 text-xs font-extrabold leading-snug">
                        {tier === 1 ? (
                          <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : (
                          <Star className="w-3.5 h-3.5 text-[#FB176C] shrink-0" />
                        )}
                        <span>
                          {tier === 1
                            ? t('superstarTierTop')
                            : tier === 2
                            ? t('superstarTierFeatured')
                            : t('superstarTierStars')}
                        </span>
                      </div>
                      <div className="text-[11px] font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums leading-snug">
                        {t('superstarFromCost', { cost: info.baseCost })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Competition & Boost Section */}
            <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold leading-snug">
                <span className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 min-w-0">
                  <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    {isOccupiedByOther
                      ? t('superstarOutbidLabel')
                      : isOccupiedBySelf
                      ? t('superstarRenewLabel')
                      : t('superstarBookLabel')}
                  </span>
                </span>
                <span className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                  {totalBidCost}P
                </span>
              </div>

              {isOccupiedByOther && selectedSeat && (
                <p className="text-[11px] leading-relaxed text-amber-900/80 dark:text-amber-200/80">
                  {t('superstarOutbidNote', { step: SUPERSTAR_OUTBID_STEP, current: selectedSeat.cost })}
                </p>
              )}

              {/* Optional extra competitive bid boost */}
              <div className="flex items-center gap-2 pt-0.5">
                {[0, 50, 100].map((boost) => (
                  <button
                    key={boost}
                    type="button"
                    onClick={() => setExtraBid(boost)}
                    className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-extrabold border transition-all tabular-nums leading-snug ${
                      extraBid === boost
                        ? 'bg-gradient-to-r from-[#FB176C] to-[#FB4E36] text-white border-[#FB176C]'
                        : 'bg-white dark:bg-[#1E1E1E] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    {boost === 0 ? t('superstarBaseBid', { cost: minRequiredCost }) : `+${boost}P`}
                  </button>
                ))}
              </div>
            </div>

            {/* Action CTA */}
            <div className="mt-4">
              {pointsBalance >= totalBidCost ? (
                <button
                  onClick={handleConfirmSeatAction}
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition-all tabular-nums flex items-center justify-center gap-2 leading-snug"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>{t('superstarBookingProgress')}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {isOccupiedByOther
                          ? t('superstarOutbidAction', { cost: totalBidCost, days: SUPERSTAR_STAY_DAYS })
                          : isOccupiedBySelf
                          ? t('superstarRenewAction', { cost: totalBidCost, days: SUPERSTAR_STAY_DAYS })
                          : t('superstarBookAction', { cost: totalBidCost, days: SUPERSTAR_STAY_DAYS })}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="text-center text-xs font-bold text-[#FF4D4F] tabular-nums leading-snug">
                    {t('superstarInsufficientBalance', { balance: pointsBalance, cost: totalBidCost })}
                  </div>
                  <button
                    onClick={() => {
                      setDetailsModalOpen(false);
                      onOpenStore();
                    }}
                    className="w-full py-3.5 px-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-md transition-colors leading-snug"
                  >
                    {t('superstarTopUpBtn')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
