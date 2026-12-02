import React, { useState } from 'react';
import { FrameId, UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RewardedAdModal } from './RewardedAdModal';
import { DailySpinWheelModal } from './DailySpinWheelModal';
import {
  captureReferralFromUrl,
  DAILY_SPIN_COOLDOWN_MS,
  DailySpinClaimResult,
  ReferralRedeemResult,
} from '../services/firebaseService';
import {
  ArrowRight,
  Coins,
  Gem,
  Gift,
  Video,
  UserPlus,
  Share2,
  Check,
  Sparkles,
  Flame,
  Copy,
  Link2,
  Loader2,
  AlertCircle,
} from 'lucide-react';

export type StoreTab = 'store' | 'earn' | 'frames';

interface PointsStoreScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  ownedFrames: FrameId[];
  claimedTaskIds: string[];
  monthlyChatPackActive: boolean;
  initialTab?: StoreTab;
  onBack: () => void;
  onOpenLeaderboard: () => void;
  onOpenVipCarousel: () => void;
  onPurchaseMonthlyChatPack: () => void;
  onTopUpPoints: (amount: number) => void;
  onClaimTask: (taskId: string, points: number, label: string) => void;
  onBuyOrEquipFrame: (frameId: FrameId, cost: number, label: string) => void;
  onRedeemReferralCode?: (code: string) => Promise<ReferralRedeemResult>;
  onCompleteVideoAdReward?: () => Promise<void>;
  lastDailySpinAtMs?: number | null;
  onClaimDailySpinReward?: (points: number) => Promise<DailySpinClaimResult>;
  onToast?: (msg: string) => void;
}

const POINTS_PACKAGES = [
  { points: 15000, priceTry: 'TRY 669.99', discount: '75% OFF' },
  { points: 6600, priceTry: 'TRY 334.99', discount: '70% OFF' },
  { points: 1200, priceTry: 'TRY 68.99', discount: '70% OFF' },
  { points: 550, priceTry: 'TRY 109.99', discount: null },
  { points: 100, priceTry: 'TRY 16.99', discount: null },
];

const FREE_EARN_TASKS = [
  {
    id: 'daily-reward',
    title: 'مكافأة يومية',
    subtitle: 'أدر عجلة الحظ كل 24 ساعة واربح حتى 100P',
    points: 100,
    icon: <Gift className="w-5 h-5 text-[#FF6B8B]" />,
    repeatable: true,
  },
  {
    id: 'watch-video',
    title: 'مشاهدة الفيديو',
    subtitle: 'شاهد إعلاناً قصيراً لكسب النقاط فوراً',
    points: 20,
    icon: <Video className="w-5 h-5 text-sky-500" />,
    repeatable: true,
  },
  {
    id: 'invite-friends',
    title: 'دعوة الأصدقاء',
    subtitle: 'شارك كودك واحصل على +200P فور تسجيل صديقك',
    points: 200,
    icon: <UserPlus className="w-5 h-5 text-emerald-500" />,
    repeatable: false,
  },
];

const FRAME_CATALOG: {
  id: FrameId;
  label: string;
  description: string;
  cost: number;
}[] = [
  {
    id: 'pink-rose',
    label: 'إطار الورد الوردي',
    description: 'توهج وردي أنيق يلفت الأنظار في قوائم قريب',
    cost: 400,
  },
  {
    id: 'emerald-glow',
    label: 'إطار الزمرد الأخضر',
    description: 'هالة زمردية راقية تعكس الحضور المميز',
    cost: 800,
  },
  {
    id: 'flame-vip',
    label: 'إطار اللهب المميز',
    description: 'تدرج ناري جريء لحضور قوي في الدردشات',
    cost: 1200,
  },
  {
    id: 'gold-crown',
    label: 'إطار التاج الذهبي',
    description: 'إطار ذهبي مع تاج ملكي فخم فوق صورتك',
    cost: 2000,
  },
  {
    id: 'royal-diamond',
    label: 'إطار الماس الملكي',
    description: 'أرقى إطار ماسي ببريق أزرق فاخر',
    cost: 4500,
  },
];

