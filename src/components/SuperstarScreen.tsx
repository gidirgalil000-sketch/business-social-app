import React, { useState } from 'react';
import { UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RankCrown } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import {
  ArrowRight,
  Trophy,
  Star,
  Crown,
  Sparkles,
  Coins,
  Plus,
  X,
  CheckCircle2,
} from 'lucide-react';

export interface SuperstarSeatUser {
  userId: string;
  name: string;
  avatar: string;
  countryCode: string;
  countryFlag: string;
  vipTier: UserProfile['vipTier'];
  frame: UserProfile['frame'];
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
  onOpenLeaderboard: () => void;
  onOpenStore: () => void;
  onSelectUserById: (userId: string) => void;
  onBookSeat: (tier: 1 | 2 | 3, slotIndex: number, cost: number) => boolean;
}

const SEAT_PRICES: Record<1 | 2 | 3, { cost: number; title: string; subtitle: string }> = {
  1: {
    cost: 500,
    title: 'نجم القمة (المستوى 1)',
    subtitle: 'المقعد الذهبي الأكبر في قمة منصة سوبر ستار',
  },
  2: {
    cost: 250,
    title: 'مقعد مميز (المستوى 2)',
    subtitle: 'أحد المقعدين البارزين أسفل نجم القمة مباشرة',
  },
  3: {
    cost: 100,
    title: 'مقعد شبكة النجوم (المستوى 3)',
    subtitle: 'ظهور مميز في شبكة الـ 5 أعمدة لجميع المستخدمين',
  },
};

