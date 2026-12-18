import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FrameId,
  SupportAnnouncement,
  SystemErrorLog,
  UserProfile,
  UserReport,
  VipTierId,
} from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import { useI18n } from '../i18n';
import {
  formatRemainingHoursMinutes,
  isUserTempChatBanned,
} from '../utils/tempBan';
import {
  ArrowRight,
  Search,
  Users,
  Coins,
  Crown,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Send,
  Shield,
  Plus,
  Minus,
  XCircle,
  MessageSquareReply,
  Loader2,
  FileText,
  ChevronDown,
  ChevronUp,
  Trash2,
  Bug,
} from 'lucide-react';

interface AdminDashboardScreenProps {
  users: UserProfile[];
  reports: UserReport[];
  announcements: SupportAnnouncement[];
  systemErrors: SystemErrorLog[];
  totalUsersCount?: number | null;
  isDemoMode: boolean;
  onBack: () => void;
  onAdjustUserPoints: (user: UserProfile, delta: number) => void | Promise<void>;
  onSetUserVip: (user: UserProfile, tier: VipTierId) => void | Promise<void>;
  onToggleUserBan: (user: UserProfile) => void | Promise<void>;
  onSetTempChatBan: (user: UserProfile, durationHours: 24 | 72 | 168 | null) => void | Promise<void>;
  onBanFromReport: (report: UserReport) => void;
  onDismissReport: (report: UserReport) => void;
  onDeleteUserPhotos: (userId: string, userName: string) => void | Promise<void>;
  onDeleteSingleUserPhoto: (
    userId: string,
    userName: string,
    photoUrl: string
  ) => void | Promise<void>;
  onReplyToSupportTicket: (report: UserReport, replyText: string) => void | Promise<void>;
  onSendSupportBroadcast: (message: string, title?: string) => void;
  onDeleteSystemError: (errorId: string) => void | Promise<void>;
  onClearAllSystemErrors: () => void | Promise<void>;
  onSearchUsersInFirestore?: (queryText: string) => Promise<UserProfile[]>;
  onFetchSingleUserForAdmin?: (uid: string) => Promise<UserProfile | null>;
}