export const PointsStoreScreen: React.FC<PointsStoreScreenProps> = ({
  currentUser,
  pointsBalance,
  ownedFrames,
  claimedTaskIds,
  monthlyChatPackActive,
  initialTab = 'store',
  onBack,
  onOpenLeaderboard,
  onOpenVipCarousel,
  onPurchaseMonthlyChatPack,
  onTopUpPoints,
  onClaimTask,
  onBuyOrEquipFrame,
  onRedeemReferralCode,
  onCompleteVideoAdReward,
  lastDailySpinAtMs = null,
  onClaimDailySpinReward,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<StoreTab>(initialTab);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemCodeInput, setRedeemCodeInput] = useState(() => captureReferralFromUrl());
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemError, setRedeemError] = useState('');
  const [rewardedAdOpen, setRewardedAdOpen] = useState(false);
  const [isRewardedAdBusy, setIsRewardedAdBusy] = useState(false);
  const [dailyWheelOpen, setDailyWheelOpen] = useState(false);

  const inviteCode = currentUser.inviteCode || currentUser.numericId || currentUser.id;
  const inviteLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${encodeURIComponent(inviteCode)}`
      : '';
  const invitesCount = currentUser.invitesCount ?? 0;

  const canRedeemReferral =
    Boolean(onRedeemReferralCode) &&
    !currentUser.invitedBy &&
    !claimedTaskIds.includes('referral-redeemed') &&
    (typeof currentUser.createdAtMs !== 'number' ||
      Date.now() - currentUser.createdAtMs <= 24 * 60 * 60 * 1000);

  const handleRedeemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRedeemReferralCode) return;
    const clean = redeemCodeInput.trim();
    if (!clean) {
      setRedeemError('يرجى إدخال كود الدعوة أولاً');
      return;
    }
    setRedeemError('');
    setRedeemLoading(true);
    try {
      const res = await onRedeemReferralCode(clean);
      if (res.awarded) {
        setRedeemOpen(false);
        setRedeemCodeInput('');
      } else {
        switch (res.reason) {
          case 'self-referral':
            setRedeemError('لا يمكنك استخدام كود الدعوة الخاص بك');
            break;
          case 'already-redeemed':
            setRedeemError('تم استخدام كود دعوة لهذا الحساب مسبقاً');
            break;
          case 'expired-24h':
            setRedeemError('انتهت مهلة الـ 24 ساعة لاستخدام كود الدعوة بعد التسجيل');
            break;
          case 'device-limit':
            setRedeemError('تم استلام مكافأة دعوة على هذا الجهاز مسبقاً');
            break;
          case 'invalid-code':
            setRedeemError('كود الدعوة غير صحيح أو غير موجود');
            break;
          default:
            setRedeemError('تعذّر التحقق من كود الدعوة، حاول مرة أخرى');
        }
      }
    } finally {
      setRedeemLoading(false);
    }
  };

  const handleCopyInviteCode = () => {
    navigator.clipboard?.writeText(inviteCode).catch(() => {});
    setCopiedInvite(true);
    onToast?.(`تم نسخ كود الدعوة: ${inviteCode}`);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleShareInviteLink = async () => {
    const shareText = `انضم إليّ في تطبيق بزنس (Business)! استخدم كود الدعوة الخاص بي عند التسجيل: ${inviteCode}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'دعوة للانضمام إلى بزنس',
          text: shareText,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(`${shareText}\n${inviteLink}`).catch(() => {});
    onToast?.('تم نسخ رابط الدعوة لمشاركته مع أصدقائك');
  };

  const balanceLabel =
    pointsBalance === 0
      ? 'لديك 0 نقاط'
      : pointsBalance === 1
      ? 'لديك نقطة واحدة'
      : pointsBalance <= 10
      ? `لديك ${pointsBalance} نقاط`
      : `لديك ${pointsBalance.toLocaleString('en-US')} نقطة`;

  return (
    <div className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
      {/* Top Pink Header (#FF6B8B) */}
      <header className="bg-[#FF6B8B] text-white pt-safe shrink-0 shadow-sm">
        <div className="px-4 py-3 flex items-center justify-between">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            aria-label="رجوع"
          >
            <ArrowRight className="w-5 h-5" />
          </button>

          <div className="text-center">
            <h1 className="text-base font-extrabold">النقاط والمتجر</h1>
            <div className="mt-0.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 text-xs font-extrabold tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-200" />
              <span>{balanceLabel}</span>
            </div>
          </div>

          <button
            onClick={onOpenLeaderboard}
            className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            aria-label="ترتيب إرسال الهدايا"
            title="ترتيب إرسال الهدايا"
          >
            <Gift className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div className="grid grid-cols-3 gap-1 px-3 pb-2.5">
          <button
            onClick={() => setActiveTab('store')}
            className={`py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
              activeTab === 'store'
                ? 'bg-white text-[#FF6B8B] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            متجر
          </button>
          <button
            onClick={() => setActiveTab('earn')}
            className={`py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
              activeTab === 'earn'
                ? 'bg-white text-[#FF6B8B] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            اكسب نقاط مجانية
          </button>
          <button
            onClick={() => setActiveTab('frames')}
            className={`py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap ${
              activeTab === 'frames'
                ? 'bg-white text-[#FF6B8B] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            الإطارات
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div
        className={`flex-1 overflow-y-auto pb-28 ${
          activeTab === 'store' ? 'bg-white dark:bg-[#1E1E1E]' : 'p-4 space-y-4'
        }`}
      >
        {activeTab === 'store' && (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {/* 1. VIP Row */}
            <button
              onClick={onOpenVipCarousel}
              className="w-full px-5 py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800 transition-colors"
            >
              <span className="text-base font-extrabold text-neutral-900 dark:text-white">
                VIP
              </span>
              <div className="flex items-center justify-center">
                <Gem className="w-6 h-6 text-[#FF6B8B] fill-[#FF6B8B]/20" />
              </div>
            </button>

            {/* 2. Monthly Chat Package Row */}
            <button
              onClick={onPurchaseMonthlyChatPack}
              className="w-full px-5 py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-neutral-900 dark:text-white">
                  باقة الدردشة الشهرية
                </span>
                {monthlyChatPackActive && (
                  <span className="text-[11px] font-bold text-emerald-600">مفعّلة ✓</span>
                )}
              </div>
              <div className="flex flex-col items-center">
                <span className="px-2 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[10px] font-black leading-none mb-1">
                  HOT!
                </span>
                <Flame className="w-6 h-6 text-[#FF4D4F] fill-[#FF4D4F]" />
              </div>
            </button>

            {/* 3–7. Points Packages (15000, 6600, 1200, 550, 100) */}
            {POINTS_PACKAGES.map((pack) => (
              <button
                key={pack.points}
                onClick={() => onTopUpPoints(pack.points)}
                className="w-full px-5 py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800 transition-colors"
              >
                <span className="text-base font-bold text-neutral-900 dark:text-white tabular-nums">
                  {pack.points} نقاط
                </span>

                <div className="flex flex-col items-end">
                  {pack.discount && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[10px] font-black leading-none mb-1 tabular-nums">
                      {pack.discount}
                    </span>
                  )}
                  <span
                    dir="ltr"
                    className="text-sm font-extrabold text-[#FF6B8B] tabular-nums"
                  >
                    {pack.priceTry}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'earn' && (
          <div className="space-y-2.5">
            <div className="p-3.5 rounded-2xl bg-gradient-to-l from-[#FF6B8B]/12 to-amber-500/10 border border-[#FF6B8B]/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#FF6B8B] shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-neutral-900 dark:text-white">
                    أكمل المهام واجمع نقاطك مجاناً
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    تُضاف النقاط إلى محفظتك فوراً عند إتمام كل مهمة
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-100 dark:border-neutral-800 overflow-hidden">
              {FREE_EARN_TASKS.map((task) => {
                const isInviteTask = task.id === 'invite-friends';
                const isClaimed =
                  !isInviteTask && !task.repeatable && claimedTaskIds.includes(task.id);
                return (
                  <div key={task.id}>
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-neutral-50 dark:bg-[#121212] flex items-center justify-center shrink-0">
                          {task.icon}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white truncate">
                            {task.title}
                          </h4>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                            {task.subtitle}
                          </p>
                        </div>
                      </div>

                      {isInviteTask ? (
                        <button
                          type="button"
                          onClick={() => setInviteOpen((v) => !v)}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 tabular-nums transition-all bg-emerald-500 hover:bg-emerald-600 text-white active:scale-95"
                        >
                          {inviteOpen ? 'إخفاء' : `+${task.points}P`}
                        </button>
                      ) : task.id === 'daily-reward' ? (
                        (() => {
                          const isDailyCooldown = Boolean(
                            lastDailySpinAtMs &&
                              Date.now() < lastDailySpinAtMs + DAILY_SPIN_COOLDOWN_MS
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => setDailyWheelOpen(true)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 tabular-nums transition-all active:scale-95 ${
                                isDailyCooldown
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-900/40'
                                  : 'bg-[#FF6B8B] hover:bg-[#F55579] text-white'
                              }`}
                            >
                              {isDailyCooldown ? 'تم اليوم' : 'أدر العجلة'}
                            </button>
                          );
                        })()
                      ) : task.id === 'watch-video' ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (rewardedAdOpen || isRewardedAdBusy) return;
                            setIsRewardedAdBusy(true);
                            setRewardedAdOpen(true);
                          }}
                          disabled={rewardedAdOpen || isRewardedAdBusy}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 tabular-nums transition-all bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-60 text-white active:scale-95"
                        >
                          {rewardedAdOpen || isRewardedAdBusy ? 'جاري العرض...' : `+${task.points}P`}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            if (!isClaimed) {
                              onClaimTask(task.id, task.points, task.title);
                            }
                          }}
                          disabled={isClaimed}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 tabular-nums transition-all ${
                            isClaimed
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400'
                              : 'bg-[#FF6B8B] hover:bg-[#F55579] text-white active:scale-95'
                          }`}
                        >
                          {isClaimed ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              تم
                            </span>
                          ) : (
                            `+${task.points}P`
                          )}
                        </button>
                      )}
                    </div>

                    {isInviteTask && inviteOpen && (
                      <div className="px-3.5 pb-4 pt-1 bg-emerald-50/60 dark:bg-emerald-950/20 border-t border-emerald-100 dark:border-emerald-900/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#141414] border border-emerald-200/70 dark:border-emerald-800/60">
                          <div>
                            <div className="text-[10px] font-bold text-neutral-400">
                              كود الدعوة الشخصي الخاص بك
                            </div>
                            <div
                              dir="ltr"
                              className="text-sm font-black text-emerald-600 dark:text-emerald-400 tracking-wider tabular-nums"
                            >
                              {inviteCode}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyInviteCode}
                            className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5 shrink-0"
                          >
                            {copiedInvite ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedInvite ? 'تم النسخ' : 'نسخ الكود'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <div
                            dir="ltr"
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-500 truncate flex items-center gap-1.5"
                          >
                            <Link2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span className="truncate">{inviteLink}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleShareInviteLink()}
                            className="px-3.5 py-2 rounded-xl bg-[#FF6B8B] hover:bg-[#F55579] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>مشاركة الرابط</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <span>الأصدقاء المسجلون بكودك:</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 tabular-nums">
                            {invitesCount} صديق
                          </span>
                        </div>

                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                          تُضاف مكافأة +200P إلى رصيدك تلقائياً فور إكمال صديقك لتسجيل حساب جديد باستخدام كودك أو رابط الدعوة، ويحصل صديقك على +50 نقطة ترحيبية.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {canRedeemReferral && (
              <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-neutral-100 dark:border-neutral-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setRedeemOpen((v) => !v);
                    setRedeemError('');
                  }}
                  className="w-full p-3.5 flex items-center justify-between gap-3 text-right hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-pink-50 dark:bg-pink-950/30 flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5 text-[#FF6B8B]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white">
                        هل لديك كود دعوة من صديق؟
                      </h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        أدخل الكود خلال 24 ساعة من التسجيل واحصل على +50P ترحيبية
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#FF6B8B]/10 text-[#FF6B8B] text-xs font-extrabold shrink-0">
                    {redeemOpen ? 'إغلاق' : '+50P'}
                  </span>
                </button>

                {redeemOpen && (
                  <form
                    onSubmit={(e) => void handleRedeemSubmit(e)}
                    className="px-3.5 pb-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={redeemCodeInput}
                        onChange={(e) => {
                          setRedeemCodeInput(e.target.value);
                          setRedeemError('');
                        }}
                        placeholder="أدخل كود صديقك إن وجد"
                        disabled={redeemLoading}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-right text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B] tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={redeemLoading}
                        className="px-4 py-2.5 rounded-xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-60 text-white text-xs font-extrabold shrink-0 flex items-center gap-1.5"
                      >
                        {redeemLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>تفعيل</span>
                      </button>
                    </div>

                    {redeemCodeInput.trim().length >= 4 && !redeemError && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                        <span>تم تطبيق كود الدعوة</span>
                      </div>
                    )}

                    {redeemError && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FF4D4F]">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{redeemError}</span>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'frames' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AvatarWithFrame
                  src={currentUser.avatar}
                  name={currentUser.name}
                  frame={currentUser.frame}
                  size="sm"
                />
                <div>
                  <div className="text-xs font-extrabold text-neutral-900 dark:text-white">
                    إطارك الحالي
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {FRAME_CATALOG.find((f) => f.id === currentUser.frame)?.label ||
                      'بدون إطار'}
                  </div>
                </div>
              </div>
              {currentUser.frame !== 'none' && (
                <button
                  onClick={() => onBuyOrEquipFrame('none', 0, 'بدون إطار')}
                  className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-700 dark:text-neutral-200"
                >
                  إزالة الإطار
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {FRAME_CATALOG.map((frm) => {
                const isOwned =
                  ownedFrames.includes(frm.id) || currentUser.vipTier === 'ultimate';
                const isEquipped = currentUser.frame === frm.id;

                return (
                  <div
                    key={frm.id}
                    className={`p-4 rounded-3xl bg-white dark:bg-[#1E1E1E] border flex flex-col items-center text-center transition-all ${
                      isEquipped
                        ? 'border-[#FF6B8B] ring-2 ring-[#FF6B8B]/20'
                        : 'border-neutral-100 dark:border-neutral-800'
                    }`}
                  >
                    <AvatarWithFrame
                      src={currentUser.avatar}
                      name={currentUser.name}
                      frame={frm.id}
                      size="md"
                    />
                    <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white mt-3">
                      {frm.label}
                    </h4>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2 min-h-[28px]">
                      {frm.description}
                    </p>

                    <button
                      onClick={() => onBuyOrEquipFrame(frm.id, frm.cost, frm.label)}
                      className={`mt-3 w-full py-2 rounded-xl text-xs font-extrabold tabular-nums transition-colors ${
                        isEquipped
                          ? 'bg-emerald-500 text-white'
                          : isOwned
                          ? 'bg-neutral-100 dark:bg-neutral-800 text-[#FF6B8B]'
                          : 'bg-[#FF6B8B] hover:bg-[#F55579] text-white'
                      }`}
                    >
                      {isEquipped
                        ? 'مُفعّل ✓'
                        : isOwned
                        ? 'تفعيل الإطار'
                        : `شراء ${frm.cost}P`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <RewardedAdModal
        open={rewardedAdOpen}
        rewardPoints={20}
        onCompleteReward={async () => {
          if (onCompleteVideoAdReward) {
            await onCompleteVideoAdReward();
          } else {
            onClaimTask('watch-video', 20, 'مشاهدة الفيديو');
          }
        }}
        onClose={() => {
          setRewardedAdOpen(false);
          setIsRewardedAdBusy(false);
        }}
      />

      <DailySpinWheelModal
        open={dailyWheelOpen}
        pointsBalance={pointsBalance}
        lastDailySpinAtMs={lastDailySpinAtMs}
        onClaimDailySpinReward={async (pts) => {
          if (onClaimDailySpinReward) {
            return await onClaimDailySpinReward(pts);
          }
          const nowMs = Date.now();
          if (lastDailySpinAtMs && nowMs < lastDailySpinAtMs + DAILY_SPIN_COOLDOWN_MS) {
            return {
              awarded: false,
              pointsAwarded: 0,
              lastDailySpinAtMs,
              nextEligibleAtMs: lastDailySpinAtMs + DAILY_SPIN_COOLDOWN_MS,
            };
          }
          onClaimTask('daily-reward', pts, 'مكافأة يومية');
          return {
            awarded: true,
            pointsAwarded: pts,
            newPointsBalance: pointsBalance + pts,
            lastDailySpinAtMs: nowMs,
            nextEligibleAtMs: nowMs + DAILY_SPIN_COOLDOWN_MS,
          };
        }}
        onClose={() => setDailyWheelOpen(false)}
      />
    </div>
  );
};
