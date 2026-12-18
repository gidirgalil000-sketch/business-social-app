import React, { useEffect, useState } from 'react';
import { FrameId, UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RewardedAdModal } from './RewardedAdModal';
import { DailySpinWheelModal } from './DailySpinWheelModal';
import { useLocalizedStoreCatalog } from '../utils/storePricing';
import { TranslationKey, useI18n } from '../i18n/index.tsx';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { isExclusiveVipWingFrame, resolveEffectiveDisplayFrame } from '../utils/vipPriority';
import { isAndroidNativeAdMobSupported, showAdMobRewardedVideoAd } from '../services/admobService';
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
  initialTab?: StoreTab;
  onBack: () => void;
  onOpenVipCarousel: () => void;
  onTopUpPoints: (amount: number) => void;
  onClaimTask: (taskId: string, points: number, label: string) => void;
  onBuyOrEquipFrame: (frameId: FrameId, cost: number, label: string) => void;
  onRedeemReferralCode?: (code: string) => Promise<ReferralRedeemResult>;
  onCompleteVideoAdReward?: () => Promise<void>;
  lastDailySpinAtMs?: number | null;
  onClaimDailySpinReward?: (points: number) => Promise<DailySpinClaimResult>;
  onToast?: (msg: string) => void;
}


const FREE_EARN_TASKS = [
  {
    id: 'daily-reward',
    title: 'مكافأة يومية',
    subtitle: 'أدر عجلة الحظ كل 24 ساعة واربح حتى 100P',
    points: 100,
    icon: <Gift className="w-5 h-5 text-[#FB176C]" />,
    repeatable: true,
  },
  {
    id: 'watch-video',
    title: 'مشاهدة الفيديو',
    subtitle: 'شاهد إعلاناً قصيراً لكسب النقاط فوراً',
    points: 5,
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
  titleKey: TranslationKey;
  descKey: TranslationKey;
  cost: number;
  cardSurfaceClass: string;
  buyBtnClass: string;
}[] = [
  {
    id: 'pink-rose',
    titleKey: 'framePinkTitle',
    descKey: 'framePinkDesc',
    cost: 400,
    cardSurfaceClass:
      'bg-gradient-to-b from-rose-50/60 via-white to-white dark:from-rose-950/20 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-rose-100/80 dark:border-rose-900/30',
    buyBtnClass: 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white',
  },
  {
    id: 'emerald-glow',
    titleKey: 'frameEmeraldTitle',
    descKey: 'frameEmeraldDesc',
    cost: 800,
    cardSurfaceClass:
      'bg-gradient-to-b from-emerald-50/60 via-white to-white dark:from-emerald-950/20 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-emerald-100/80 dark:border-emerald-900/30',
    buyBtnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  {
    id: 'flame-vip',
    titleKey: 'frameFlameTitle',
    descKey: 'frameFlameDesc',
    cost: 1200,
    cardSurfaceClass:
      'bg-gradient-to-b from-orange-50/70 via-white to-white dark:from-orange-950/25 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-orange-200/70 dark:border-orange-900/35',
    buyBtnClass:
      'bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white',
  },
  {
    id: 'gold-crown',
    titleKey: 'frameGoldTitle',
    descKey: 'frameGoldDesc',
    cost: 2000,
    cardSurfaceClass:
      'bg-gradient-to-b from-amber-50/75 via-white to-white dark:from-amber-950/25 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-amber-200/75 dark:border-amber-900/40',
    buyBtnClass:
      'bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white',
  },
  {
    id: 'royal-galaxy',
    titleKey: 'frameGalaxyTitle',
    descKey: 'frameGalaxyDesc',
    cost: 3000,
    cardSurfaceClass:
      'bg-gradient-to-b from-violet-50/80 via-white to-white dark:from-violet-950/30 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-violet-200/75 dark:border-violet-800/45',
    buyBtnClass:
      'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white',
  },
  {
    id: 'royal-diamond',
    titleKey: 'frameDiamondTitle',
    descKey: 'frameDiamondDesc',
    cost: 4500,
    cardSurfaceClass:
      'bg-gradient-to-b from-sky-50/80 via-white to-white dark:from-sky-950/30 dark:via-[#1E1E1E] dark:to-[#1E1E1E] border-sky-200/80 dark:border-sky-800/45',
    buyBtnClass:
      'bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white',
  },
];

export const PointsStoreScreen: React.FC<PointsStoreScreenProps> = ({
  currentUser,
  pointsBalance,
  ownedFrames,
  claimedTaskIds,
  initialTab = 'store',
  onBack,
  onOpenVipCarousel,
  onTopUpPoints,
  onClaimTask,
  onBuyOrEquipFrame,
  onRedeemReferralCode,
  onCompleteVideoAdReward,
  lastDailySpinAtMs = null,
  onClaimDailySpinReward,
  onToast,
}) => {
  const { t, dir, isRtl } = useI18n();
  const [activeTab, setActiveTab] = useState<StoreTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemCodeInput, setRedeemCodeInput] = useState(() => captureReferralFromUrl());
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemError, setRedeemError] = useState('');
  const [rewardedAdOpen, setRewardedAdOpen] = useState(false);
  const [isRewardedAdBusy, setIsRewardedAdBusy] = useState(false);
  const [dailyWheelOpen, setDailyWheelOpen] = useState(false);

  useRegisterBackHandler(inviteOpen, () => setInviteOpen(false), 56);
  useRegisterBackHandler(redeemOpen, () => setRedeemOpen(false), 56);

  const { pointsPackages } = useLocalizedStoreCatalog(currentUser.countryCode);

  const localizedTasks = [
    {
      ...FREE_EARN_TASKS[0],
      title: t('storeTaskDailyTitle'),
      subtitle: t('storeTaskDailySubtitle'),
    },
    {
      ...FREE_EARN_TASKS[1],
      title: t('storeTaskVideoTitle'),
      subtitle: t('storeTaskVideoSubtitle'),
    },
    {
      ...FREE_EARN_TASKS[2],
      title: t('storeTaskInviteTitle'),
      subtitle: t('storeTaskInviteSubtitle'),
    },
  ];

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
      setRedeemError(t('storeRedeemErrEmpty'));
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
            setRedeemError(t('storeRedeemErrSelf'));
            break;
          case 'already-redeemed':
            setRedeemError(t('storeRedeemErrAlready'));
            break;
          case 'expired-24h':
            setRedeemError(t('storeRedeemErrExpired'));
            break;
          case 'device-limit':
            setRedeemError(t('storeRedeemErrDevice'));
            break;
          case 'invalid-code':
            setRedeemError(t('storeRedeemErrInvalid'));
            break;
          default:
            setRedeemError(t('storeRedeemErrFallback'));
        }
      }
    } finally {
      setRedeemLoading(false);
    }
  };

  const handleCopyInviteCode = () => {
    navigator.clipboard?.writeText(inviteCode).catch(() => {});
    setCopiedInvite(true);
    onToast?.(t('storeCopyInviteToast', { code: inviteCode }));
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleShareInviteLink = async () => {
    const shareText = t('storeShareText', { code: inviteCode });
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: t('storeShareTitle'),
          text: shareText,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(`${shareText}\n${inviteLink}`).catch(() => {});
    onToast?.(t('storeShareCopiedToast'));
  };

  const handleWatchVideoAdClick = async () => {
    if (rewardedAdOpen || isRewardedAdBusy) return;

    if (!isAndroidNativeAdMobSupported()) {
      onToast?.('الإعلانات بمكافأة متاحة حصرياً عبر تطبيق الأندرويد');
      return;
    }

    setIsRewardedAdBusy(true);
    try {
      const result = await showAdMobRewardedVideoAd();
      if (result.rewarded) {
        if (onCompleteVideoAdReward) {
          await onCompleteVideoAdReward();
        } else {
          onClaimTask('watch-video', 5, t('storeTaskVideoTitle'));
        }
      } else if (result.reason === 'dismissed') {
        onToast?.(t('adWatchFullToEarn'));
      } else {
        onToast?.(t('adRewardLoadFailed'));
      }
    } catch {
      onToast?.(t('adRewardLoadFailed'));
    } finally {
      setIsRewardedAdBusy(false);
    }
  };

  const balanceLabel =
    pointsBalance === 0
      ? t('storeBalanceZero')
      : pointsBalance === 1
      ? t('storeBalanceOne')
      : t('storeBalanceMany', { count: pointsBalance.toLocaleString('en-US') });

  return (
    <div dir={dir} className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
      {/* Top Brand Gradient Header */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 shrink-0 shadow-sm">
        <div className="px-4 py-3 flex items-center justify-between">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            aria-label={t('back')}
          >
            <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
          </button>

          <div className="text-center px-2">
            <h1 className="text-base font-extrabold">{t('storeTitle')}</h1>
            <div className="mt-0.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 text-xs font-extrabold tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>{balanceLabel}</span>
            </div>
          </div>

          <div className="w-10 h-10" aria-hidden="true" />
        </div>

        {/* 3 Main Tabs */}
        <div className="grid grid-cols-3 gap-1 px-3 pb-2.5">
          <button
            onClick={() => setActiveTab('store')}
            className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-colors text-center leading-snug ${
              activeTab === 'store'
                ? 'bg-white text-[#FB176C] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            {t('storeTabStore')}
          </button>
          <button
            onClick={() => setActiveTab('earn')}
            className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-colors text-center leading-snug ${
              activeTab === 'earn'
                ? 'bg-white text-[#FB176C] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            {t('storeTabEarn')}
          </button>
          <button
            onClick={() => setActiveTab('frames')}
            className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-colors text-center leading-snug ${
              activeTab === 'frames'
                ? 'bg-white text-[#FB176C] shadow-xs'
                : 'bg-white/15 text-white hover:bg-white/20'
            }`}
          >
            {t('storeTabFrames')}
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
                <Gem className="w-6 h-6 text-[#FB176C] fill-[#FB176C]/20" />
              </div>
            </button>

            {/* 2–6. Points Packages (100, 550, 1200 Best Value, 6600, 15000) */}
            {pointsPackages.map((pack) => (
              <button
                key={pack.points}
                type="button"
                onClick={() => {
                  onToast?.('قريباً — بوابة الدفع الإلكتروني قيد التفعيل، ترقبوا الإطلاق قريباً!');
                }}
                className={`w-full px-5 py-4 flex items-center justify-between transition-colors ${
                  pack.bestValue
                    ? 'bg-gradient-to-l from-[#FB176C]/10 via-[#FB4E36]/5 to-transparent dark:from-[#FB176C]/18 dark:via-[#FB4E36]/8 ring-1 ring-inset ring-[#FB176C]/30 hover:bg-[#FB176C]/15 active:bg-[#FB176C]/20'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-bold text-neutral-900 dark:text-white tabular-nums">
                    {pack.points} {t('storePointsUnit')}
                  </span>
                  {pack.bestValue && (
                    <span className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-[10px] font-extrabold leading-tight">
                      {t('storeBestValue')}
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-end">
                  {pack.discount && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[10px] font-black leading-none mb-1 tabular-nums">
                      {pack.discount}
                    </span>
                  )}
                  <span
                    dir="ltr"
                    className="text-sm font-extrabold text-[#FB176C] tabular-nums"
                  >
                    {pack.priceDisplay}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'earn' && (
          <div className="space-y-2.5">
            <div className="p-3.5 rounded-2xl bg-gradient-to-l from-[#FB176C]/10 to-[#FEA804]/10 border border-[#FB176C]/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#FB176C] shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('storeEarnBannerTitle')}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                    {t('storeEarnBannerSubtitle')}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-100 dark:border-neutral-800 overflow-hidden">
              {localizedTasks.map((task) => {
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
                          <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                            {task.title}
                          </h4>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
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
                          {inviteOpen ? t('hide') : `+${task.points}P`}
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
                                  : 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white'
                              }`}
                            >
                              {isDailyCooldown ? t('storeTaskDailyDone') : t('storeTaskDailyBtn')}
                            </button>
                          );
                        })()
                      ) : task.id === 'watch-video' ? (
                        <button
                          type="button"
                          onClick={() => {
                            void handleWatchVideoAdClick();
                          }}
                          disabled={rewardedAdOpen || isRewardedAdBusy}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 tabular-nums transition-all bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white active:scale-95"
                        >
                          {rewardedAdOpen || isRewardedAdBusy ? t('storeLoadingAd') : `+${task.points}P`}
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
                              : 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white active:scale-95'
                          }`}
                        >
                          {isClaimed ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              {t('done')}
                            </span>
                          ) : (
                            `+${task.points}P`
                          )}
                        </button>
                      )}
                    </div>

                    {isInviteTask && inviteOpen && (
                      <div className="px-3.5 pb-4 pt-2 bg-emerald-50/60 dark:bg-emerald-950/20 border-t border-emerald-100 dark:border-emerald-900/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#141414] border border-emerald-200/70 dark:border-emerald-800/60">
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-neutral-400 leading-snug">
                              {t('storeInviteYourCode')}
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
                            className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5 shrink-0 leading-snug"
                          >
                            {copiedInvite ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{copiedInvite ? t('storeCopied') : t('storeCopyCode')}</span>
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
                            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 leading-snug"
                          >
                            <Share2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('storeShareLink')}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 leading-snug">
                          <span>{t('storeFriendsJoinedLabel')}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                            {t('storeFriendsCount', { count: invitesCount })}
                          </span>
                        </div>

                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                          {t('storeInviteRewardNote')}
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
                  className={`w-full p-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors ${isRtl ? 'text-right' : 'text-left'}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-pink-50 dark:bg-pink-950/30 flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5 text-[#FB176C]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                        {t('storeHaveInviteQuestion')}
                      </h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                        {t('storeHaveInviteHint')}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#FB176C]/10 text-[#FB176C] text-xs font-extrabold shrink-0 leading-snug">
                    {redeemOpen ? t('close') : '+50P'}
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
                        placeholder={t('inviteCodePlaceholder')}
                        disabled={redeemLoading}
                        className={`flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C] tabular-nums ${isRtl ? 'text-right' : 'text-left'}`}
                      />
                      <button
                        type="submit"
                        disabled={redeemLoading}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold shrink-0 flex items-center gap-1.5 leading-snug"
                      >
                        {redeemLoading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                        <span>{t('storeActivateBtn')}</span>
                      </button>
                    </div>

                    {redeemCodeInput.trim().length >= 4 && !redeemError && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 leading-snug">
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                        <span>{t('inviteCodeApplied')}</span>
                      </div>
                    )}

                    {redeemError && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FF4D4F] leading-snug">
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

        {activeTab === 'frames' && (() => {
          const effectiveCurrentFrame = resolveEffectiveDisplayFrame({
            frame: currentUser.frame,
            vipTier: currentUser.vipTier,
            hasCustomStoreFrame: currentUser.hasCustomStoreFrame,
            isOfficialSupport: currentUser.isOfficialSupport,
          });
          const canResetToDefault =
            effectiveCurrentFrame !== 'none' && !isExclusiveVipWingFrame(effectiveCurrentFrame);

          return (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="pt-1 shrink-0">
                  <AvatarWithFrame
                    src={currentUser.avatar}
                    name={currentUser.name}
                    frame={currentUser.frame}
                    vipTier={currentUser.vipTier}
                    hasCustomStoreFrame={currentUser.hasCustomStoreFrame}
                    size="sm"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('storeCurrentFrame')}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug truncate">
                    {(() => {
                      if (effectiveCurrentFrame === 'vip-wings') return t('vipFeatureFrameVip');
                      if (effectiveCurrentFrame === 'svip-wings') return t('vipFeatureFrameSvip');
                      if (effectiveCurrentFrame === 'ultimate-wings') return t('vipFeatureFrameUltimate');
                      const active = FRAME_CATALOG.find((f) => f.id === effectiveCurrentFrame);
                      if (active) return t(active.titleKey);
                      return t('storeNoFrame');
                    })()}
                  </div>
                </div>
              </div>
              {canResetToDefault && (
                <button
                  type="button"
                  onClick={() => onBuyOrEquipFrame('none', 0, t('storeNoFrame'))}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-950/35 border border-neutral-200/80 dark:border-neutral-700 text-[11px] font-bold text-neutral-700 dark:text-neutral-200 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 whitespace-nowrap leading-snug"
                >
                  {t('storeRemoveFrame')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {FRAME_CATALOG.map((frm) => {
                const isOwned =
                  ownedFrames.includes(frm.id) || currentUser.vipTier === 'ultimate';
                const isEquipped = effectiveCurrentFrame === frm.id;
                const frameTitle = t(frm.titleKey);
                const frameDesc = t(frm.descKey);

                return (
                  <div
                    key={frm.id}
                    className={`p-4 rounded-3xl border flex flex-col items-center text-center transition-all ${
                      frm.cardSurfaceClass
                    } ${
                      isEquipped
                        ? 'border-[#FB176C] ring-2 ring-[#FB176C]/25'
                        : ''
                    }`}
                  >
                    <div className="pt-1.5 pb-0.5">
                      <AvatarWithFrame
                        src={currentUser.avatar}
                        name={currentUser.name}
                        frame={frm.id}
                        size="md"
                      />
                    </div>
                    <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white mt-3 leading-snug">
                      {frameTitle}
                    </h4>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2 min-h-[30px] leading-relaxed">
                      {frameDesc}
                    </p>

                    <button
                      type="button"
                      onClick={() => onBuyOrEquipFrame(frm.id, frm.cost, frameTitle)}
                      className={`mt-3 w-full min-h-[40px] py-2 px-2 rounded-xl text-xs font-extrabold tabular-nums transition-colors whitespace-nowrap leading-snug ${
                        isEquipped
                          ? 'bg-emerald-500 text-white'
                          : isOwned
                          ? 'bg-neutral-100 dark:bg-neutral-800 text-[#FB176C] hover:bg-neutral-200/70 dark:hover:bg-neutral-700/70'
                          : frm.buyBtnClass
                      }`}
                    >
                      {isEquipped
                        ? `${t('storeFrameEquipped')} ✓`
                        : isOwned
                        ? t('storeFrameEquip')
                        : t('storeFrameBuy', { cost: frm.cost })}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          );
        })()}
      </div>

      <RewardedAdModal
        open={rewardedAdOpen}
        rewardPoints={5}
        onCompleteReward={async () => {
          if (onCompleteVideoAdReward) {
            await onCompleteVideoAdReward();
          } else {
            onClaimTask('watch-video', 5, t('storeTaskVideoTitle'));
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
          onClaimTask('daily-reward', pts, t('storeTaskDailyTitle'));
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