type AdminTab = 'users' | 'reports' | 'broadcast' | 'errors';

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  users,
  reports,
  announcements,
  systemErrors,
  totalUsersCount,
  isDemoMode,
  onBack,
  onAdjustUserPoints,
  onSetUserVip,
  onToggleUserBan,
  onSetTempChatBan,
  onBanFromReport,
  onDismissReport,
  onDeleteUserPhotos,
  onDeleteSingleUserPhoto,
  onReplyToSupportTicket,
  onSendSupportBroadcast,
  onDeleteSystemError,
  onClearAllSystemErrors,
  onSearchUsersInFirestore,
  onFetchSingleUserForAdmin,
}) => {
  const { t, dir, isRtl } = useI18n();
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [pointsInputs, setPointsInputs] = useState<Record<string, string>>({});
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySendingId, setReplySendingId] = useState<string | null>(null);
  const [evidenceOpenId, setEvidenceOpenId] = useState<string | null>(null);
  const [deletingPhotoUid, setDeletingPhotoUid] = useState<string | null>(null);
  const [deletingSingleKey, setDeletingSingleKey] = useState<string | null>(null);
  const [deletingErrorId, setDeletingErrorId] = useState<string | null>(null);
  const [clearingAllErrors, setClearingAllErrors] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [remoteSearchResults, setRemoteSearchResults] = useState<UserProfile[] | null>(null);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const searchSeqRef = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      searchSeqRef.current += 1;
      setRemoteSearchResults(null);
      setIsSearchingUsers(false);
      return;
    }

    if (!onSearchUsersInFirestore) {
      setRemoteSearchResults(null);
      setIsSearchingUsers(false);
      return;
    }

    const seq = ++searchSeqRef.current;
    setIsSearchingUsers(true);
    const timerId = window.setTimeout(async () => {
      try {
        const fetched = await onSearchUsersInFirestore(trimmed);
        if (searchSeqRef.current !== seq) return;
        setRemoteSearchResults(fetched);
      } catch {
        if (searchSeqRef.current !== seq) return;
        setRemoteSearchResults([]);
      } finally {
        if (searchSeqRef.current === seq) {
          setIsSearchingUsers(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [searchQuery, onSearchUsersInFirestore]);

  const refreshSearchedUserIfPresent = async (targetUid: string) => {
    if (!onFetchSingleUserForAdmin || !searchQuery.trim()) return;
    const fresh = await onFetchSingleUserForAdmin(targetUid);
    if (!fresh) return;
    setRemoteSearchResults((prev) => {
      if (!prev) return prev;
      return prev.map((u) => (u.id === targetUid ? fresh : u));
    });
  };

  const stats = useMemo(() => {
    const totalUsers =
      typeof totalUsersCount === 'number' && Number.isFinite(totalUsersCount)
        ? totalUsersCount
        : users.length;
    const totalPoints = users.reduce((sum, u) => sum + (u.pointsBalance || 0), 0);
    const vipCount = users.filter((u) => u.vipTier !== 'none').length;
    const newReports = reports.filter((r) => r.status === 'new').length;
    return { totalUsers, totalPoints, vipCount, newReports };
  }, [users, reports, totalUsersCount]);

  const abuseReports = useMemo(
    () =>
      reports.filter(
        (r) => !(r.ticketType === 'support' || r.reportedUserId === 'support-official')
      ),
    [reports]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    const localMatches = users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.numericId.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
    if (!onSearchUsersInFirestore || remoteSearchResults === null) {
      return localMatches;
    }
    const merged = new Map<string, UserProfile>();
    remoteSearchResults.forEach((u) => merged.set(u.id, u));
    localMatches.forEach((u) => merged.set(u.id, u));
    return Array.from(merged.values());
  }, [users, searchQuery, onSearchUsersInFirestore, remoteSearchResults]);

  const getPointsAmount = (uid: string) => {
    const raw = pointsInputs[uid] ?? '100';
    const parsed = parseInt(raw, 10);
    return isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  };

  const renderUserPhotosModerator = (
    targetUid: string,
    targetName: string,
    primaryAvatar: string,
    galleryPhotos: string[]
  ) => {
    const rawList = Array.from(
      new Set(
        [primaryAvatar, ...galleryPhotos]
          .map((p) => (typeof p === 'string' ? p.trim() : ''))
          .filter(
            (p) =>
              p.length > 0 &&
              (p.startsWith('http') || p.startsWith('/') || p.startsWith('data:'))
          )
      )
    );
    const isBusyAll = deletingPhotoUid === targetUid;

    return (
      <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200/70 dark:border-neutral-800 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-neutral-700 dark:text-neutral-200 tabular-nums">
            صور الحساب ({rawList.length})
          </span>
          <button
            type="button"
            disabled={isBusyAll || rawList.length === 0}
            onClick={async () => {
              setDeletingPhotoUid(targetUid);
              try {
                await onDeleteUserPhotos(targetUid, targetName);
                await refreshSearchedUserIfPresent(targetUid);
              } finally {
                setDeletingPhotoUid(null);
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-[#FF4D4F] hover:bg-rose-600 disabled:opacity-45 text-white text-[10px] font-extrabold flex items-center gap-1 transition-colors shrink-0"
          >
            {isBusyAll ? (
              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
            ) : (
              <Trash2 className="w-3 h-3 shrink-0" />
            )}
            <span>حذف جميع الصور</span>
          </button>
        </div>

        {rawList.length > 0 ? (
          <div className="grid grid-cols-4 gap-2">
            {rawList.map((photoUrl, idx) => {
              const singleKey = `${targetUid}::${photoUrl}`;
              const isBusySingle = deletingSingleKey === singleKey;
              const isPrimary = photoUrl === primaryAvatar.trim();
              return (
                <div
                  key={`${targetUid}-mod-photo-${idx}-${photoUrl.slice(-16)}`}
                  className="relative aspect-square rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-200 dark:bg-neutral-800"
                >
                  <img
                    src={optimizeCloudinaryImageUrl(photoUrl)}
                    alt={`${targetName} ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {isPrimary && (
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[9px] font-bold leading-none">
                      أساسية
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isBusySingle || isBusyAll}
                    onClick={async () => {
                      setDeletingSingleKey(singleKey);
                      try {
                        await onDeleteSingleUserPhoto(targetUid, targetName, photoUrl);
                        await refreshSearchedUserIfPresent(targetUid);
                      } finally {
                        setDeletingSingleKey(null);
                      }
                    }}
                    aria-label="حذف هذه الصورة"
                    title="حذف هذه الصورة"
                    className="absolute top-1 left-1 w-6 h-6 rounded-full bg-[#FF4D4F] hover:bg-rose-600 disabled:opacity-60 text-white shadow-md flex items-center justify-center transition-colors"
                  >
                    {isBusySingle ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[11px] text-neutral-400 text-center py-1">
            لا توجد صور مرفوعة (يستخدم الأيقونة الافتراضية)
          </p>
        )}
      </div>
    );
  };

  const handleBroadcastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMsg.trim()) return;
    onSendSupportBroadcast(broadcastMsg.trim(), broadcastTitle.trim() || undefined);
    setBroadcastTitle('');
    setBroadcastMsg('');
  };

  const vipOptions: { id: VipTierId; label: string; frame: FrameId }[] = [
    { id: 'none', label: 'عادي', frame: 'none' },
    { id: 'vip', label: 'VIP', frame: 'vip-wings' },
    { id: 'svip', label: 'SVIP', frame: 'svip-wings' },
    { id: 'ultimate', label: 'Ultimate', frame: 'ultimate-wings' },
  ];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto"
    >
      {/* Top Brand Gradient Header */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-3 px-4 pb-3 flex items-center justify-between shrink-0 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          aria-label={t('back')}
        >
          <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
        </button>

        <div className="flex items-center gap-1.5">
          <Shield className="w-4 h-4" />
          <h1 className="text-base font-extrabold">لوحة تحكم المدير</h1>
        </div>

        <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
          {isDemoMode ? 'وضع اختبار' : 'إدارة'}
        </span>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* 1. General Statistics (4 KPI Cards) */}
        <div className="p-4 grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 shadow-2xs">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-[11px] font-bold">إجمالي المستخدمين</span>
              <Users className="w-4 h-4 text-[#FB176C]" />
            </div>
            <div className="mt-1.5 text-xl font-black text-neutral-900 dark:text-white tabular-nums">
              {stats.totalUsers.toLocaleString('en-US')}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 shadow-2xs">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-[11px] font-bold">إجمالي النقاط الموزعة</span>
              <Coins className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="mt-1.5 text-xl font-black text-neutral-900 dark:text-white tabular-nums">
              {stats.totalPoints.toLocaleString('en-US')}P
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 shadow-2xs">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-[11px] font-bold">مشتركو VIP</span>
              <Crown className="w-4 h-4 text-amber-500" />
            </div>
            <div className="mt-1.5 text-xl font-black text-neutral-900 dark:text-white tabular-nums">
              {stats.vipCount.toLocaleString('en-US')}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 shadow-2xs">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-[11px] font-bold">البلاغات الجديدة</span>
              <AlertTriangle className="w-4 h-4 text-[#FF4D4F]" />
            </div>
            <div className="mt-1.5 text-xl font-black text-[#FF4D4F] tabular-nums">
              {stats.newReports.toLocaleString('en-US')}
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-4 mb-3">
          <div className="flex items-center p-1 bg-neutral-200/70 dark:bg-[#1E1E1E] rounded-2xl gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`flex-1 min-w-fit px-2.5 py-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all ${
                activeTab === 'users'
                  ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              المستخدمون ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`flex-1 min-w-fit px-2.5 py-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
                activeTab === 'reports'
                  ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <span>البلاغات</span>
              {stats.newReports > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    activeTab === 'reports'
                      ? 'bg-white text-[#FB176C]'
                      : 'bg-[#FF4D4F] text-white'
                  }`}
                >
                  {stats.newReports}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('broadcast')}
              className={`flex-1 min-w-fit px-2.5 py-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all ${
                activeTab === 'broadcast'
                  ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              رسالة Support
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('errors')}
              className={`flex-1 min-w-fit px-2.5 py-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition-all flex items-center justify-center gap-1 ${
                activeTab === 'errors'
                  ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <span>أعطال النظام</span>
              {systemErrors.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    activeTab === 'errors'
                      ? 'bg-white text-[#FB176C]'
                      : 'bg-[#FF4D4F] text-white'
                  }`}
                >
                  {systemErrors.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 2. Users Management & Instant Search */}
        {activeTab === 'users' && (
          <div className="px-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو رقم الـ ID..."
                className="w-full pr-10 pl-9 py-2.5 rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
              />
              {isSearchingUsers && (
                <Loader2 className="w-4 h-4 text-[#FB176C] animate-spin absolute left-3.5 top-1/2 -translate-y-1/2" />
              )}
            </div>

            {!searchQuery.trim() && (
              <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 px-1">
                يتم عرض أحدث {users.length} مستخدماً — استخدم البحث للوصول لأي حساب في قاعدة البيانات فوراً.
              </p>
            )}

            {isSearchingUsers && filteredUsers.length === 0 ? (
              <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-8 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#FB176C]" />
                <span>جاري البحث المباشر في قاعدة البيانات...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-8 text-center text-xs text-neutral-500">
                لا يوجد مستخدمون مطابقون لنتيجة البحث.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const amount = getPointsAmount(u.id);
                const balance = u.pointsBalance ?? 0;
                return (
                  <div
                    key={u.id}
                    className={`bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border space-y-3 ${
                      u.isBanned
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/15'
                        : 'border-neutral-100 dark:border-neutral-800'
                    }`}
                  >
                    {/* User Identity Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarWithFrame
                          src={u.avatar}
                          name={u.name}
                          frame={u.frame}
                          vipTier={u.vipTier}
                          hasCustomStoreFrame={u.hasCustomStoreFrame}
                          size="sm"
                          online={u.online && !u.isBanned}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-neutral-900 dark:text-white truncate max-w-[150px]">
                              {u.name}
                            </span>
                            <VipBadge
                              tier={u.vipTier}
                              subscriptionCount={u.subscriptionCount}
                              compact
                            />
                            {u.isBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FF4D4F] text-white text-[10px] font-bold">
                                محظور نهائياً
                              </span>
                            )}
                            {isUserTempChatBanned(u, nowMs) && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold inline-flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                <span>مقيد دردشة وصوت</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <CountryFlag
                              code={u.countryCode}
                              flag={u.countryFlag}
                              size="xs"
                            />
                            <AgeGenderBadge gender={u.gender} age={u.age} />
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-2 mt-0.5 tabular-nums">
                            <span dir="ltr">ID: {u.numericId}</span>
                            <span>·</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {balance.toLocaleString('en-US')}P
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Points Add / Deduct Control */}
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={1000000}
                        value={pointsInputs[u.id] ?? '100'}
                        onChange={(e) =>
                          setPointsInputs((prev) => ({
                            ...prev,
                            [u.id]: e.target.value,
                          }))
                        }
                        placeholder="النقاط"
                        className="w-24 px-2.5 py-1.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-900 dark:text-white tabular-nums focus:outline-none focus:border-[#FB176C]"
                      />
                      <button
                        type="button"
                        disabled={amount <= 0}
                        onClick={async () => {
                          await onAdjustUserPoints(u, amount);
                          await refreshSearchedUserIfPresent(u.id);
                        }}
                        className="flex-1 py-1.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>شحن</span>
                      </button>
                      <button
                        type="button"
                        disabled={amount <= 0 || balance <= 0}
                        onClick={async () => {
                          await onAdjustUserPoints(u, -amount);
                          await refreshSearchedUserIfPresent(u.id);
                        }}
                        className="flex-1 py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                        <span>خصم</span>
                      </button>
                    </div>

                    {/* VIP Tier Selector */}
                    <div className="grid grid-cols-4 gap-1">
                      {vipOptions.map((opt) => {
                        const active = u.vipTier === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={async () => {
                              await onSetUserVip(u, opt.id);
                              await refreshSearchedUserIfPresent(u.id);
                            }}
                            className={`py-1.5 rounded-xl text-[10px] font-extrabold border transition-colors ${
                              active
                                ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] border-[#FB176C] text-white'
                                : 'bg-neutral-50 dark:bg-[#121212] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Ban Actions: Permanent + Quick Temporary Chat & Voice Bans */}
                    {(() => {
                      const hasActiveTempBan = isUserTempChatBanned(u, nowMs);
                      const remaining =
                        hasActiveTempBan && u.chatBanUntilMs
                          ? formatRemainingHoursMinutes(u.chatBanUntilMs, nowMs)
                          : null;

                      return (
                        <div className="space-y-2">
                          <div className="grid grid-cols-4 gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await onToggleUserBan(u);
                                await refreshSearchedUserIfPresent(u.id);
                              }}
                              className={`py-2 px-1 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 transition-colors leading-tight ${
                                u.isBanned
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-rose-50 dark:bg-rose-950/40 hover:bg-[#FF4D4F] hover:text-white text-[#FF4D4F] border border-rose-200 dark:border-rose-800'
                              }`}
                            >
                              {u.isBanned ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  <span>فك الحظر</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3 shrink-0" />
                                  <span>حظر نهائي</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                await onSetTempChatBan(u, 24);
                                await refreshSearchedUserIfPresent(u.id);
                              }}
                              className="py-2 px-1 rounded-xl bg-amber-50 dark:bg-amber-950/35 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-extrabold flex items-center justify-center transition-colors leading-tight"
                            >
                              حظر 24 ساعة
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                await onSetTempChatBan(u, 72);
                                await refreshSearchedUserIfPresent(u.id);
                              }}
                              className="py-2 px-1 rounded-xl bg-orange-50 dark:bg-orange-950/35 hover:bg-orange-500 hover:text-white text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 text-[10px] font-extrabold flex items-center justify-center transition-colors leading-tight"
                            >
                              حظر 3 أيام
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                await onSetTempChatBan(u, 168);
                                await refreshSearchedUserIfPresent(u.id);
                              }}
                              className="py-2 px-1 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-extrabold flex items-center justify-center transition-colors leading-tight"
                            >
                              حظر 7 أيام
                            </button>
                          </div>

                          {hasActiveTempBan && remaining && (
                            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-bold text-amber-800 dark:text-amber-200">
                                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="truncate tabular-nums">
                                  المتبقي لفك الحظر: {remaining.label}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onSetTempChatBan(u, null);
                                  await refreshSearchedUserIfPresent(u.id);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold shrink-0 transition-colors"
                              >
                                فك الحظر فوراً
                              </button>
                            </div>
                          )}

                          {renderUserPhotosModerator(u.id, u.name, u.avatar, u.photos || [])}
                        </div>
                      );
                    })()}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 3. Reports, Complaints & Support Tickets */}
        {activeTab === 'reports' && (
          <div className="px-4 space-y-3">
            {reports.length === 0 ? (
              <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-8 text-center text-xs text-neutral-500">
                لا توجد بلاغات أو تذاكر دعم مسجلة حالياً.
              </div>
            ) : (
              reports.map((rep) => {
                const isSupportTicket =
                  rep.ticketType === 'support' || rep.reportedUserId === 'support-official';
                const senderUser = users.find((u) => u.id === rep.reporterId);
                const isReplyOpen = replyOpenId === rep.id;
                const draft = replyDrafts[rep.id] ?? '';
                const isSending = replySendingId === rep.id;

                return (
                  <div
                    key={rep.id}
                    className={`bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 border space-y-2.5 ${
                      isSupportTicket && rep.status === 'new'
                        ? 'border-[#FB176C]/40 dark:border-[#FB176C]/30'
                        : 'border-neutral-100 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isSupportTicket
                            ? rep.status === 'new'
                              ? 'bg-[#FB176C]/15 text-[#FB176C]'
                              : rep.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800'
                            : rep.status === 'new'
                            ? 'bg-rose-100 text-[#FF4D4F] dark:bg-rose-950/50'
                            : rep.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                            : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800'
                        }`}
                      >
                        {isSupportTicket
                          ? rep.status === 'new'
                            ? 'تذكرة دعم جديدة'
                            : rep.status === 'resolved'
                            ? 'تذكرة دعم · تم الرد'
                            : 'تذكرة دعم · مغلقة'
                          : rep.status === 'new'
                          ? 'بلاغ جديد'
                          : rep.status === 'resolved'
                          ? 'تم الحظر والمعالجة'
                          : 'مغلق'}
                      </span>
                      <span className="text-[11px] text-neutral-400 tabular-nums">
                        {rep.timestamp}
                      </span>
                    </div>

                    {isSupportTicket ? (
                      <div className="text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-neutral-500">المُرسل:</span>
                            <span className="font-extrabold text-neutral-900 dark:text-white">
                              {rep.reporterName}
                            </span>
                            {senderUser?.numericId && (
                              <span
                                dir="ltr"
                                className="text-[10px] text-neutral-400 tabular-nums"
                              >
                                (ID: {senderUser.numericId})
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-[#FB176C]">
                            محادثة Support
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] text-neutral-800 dark:text-neutral-200 leading-relaxed">
                          <span className="font-bold text-neutral-900 dark:text-white">
                            الرسالة:{' '}
                          </span>
                          {rep.reason}
                        </div>

                        {rep.adminReply && (
                          <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200 leading-relaxed">
                            <span className="font-extrabold">رد فريق الدعم: </span>
                            {rep.adminReply}
                          </div>
                        )}

                        {isReplyOpen ? (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              const trimmed = draft.trim();
                              if (!trimmed || isSending) return;
                              setReplySendingId(rep.id);
                              try {
                                await onReplyToSupportTicket(rep, trimmed);
                                setReplyDrafts((prev) => ({ ...prev, [rep.id]: '' }));
                                setReplyOpenId(null);
                              } finally {
                                setReplySendingId(null);
                              }
                            }}
                            className="space-y-2 pt-1"
                          >
                            <textarea
                              rows={3}
                              maxLength={1000}
                              value={draft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [rep.id]: e.target.value,
                                }))
                              }
                              placeholder="اكتب ردك المباشر ليصل إلى محادثة Support لدى المستخدم..."
                              className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C] resize-none"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={!draft.trim() || isSending}
                                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
                              >
                                {isSending ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>إرسال الرد للمستخدم</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSending}
                                onClick={() => setReplyOpenId(null)}
                                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold"
                              >
                                إلغاء
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyOpenId(rep.id);
                              }}
                              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
                            >
                              <MessageSquareReply className="w-3.5 h-3.5" />
                              <span>
                                {rep.adminReply ? 'إرسال رد إضافي' : 'رد مباشر على المستخدم'}
                              </span>
                            </button>
                            {rep.status === 'new' && (
                              <button
                                type="button"
                                onClick={() => onDismissReport(rep)}
                                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold flex items-center justify-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>إغلاق</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const reportedUser = users.find((u) => u.id === rep.reportedUserId);
                          const reportedAvatar =
                            reportedUser !== undefined
                              ? reportedUser.avatar
                              : rep.reportedUserAvatar || '';
                          const reportedPhotos =
                            (reportedUser !== undefined
                              ? reportedUser.photos
                              : rep.reportedUserPhotos) || [];
                          const galleryOnly = Array.from(
                            new Set(
                              reportedPhotos.filter(
                                (p) => typeof p === 'string' && p.trim().length > 0 && p !== reportedAvatar
                              )
                            )
                          );
                          const previousReportsCount = abuseReports.filter(
                            (r) =>
                              r.reportedUserId === rep.reportedUserId &&
                              r.id !== rep.id &&
                              r.createdAtMs <= rep.createdAtMs
                          ).length;
                          const totalReportsForUser = abuseReports.filter(
                            (r) => r.reportedUserId === rep.reportedUserId
                          ).length;
                          const isEvidenceOpen = evidenceOpenId === rep.id;
                          const evidenceLines = rep.chatEvidence
                            ? rep.chatEvidence.split('\n').filter((line) => line.trim().length > 0)
                            : [];

                          return (
                            <>
                              <div className="text-xs space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-neutral-500">المُبلِّغ:</span>
                                    <span className="font-bold text-neutral-900 dark:text-white">
                                      {rep.reporterName}
                                    </span>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                                      previousReportsCount > 0
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                        : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
                                    }`}
                                  >
                                    بلاغات سابقة: {previousReportsCount}
                                  </span>
                                </div>

                                <div className="p-2.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40 space-y-2.5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <AvatarWithFrame
                                      src={reportedAvatar}
                                      name={rep.reportedUserName}
                                      frame={reportedUser?.frame || 'none'}
                                      vipTier={reportedUser?.vipTier || 'none'}
                                      hasCustomStoreFrame={reportedUser?.hasCustomStoreFrame}
                                      size="md"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-[11px] text-neutral-500 leading-snug">
                                        المُبلَّغ عنه:
                                      </div>
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-extrabold text-[#FF4D4F] truncate">
                                          {rep.reportedUserName}
                                        </span>
                                        {reportedUser?.numericId && (
                                          <span
                                            dir="ltr"
                                            className="text-[10px] text-neutral-400 tabular-nums"
                                          >
                                            (ID: {reportedUser.numericId})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {renderUserPhotosModerator(
                                    rep.reportedUserId,
                                    rep.reportedUserName,
                                    reportedAvatar,
                                    galleryOnly
                                  )}
                                </div>

                                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300 leading-relaxed">
                                  <span className="font-bold text-neutral-900 dark:text-white">
                                    السبب:{' '}
                                  </span>
                                  {rep.reason}
                                </div>
                                {rep.details && (
                                  <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap">
                                    <span className="font-bold text-amber-900 dark:text-amber-300">
                                      تفاصيل إضافية:{' '}
                                    </span>
                                    {rep.details}
                                  </div>
                                )}
                              </div>

                              {/* Evidence Toggle Button */}
                              <button
                                type="button"
                                onClick={() =>
                                  setEvidenceOpenId((prev) => (prev === rep.id ? null : rep.id))
                                }
                                className="w-full py-2 px-3 rounded-xl bg-neutral-100 hover:bg-neutral-200/80 dark:bg-neutral-800/90 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-xs font-extrabold flex items-center justify-between gap-2 transition-colors border border-neutral-200/70 dark:border-neutral-700/70"
                              >
                                <span className="flex items-center gap-1.5">
                                  <FileText className="w-3.5 h-3.5 text-[#FB176C]" />
                                  <span>عرض سجل المحادثة / الأدلة</span>
                                  {typeof rep.chatEvidenceCount === 'number' &&
                                    rep.chatEvidenceCount > 0 && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-[#FB176C]/15 text-[#FB176C] text-[10px] font-extrabold tabular-nums">
                                        {rep.chatEvidenceCount} رسائل
                                      </span>
                                    )}
                                </span>
                                {isEvidenceOpen ? (
                                  <ChevronUp className="w-4 h-4 text-neutral-500 shrink-0" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-neutral-500 shrink-0" />
                                )}
                              </button>

                              {/* Expanded Evidence Panel */}
                              {isEvidenceOpen && (
                                <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/90 dark:bg-[#141414] p-3 space-y-3 text-xs">
                                  {/* Reported User Profile & Prior Reports Summary */}
                                  <div className="flex items-center gap-3 pb-2.5 border-b border-neutral-200/80 dark:border-neutral-800">
                                    {reportedAvatar ? (
                                      <img
                                        src={optimizeCloudinaryImageUrl(reportedAvatar)}
                                        alt={rep.reportedUserName}
                                        referrerPolicy="no-referrer"
                                        className="w-14 h-14 rounded-2xl object-cover shrink-0 border-2 border-[#FF4D4F]/30 shadow-xs"
                                      />
                                    ) : (
                                      <div className="w-14 h-14 rounded-2xl bg-neutral-200 dark:bg-neutral-800 shrink-0 flex items-center justify-center text-neutral-500 font-extrabold text-base">
                                        {rep.reportedUserName.slice(0, 1)}
                                      </div>
                                    )}

                                    <div className="flex-1 min-w-0 space-y-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-extrabold text-neutral-900 dark:text-white truncate">
                                          {rep.reportedUserName}
                                        </span>
                                        {reportedUser?.isBanned && (
                                          <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-[#FF4D4F] text-[9px] font-extrabold">
                                            محظور حالياً
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-neutral-500">
                                        <span>
                                          عدد البلاغات السابقة ضد هذا المستخدم:{' '}
                                          <strong
                                            className={
                                              previousReportsCount > 0
                                                ? 'text-[#FF4D4F] font-extrabold'
                                                : 'text-neutral-800 dark:text-neutral-200 font-extrabold'
                                            }
                                          >
                                            {previousReportsCount}
                                          </strong>
                                        </span>
                                        {totalReportsForUser > 1 && (
                                          <span className="text-[10px] text-neutral-400">
                                            (الإجمالي: {totalReportsForUser})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Attached Conversation Log */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px] font-extrabold text-neutral-700 dark:text-neutral-300">
                                      <span>سجل المحادثة المرفق (آخر 10 رسائل):</span>
                                      {evidenceLines.length > 0 && (
                                        <span className="text-[10px] text-neutral-400 tabular-nums">
                                          {evidenceLines.length} أسطر
                                        </span>
                                      )}
                                    </div>

                                    {evidenceLines.length > 0 ? (
                                      <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                                        {evidenceLines.map((line, idx) => {
                                          const isFromReported = line.includes('(المُبلَّغ عنه)');
                                          return (
                                            <div
                                              key={`${rep.id}-ev-${idx}`}
                                              className={`px-2.5 py-1.5 rounded-lg text-[11px] leading-relaxed break-words border ${
                                                isFromReported
                                                  ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-900/40 text-neutral-900 dark:text-neutral-100'
                                                  : 'bg-white dark:bg-[#1E1E1E] border-neutral-200/70 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                                              }`}
                                            >
                                              {line}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E1E1E] border border-dashed border-neutral-200 dark:border-neutral-700 text-[11px] text-neutral-500 text-center">
                                        لا توجد رسائل متبادلة مسجلة بين الطرفين في هذا البلاغ.
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                              {rep.status === 'new' && (
                                <div className="flex gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => onBanFromReport(rep)}
                                    className="flex-1 py-2 rounded-xl bg-[#FF4D4F] hover:bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>حظر المخالف فوراً</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDismissReport(rep)}
                                    className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold flex items-center justify-center gap-1"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>تجاهل</span>
                                  </button>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 4. Broadcast Official "Support" Message */}
        {activeTab === 'broadcast' && (
          <div className="px-4 space-y-4">
            <form
              onSubmit={handleBroadcastSubmit}
              className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 border border-neutral-100 dark:border-neutral-800 space-y-3"
            >
              {/* Official Support Sender Preview */}
              <div className="flex items-center gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <AvatarWithFrame
                  src="support-svg"
                  name="Support"
                  frame="royal-diamond"
                  size="sm"
                  online
                  isOfficialSupport
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      Support
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-bold">
                      رسمي
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    ستصل هذه الرسالة فوراً إلى صندوق رسائل جميع المستخدمين
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  عنوان الإشعار (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="مثال: تحديث مهم أو رسالة ترحيب"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                  نص الرسالة الجماعية <span className="text-[#FF4D4F]">*</span>
                </label>
                <textarea
                  rows={4}
                  maxLength={950}
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="اكتب رسالة ترحيبية أو تنبيهاً عاماً يصل لجميع المستخدمين..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={!broadcastMsg.trim()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-[#FB176C]/20 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>إرسال الرسالة الجماعية للجميع</span>
              </button>
            </form>

            {/* Previous Official Support Broadcasts */}
            {announcements.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-neutral-500 px-1">
                  الرسائل الجماعية السابقة ({announcements.length})
                </h3>
                {[...announcements].reverse().map((ann) => (
                  <div
                    key={ann.id}
                    className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-neutral-900 dark:text-white">
                          Support
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-bold">
                          رسمي
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-400 tabular-nums">
                        {ann.timestamp}
                      </span>
                    </div>
                    {ann.title && (
                      <div className="text-xs font-bold text-[#FB176C]">{ann.title}</div>
                    )}
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {ann.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. System Errors Black-Box Log */}
        {activeTab === 'errors' && (
          <div className="px-4 space-y-3">
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] flex items-center justify-center shrink-0">
                  <Bug className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-extrabold text-neutral-900 dark:text-white truncate">
                    أعطال النظام التلقائية
                  </h2>
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    إجمالي السجلات: {systemErrors.length}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={systemErrors.length === 0 || clearingAllErrors}
                onClick={async () => {
                  setClearingAllErrors(true);
                  try {
                    await onClearAllSystemErrors();
                  } finally {
                    setClearingAllErrors(false);
                  }
                }}
                className="px-3 py-2 rounded-xl bg-[#FF4D4F] hover:bg-rose-600 disabled:opacity-45 text-white text-[11px] font-extrabold flex items-center gap-1.5 transition-colors shrink-0"
              >
                {clearingAllErrors ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>مسح الكل</span>
              </button>
            </div>

            {systemErrors.length === 0 ? (
              <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-8 text-center border border-neutral-100 dark:border-neutral-800 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                  لا توجد أعطال مسجلة حالياً
                </p>
                <p className="text-[11px] text-neutral-400">
                  يتم تسجيل أي خلل تقني أو تعثر في العمليات الأساسية هنا تلقائياً.
                </p>
              </div>
            ) : (
              [...systemErrors]
                .sort((a, b) => b.createdAtMs - a.createdAtMs)
                .map((errItem) => {
                  const isDeleting = deletingErrorId === errItem.id;
                  return (
                    <div
                      key={errItem.id}
                      className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-extrabold text-neutral-900 dark:text-white break-words">
                            {errItem.operation}
                          </div>
                          <div className="text-[11px] text-neutral-500 flex items-center flex-wrap gap-1.5">
                            <span>{errItem.userName || 'زائر'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[10px]">
                              ID: {errItem.userId || 'غير متوفر'}
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] text-neutral-400 tabular-nums shrink-0 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{errItem.timestamp}</span>
                        </span>
                      </div>

                      <div
                        dir="ltr"
                        className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200/70 dark:border-neutral-800 text-[11px] font-mono text-rose-700 dark:text-rose-300 break-words leading-relaxed select-text"
                      >
                        {errItem.errorMessage}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isDeleting || clearingAllErrors}
                          onClick={async () => {
                            setDeletingErrorId(errItem.id);
                            try {
                              await onDeleteSystemError(errItem.id);
                            } finally {
                              setDeletingErrorId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-rose-50 dark:bg-neutral-800 dark:hover:bg-rose-950/30 text-neutral-700 hover:text-[#FF4D4F] dark:text-neutral-300 text-[11px] font-extrabold flex items-center gap-1.5 transition-colors"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          <span>حذف السجل</span>
                        </button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
