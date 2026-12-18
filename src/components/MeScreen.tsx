import React, { useEffect, useState } from 'react';
import {
  FrameId,
  PermissionState,
  UserProfile,
  VipTierId,
} from '../types/app';
import { VIP_FEATURE_ROWS } from '../data/mockData';
import { useLocalizedStoreCatalog, VipBillingDuration } from '../utils/storePricing';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, LegalDocKind, LegalDocModal, VipBadge } from './SharedModals';
import { PointsStoreScreen, StoreTab } from './PointsStoreScreen';
import { EditInfoScreen } from './EditInfoScreen';
import { SuperstarScreen, SuperstarStageState } from './SuperstarScreen';
import { CountryFlag } from './CountryFlag';
import { PWAInstallButton } from './PWAInstallButton';
import { LocationPickerModal } from './LocationPickerModal';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { SUPPORTED_LANGUAGES, TranslationKey, useI18n } from '../i18n/index.tsx';
import { getLocalizedCountryName } from '../data/countries';
import { formatCooldownClock } from '../utils/geolocation';
import { getExclusiveVipFrameId } from '../utils/vipPriority';
import {
  Copy,
  Check,
  Pencil,
  Sparkles,
  Trophy,
  Coins,
  Settings,
  Crown,
  Lock,
  ArrowRight,
  Moon,
  Sun,
  LogOut,
  Trash2,
  ShieldCheck,
  X,
  Gem,
  SlidersHorizontal,
  Shield,
  Volume2,
  VolumeX,
  BellRing,
  Gift,
  Flame,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Mail,
  Clock,
  Navigation,
  Globe,
  Ban,
} from 'lucide-react';
import {
  changeUserPasswordInFirestoreAuth,
  CUSTOM_LOCATION_COOLDOWN_MS,
  CustomLocationUpdateResult,
  DailySpinClaimResult,
  formatSmartLastSeen,
  getCurrentAuthUserEmail,
  isOnlineStatusHidden,
  isUserActivelyOnline,
  ReferralRedeemResult,
  sendPasswordResetEmailInFirebaseAuth,
} from '../services/firebaseService';

interface MeScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  darkMode: boolean;
  permissions: PermissionState;
  superstarStage: SuperstarStageState;
  ownedFrames: FrameId[];
  claimedTaskIds: string[];
  vipCarouselOpenExternal: boolean;
  walletModalOpenExternal: boolean;
  editInfoOpenExternal?: boolean;
  onCloseVipCarouselExternal: () => void;
  onCloseWalletModalExternal: () => void;
  onCloseEditInfoExternal?: () => void;
  onUpdateProfile: (
    updated: UserProfile,
    options?: { silentToast?: boolean }
  ) => Promise<void> | void;
  onBuyOrEquipFrame: (frame: FrameId, cost: number, label: string) => void;
  onPurchaseVip: (tier: Exclude<VipTierId, 'none'>) => void;
  onClaimTask: (taskId: string, points: number, label: string) => void;
  onTopUpPoints: (amount: number) => void;
  onBookSuperstarSeat: (tier: 1 | 2 | 3, slotIndex: number, cost: number) => Promise<boolean>;
  onCleanupExpiredSuperstarSeats?: (seatIds: string[]) => void;
  onToggleDarkMode: () => void;
  onSelectUserById: (userId: string) => void;
  onLogout: () => void;
  onDeleteAccount: () => Promise<void> | void;
  onToast: (msg: string) => void;
  canAccessAdmin?: boolean;
  isDemoMode?: boolean;
  onOpenAdminDashboard?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  browserNotifPermission?: NotificationPermission | 'unsupported';
  onRequestBrowserNotif?: () => void;
  onRedeemReferralCode?: (code: string) => Promise<ReferralRedeemResult>;
  onCompleteVideoAdReward?: () => Promise<void>;
  lastDailySpinAtMs?: number | null;
  onClaimDailySpinReward?: (points: number) => Promise<DailySpinClaimResult>;
  isSyncingLocation?: boolean;
  onConfirmCustomLocation?: (coords: {
    latitude: number;
    longitude: number;
    city?: string;
    countryCode?: string;
    countryNameAr?: string;
    countryFlag?: string;
  }) => Promise<CustomLocationUpdateResult | void>;
  onResetToRealGps?: () => Promise<void> | void;
  blockedUsers?: UserProfile[];
  onUnblockUser?: (userId: string) => void | Promise<void>;
  ownPhotoLikeCounts?: Record<string, number>;
}

type MeSubScreen = null | 'superstar' | 'edit' | 'settings' | 'store';

