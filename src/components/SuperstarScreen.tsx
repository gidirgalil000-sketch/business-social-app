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
        className={`${sizeClass} rounded-full bg-gradient-to-br from-rose-400 to-pink-600 flex items-center justify-center text-white font-extrabold select-none`}
      >
        {seat.name.trim().slice(0, 2) || '★'}
      </div>
    );
  };

  const topStar = activeStage.tier1;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-40 max-w-[430px] mx-auto flex flex-col bg-gradient-to-b from-[#FF6B8B] via-[#FF7B99] to-[#E8436E] text-white overflow-hidden"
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
        {/* TIER 1: Rank 1 "نجم القمة" in Golden Frame */}
        <div className="flex flex-col items-center pt-2">
          {topStar ? (
            <button
              onClick={() => openDetailsFor(1, 0)}
              className="group flex flex-col items-center focus:outline-none"
            >
              <div className="relative">
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 drop-shadow-md">
                  <RankCrown rank={1} className="w-10 h-10" />
                </div>

                <div className="p-[4px] rounded-full bg-gradient-to-tr from-amber-500 via-yellow-200 to-amber-600 shadow-[0_0_28px_rgba(255,215,0,0.65)] group-active:scale-95 transition-transform">
                  <div className="p-[3px] rounded-full bg-[#FF6B8B]">
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-white">
                      {renderSeatAvatarImg(topStar, 'w-full h-full')}
                    </div>
                  </div>
                </div>

                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-amber-950 text-[10px] font-black shadow-md border border-yellow-100 flex items-center gap-1 max-w-[140px] text-center leading-snug">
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
                  <span className="px-2 py-0.5 rounded-full bg-amber-300/25 border border-amber-200/50 text-[10px] font-black text-amber-50 tabular-nums">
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
              className="flex flex-col items-center group"
            >
              <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-200 bg-white/15 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(255,215,0,0.3)] group-active:scale-95 transition-transform">
                <Crown className="w-7 h-7 text-amber-200 mb-1" />
                <span className="text-[11px] font-extrabold leading-snug">{t('superstarAvailable')}</span>
              </div>
              <span className="mt-2 text-xs font-bold text-amber-100 leading-snug">
                {t('superstarTopStar')} ({SUPERSTAR_BASE_COST[1]}P)
              </span>
            </button>
          )}
        </div>

        {/* TIER 2: Two Featured Seats Below Rank 1 */}
        <div className="mt-6 grid grid-cols-2 gap-5 max-w-[270px] mx-auto">
          {activeStage.tier2.map((seat, idx) => (
            <div key={idx} className="flex flex-col items-center">
              {seat ? (
                <button
                  onClick={() => openDetailsFor(2, idx)}
                  className="group flex flex-col items-center"
                >
                  <div className="relative">
                    <div
                      className={`p-[3px] rounded-full shadow-lg group-active:scale-95 transition-transform ${
                        idx === 0
                          ? 'bg-gradient-to-tr from-slate-200 via-white to-slate-400'
                          : 'bg-gradient-to-tr from-amber-600 via-orange-300 to-amber-700'
                      }`}
                    >
                      <div className="p-[2px] rounded-full bg-[#FF6B8B]">
                        <div className="w-16 h-16 rounded-full overflow-hidden bg-white">
                          {renderSeatAvatarImg(seat, 'w-full h-full')}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[9px] font-black shadow border leading-snug ${
                        idx === 0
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
                  className="flex flex-col items-center group"
                >
                  <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/60 bg-white/15 flex flex-col items-center justify-center group-active:scale-95 transition-transform">
                    <Star className="w-5 h-5 text-amber-200" />
                    <span className="text-[9px] font-bold mt-0.5 leading-snug">{t('superstarAvailable')}</span>
                  </div>
                  <span className="mt-2 text-[11px] font-bold text-white/90 tabular-nums">
                    {SUPERSTAR_BASE_COST[2]}P
                  </span>
                </button>
              )}
            </div>
          ))}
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
                      frame={seat.userId === currentUser.id ? 'gold-crown' : seat.frame}
                      vipTier={seat.vipTier}
                      size="sm"
                    />
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white text-[#FF6B8B] text-[9px] font-black flex items-center justify-center shadow">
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
      <div className="relative z-20 px-4 pt-3 pb-4 pb-safe bg-gradient-to-t from-[#CC2E59] via-[#DC3965]/95 to-transparent shrink-0">
        <button
          onClick={() => {
            const emptyTier3 = findPreferredSlotForTier(3);
            openDetailsFor(3, emptyTier3);
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-white text-[#FF6B8B] shadow-xl flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FF6B8B]/15 flex items-center justify-center shrink-0">
              <Star className="w-4 h-4 text-[#FF6B8B] fill-[#FF6B8B]" />
            </div>
            <div className={`${isRtl ? 'text-right' : 'text-left'} min-w-0`}>
              <div className="text-sm font-black leading-snug">{t('superstarCtaTitle')}</div>
              <div className="text-[10px] font-bold text-neutral-500 tabular-nums leading-snug">
                {t('superstarCtaSubtitle', { balance: pointsBalance, days: SUPERSTAR_STAY_DAYS })}
              </div>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-xs font-extrabold flex items-center gap-1 tabular-nums shrink-0 leading-snug">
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
                  <span className="px-2 py-0.5 rounded-lg bg-[#FF6B8B]/10 text-[#FF6B8B] text-[11px] font-extrabold leading-snug">
                    {t('superstarSeatRankLabel', { rank: selectedRank })}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums leading-snug">
                  {t('superstarBalanceLabel')}{' '}
                  <span className="font-extrabold text-[#FF6B8B]">{pointsBalance}P</span>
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
                      className="px-3 py-2 rounded-xl bg-[#FF6B8B]/10 hover:bg-[#FF6B8B]/20 text-[#FF6B8B] text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors leading-snug"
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
                        <CalendarDays className="w-3 h-3 text-[#FF6B8B] shrink-0" />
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
                          ? 'border-[#FF6B8B] bg-[#FF6B8B]/8 dark:bg-[#FF6B8B]/15'
                          : 'border-neutral-100 dark:border-neutral-800 hover:border-neutral-200 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 text-xs font-extrabold leading-snug">
                        {tier === 1 ? (
                          <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : (
                          <Star className="w-3.5 h-3.5 text-[#FF6B8B] shrink-0" />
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
                        ? 'bg-[#FF6B8B] text-white border-[#FF6B8B]'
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
                  className="w-full py-3.5 px-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition-colors tabular-nums flex items-center justify-center gap-2 leading-snug"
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
