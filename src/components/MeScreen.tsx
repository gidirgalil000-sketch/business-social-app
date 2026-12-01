import React, { useState, useMemo } from 'react';
import {
  FrameId,
  PermissionState,
  UserProfile,
  VipTierId,
} from '../types/app';
import { VIP_FEATURE_ROWS, VIP_PRODUCTS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, LegalDocKind, LegalDocModal, VipBadge } from './SharedModals';
import { PointsStoreScreen, StoreTab } from './PointsStoreScreen';
import { EditInfoScreen } from './EditInfoScreen';
import { SuperstarScreen, SuperstarStageState } from './SuperstarScreen';
import { CountryFlag } from './CountryFlag';
import { PWAInstallButton } from './PWAInstallButton';
import { useRegisterBackHandler } from '../utils/backNavigation';
import {
  Copy,
  Check,
  Pencil,
  TrendingUp,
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
  BadgeCheck,
  X,
  Gem,
  SlidersHorizontal,
  Shield,
  Volume2,
  VolumeX,
  BellRing,
  Gift,
  Flame,
} from 'lucide-react';
import { formatSmartLastSeen, ReferralRedeemResult } from '../services/firebaseService';

interface MeScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  darkMode: boolean;
  permissions: PermissionState;
  superstarStage: SuperstarStageState;
  ownedFrames: FrameId[];
  claimedTaskIds: string[];
  monthlyChatPackActive: boolean;
  vipCarouselOpenExternal: boolean;
  walletModalOpenExternal: boolean;
  editInfoOpenExternal?: boolean;
  onCloseVipCarouselExternal: () => void;
  onCloseWalletModalExternal: () => void;
  onCloseEditInfoExternal?: () => void;
  onUpdateProfile: (updated: UserProfile) => void;
  onBuyOrEquipFrame: (frame: FrameId, cost: number, label: string) => void;
  onPurchaseVip: (tier: Exclude<VipTierId, 'none'>) => void;
  onPurchaseMonthlyChatPack: () => void;
  onClaimTask: (taskId: string, points: number, label: string) => void;
  onTopUpPoints: (amount: number) => void;
  onBoostRank: () => void;
  onBookSuperstarSeat: (tier: 1 | 2 | 3, slotIndex: number, cost: number) => boolean;
  onOpenLeaderboard: () => void;
  onToggleDarkMode: () => void;
  onSelectUserById: (userId: string) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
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
  monthlyChatPackActive,
  vipCarouselOpenExternal,
  walletModalOpenExternal,
  editInfoOpenExternal = false,
  onCloseVipCarouselExternal,
  onCloseWalletModalExternal,
  onCloseEditInfoExternal,
  onUpdateProfile,
  onBuyOrEquipFrame,
  onPurchaseVip,
  onPurchaseMonthlyChatPack,
  onClaimTask,
  onTopUpPoints,
  onBoostRank,
  onBookSuperstarSeat,
  onOpenLeaderboard,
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
}) => {
  const [subScreen, setSubScreen] = useState<MeSubScreen>(null);
  const [storeInitialTab, setStoreInitialTab] = useState<StoreTab>('store');
  const [copiedId, setCopiedId] = useState(false);

  // Local modals
  const [vipModalOpen, setVipModalOpen] = useState(false);
  const [activeVipSlide, setActiveVipSlide] = useState<0 | 1 | 2>(0);
  const [legalDoc, setLegalDoc] = useState<LegalDocKind | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isVipOpen = vipModalOpen || vipCarouselOpenExternal;
  const isStoreOpen = subScreen === 'store' || walletModalOpenExternal;
  const isEditOpen = subScreen === 'edit' || editInfoOpenExternal;

  // Android Back Button handlers for Me modals and sub-screens
  useRegisterBackHandler(confirmDelete, () => setConfirmDelete(false), 54);
  useRegisterBackHandler(legalDoc !== null, () => setLegalDoc(null), 53);
  useRegisterBackHandler(
    isVipOpen,
    () => {
      setVipModalOpen(false);
      onCloseVipCarouselExternal();
    },
    52
  );
  useRegisterBackHandler(
    subScreen !== null || walletModalOpenExternal || editInfoOpenExternal,
    () => {
      setSubScreen(null);
      onCloseWalletModalExternal();
      onCloseEditInfoExternal?.();
    },
    45
  );

  const profileCompletion = useMemo(() => {
    let score = 40;
    if (currentUser.bio.trim().length > 5) score += 15;
    if (currentUser.city.trim()) score += 10;
    if (currentUser.photoVerified) score += 15;
    if (currentUser.interests.length > 0) score += 10;
    if (currentUser.zodiac && currentUser.heightCm > 0) score += 10;
    return Math.min(100, score);
  }, [currentUser]);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(currentUser.numericId).catch(() => {});
    setCopiedId(true);
    onToast(`تم نسخ رقم المعرف ${currentUser.numericId}`);
    setTimeout(() => setCopiedId(false), 1800);
  };

  // SUB-SCREEN 1: SUPERSTAR STAGE ("منصة سوبر ستار")
  if (subScreen === 'superstar') {
    return (
      <SuperstarScreen
        currentUser={currentUser}
        pointsBalance={pointsBalance}
        stageState={superstarStage}
        onBack={() => setSubScreen(null)}
        onOpenLeaderboard={onOpenLeaderboard}
        onOpenStore={() => {
          setStoreInitialTab('store');
          setSubScreen('store');
        }}
        onSelectUserById={onSelectUserById}
        onBookSeat={onBookSuperstarSeat}
      />
    );
  }

  // SUB-SCREEN 2: EDIT INFO ("تعديل المعلومات")
  if (isEditOpen) {
    return (
      <EditInfoScreen
        user={currentUser}
        onSaveAndClose={(updated) => {
          onUpdateProfile(updated);
          setSubScreen(null);
          onCloseEditInfoExternal?.();
        }}
        onToast={onToast}
      />
    );
  }

  // SUB-SCREEN 3: SETTINGS ("الإعدادات")
  if (subScreen === 'settings') {
    return (
      <div className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
        <header className="bg-[#FF6B8B] text-white pt-safe px-4 py-3 flex items-center justify-between shrink-0">
          <button
            onClick={() => setSubScreen(null)}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <h2 className="text-base font-extrabold">الإعدادات</h2>
          <div className="w-9" />
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Appearance / Dark Mode */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {darkMode ? (
                <Moon className="w-5 h-5 text-[#FF6B8B]" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500" />
              )}
              <div>
                <div className="text-sm font-bold text-neutral-900 dark:text-white">
                  الوضع الداكن (Dark Mode)
                </div>
                <div className="text-xs text-neutral-500">
                  {darkMode ? 'مفعل' : 'معطل'}
                </div>
              </div>
            </div>
            <button
              onClick={onToggleDarkMode}
              className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                darkMode ? 'bg-[#FF6B8B] justify-start' : 'bg-neutral-300 justify-end'
              }`}
              aria-label="تبديل الوضع الداكن"
            >
              <span className="w-5 h-5 rounded-full bg-white shadow" />
            </button>
          </div>

          {/* Notification & Ringtone Sound Toggle */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[#FF6B8B]" />
                ) : (
                  <VolumeX className="w-5 h-5 text-neutral-400" />
                )}
                <div>
                  <div className="text-sm font-bold text-neutral-900 dark:text-white">
                    أصوات الإشعارات والرنين
                  </div>
                  <div className="text-xs text-neutral-500">
                    {soundEnabled
                      ? 'تنبيهات الرسائل ونغمة المكالمات مفعّلة'
                      : 'جميع أصوات التنبيه والرنين صامتة'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                  soundEnabled ? 'bg-[#FF6B8B] justify-start' : 'bg-neutral-300 justify-end'
                }`}
                aria-label="تبديل أصوات الإشعارات والرنين"
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>

            {browserNotifPermission !== 'unsupported' && (
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BellRing className="w-4 h-4 text-[#FF6B8B] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                      إشعارات المتصفح بالخلفية
                    </div>
                    <div className="text-[11px] text-neutral-500 truncate">
                      {browserNotifPermission === 'granted'
                        ? 'مسموح بعرض تنبيهات الرسائل والمكالمات'
                        : browserNotifPermission === 'denied'
                        ? 'محظورة من إعدادات المتصفح'
                        : 'اضغط لتفعيل إشعارات الخلفية'}
                    </div>
                  </div>
                </div>
                {browserNotifPermission === 'default' && onRequestBrowserNotif ? (
                  <button
                    type="button"
                    onClick={onRequestBrowserNotif}
                    className="px-3 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-[11px] font-bold shrink-0"
                  >
                    تفعيل
                  </button>
                ) : (
                  <span
                    className={`text-[11px] font-extrabold shrink-0 ${
                      browserNotifPermission === 'granted'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-neutral-400'
                    }`}
                  >
                    {browserNotifPermission === 'granted' ? 'مفعّل' : 'مغلق'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* PWA App Install Card (Visible when installable or on iOS Safari) */}
          <PWAInstallButton onInstalledToast={onToast} />

          {/* Permissions Status */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-neutral-500 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>أذونات التطبيق</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-neutral-800 dark:text-neutral-200 font-semibold">الموقع الجغرافي</span>
              <span className="font-bold text-[#FF6B8B]">
                {permissions.location === 'granted' ? 'مسموح' : 'عند الطلب'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-neutral-800 dark:text-neutral-200 font-semibold">الكاميرا والميكروفون</span>
              <span className="font-bold text-[#FF6B8B]">
                {permissions.cameraMic === 'granted' ? 'مسموح' : 'عند الطلب'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-neutral-800 dark:text-neutral-200 font-semibold">جهات الاتصال</span>
              <span className="font-bold text-[#FF6B8B]">
                {permissions.contacts === 'granted' ? 'متزامن' : 'غير متزامن'}
              </span>
            </div>
          </div>

          {/* Legal & Safety */}
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden">
            <button
              onClick={() => setLegalDoc('eula')}
              className="w-full px-4 py-3.5 text-right text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between"
            >
              <span>شروط الاستخدام (EULA)</span>
              <ShieldCheck className="w-4 h-4 text-[#FF6B8B]" />
            </button>
            <button
              onClick={() => setLegalDoc('privacy')}
              className="w-full px-4 py-3.5 text-right text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between"
            >
              <span>سياسة الخصوصية</span>
              <ShieldCheck className="w-4 h-4 text-[#FF6B8B]" />
            </button>
            <button
              onClick={() => setLegalDoc('csae')}
              className="w-full px-4 py-3.5 text-right text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center justify-between"
            >
              <span>معايير سلامة الأطفال (CSAE)</span>
              <ShieldCheck className="w-4 h-4 text-[#FF6B8B]" />
            </button>
          </div>

          {/* Secret Admin Dashboard Trigger (Hidden from all non-admin users) */}
          {canAccessAdmin && onOpenAdminDashboard && (
            <button
              type="button"
              onClick={() => {
                setSubScreen(null);
                onOpenAdminDashboard();
              }}
              className="w-full px-4 py-3.5 rounded-2xl bg-gradient-to-l from-[#FF6B8B] to-[#FF8DA6] text-white text-xs font-extrabold flex items-center justify-between shadow-sm"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span>لوحة تحكم المدير السرية</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px]">
                {isDemoMode ? 'معاينة اختبار' : 'إدارة'}
              </span>
            </button>
          )}

          {/* Account Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={onLogout}
              className="w-full py-3 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>

            <button
              onClick={() => setConfirmDelete(true)}
              className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-bold flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>حذف الحساب نهائياً</span>
            </button>
          </div>
        </div>

        {confirmDelete && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 text-center">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                تأكيد حذف الحساب
              </h3>
              <p className="text-xs text-neutral-500 mt-2">
                سيتم مسح بياناتك ومحادثاتك نهائياً. هل أنت متأكد؟
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={onDeleteAccount}
                  className="flex-1 py-2.5 rounded-xl bg-[#FF4D4F] text-white text-xs font-bold"
                >
                  حذف نهائياً
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        <LegalDocModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
      </div>
    );
  }

  // MAIN "أنا" (ME) PROFILE SCREEN
  const quickActions = [
    {
      label: 'ارفع ترتيبي',
      icon: <TrendingUp className="w-5 h-5 text-[#FF6B8B]" />,
      onClick: onBoostRank,
    },
    {
      label: 'الإطارات',
      icon: <Sparkles className="w-5 h-5 text-purple-500" />,
      onClick: () => {
        setStoreInitialTab('frames');
        setSubScreen('store');
      },
    },
    {
      label: 'سوبر ستار',
      icon: <Trophy className="w-5 h-5 text-amber-500" />,
      onClick: () => setSubScreen('superstar'),
    },
    {
      label: `${pointsBalance}P`,
      icon: <Coins className="w-5 h-5 text-emerald-500" />,
      onClick: () => {
        setStoreInitialTab('store');
        setSubScreen('store');
      },
    },
    {
      label: 'الإعدادات',
      icon: <Settings className="w-5 h-5 text-neutral-600 dark:text-neutral-300" />,
      onClick: () => setSubScreen('settings'),
    },
  ];

  const activeTier = VIP_PRODUCTS[activeVipSlide];

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#121212] overflow-y-auto pb-24">
      {/* Curved Pink Top Header (#FF6B8B) */}
      <div className="relative bg-[#FF6B8B] text-white pt-safe pb-16 px-4 rounded-b-[40px]">
        <div className="h-[52px] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-extrabold tabular-nums">
              قد أنجزت {profileCompletion}%
            </span>
            <button
              onClick={handleCopyId}
              className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold flex items-center gap-1 tabular-nums"
            >
              <span>ID: {currentUser.numericId}</span>
              {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          <button
            onClick={() => setSubScreen('edit')}
            className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
            aria-label="تعديل المعلومات"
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
          aria-label="عرض ملفي الشخصي"
          title="عرض البروفايل والصور"
        >
          <AvatarWithFrame
            src={currentUser.avatar}
            name={currentUser.name}
            frame={currentUser.frame}
            size="xl"
            online={currentUser.isOnline === true}
            showOfflineDot
          />
        </button>
        <div className="mt-3 flex items-center gap-1.5 flex-wrap justify-center">
          <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white">
            {currentUser.name}
          </h2>
          <CountryFlag code={currentUser.countryCode} flag={currentUser.countryFlag} size="md" />
          <AgeGenderBadge gender={currentUser.gender} age={currentUser.age} />
          <VipBadge tier={currentUser.vipTier} />
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 flex-wrap justify-center">
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              currentUser.isOnline === true
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-neutral-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                currentUser.isOnline === true ? 'bg-emerald-500' : 'bg-neutral-400'
              }`}
            />
            {formatSmartLastSeen(currentUser.isOnline, currentUser.lastSeenMs)}
          </span>
          {currentUser.photoVerified && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-sky-500 font-bold">
                <BadgeCheck className="w-3.5 h-3.5" />
                صورة موثقة
              </span>
            </>
          )}
          <span>·</span>
          <span>
            {currentUser.city}، {currentUser.countryNameAr}
          </span>
        </div>
        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-300 max-w-[320px] leading-relaxed">
          {currentUser.bio}
        </p>
        <button
          type="button"
          onClick={() => onSelectUserById(currentUser.id)}
          className="mt-2.5 px-3.5 py-1.5 rounded-full bg-pink-50 dark:bg-pink-950/30 text-[#FF6B8B] text-[11px] font-extrabold hover:bg-pink-100 dark:hover:bg-pink-950/50 transition-colors"
        >
          معاينة البروفايل والصور
        </button>
      </div>

      {/* 5-Icon Quick Action Bar */}
      <div className="mt-6 px-4 grid grid-cols-5 gap-1.5">
        {quickActions.map((act) => (
          <button
            key={act.label}
            onClick={act.onClick}
            className="py-2.5 px-1 rounded-2xl bg-neutral-50 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex flex-col items-center justify-center gap-1.5 hover:border-[#FF6B8B]/40 active:scale-95 transition-all"
          >
            {act.icon}
            <span className="text-[10px] font-extrabold text-neutral-700 dark:text-neutral-200 tabular-nums whitespace-nowrap">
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
          className="w-full p-3.5 rounded-3xl bg-neutral-50 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3 hover:border-[#FF6B8B]/40 transition-colors text-right"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF6B8B] to-amber-500 text-white flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5">
                <span>الشعبية / الكاريزما</span>
                <span className="text-[#FF6B8B] tabular-nums">
                  {(currentUser.charismaScore ?? 0).toLocaleString('en-US')}
                </span>
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1 mt-0.5">
                <Gift className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>
                  معرض الهدايا المستلمة (
                  {currentUser.receivedGiftsCount ??
                    (currentUser.receivedGifts?.reduce((s, g) => s + g.count, 0) ?? 0)}{' '}
                  هدية)
                </span>
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-[11px] font-bold text-[#FF6B8B] shrink-0">
            عرض المعرض
          </span>
        </button>
      </div>

      {/* VIP Upgrade Card (Yellow-to-Pink gradient preview) */}
      <div className="px-4 mt-4">
        <div className="rounded-3xl p-4 bg-gradient-to-l from-[#FF6B8B] via-[#FF8DA6] to-amber-300 text-white shadow-md flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 font-extrabold text-sm">
              <Crown className="w-5 h-5 fill-amber-200 text-amber-100" />
              <span>
                {currentUser.vipTier === 'none'
                  ? 'اشترك في عضوية VIP'
                  : `عضويتك الحالية: ${currentUser.vipTier.toUpperCase()}`}
              </span>
            </div>
            <p className="text-[11px] text-white/95 mt-1">
              افتح البحث المتقدم المجاني، الأسماء المتلألئة، والهدايا الحصرية
            </p>
          </div>
          <button
            onClick={() => setVipModalOpen(true)}
            className="px-4 py-2 rounded-2xl bg-white text-[#FF6B8B] text-xs font-extrabold shadow-xs shrink-0"
          >
            تطبيق
          </button>
        </div>
      </div>

      {/* VIP 3-Tier Subscription Carousel Modal */}
      {isVipOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            setVipModalOpen(false);
            onCloseVipCarouselExternal();
          }}
        >
          <div
            className="w-full max-w-[390px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl max-h-[88dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top 3 Pagination Dots + Close */}
            <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
              <div className="w-8" />
              <div className="flex items-center gap-2">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveVipSlide(idx as 0 | 1 | 2)}
                    className={`h-2 rounded-full transition-all ${
                      activeVipSlide === idx ? 'w-6 bg-[#FF6B8B]' : 'w-2 bg-neutral-300 dark:bg-neutral-700'
                    }`}
                    aria-label={`الباقة ${idx + 1}`}
                  />
                ))}
              </div>
              <button
                onClick={() => {
                  setVipModalOpen(false);
                  onCloseVipCarouselExternal();
                }}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tier Switcher Pills */}
            <div className="px-4 pb-3 grid grid-cols-3 gap-1.5">
              {VIP_PRODUCTS.map((p, idx) => (
                <button
                  key={p.sku}
                  onClick={() => setActiveVipSlide(idx as 0 | 1 | 2)}
                  className={`py-1.5 rounded-xl text-[11px] font-extrabold transition-colors ${
                    activeVipSlide === idx
                      ? 'bg-[#FF6B8B] text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            {/* Active Tier Card */}
            <div className="px-4 pb-4 overflow-y-auto flex-1">
              <div
                className={`rounded-3xl p-5 text-white shadow-lg ${
                  activeVipSlide === 0
                    ? 'bg-gradient-to-br from-lime-400 via-emerald-500 to-teal-600'
                    : activeVipSlide === 1
                    ? 'bg-gradient-to-br from-orange-400 via-rose-500 to-red-600'
                    : 'bg-gradient-to-br from-neutral-900 via-amber-800 to-amber-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-black tracking-tight">{activeTier.title}</h3>
                    <p className="text-xs text-white/90 mt-0.5">{activeTier.subtitle}</p>
                  </div>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center ${
                      activeVipSlide === 0
                        ? 'text-sky-200'
                        : activeVipSlide === 1
                        ? 'text-red-200'
                        : 'text-amber-300'
                    }`}
                  >
                    <Gem className="w-7 h-7 fill-current" />
                  </div>
                </div>
                <div className="mt-3 text-[11px] text-white/80">{activeTier.periodLabel}</div>
              </div>

              {/* Feature Checklist */}
              <div className="mt-4 space-y-2">
                {VIP_FEATURE_ROWS.map((row) => {
                  const unlocked =
                    activeVipSlide === 0
                      ? row.vip
                      : activeVipSlide === 1
                      ? row.svip
                      : row.ultimate;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between py-1.5 px-2 rounded-xl bg-neutral-50 dark:bg-[#121212] text-xs"
                    >
                      <span
                        className={`font-semibold ${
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
            </div>

            {/* Purchase CTA Button (Google Play Billing Ready) */}
            <div className="p-4 border-t border-neutral-100 dark:border-neutral-800">
              <button
                onClick={() => {
                  onPurchaseVip(activeTier.tierId);
                  setVipModalOpen(false);
                  onCloseVipCarouselExternal();
                }}
                className="w-full py-3.5 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white font-extrabold text-sm shadow-md transition-colors tabular-nums"
              >
                {activeTier.priceDisplay}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page Points & Store Screen ("النقاط والمتجر") */}
      {isStoreOpen && (
        <PointsStoreScreen
          currentUser={currentUser}
          pointsBalance={pointsBalance}
          ownedFrames={ownedFrames}
          claimedTaskIds={claimedTaskIds}
          monthlyChatPackActive={monthlyChatPackActive}
          initialTab={walletModalOpenExternal ? 'store' : storeInitialTab}
          onBack={() => {
            setSubScreen(null);
            onCloseWalletModalExternal();
          }}
          onOpenLeaderboard={() => {
            onCloseWalletModalExternal();
            onOpenLeaderboard();
          }}
          onOpenVipCarousel={() => setVipModalOpen(true)}
          onPurchaseMonthlyChatPack={onPurchaseMonthlyChatPack}
          onTopUpPoints={onTopUpPoints}
          onClaimTask={onClaimTask}
          onBuyOrEquipFrame={onBuyOrEquipFrame}
          onRedeemReferralCode={onRedeemReferralCode}
          onCompleteVideoAdReward={onCompleteVideoAdReward}
          onToast={onToast}
        />
      )}
    </div>
  );
};