export const MeScreen: React.FC<MeScreenProps> = ({
  currentUser,
  pointsBalance,
  darkMode,
  permissions,
  superstarStage,
  ownedFrames,
  claimedTaskIds,
  vipCarouselOpenExternal,
  walletModalOpenExternal,
  editInfoOpenExternal = false,
  onCloseVipCarouselExternal,
  onCloseWalletModalExternal,
  onCloseEditInfoExternal,
  onUpdateProfile,
  onBuyOrEquipFrame,
  onPurchaseVip,
  onClaimTask,
  onTopUpPoints,
  onBookSuperstarSeat,
  onCleanupExpiredSuperstarSeats,
  onToggleDarkMode,
  onSelectUserById,
  onLogout,
  onDeleteAccount,
  onToast,
  canAccessAdmin = false,
  isDemoMode = false,
  onOpenAdminDashboard,
  soundEnabled = true,
  onToggleSound,
  browserNotifPermission = 'default',
  onRequestBrowserNotif,
  onRedeemReferralCode,
  onCompleteVideoAdReward,
  lastDailySpinAtMs = null,
  onClaimDailySpinReward,
  isSyncingLocation = false,
  onConfirmCustomLocation,
  onResetToRealGps,
  blockedUsers = [],
  onUnblockUser,
  ownPhotoLikeCounts,
}) => {
  const { t, dir, preference: languagePreference, language, detectedLanguage, setLanguagePreference, isRtl } =
    useI18n();
  const [subScreen, setSubScreen] = useState<MeSubScreen>(null);
  const [storeInitialTab, setStoreInitialTab] = useState<StoreTab>('store');
  const [copiedId, setCopiedId] = useState(false);

  // Local modals
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [activeVipSlide, setActiveVipSlide] = useState<0 | 1 | 2>(0);
  const [vipModalStep, setVipModalStep] = useState<'overview' | 'plan'>('overview');
  const [selectedBillingDuration, setSelectedBillingDuration] =
    useState<VipBillingDuration>('yearly');
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocKind | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [blockedModalOpen, setBlockedModalOpen] = useState(false);
  const [unblockingUserId, setUnblockingUserId] = useState<string | null>(null);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationCooldownAlertOpen, setLocationCooldownAlertOpen] = useState(false);
  const [cooldownTickMs, setCooldownTickMs] = useState(() => Date.now());
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordModalView, setPasswordModalView] = useState<'change' | 'forgot'>('change');
  const [forgotPasswordTarget, setForgotPasswordTarget] = useState('');
  const [forgotPasswordError, setForgotPasswordError] = useState('');
  const [forgotPasswordSuccess, setForgotPasswordSuccess] = useState('');
  const [sendingResetLink, setSendingResetLink] = useState(false);
  const [draftPrivacy, setDraftPrivacy] = useState<{
    showOnline: boolean;
    showDistance: boolean;
    showAge: boolean;
  }>(() => ({
    showOnline: currentUser.privacySettings?.showOnline ?? true,
    showDistance: currentUser.privacySettings?.showDistance ?? true,
    showAge: currentUser.privacySettings?.showAge ?? true,
  }));

  const isVipOpen = vipModalOpen || vipCarouselOpenExternal;
  const isStoreOpen = subScreen === 'store' || walletModalOpenExternal;
  const isEditOpen = subScreen === 'edit' || editInfoOpenExternal;
  const isVipSubscriber =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';

  const closeVipModal = () => {
    setVipModalOpen(false);
    setVipModalStep('overview');
    onCloseVipCarouselExternal();
  };

  useEffect(() => {
    if (!isVipOpen) {
      setVipModalStep('overview');
    }
  }, [isVipOpen]);

  // Android Back Button handlers for Me modals and sub-screens
  useRegisterBackHandler(
    isVipOpen,
    () => {
      if (vipModalStep === 'plan') {
        setVipModalStep('overview');
        return;
      }
      closeVipModal();
    },
    58
  );
  useRegisterBackHandler(
    locationCooldownAlertOpen,
    () => setLocationCooldownAlertOpen(false),
    57
  );
  useRegisterBackHandler(
    passwordModalOpen,
    () => {
      if (savingPassword || sendingResetLink) return;
      if (passwordModalView === 'forgot') {
        setPasswordModalView('change');
        return;
      }
      setPasswordModalOpen(false);
    },
    56
  );
  useRegisterBackHandler(languageModalOpen, () => setLanguageModalOpen(false), 55);
  useRegisterBackHandler(privacyModalOpen, () => setPrivacyModalOpen(false), 55);
  useRegisterBackHandler(blockedModalOpen, () => setBlockedModalOpen(false), 55);
  useRegisterBackHandler(confirmDelete, () => setConfirmDelete(false), 54);
  useRegisterBackHandler(legalDoc !== null, () => setLegalDoc(null), 53);
  useRegisterBackHandler(
    subScreen !== null || walletModalOpenExternal || editInfoOpenExternal,
    () => {
      setSubScreen(null);
      onCloseWalletModalExternal();
      onCloseEditInfoExternal?.();
    },
    45
  );

  const lastCustomLocAtMs = currentUser.lastCustomLocationAtMs ?? null;
  const remainingMapCooldownMs =
    !isVipSubscriber && lastCustomLocAtMs
      ? Math.max(0, lastCustomLocAtMs + CUSTOM_LOCATION_COOLDOWN_MS - cooldownTickMs)
      : 0;

  useEffect(() => {
    if (!locationCooldownAlertOpen) return;
    setCooldownTickMs(Date.now());
    const timer = window.setInterval(() => {
      setCooldownTickMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [locationCooldownAlertOpen]);

  const handleOpenMapFromSettings = () => {
    if (isVipSubscriber) {
      setLocationPickerOpen(true);
      return;
    }
    const now = Date.now();
    if (lastCustomLocAtMs && now - lastCustomLocAtMs < CUSTOM_LOCATION_COOLDOWN_MS) {
      setCooldownTickMs(now);
      setLocationCooldownAlertOpen(true);
      return;
    }
    setLocationPickerOpen(true);
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(currentUser.numericId).catch(() => {});
    setCopiedId(true);
    onToast(t('meCopyIdToast', { id: currentUser.numericId }));
    setTimeout(() => setCopiedId(false), 1800);
  };

  const openChangePasswordModal = () => {
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordError('');
    setPasswordSuccess('');
    setPasswordModalView('change');
    setForgotPasswordTarget(
      getCurrentAuthUserEmail() || currentUser.linkedAccounts?.verifiedEmail || ''
    );
    setForgotPasswordError('');
    setForgotPasswordSuccess('');
    setPasswordModalOpen(true);
  };

  const openForgotPasswordStep = () => {
    setForgotPasswordTarget(
      getCurrentAuthUserEmail() || currentUser.linkedAccounts?.verifiedEmail || ''
    );
    setForgotPasswordError('');
    setForgotPasswordSuccess('');
    setPasswordModalView('forgot');
  };

  const handleSendPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingResetLink) return;
    setForgotPasswordError('');
    setForgotPasswordSuccess('');

    const cleanTarget = forgotPasswordTarget.trim();
    if (!cleanTarget) {
      setForgotPasswordError(t('passwordResetMissingTarget'));
      return;
    }

    const signedInEmail =
      getCurrentAuthUserEmail() || currentUser.linkedAccounts?.verifiedEmail || '';
    const isOwnNumericId = cleanTarget === currentUser.numericId;
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    let resolvedEmail = '';
    if (isOwnNumericId) {
      if (isDemoMode) {
        setForgotPasswordSuccess(
          t('passwordResetDemoAccount', { id: currentUser.numericId })
        );
        onToast(t('passwordResetSentToast'));
        return;
      }
      if (!signedInEmail || !emailPattern.test(signedInEmail)) {
        setForgotPasswordError(t('passwordResetNeedEmail'));
        return;
      }
      resolvedEmail = signedInEmail;
    } else if (emailPattern.test(cleanTarget)) {
      resolvedEmail = cleanTarget;
    } else {
      setForgotPasswordError(t('passwordResetInvalidTarget'));
      return;
    }

    setSendingResetLink(true);
    try {
      if (!isDemoMode) {
        await sendPasswordResetEmailInFirebaseAuth(resolvedEmail);
      }
      setForgotPasswordSuccess(
        isDemoMode
          ? t('passwordResetDemoEmail', { email: resolvedEmail })
          : t('passwordResetSentDesc', { email: resolvedEmail })
      );
      onToast(t('passwordResetSentToast'));
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : t('passwordResetFailed');
      setForgotPasswordError(msg);
    } finally {
      setSendingResetLink(false);
    }
  };

  const handleSavePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPassword) return;
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPasswordInput) {
      setPasswordError(t('passwordErrMissingCurrent'));
      return;
    }
    if (newPasswordInput.length < 6) {
      setPasswordError(t('passwordErrMinLen'));
      return;
    }
    if (newPasswordInput.length > 72) {
      setPasswordError(t('passwordErrMaxLen'));
      return;
    }
    if (newPasswordInput === currentPasswordInput) {
      setPasswordError(t('passwordErrSame'));
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordError(t('passwordErrMismatch'));
      return;
    }

    setSavingPassword(true);
    try {
      if (!isDemoMode) {
        await changeUserPasswordInFirestoreAuth(currentPasswordInput, newPasswordInput);
      }
      setPasswordSuccess(t('passwordChangedSuccess'));
      onToast(t('passwordChangedSuccess'));
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      window.setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess('');
      }, 950);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : t('passwordErrFallback');
      setPasswordError(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const formatCooldownDurationText = (ms: number): string => {
    const safeMs = Math.max(0, ms);
    const totalMinutes = Math.ceil(safeMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0 && minutes > 0) {
      return t('cooldownDurationHoursMins', { hours, minutes });
    }
    if (hours > 0) {
      return t('cooldownDurationHours', { hours });
    }
    return t('cooldownDurationMins', { minutes: Math.max(1, minutes) });
  };

  const {
    vipProducts: localizedVipProducts,
    vipBillingPlansByTier,
  } = useLocalizedStoreCatalog(currentUser.countryCode);

  const activeTier = localizedVipProducts[activeVipSlide];
  const activeTierPlans = vipBillingPlansByTier[activeTier.tierId];
  const selectedPlan =
    activeTierPlans.find((plan) => plan.duration === selectedBillingDuration) ?? activeTierPlans[0];

  const VIP_FEATURE_KEYS: TranslationKey[] = [
    'vipFeatureBadge',
    'vipFeatureVisitors',
    'vipFeatureStealth',
    'vipFeatureMap',
    'vipFeatureMic',
    'vipFeatureGroups',
    'vipFeatureSearch50',
    'vipFeatureMsgPriority',
    'vipFeatureSparkleName',
    'vipFeatureSearch100',
    'vipFeatureUnlimitedFriends',
    'vipFeatureRoyalFrame',
  ];

  const localizedActiveTierSubtitle =
    activeTier.tierId === 'vip'
      ? t('vipSubtitleVip')
      : activeTier.tierId === 'svip'
      ? t('vipSubtitleSvip')
      : t('vipSubtitleUltimate');

  const localizedActiveTierPeriod =
    activeTier.tierId === 'ultimate' ? t('vipPeriodUltimateMonthly') : t('vipPeriodMonthly');

  const startingPriceRaw = activeTierPlans[0].totalPriceDisplay;
  const localizedStartingFrom = t('vipStartingFrom', { price: startingPriceRaw });

  const tierTheme =
    activeVipSlide === 0
      ? {
          cardGradient: 'bg-gradient-to-br from-lime-400 via-emerald-500 to-teal-600',
          gemTint: 'text-sky-200',
          selectedCard:
            'border-emerald-500 bg-emerald-50/75 dark:bg-emerald-950/35 ring-2 ring-emerald-500/25',
          selectedCheck: 'bg-emerald-500 border-emerald-500 text-white',
          priceText: 'text-emerald-600 dark:text-emerald-400',
          continueBtn: 'bg-emerald-500 hover:bg-emerald-600',
        }
      : activeVipSlide === 1
      ? {
          cardGradient: 'bg-gradient-to-br from-orange-400 via-rose-500 to-red-600',
          gemTint: 'text-red-200',
          selectedCard:
            'border-rose-500 bg-rose-50/75 dark:bg-rose-950/35 ring-2 ring-rose-500/25',
          selectedCheck: 'bg-rose-500 border-rose-500 text-white',
          priceText: 'text-rose-600 dark:text-rose-400',
          continueBtn: 'bg-rose-500 hover:bg-rose-600',
        }
      : {
          cardGradient: 'bg-gradient-to-br from-neutral-900 via-amber-800 to-amber-500',
          gemTint: 'text-amber-300',
          selectedCard:
            'border-amber-500 bg-amber-50/80 dark:bg-amber-950/35 ring-2 ring-amber-500/30',
          selectedCheck: 'bg-amber-500 border-amber-500 text-white',
          priceText: 'text-amber-600 dark:text-amber-400',
          continueBtn:
            'bg-gradient-to-l from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600',
        };

  const activeTierWingFrame = getExclusiveVipFrameId(activeTier.tierId);
  const activeTierWingTitle =
    activeVipSlide === 0
      ? t('vipFeatureFrameVip')
      : activeVipSlide === 1
      ? t('vipFeatureFrameSvip')
      : t('vipFeatureFrameUltimate');

  const localizedVipFeatureRows = VIP_FEATURE_ROWS.map((row, idx) => ({
    ...row,
    featureKey: VIP_FEATURE_KEYS[idx],
    label:
      VIP_FEATURE_KEYS[idx] === 'vipFeatureRoyalFrame'
        ? activeTierWingTitle
        : VIP_FEATURE_KEYS[idx]
        ? t(VIP_FEATURE_KEYS[idx])
        : row.label,
  }));

  const visibleOverviewFeatureRows = localizedVipFeatureRows.filter((row) =>
    activeVipSlide === 0 ? true : row.featureKey !== 'vipFeatureSearch50'
  );

  const unlockedTierFeatures = visibleOverviewFeatureRows.filter((row) =>
    activeVipSlide === 0 ? row.vip : activeVipSlide === 1 ? row.svip : row.ultimate
  );

  const renderVipCarouselModal = () =>
    isVipOpen ? (
      <div
        className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={closeVipModal}
      >
        <div
          className="w-full max-w-[390px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl max-h-[88dvh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {vipModalStep === 'overview' ? (
            <>
              {/* Step 1: Tier Overview */}
              {/* Top 3 Pagination Dots + Close */}
              <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
                <div className="w-8" />
                <div className="flex items-center gap-2">
                  {[0, 1, 2].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveVipSlide(idx as 0 | 1 | 2)}
                      className={`h-2 rounded-full transition-all ${
                        activeVipSlide === idx
                          ? 'w-6 bg-gradient-to-r from-[#FB176C] to-[#FD7B13]'
                          : 'w-2 bg-neutral-300 dark:bg-neutral-700'
                      }`}
                      aria-label={`الباقة ${idx + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={closeVipModal}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tier Switcher Pills */}
              <div className="px-4 pb-3 grid grid-cols-3 gap-1.5">
                {localizedVipProducts.map((p, idx) => (
                  <button
                    key={p.sku}
                    type="button"
                    onClick={() => setActiveVipSlide(idx as 0 | 1 | 2)}
                    className={`py-1.5 px-1 rounded-xl text-[11px] font-extrabold transition-colors leading-snug ${
                      activeVipSlide === idx
                        ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>

              {/* Active Tier Card */}
              <div className="px-4 pb-4 overflow-y-auto flex-1">
                <div className={`rounded-3xl p-4 text-white shadow-lg ${tierTheme.cardGradient}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-2xl font-black tracking-tight">{activeTier.title}</h3>
                      <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
                        {localizedActiveTierSubtitle}
                      </p>
                    </div>
                    <div
                      className={`w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 ${tierTheme.gemTint}`}
                    >
                      <Gem className="w-6 h-6 fill-current" />
                    </div>
                  </div>

                  {/* Live Animated Wing Frame Preview */}
                  <div className="mt-3 rounded-2xl bg-black/25 backdrop-blur-xs border border-white/20 px-4 py-3 flex items-center gap-4">
                    <div className="px-3 pt-2 pb-1 shrink-0 flex items-center justify-center">
                      <AvatarWithFrame
                        src={currentUser.avatar}
                        name={currentUser.name}
                        frame={activeTierWingFrame}
                        vipTier={activeTier.tierId}
                        size="md"
                        animatedVipFrame
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-start">
                      <div className="text-[10px] font-bold text-white/75 leading-snug">
                        {localizedActiveTierPeriod}
                      </div>
                      <div className="text-xs font-extrabold text-white mt-0.5 leading-snug">
                        {activeTierWingTitle}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Feature Checklist */}
                <div className="mt-4 space-y-2">
                  {visibleOverviewFeatureRows.map((row, rowIdx) => {
                    const unlocked =
                      activeVipSlide === 0
                        ? row.vip
                        : activeVipSlide === 1
                        ? row.svip
                        : row.ultimate;
                    return (
                      <div
                        key={`${rowIdx}-${row.label}`}
                        className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] text-xs"
                      >
                        <span
                          className={`font-semibold leading-snug ${
                            unlocked
                              ? 'text-neutral-900 dark:text-white'
                              : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {row.label}
                        </span>
                        {unlocked ? (
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={3} />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 p-2.5 rounded-xl bg-[#FB176C]/8 dark:bg-[#FB176C]/12 border border-[#FB176C]/15 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 leading-relaxed">
                  {activeVipSlide === 0
                    ? t('vipGroupLimitVip')
                    : activeVipSlide === 1
                    ? t('vipGroupLimitSvip')
                    : t('vipGroupLimitUltimate')}
                </div>
              </div>

              {/* Step 1 Purchase CTA Button -> Opens Step 2 Plan Selection */}
              <div className="p-4 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBillingDuration('yearly');
                    setVipModalStep('plan');
                  }}
                  className="w-full py-3.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-extrabold text-sm shadow-md shadow-[#FB176C]/25 transition-all tabular-nums leading-snug"
                >
                  {currentUser.vipTier === activeTier.tierId
                    ? t('vipRenewAction', { price: startingPriceRaw })
                    : localizedStartingFrom}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Step 2: Subscription Duration Selector */}
              <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setVipModalStep('overview')}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                  aria-label={t('back')}
                >
                  <ArrowRight className={`w-4 h-4 ${!isRtl ? 'rotate-180' : ''}`} />
                </button>
                <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                  {t('vipSelectPlanTitle')}
                </h3>
                <button
                  type="button"
                  onClick={closeVipModal}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-4 overflow-y-auto flex-1 space-y-4">
                {/* Chosen Tier Identity Banner */}
                <div className={`rounded-3xl p-4 text-white shadow-md ${tierTheme.cardGradient}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xl font-black tracking-tight">{activeTier.title}</h4>
                      <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
                        {activeTierWingTitle}
                      </p>
                    </div>
                    <div className="px-3 pt-1.5 pb-0.5 shrink-0">
                      <AvatarWithFrame
                        src={currentUser.avatar}
                        name={currentUser.name}
                        frame={activeTierWingFrame}
                        vipTier={activeTier.tierId}
                        size="sm"
                        animatedVipFrame
                      />
                    </div>
                  </div>
                </div>

                {/* Side-by-Side Duration Cards (1 Month vs 1 Year) */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {activeTierPlans.map((plan) => {
                    const isSelected = selectedPlan.duration === plan.duration;
                    const planTitle =
                      plan.duration === 'yearly' ? t('vipPlan1Year') : t('vipPlan1Month');
                    return (
                      <button
                        key={plan.sku}
                        type="button"
                        onClick={() => setSelectedBillingDuration(plan.duration)}
                        className={`relative rounded-2xl p-3.5 text-start transition-all border-2 flex flex-col justify-between min-h-[138px] ${
                          isSelected
                            ? tierTheme.selectedCard
                            : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#161616] hover:border-neutral-300 dark:hover:border-neutral-600'
                        }`}
                      >
                        {plan.discountBadge && (
                          <span
                            dir="ltr"
                            className="absolute -top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[10px] font-black shadow-xs tabular-nums"
                          >
                            {plan.discountBadge}
                          </span>
                        )}

                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                            {planTitle}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? tierTheme.selectedCheck
                                : 'border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#1E1E1E]'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                        </div>

                        <div className="my-2">
                          <div
                            dir="ltr"
                            className={`text-lg font-black tabular-nums leading-tight ${
                              isSelected
                                ? tierTheme.priceText
                                : 'text-neutral-900 dark:text-white'
                            }`}
                          >
                            {plan.monthlyRateDisplay}
                          </div>
                          <div className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                            {t('vipPerMonth')}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-700/70 text-[11px] font-bold text-neutral-600 dark:text-neutral-300 tabular-nums leading-snug">
                          {plan.duration === 'yearly'
                            ? t('vipYearlyTotalLabel')
                            : t('vipTotalLabel')}{' '}
                          <span dir="ltr" className="font-extrabold text-neutral-900 dark:text-white">
                            {plan.totalPriceDisplay}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Unlocked Tier Features Summary */}
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-neutral-800 dark:text-neutral-200 px-1">
                    {t('vipUnlockedFeaturesTitle', { tier: activeTier.title })}
                  </div>
                  <div className="space-y-1.5">
                    {unlockedTierFeatures.map((row, idx) => (
                      <div
                        key={`${idx}-${row.label}`}
                        className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] text-xs"
                      >
                        <span className="font-semibold text-neutral-900 dark:text-white leading-snug">
                          {row.label}
                        </span>
                        <Check className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={3} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 2 Dynamic Total Continue Button */}
              <div className="p-4 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    onToast('قريباً — بوابة الدفع الإلكتروني قيد التفعيل، ترقبوا الإطلاق قريباً!');
                    closeVipModal();
                  }}
                  className={`w-full py-3.5 px-3 rounded-2xl text-white font-extrabold text-sm shadow-md transition-all tabular-nums leading-snug ${tierTheme.continueBtn}`}
                >
                  {t('vipContinueTotalBtn', { price: selectedPlan.totalPriceDisplay })}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    ) : null;

  // SUB-SCREEN 1: SUPERSTAR STAGE ("منصة سوبر ستار")
  if (subScreen === 'superstar') {
    return (
      <SuperstarScreen
        currentUser={currentUser}
        pointsBalance={pointsBalance}
        stageState={superstarStage}
        onBack={() => setSubScreen(null)}
        onOpenStore={() => {
          setStoreInitialTab('store');
          setSubScreen('store');
        }}
        onSelectUserById={onSelectUserById}
        onBookSeat={onBookSuperstarSeat}
        onCleanupExpiredSeats={onCleanupExpiredSuperstarSeats}
      />
    );
  }

  // SUB-SCREEN 2: EDIT INFO ("تعديل المعلومات")
  if (isEditOpen) {
    return (
      <EditInfoScreen
        user={currentUser}
        ownPhotoLikeCounts={ownPhotoLikeCounts}
        onSaveAndClose={async (updated) => {
          await onUpdateProfile(updated);
          setSubScreen(null);
          onCloseEditInfoExternal?.();
        }}
        onPersistPhotos={onUpdateProfile}
        onToast={onToast}
      />
    );
  }

  // SUB-SCREEN 3: SETTINGS
  if (subScreen === 'settings') {
    const activeLangMeta =
      SUPPORTED_LANGUAGES.find((item) => item.code === language) ?? SUPPORTED_LANGUAGES[1];
    const detectedLangMeta =
      SUPPORTED_LANGUAGES.find((item) => item.code === detectedLanguage) ?? SUPPORTED_LANGUAGES[1];
    return (
      <div className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
        <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-3 px-4 pb-3 flex items-center justify-between shrink-0 shadow-sm">
          <button
            onClick={() => setSubScreen(null)}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center"
            aria-label={t('back')}
          >
            <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
          </button>
          <h2 className="text-base font-extrabold">{t('settingsTitle')}</h2>
          <div className="w-9" />
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Appearance / Dark Mode */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {darkMode ? (
                <Moon className="w-5 h-5 text-[#FB176C] shrink-0" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                  {t('settingsDarkMode')}
                </div>
                <div className="text-xs text-neutral-500">
                  {darkMode ? t('settingsEnabled') : t('settingsDisabled')}
                </div>
              </div>
            </div>
            <button
              onClick={onToggleDarkMode}
              className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                darkMode ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] justify-start' : 'bg-neutral-300 justify-end'
              }`}
              aria-label={t('settingsDarkMode')}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow" />
            </button>
          </div>

          {/* Language Selector Row */}
          <button
            type="button"
            onClick={() => setLanguageModalOpen(true)}
            className="w-full bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:scale-[0.99] transition-all text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Globe className="w-5 h-5 text-[#FB176C] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                  {t('settingsLanguageTitle')}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                  {languagePreference === 'auto'
                    ? `${t('settingsLanguageAuto')} · ${detectedLangMeta.nativeName}`
                    : activeLangMeta.nativeName}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FB176C]/12 text-[#FB176C] text-[11px] font-extrabold">
                {activeLangMeta.nativeName}
              </span>
              {isRtl ? (
                <ChevronLeft className="w-4 h-4 text-neutral-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              )}
            </div>
          </button>

          {/* Notification & Ringtone Sound Toggle */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[#FB176C] shrink-0" />
                ) : (
                  <VolumeX className="w-5 h-5 text-neutral-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                    {t('settingsSoundTitle')}
                  </div>
                  <div className="text-xs text-neutral-500 leading-snug mt-0.5">
                    {soundEnabled ? t('settingsSoundOnDesc') : t('settingsSoundOffDesc')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                  soundEnabled ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] justify-start' : 'bg-neutral-300 justify-end'
                }`}
                aria-label={t('settingsSoundTitle')}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>

            {browserNotifPermission !== 'unsupported' && (
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BellRing className="w-4 h-4 text-[#FB176C] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-800 dark:text-neutral-200 leading-snug">
                      {t('settingsBrowserNotifTitle')}
                    </div>
                    <div className="text-[11px] text-neutral-500 leading-snug mt-0.5">
                      {browserNotifPermission === 'granted'
                        ? t('settingsBrowserNotifGranted')
                        : browserNotifPermission === 'denied'
                        ? t('settingsBrowserNotifDenied')
                        : t('settingsBrowserNotifPrompt')}
                    </div>
                  </div>
                </div>
                {browserNotifPermission === 'default' && onRequestBrowserNotif ? (
                  <button
                    type="button"
                    onClick={onRequestBrowserNotif}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white text-[11px] font-bold shrink-0"
                  >
                    {t('settingsEnabled')}
                  </button>
                ) : (
                  <span
                    className={`text-[11px] font-extrabold shrink-0 ${
                      browserNotifPermission === 'granted'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-neutral-400'
                    }`}
                  >
                    {browserNotifPermission === 'granted'
                      ? t('settingsEnabled')
                      : t('settingsDisabled')}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Privacy Settings */}
          {(() => {
            const activePrivacyCount = [
              currentUser.privacySettings?.showOnline ?? true,
              currentUser.privacySettings?.showDistance ?? true,
              currentUser.privacySettings?.showAge ?? true,
            ].filter(Boolean).length;
            return (
              <button
                type="button"
                onClick={() => {
                  setDraftPrivacy({
                    showOnline: currentUser.privacySettings?.showOnline ?? true,
                    showDistance: currentUser.privacySettings?.showDistance ?? true,
                    showAge: currentUser.privacySettings?.showAge ?? true,
                  });
                  setPrivacyModalOpen(true);
                }}
                className="w-full bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:scale-[0.99] transition-all text-start"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Lock className="w-5 h-5 text-[#FB176C] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                      {t('settingsPrivacyTitle')}
                    </div>
                    <div className="text-xs text-neutral-500 leading-snug mt-0.5">
                      {t('settingsPrivacySubtitle')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FB176C]/12 text-[#FB176C] text-[11px] font-extrabold tabular-nums">
                    {activePrivacyCount}/3
                  </span>
                  {isRtl ? (
                    <ChevronLeft className="w-4 h-4 text-neutral-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  )}
                </div>
              </button>
            );
          })()}

          {/* Blocked Users Management */}
          <button
            type="button"
            onClick={() => setBlockedModalOpen(true)}
            className="w-full bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:scale-[0.99] transition-all text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Ban className="w-5 h-5 text-[#FF4D4F] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                  {t('settingsBlockedUsersTitle')}
                </div>
                <div className="text-xs text-neutral-500 leading-snug mt-0.5">
                  {t('settingsBlockedUsersSubtitle')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                  blockedUsers.length > 0
                    ? 'bg-rose-100 text-[#FF4D4F] dark:bg-rose-950/50'
                    : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                {blockedUsers.length}
              </span>
              {isRtl ? (
                <ChevronLeft className="w-4 h-4 text-neutral-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              )}
            </div>
          </button>

          {/* PWA App Install Card */}
          <PWAInstallButton onInstalledToast={onToast} />

          {/* Permissions Status */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-neutral-500 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('settingsTitle')}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1 gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="text-neutral-800 dark:text-neutral-200 font-semibold">
                  {t('settingsLocation')}
                </div>
                {currentUser.isCustomLocation ? (
                  <div className="text-[11px] font-bold text-[#FB176C] mt-0.5 leading-snug">
                    {[
                      currentUser.city,
                      getLocalizedCountryName(currentUser.countryCode, currentUser.countryNameAr, isRtl),
                    ]
                      .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                      .join(', ') || t('settingsLocation')}
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-[#FB176C] mt-0.5">
                    {permissions.location === 'granted' ? t('settingsAllowed') : t('settingsOnRequest')}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {currentUser.isCustomLocation && onResetToRealGps && (
                  <button
                    type="button"
                    disabled={isSyncingLocation}
                    onClick={() => {
                      void Promise.resolve(onResetToRealGps()).catch((err) => {
                        onToast(
                          err instanceof Error && err.message.trim()
                            ? err.message
                            : t('locationResetGpsBtn')
                        );
                      });
                    }}
                    className="px-2.5 py-1 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold transition-colors disabled:opacity-60 leading-snug"
                  >
                    {t('locationResetGpsBtn')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenMapFromSettings}
                  className="px-2.5 py-1 rounded-xl bg-[#FB176C]/12 hover:bg-[#FB176C]/20 text-[#FB176C] text-[11px] font-extrabold transition-colors leading-snug"
                >
                  {t('settingsChangeOnMap')}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs py-1 gap-2">
              <span className="text-neutral-800 dark:text-neutral-200 font-semibold">
                {t('settingsCameraMic')}
              </span>
              <span className="font-bold text-[#FB176C]">
                {permissions.cameraMic === 'granted' ? t('settingsAllowed') : t('settingsOnRequest')}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1 gap-2">
              <span className="text-neutral-800 dark:text-neutral-200 font-semibold">
                {t('settingsContacts')}
              </span>
              <span className="font-bold text-[#FB176C]">
                {permissions.contacts === 'granted' ? t('settingsSynced') : t('settingsNotSynced')}
              </span>
            </div>
          </div>

          {/* Legal & Safety */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden">
            <button
              onClick={() => setLegalDoc('eula')}
              className="w-full px-4 py-3.5 text-start text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between gap-2"
            >
              <span>{t('termsEula')}</span>
              <ShieldCheck className="w-4 h-4 text-[#FB176C] shrink-0" />
            </button>
            <button
              onClick={() => setLegalDoc('privacy')}
              className="w-full px-4 py-3.5 text-start text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between gap-2"
            >
              <span>{t('privacyPolicy')}</span>
              <ShieldCheck className="w-4 h-4 text-[#FB176C] shrink-0" />
            </button>
            <button
              onClick={() => setLegalDoc('csae')}
              className="w-full px-4 py-3.5 text-start text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between gap-2"
            >
              <span>{t('csaePolicy')}</span>
              <ShieldCheck className="w-4 h-4 text-[#FB176C] shrink-0" />
            </button>
          </div>

          {/* Secret Admin Dashboard Trigger */}
          {canAccessAdmin && onOpenAdminDashboard && (
            <button
              type="button"
              onClick={() => {
                setSubScreen(null);
                onOpenAdminDashboard();
              }}
              className="w-full px-4 py-3.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-extrabold flex items-center justify-between shadow-sm gap-2"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 shrink-0" />
                <span>{t('settingsAdminDashboard')}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] shrink-0">
                Admin
              </span>
            </button>
          )}

          {/* Account Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={openChangePasswordModal}
              className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-[#FB176C]/30 hover:border-[#FB176C] text-neutral-800 dark:text-white text-xs font-bold flex items-center justify-between transition-colors gap-2"
            >
              <span className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </span>
                <span>{t('settingsChangePassword')}</span>
              </span>
              {isRtl ? (
                <ChevronLeft className="w-4 h-4 text-[#FB176C] shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#FB176C] shrink-0" />
              )}
            </button>

            <button
              onClick={onLogout}
              className="w-full py-3 px-4 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t('settingsLogout')}</span>
            </button>

            <button
              onClick={() => setConfirmDelete(true)}
              className="w-full py-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-bold flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>{t('settingsDeleteAccount')}</span>
            </button>
          </div>
        </div>

        {/* Language Picker Modal */}
        {languageModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setLanguageModalOpen(false)}
          >
            <div
              className="w-full max-w-[380px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl max-h-[82dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <div>
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    {t('settingsLanguageModalTitle')}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                    {t('settingsLanguageModalSubtitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLanguageModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-3 space-y-2 overflow-y-auto">
                {/* Automatic Option */}
                <button
                  type="button"
                  onClick={() => {
                    setLanguagePreference('auto');
                    setLanguageModalOpen(false);
                  }}
                  className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-start transition-colors ${
                    languagePreference === 'auto'
                      ? 'border-[#FB176C] bg-[#FB176C]/10'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Globe className="w-4 h-4 text-[#FB176C] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                        {t('settingsLanguageAuto')}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                        {detectedLangMeta.nativeName} ({detectedLangMeta.englishName})
                      </div>
                    </div>
                  </div>
                  {languagePreference === 'auto' && (
                    <Check className="w-4 h-4 text-[#FB176C] shrink-0" strokeWidth={3} />
                  )}
                </button>

                {/* 8 Explicit Language Options */}
                {SUPPORTED_LANGUAGES.map((langItem) => {
                  const selected = languagePreference === langItem.code;
                  return (
                    <button
                      key={langItem.code}
                      type="button"
                      onClick={() => {
                        setLanguagePreference(langItem.code);
                        setLanguageModalOpen(false);
                      }}
                      className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-start transition-colors ${
                        selected
                          ? 'border-[#FB176C] bg-[#FB176C]/10'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                          {langItem.nativeName}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                          {langItem.englishName} · {langItem.dir.toUpperCase()}
                        </div>
                      </div>
                      {selected && (
                        <Check className="w-4 h-4 text-[#FB176C] shrink-0" strokeWidth={3} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {confirmDelete && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 text-center">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {t('settingsDeleteConfirmTitle')}
              </h3>
              <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
                {t('settingsDeleteConfirmDesc')}
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={async () => {
                    if (deletingAccount) return;
                    setDeletingAccount(true);
                    try {
                      await onDeleteAccount();
                    } finally {
                      setDeletingAccount(false);
                    }
                  }}
                  className="flex-1 py-2.5 px-2 rounded-xl bg-[#FF4D4F] disabled:opacity-60 text-white text-xs font-bold leading-snug"
                >
                  {deletingAccount ? '...' : t('settingsDeleteConfirmBtn')}
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2.5 px-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 disabled:opacity-60 text-xs font-bold leading-snug"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        )}

        <LegalDocModal doc={legalDoc} onClose={() => setLegalDoc(null)} />

        {privacyModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => {
              if (!savingPrivacy) setPrivacyModalOpen(false);
            }}
          >
            <div
              className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                  {t('settingsPrivacyTitle')}
                </h3>
                <button
                  type="button"
                  disabled={savingPrivacy}
                  onClick={() => setPrivacyModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="py-4 space-y-3">
                {[
                  {
                    key: 'showOnline' as const,
                    label: t('settingsPrivacyOnlineLabel'),
                    vipOnly: true,
                  },
                  {
                    key: 'showDistance' as const,
                    label: t('settingsPrivacyDistanceLabel'),
                    vipOnly: false,
                  },
                  { key: 'showAge' as const, label: t('settingsPrivacyAgeLabel'), vipOnly: false },
                ].map((item) => {
                  const active = Boolean(draftPrivacy[item.key]);
                  const lockedForNonVip = item.vipOnly && !isVipSubscriber;
                  return (
                    <div
                      key={item.key}
                      onClick={() => {
                        if (lockedForNonVip) {
                          setActiveVipSlide(0);
                          setVipModalOpen(true);
                        }
                      }}
                      className={`flex items-center justify-between py-1 gap-3 ${
                        lockedForNonVip ? 'cursor-pointer' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 leading-snug">
                          {item.label}
                        </span>
                        {lockedForNonVip && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-extrabold shrink-0">
                            <Crown className="w-2.5 h-2.5" />
                            <span>VIP</span>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={savingPrivacy}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lockedForNonVip) {
                            setActiveVipSlide(0);
                            setVipModalOpen(true);
                            return;
                          }
                          setDraftPrivacy((prev) => ({
                            ...prev,
                            [item.key]: !prev[item.key],
                          }));
                        }}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                          active ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] justify-start' : 'bg-neutral-300 justify-end'
                        }`}
                        aria-label={item.label}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow" />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  disabled={savingPrivacy}
                  onClick={async () => {
                    try {
                      setSavingPrivacy(true);
                      const nextPrivacy = isVipSubscriber
                        ? draftPrivacy
                        : {
                            ...draftPrivacy,
                            showOnline: currentUser.privacySettings?.showOnline ?? true,
                          };
                      await onUpdateProfile({
                        ...currentUser,
                        privacySettings: nextPrivacy,
                      });
                      setPrivacyModalOpen(false);
                    } catch {
                      // Error toast already shown by onUpdateProfile
                    } finally {
                      setSavingPrivacy(false);
                    }
                  }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold mt-2 transition-all shadow-md shadow-[#FB176C]/25"
                >
                  {savingPrivacy ? t('saving') : t('settingsSavePrivacy')}
                </button>
              </div>
            </div>
          </div>
        )}

        {blockedModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setBlockedModalOpen(false)}
          >
            <div
              dir={dir}
              className="w-full max-w-[380px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl max-h-[80dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-rose-500/12 text-[#FF4D4F] flex items-center justify-center shrink-0">
                    <Ban className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                      {t('settingsBlockedUsersTitle')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      {t('contactsBlockedList', { count: blockedUsers.length })}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBlockedModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-3 space-y-2.5 overflow-y-auto flex-1">
                {blockedUsers.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-800 mx-auto flex items-center justify-center text-neutral-400">
                      <Ban className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('contactsNoBlocked')}
                    </p>
                  </div>
                ) : (
                  blockedUsers.map((u) => {
                    const isUnblocking = unblockingUserId === u.id;
                    return (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#141414] border border-neutral-100 dark:border-neutral-800"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarWithFrame
                            src={u.avatar}
                            name={u.name}
                            frame={u.frame}
                            vipTier={u.vipTier}
                            hasCustomStoreFrame={u.hasCustomStoreFrame}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-neutral-900 dark:text-white truncate">
                              {u.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-neutral-400">
                              <CountryFlag code={u.countryCode} flag={u.countryFlag} size="xs" />
                              {u.numericId && u.numericId !== '000000' && (
                                <span dir="ltr" className="tabular-nums">
                                  ID: {u.numericId}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isUnblocking || !onUnblockUser}
                          onClick={async () => {
                            if (!onUnblockUser || isUnblocking) return;
                            setUnblockingUserId(u.id);
                            try {
                              await onUnblockUser(u.id);
                            } finally {
                              setUnblockingUserId((prev) => (prev === u.id ? null : prev));
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#1E1E1E] border border-[#FB176C]/40 hover:bg-gradient-to-r hover:from-[#FB176C] hover:to-[#FD7B13] hover:text-white text-[#FB176C] text-xs font-extrabold leading-snug shrink-0 transition-all disabled:opacity-50 flex items-center gap-1"
                        >
                          {isUnblocking && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{t('chatUnblockUser')}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {passwordModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => {
              if (!savingPassword && !sendingResetLink) setPasswordModalOpen(false);
            }}
          >
            <div
              dir={dir}
              className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center shrink-0">
                    {passwordModalView === 'forgot' ? (
                      <Mail className="w-4 h-4" />
                    ) : (
                      <KeyRound className="w-4 h-4" />
                    )}
                  </span>
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {passwordModalView === 'forgot'
                      ? t('passwordForgotTitle')
                      : t('settingsChangePassword')}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={savingPassword || sendingResetLink}
                  onClick={() => setPasswordModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {passwordModalView === 'change' ? (
                <form onSubmit={(e) => void handleSavePasswordChange(e)} className="pt-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 leading-snug">
                        {t('passwordCurrentLabel')}
                      </label>
                      <button
                        type="button"
                        disabled={savingPassword}
                        onClick={openForgotPasswordStep}
                        className="text-[11px] font-extrabold text-[#FB176C] hover:text-[#FB4E36] underline underline-offset-2 transition-colors leading-snug"
                      >
                        {t('passwordForgotLink')}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPasswordInput}
                        onChange={(e) => {
                          setCurrentPasswordInput(e.target.value);
                          if (passwordError) setPasswordError('');
                        }}
                        placeholder={t('passwordCurrentPlaceholder')}
                        autoComplete="current-password"
                        className="w-full pe-10 ps-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/35"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((v) => !v)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                        aria-label={
                          showCurrentPassword ? t('passwordHideAria') : t('passwordShowAria')
                        }
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1 leading-snug">
                      {t('passwordNewLabel')}
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPasswordInput}
                        onChange={(e) => {
                          setNewPasswordInput(e.target.value);
                          if (passwordError) setPasswordError('');
                        }}
                        placeholder={t('passwordNewPlaceholder')}
                        autoComplete="new-password"
                        className="w-full pe-10 ps-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/35"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                        aria-label={
                          showNewPassword ? t('passwordHideAria') : t('passwordShowAria')
                        }
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1 leading-snug">
                      {t('passwordConfirmLabel')}
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPasswordInput}
                        onChange={(e) => {
                          setConfirmPasswordInput(e.target.value);
                          if (passwordError) setPasswordError('');
                        }}
                        placeholder={t('passwordConfirmPlaceholder')}
                        autoComplete="new-password"
                        className="w-full pe-10 ps-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/35"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                        aria-label={
                          showConfirmPassword ? t('passwordHideAria') : t('passwordShowAria')
                        }
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {passwordError && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[#FF4D4F] text-[11px] font-bold flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  {passwordSuccess && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold flex items-center gap-2 leading-relaxed">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{passwordSuccess}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all leading-snug"
                    >
                      {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                      <span>{savingPassword ? t('saving') : t('save')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPassword}
                      onClick={() => setPasswordModalOpen(false)}
                      className="py-2.5 px-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold leading-snug"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={(e) => void handleSendPasswordReset(e)} className="pt-4 space-y-3">
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {t('passwordForgotDesc')}
                  </p>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1 leading-snug">
                      {t('passwordEmailOrIdLabel')}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        dir="ltr"
                        value={forgotPasswordTarget}
                        onChange={(e) => {
                          setForgotPasswordTarget(e.target.value);
                          if (forgotPasswordError) setForgotPasswordError('');
                        }}
                        placeholder="name@example.com"
                        autoComplete="email"
                        className="w-full ps-9 pe-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-start text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/35"
                      />
                    </div>
                  </div>

                  {forgotPasswordError && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[#FF4D4F] text-[11px] font-bold flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{forgotPasswordError}</span>
                    </div>
                  )}

                  {forgotPasswordSuccess && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold flex items-start gap-2 leading-relaxed">
                      <Check className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{forgotPasswordSuccess}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={sendingResetLink}
                      className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all leading-snug"
                    >
                      {sendingResetLink && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                      <span>{sendingResetLink ? t('sending') : t('sendResetLink')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={sendingResetLink}
                      onClick={() => {
                        setPasswordModalView('change');
                        setForgotPasswordError('');
                      }}
                      className="py-2.5 px-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold flex items-center justify-center gap-1 leading-snug"
                    >
                      <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${!isRtl ? 'rotate-180' : ''}`} />
                      <span>{t('back')}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {locationCooldownAlertOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setLocationCooldownAlertOpen(false)}
          >
            <div
              dir={dir}
              className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-extrabold leading-snug">
                    {t('locationCooldownTitle')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLocationCooldownAlertOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0"
                  aria-label={t('close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 text-start">
                <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 leading-relaxed">
                  {t('locationCooldownExhaustedDesc')}
                </p>

                <div className="p-3 rounded-2xl bg-[#FB176C]/10 dark:bg-[#FB176C]/15 border border-[#FB176C]/25 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 leading-snug">
                    {t('locationCooldownRemaining')}
                  </span>
                  <span className="text-xs font-extrabold text-[#FB176C] tabular-nums">
                    {remainingMapCooldownMs > 0
                      ? `${formatCooldownDurationText(remainingMapCooldownMs)} (${formatCooldownClock(remainingMapCooldownMs)})`
                      : t('locationAvailableNow')}
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLocationCooldownAlertOpen(false);
                      setActiveVipSlide(0);
                      setVipModalOpen(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm leading-snug transition-all"
                  >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>{t('locationGoToSubs')}</span>
                  </button>

                  {currentUser.isCustomLocation && onResetToRealGps && (
                    <button
                      type="button"
                      disabled={isSyncingLocation}
                      onClick={async () => {
                        await onResetToRealGps();
                        setLocationCooldownAlertOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5 leading-snug"
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('locationReturnRealGpsFree')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setLocationCooldownAlertOpen(false)}
                    className="w-full py-2.5 px-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold leading-snug"
                  >
                    {t('close')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <LocationPickerModal
          open={locationPickerOpen}
          onClose={() => setLocationPickerOpen(false)}
          currentUser={currentUser}
          isSyncingLocation={isSyncingLocation}
          onConfirmLocation={async (coords) => {
            if (onConfirmCustomLocation) {
              return await onConfirmCustomLocation(coords);
            }
          }}
          onResetToRealGps={async () => {
            if (onResetToRealGps) {
              await onResetToRealGps();
            }
          }}
          onOpenVipCarousel={() => {
            setLocationPickerOpen(false);
            setActiveVipSlide(0);
            setVipModalOpen(true);
          }}
        />

        {renderVipCarouselModal()}
      </div>
    );
  }

  // MAIN "ME" PROFILE SCREEN
  const quickActions = [
    {
      label: t('meActionFrames'),
      icon: <Sparkles className="w-5 h-5 text-purple-500" />,
      onClick: () => {
        setStoreInitialTab('frames');
        setSubScreen('store');
      },
    },
    {
      label: t('meActionSuperstar'),
      icon: <Trophy className="w-5 h-5 text-amber-500" />,
      onClick: () => setSubScreen('superstar'),
    },
    {
      label: `${pointsBalance}P`,
      icon: <Coins className="w-5 h-5 text-emerald-500" />,
      onClick: () => {
        setStoreInitialTab('earn');
        setSubScreen('store');
      },
    },
    {
      label: t('meActionSettings'),
      icon: <Settings className="w-5 h-5 text-neutral-600 dark:text-neutral-300" />,
      onClick: () => setSubScreen('settings'),
    },
  ];

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#121212] overflow-y-auto pb-24">
      {/* Curved Brand Gradient Top Header */}
      <div className="relative bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white pt-safe-2 pb-16 px-4 rounded-b-[40px] shadow-sm">
        <div className="h-[52px] flex items-center justify-between">
          <button
            onClick={handleCopyId}
            className="px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold flex items-center gap-1.5 tabular-nums hover:bg-white/25 transition-colors"
          >
            <span>ID: {currentUser.numericId}</span>
            {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          </button>

          <button
            onClick={() => setSubScreen('edit')}
            className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
            aria-label={t('meEditInfoAria')}
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Centered Avatar & User Info */}
      <div className="px-5 -mt-12 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={() => onSelectUserById(currentUser.id)}
          className="rounded-full focus:outline-none hover:scale-105 transition-transform"
          aria-label={t('mePreviewProfileAria')}
          title={t('mePreviewProfileBtn')}
        >
          <AvatarWithFrame
            src={currentUser.avatar}
            name={currentUser.name}
            frame={currentUser.frame}
            vipTier={currentUser.vipTier}
            hasCustomStoreFrame={currentUser.hasCustomStoreFrame}
            size="xl"
            online={isUserActivelyOnline(currentUser)}
            showOfflineDot
          />
        </button>
        <div className="mt-3 flex flex-col items-center gap-1.5">
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white">
              {currentUser.name}
            </h2>
            <VipBadge
              tier={currentUser.vipTier}
              subscriptionCount={currentUser.subscriptionCount}
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <CountryFlag code={currentUser.countryCode} flag={currentUser.countryFlag} size="md" />
            <AgeGenderBadge gender={currentUser.gender} age={currentUser.age} />
          </div>
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 flex-wrap justify-center">
          {(() => {
            const hideOwnOnline = isOnlineStatusHidden(currentUser);
            const activeTs = currentUser.lastActiveMs ?? currentUser.lastSeenMs;
            const ownVisibleOnline = isUserActivelyOnline(currentUser);
            return (
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  ownVisibleOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-neutral-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    ownVisibleOnline ? 'bg-emerald-500' : 'bg-neutral-400'
                  }`}
                />
                {hideOwnOnline
                  ? t('meOfflineHidden')
                  : formatSmartLastSeen(currentUser.isOnline, activeTs, false, undefined, language)}
              </span>
            );
          })()}
          <span>·</span>
          <span>
            {[
              currentUser.city,
              getLocalizedCountryName(currentUser.countryCode, currentUser.countryNameAr, isRtl),
            ]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-300 max-w-[320px] leading-relaxed">
          {currentUser.bio}
        </p>
        <button
          type="button"
          onClick={() => onSelectUserById(currentUser.id)}
          className="mt-2.5 px-3.5 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/30 text-[#FB176C] text-[11px] font-extrabold hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors leading-snug"
        >
          {t('mePreviewProfileBtn')}
        </button>
      </div>

      {/* 4-Icon Quick Action Bar */}
      <div className="mt-6 px-4 grid grid-cols-4 gap-2">
        {quickActions.map((act) => (
          <button
            key={act.label}
            onClick={act.onClick}
            className="py-2.5 px-1.5 rounded-2xl bg-neutral-50 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex flex-col items-center justify-center gap-1.5 hover:border-[#FB176C]/40 active:scale-95 transition-all"
          >
            {act.icon}
            <span className="text-[10px] font-extrabold text-neutral-700 dark:text-neutral-200 tabular-nums text-center leading-tight">
              {act.label}
            </span>
          </button>
        ))}
      </div>

      {/* Popularity / Charisma & Received Gifts Gallery Summary */}
      <div className="px-4 mt-4">
        <button
          type="button"
          onClick={() => onSelectUserById(currentUser.id)}
          className="w-full p-3.5 rounded-3xl bg-neutral-50 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3 hover:border-[#FB176C]/40 transition-colors text-start"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5 flex-wrap leading-snug">
                <span>{t('meCharismaTitle')}</span>
                <span className="text-[#FB176C] tabular-nums">
                  {(currentUser.charismaScore ?? 0).toLocaleString('en-US')}
                </span>
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5 leading-snug">
                <Gift className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>
                  {t('meReceivedGiftsSummary', {
                    count:
                      currentUser.receivedGiftsCount ??
                      (currentUser.receivedGifts?.reduce((s, g) => s + g.count, 0) ?? 0),
                  })}
                </span>
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-[11px] font-bold text-[#FB176C] shrink-0 text-center leading-snug">
            {t('meViewGallery')}
          </span>
        </button>
      </div>

      {/* VIP Upgrade Card */}
      <div className="px-4 mt-4">
        <div className="rounded-3xl p-4 bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white shadow-md flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-extrabold text-sm leading-snug">
              <Crown className="w-5 h-5 fill-amber-200 text-amber-100 shrink-0" />
              <span>
                {currentUser.vipTier === 'none'
                  ? t('meVipCardSubscribe')
                  : t('meVipCardCurrent', { tier: currentUser.vipTier.toUpperCase() })}
              </span>
            </div>
            <p className="text-[11px] text-white/95 mt-1 leading-relaxed">
              {t('meVipCardSubtitle')}
            </p>
          </div>
          <button
            onClick={() => setVipModalOpen(true)}
            className="px-4 py-2 rounded-2xl bg-white text-[#FB176C] text-xs font-extrabold shadow-xs shrink-0 leading-snug"
          >
            {t('apply')}
          </button>
        </div>
      </div>

      {/* VIP 3-Tier Subscription Carousel Modal */}
      {renderVipCarouselModal()}

      {/* Full-Page Points & Store Screen ("النقاط والمتجر") */}
      {isStoreOpen && (
        <PointsStoreScreen
          currentUser={currentUser}
          pointsBalance={pointsBalance}
          ownedFrames={ownedFrames}
          claimedTaskIds={claimedTaskIds}
          initialTab={walletModalOpenExternal ? 'store' : storeInitialTab}
          onBack={() => {
            setSubScreen(null);
            onCloseWalletModalExternal();
          }}
          onOpenVipCarousel={() => setVipModalOpen(true)}
          onTopUpPoints={onTopUpPoints}
          onClaimTask={onClaimTask}
          onBuyOrEquipFrame={onBuyOrEquipFrame}
          onRedeemReferralCode={onRedeemReferralCode}
          onCompleteVideoAdReward={onCompleteVideoAdReward}
          lastDailySpinAtMs={lastDailySpinAtMs}
          onClaimDailySpinReward={onClaimDailySpinReward}
          onToast={onToast}
        />
      )}
    </div>
  );
};