export const SuperstarScreen: React.FC<SuperstarScreenProps> = ({
  currentUser,
  pointsBalance,
  stageState,
  onBack,
  onOpenLeaderboard,
  onOpenStore,
  onSelectUserById,
  onBookSeat,
}) => {
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<1 | 2 | 3>(3);
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number>(0);

  const openBookingFor = (tier: 1 | 2 | 3, slotIndex: number) => {
    setSelectedTier(tier);
    setSelectedSlotIndex(slotIndex);
    setBookingModalOpen(true);
  };

  const findPreferredSlotForTier = (tier: 1 | 2 | 3): number => {
    if (tier === 1) return 0;
    const list = tier === 2 ? stageState.tier2 : stageState.tier3;
    const emptyIdx = list.findIndex((s) => s === null);
    return emptyIdx >= 0 ? emptyIdx : 0;
  };

  const handleConfirmBooking = () => {
    const cost = SEAT_PRICES[selectedTier].cost;
    const ok = onBookSeat(selectedTier, selectedSlotIndex, cost);
    if (ok) {
      setBookingModalOpen(false);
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
        {seat.name.trim().slice(0, 2)}
      </div>
    );
  };

  const topStar = stageState.tier1;

  return (
    <div className="fixed inset-0 z-40 max-w-[430px] mx-auto flex flex-col bg-gradient-to-b from-[#FF6B8B] via-[#FF7B99] to-[#E8436E] text-white overflow-hidden">
      {/* Subtle Ambient Stage Glows */}
      <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute top-44 right-6 w-24 h-24 rounded-full bg-amber-200/15 blur-2xl" />
      <div className="pointer-events-none absolute bottom-28 left-4 w-32 h-32 rounded-full bg-pink-200/15 blur-2xl" />

      {/* Top Header (#FF6B8B) */}
      <header className="relative z-10 pt-safe px-4 py-3 flex items-center justify-between shrink-0">
        {/* Back Button on Right (RTL start) */}
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center hover:bg-white/30 active:scale-95 transition-all"
          aria-label="رجوع"
        >
          <ArrowRight className="w-5 h-5 text-white" />
        </button>

        {/* Title in Center */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-200 fill-amber-200" />
            <h1 className="text-lg font-black tracking-tight text-white drop-shadow-xs">
              سوبر ستار
            </h1>
            <Sparkles className="w-4 h-4 text-amber-200 fill-amber-200" />
          </div>
          <span className="text-[10px] font-bold text-white/85">منصة النجوم المتألقين</span>
        </div>

        {/* Prominent Trophy/Leaderboard Icon on Top-Left (RTL end) */}
        <button
          onClick={onOpenLeaderboard}
          className="h-10 px-3 rounded-full bg-amber-400/25 border border-amber-200/80 shadow-md backdrop-blur-xs flex items-center gap-1.5 hover:bg-amber-400/35 active:scale-95 transition-all"
          aria-label="ترتيب إرسال الهدايا"
          title="ترتيب إرسال الهدايا"
        >
          <Trophy className="w-4 h-4 text-amber-200 fill-amber-300/40" />
          <span className="text-[11px] font-extrabold text-amber-50">الترتيب</span>
        </button>
      </header>

      {/* 3-Tier Superstar Stage */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-2 pb-28">
        {/* TIER 1: Large Top Star with Golden Frame */}
        <div className="flex flex-col items-center pt-2">
          {topStar ? (
            <button
              onClick={() =>
                topStar.userId === currentUser.id
                  ? openBookingFor(1, 0)
                  : onSelectUserById(topStar.userId)
              }
              className="group flex flex-col items-center focus:outline-none"
            >
              <div className="relative">
                {/* Golden Crown Above */}
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 drop-shadow-md">
                  <RankCrown rank={1} className="w-10 h-10" />
                </div>

                {/* Radiant Golden Halo */}
                <div className="p-[4px] rounded-full bg-gradient-to-tr from-amber-500 via-yellow-200 to-amber-600 shadow-[0_0_28px_rgba(255,215,0,0.65)] group-active:scale-95 transition-transform">
                  <div className="p-[3px] rounded-full bg-[#FF6B8B]">
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-white">
                      {renderSeatAvatarImg(topStar, 'w-full h-full')}
                    </div>
                  </div>
                </div>

                {/* Top Star Ribbon Pill */}
                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-amber-950 text-[10px] font-black shadow-md border border-yellow-100 whitespace-nowrap flex items-center gap-1">
                  <Crown className="w-3 h-3 fill-amber-900" />
                  <span>نجم القمة</span>
                </div>
              </div>

              <div className="mt-4 flex flex-col items-center gap-1">
                <span className="text-sm font-black text-white drop-shadow-xs">
                  {topStar.name}
                </span>
                <CountryFlag
                  code={topStar.countryCode}
                  flag={topStar.countryFlag}
                  size="sm"
                />
              </div>
              {topStar.userId === currentUser.id && (
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/25 text-[10px] font-extrabold text-amber-100">
                  مقعدك الحالي
                </span>
              )}
            </button>
          ) : (
            <button
              onClick={() => openBookingFor(1, 0)}
              className="flex flex-col items-center"
            >
              <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-200 bg-white/15 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(255,215,0,0.3)]">
                <Crown className="w-7 h-7 text-amber-200 mb-1" />
                <span className="text-[11px] font-extrabold">متاح</span>
              </div>
              <span className="mt-2 text-xs font-bold text-amber-100">احجز القمة (500P)</span>
            </button>
          )}
        </div>

        {/* TIER 2: Two Featured Seats Below Top Star */}
        <div className="mt-6 grid grid-cols-2 gap-5 max-w-[270px] mx-auto">
          {stageState.tier2.map((seat, idx) => (
            <div key={idx} className="flex flex-col items-center">
              {seat ? (
                <button
                  onClick={() =>
                    seat.userId === currentUser.id
                      ? openBookingFor(2, idx)
                      : onSelectUserById(seat.userId)
                  }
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
                      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[9px] font-black shadow whitespace-nowrap border ${
                        idx === 0
                          ? 'bg-slate-100 text-slate-800 border-white'
                          : 'bg-amber-200 text-amber-950 border-amber-100'
                      }`}
                    >
                      مقعد مميز #{idx + 2}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-col items-center gap-1 max-w-[120px]">
                    <span className="text-xs font-extrabold text-white truncate max-w-full">
                      {seat.name}
                    </span>
                    <CountryFlag code={seat.countryCode} flag={seat.countryFlag} size="xs" />
                  </div>
                </button>
              ) : (
                <button
                  onClick={() => openBookingFor(2, idx)}
                  className="flex flex-col items-center group"
                >
                  <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/60 bg-white/15 flex flex-col items-center justify-center group-active:scale-95 transition-transform">
                    <Star className="w-5 h-5 text-amber-200" />
                    <span className="text-[9px] font-bold mt-0.5">متاح</span>
                  </div>
                  <span className="mt-2 text-[11px] font-bold text-white/90">250P</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Section Divider */}
        <div className="mt-7 mb-3.5 flex items-center gap-3 px-2">
          <div className="flex-1 h-px bg-white/25" />
          <span className="text-[11px] font-extrabold text-white/95 flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-amber-200 fill-amber-200" />
            <span>نجوم المنصة</span>
          </span>
          <div className="flex-1 h-px bg-white/25" />
        </div>

        {/* TIER 3: 5-Column Star Grid */}
        <div className="grid grid-cols-5 gap-x-2 gap-y-4 px-1">
          {stageState.tier3.map((seat, idx) => (
            <div key={idx} className="flex flex-col items-center">
              {seat ? (
                <button
                  onClick={() =>
                    seat.userId === currentUser.id
                      ? openBookingFor(3, idx)
                      : onSelectUserById(seat.userId)
                  }
                  className="flex flex-col items-center group w-full"
                >
                  <div className="relative">
                    <AvatarWithFrame
                      src={seat.avatar}
                      name={seat.name}
                      frame={seat.userId === currentUser.id ? 'gold-crown' : seat.frame}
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
                  onClick={() => openBookingFor(3, idx)}
                  className="flex flex-col items-center group w-full"
                >
                  <div className="w-11 h-11 rounded-full border-2 border-dashed border-white/60 bg-white/15 hover:bg-white/25 flex items-center justify-center group-active:scale-95 transition-all">
                    <Plus className="w-4 h-4 text-white" />
                  </div>
                  <span className="mt-1.5 text-[10px] font-bold text-white/90">متاح</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Sticky CTA Bar: Reserve a Seat with Points */}
      <div className="relative z-20 px-4 pt-3 pb-4 pb-safe bg-gradient-to-t from-[#CC2E59] via-[#DC3965]/95 to-transparent shrink-0">
        <button
          onClick={() => {
            const defaultSlot = findPreferredSlotForTier(3);
            openBookingFor(3, defaultSlot);
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-white text-[#FF6B8B] shadow-xl flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#FF6B8B]/15 flex items-center justify-center">
              <Star className="w-4 h-4 text-[#FF6B8B] fill-[#FF6B8B]" />
            </div>
            <div className="text-right">
              <div className="text-sm font-black leading-tight">احجز مقعدك بالنقاط</div>
              <div className="text-[10px] font-bold text-neutral-500">
                تألق في منصة سوبر ستار الآن
              </div>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-xs font-extrabold flex items-center gap-1 tabular-nums">
            <Coins className="w-3.5 h-3.5 text-amber-200" />
            <span>من 100P</span>
          </div>
        </button>
      </div>

      {/* Seat Reservation Bottom Sheet Modal */}
      {bookingModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setBookingModalOpen(false)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-white rounded-t-3xl sm:rounded-3xl p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <h3 className="text-base font-extrabold">حجز مقعد في منصة سوبر ستار</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                  رصيدك الحالي:{' '}
                  <span className="font-extrabold text-[#FF6B8B]">{pointsBalance}P</span>
                </p>
              </div>
              <button
                onClick={() => setBookingModalOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-2.5">
              {([1, 2, 3] as const).map((tier) => {
                const info = SEAT_PRICES[tier];
                const isSelected = selectedTier === tier;
                return (
                  <button
                    key={tier}
                    onClick={() => {
                      setSelectedTier(tier);
                      setSelectedSlotIndex(findPreferredSlotForTier(tier));
                    }}
                    className={`w-full p-3.5 rounded-2xl border-2 text-right flex items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? 'border-[#FF6B8B] bg-[#FF6B8B]/5 dark:bg-[#FF6B8B]/10'
                        : 'border-neutral-100 dark:border-neutral-800 hover:border-neutral-200 dark:hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          tier === 1
                            ? 'bg-amber-100 text-amber-600'
                            : tier === 2
                            ? 'bg-rose-100 text-[#FF6B8B]'
                            : 'bg-purple-100 text-purple-600'
                        }`}
                      >
                        {tier === 1 ? (
                          <Crown className="w-5 h-5" />
                        ) : (
                          <Star className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold flex items-center gap-1.5">
                          <span>{info.title}</span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-[#FF6B8B] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {info.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 text-xs font-black tabular-nums shrink-0">
                      {info.cost}P
                    </span>
                  </button>
                );
              })}
            </div>

            {pointsBalance >= SEAT_PRICES[selectedTier].cost ? (
              <button
                onClick={handleConfirmBooking}
                className="w-full py-3.5 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white font-extrabold text-sm shadow-md transition-colors tabular-nums"
              >
                تأكيد الحجز مقابل {SEAT_PRICES[selectedTier].cost}P
              </button>
            ) : (
              <div className="space-y-2">
                <div className="text-center text-xs font-bold text-[#FF4D4F]">
                  رصيدك الحالي ({pointsBalance}P) غير كافٍ لحجز هذا المقعد (
                  {SEAT_PRICES[selectedTier].cost}P)
                </div>
                <button
                  onClick={() => {
                    setBookingModalOpen(false);
                    onOpenStore();
                  }}
                  className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-md transition-colors"
                >
                  شحن النقاط أو كسب نقاط مجانية
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
