import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BottleChatMessage,
  BottleChatThread,
  BottleGenderPreference,
  BottleThemeId,
  BottleUserQuotaState,
  DriftBottle,
  UserProfile,
} from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';
import { translateChatSystemText } from '../i18n/profileValues';
import {
  MAX_BOTTLES_CAUGHT_PER_DAY,
  MAX_BOTTLES_SENT_PER_DAY,
  subscribeToBottleChatMessages,
} from '../services/firebaseService';
import {
  ArrowRight,
  Compass,
  Crown,
  Edit3,
  Flag,
  Lock,
  Mail,
  MessageCircle,
  MoreVertical,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Waves,
  X,
} from 'lucide-react';

type BottleView = 'home' | 'compose' | 'read' | 'mailbox' | 'chat';
type MailboxTab = 'messages' | 'my-bottles';

type BottleThemeLabelKey =
  | 'wbThemeOcean'
  | 'wbThemeSunset'
  | 'wbThemeAmber'
  | 'wbThemeLavender'
  | 'wbThemeMint';

interface BottleThemeConfig {
  id: BottleThemeId;
  labelKey: BottleThemeLabelKey;
  swatchClass: string;
  cardBgClass: string;
  textClass: string;
  subTextClass: string;
  borderClass: string;
}

const BOTTLE_THEMES: BottleThemeConfig[] = [
  {
    id: 'ocean-teal',
    labelKey: 'wbThemeOcean',
    swatchClass: 'bg-cyan-500',
    cardBgClass:
      'bg-gradient-to-br from-[#E6FAFC] via-[#F2FDFF] to-[#D9F4F7] dark:from-[#0E2F38] dark:via-[#113944] dark:to-[#0C262E]',
    textClass: 'text-slate-800 dark:text-cyan-50',
    subTextClass: 'text-cyan-700 dark:text-cyan-300',
    borderClass: 'border-cyan-200 dark:border-cyan-800/70',
  },
  {
    id: 'sunset-coral',
    labelKey: 'wbThemeSunset',
    swatchClass: 'bg-[#FF6B8B]',
    cardBgClass:
      'bg-gradient-to-br from-[#FFF0F3] via-[#FFF8F9] to-[#FFE3EA] dark:from-[#3A1924] dark:via-[#431D2A] dark:to-[#2F131D]',
    textClass: 'text-slate-800 dark:text-rose-50',
    subTextClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-200 dark:border-rose-800/70',
  },
  {
    id: 'amber-sand',
    labelKey: 'wbThemeAmber',
    swatchClass: 'bg-amber-400',
    cardBgClass:
      'bg-gradient-to-br from-[#FFF8E7] via-[#FFFDF7] to-[#FDEEC9] dark:from-[#342815] dark:via-[#3B2E19] dark:to-[#2B2111]',
    textClass: 'text-slate-800 dark:text-amber-50',
    subTextClass: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800/70',
  },
  {
    id: 'lavender-twilight',
    labelKey: 'wbThemeLavender',
    swatchClass: 'bg-indigo-400',
    cardBgClass:
      'bg-gradient-to-br from-[#F2F1FF] via-[#FAF9FF] to-[#E5E3FF] dark:from-[#211E3F] dark:via-[#28244B] dark:to-[#1B1835]',
    textClass: 'text-slate-800 dark:text-indigo-50',
    subTextClass: 'text-indigo-700 dark:text-indigo-300',
    borderClass: 'border-indigo-200 dark:border-indigo-800/70',
  },
  {
    id: 'mint-breeze',
    labelKey: 'wbThemeMint',
    swatchClass: 'bg-emerald-400',
    cardBgClass:
      'bg-gradient-to-br from-[#E9FBF3] via-[#F5FEFA] to-[#D6F5E7] dark:from-[#123328] dark:via-[#173D30] dark:to-[#0E2920]',
    textClass: 'text-slate-800 dark:text-emerald-50',
    subTextClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/70',
  },
];

const BOTTLE_SUGGESTION_KEYS = [
  'wbSug1',
  'wbSug2',
  'wbSug3',
  'wbSug4',
  'wbSug5',
  'wbSug6',
] as const;

const REPORT_REASON_KEYS = [
  'wbReport1',
  'wbReport2',
  'wbReport3',
  'wbReport4',
] as const;

const MAX_MESSAGE_LENGTH = 300;

function getThemeConfig(id?: BottleThemeId): BottleThemeConfig {
  return BOTTLE_THEMES.find((t) => t.id === id) || BOTTLE_THEMES[0];
}

const BottleArtSvg: React.FC<{ color?: string; className?: string }> = ({
  color = '#5EEAD4',
  className = 'w-12 h-12',
}) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <rect x="27" y="6" width="10" height="7" rx="2" fill="#D97706" />
    <rect x="25" y="12" width="14" height="4" rx="2" fill="#E2E8F0" />
    <path
      d="M26 16H38L44 27V50C44 53.314 41.314 56 38 56H26C22.686 56 20 53.314 20 50V27L26 16Z"
      fill="rgba(255,255,255,0.88)"
      stroke="rgba(255,255,255,0.95)"
      strokeWidth="2"
    />
    <path
      d="M22 39C26 37 29 41 33 39C37 37 40 40 42 39V50C42 52.209 40.209 54 38 54H26C23.791 54 22 52.209 22 50V39Z"
      fill={color}
      fillOpacity="0.85"
    />
    <rect x="27" y="29" width="10" height="14" rx="2" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.2" />
    <line x1="29.5" y1="33" x2="34.5" y2="33" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="29.5" y1="36.5" x2="34.5" y2="36.5" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export interface WishBottleExperienceProps {
  open: boolean;
  currentUser: UserProfile;
  users: UserProfile[];
  blockedIds: string[];
  isFirebaseMode: boolean;
  quotaState: BottleUserQuotaState;
  floatingBottles: DriftBottle[];
  mySentBottles: DriftBottle[];
  bottleChats: BottleChatThread[];
  demoBottleMessagesByChatId: Record<string, BottleChatMessage[]>;
  onClose: () => void;
  onUpdateGenderPreference: (pref: BottleGenderPreference) => Promise<void>;
  onSendBottle: (message: string, themeColor: BottleThemeId) => Promise<void>;
  onCatchBottle: (bottle: DriftBottle) => Promise<void>;
  onTossBackBottle: (bottle: DriftBottle) => Promise<void>;
  onKeepBottle: (bottle: DriftBottle) => Promise<BottleChatThread | null>;
  onDeleteMySentBottle: (bottleId: string) => Promise<void>;
  onSendBottleChatMessage: (chatId: string, text: string) => Promise<void>;
  onRemoveBottleChat: (chatId: string, bottleId: string) => Promise<void>;
  onMarkBottleChatsRead?: (chatIds: string[]) => Promise<void> | void;
  onReportBottleUser: (targetUser: UserProfile, reason: string) => void;
  onSelectUser: (user: UserProfile) => void;
  onOpenVipCarousel: () => void;
  onToast: (msg: string) => void;
}

export const WishBottleExperience: React.FC<WishBottleExperienceProps> = ({
  open,
  currentUser,
  users,
  blockedIds,
  isFirebaseMode,
  quotaState,
  floatingBottles,
  mySentBottles,
  bottleChats,
  demoBottleMessagesByChatId,
  onClose,
  onUpdateGenderPreference,
  onSendBottle,
  onCatchBottle,
  onTossBackBottle,
  onKeepBottle,
  onDeleteMySentBottle,
  onSendBottleChatMessage,
  onRemoveBottleChat,
  onMarkBottleChatsRead,
  onReportBottleUser,
  onSelectUser,
  onOpenVipCarousel,
  onToast,
}) => {
  const { t, dir, isRtl } = useI18n();
  const isVipSubscriber =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';

  const effectiveGenderPref: BottleGenderPreference = isVipSubscriber
    ? quotaState.genderPreference
    : 'any';

  const remainingSendCount = Math.max(0, MAX_BOTTLES_SENT_PER_DAY - quotaState.sentCount);
  const remainingCatchCount = Math.max(0, MAX_BOTTLES_CAUGHT_PER_DAY - quotaState.caughtCount);

  const [view, setView] = useState<BottleView>('home');
  const [mailboxTab, setMailboxTab] = useState<MailboxTab>('messages');

  // Gender Preference & VIP prompt modals
  const [prefSheetOpen, setPrefSheetOpen] = useState(false);
  const [vipUpgradeModalOpen, setVipUpgradeModalOpen] = useState(false);
  const [savingPref, setSavingPref] = useState(false);

  // Compose screen state
  const [composeText, setComposeText] = useState('');
  const [suggestionIdx, setSuggestionIdx] = useState(0);
  const [sendingBottle, setSendingBottle] = useState(false);

  // Catch & Read screen state
  const [isCatchingAnimation, setIsCatchingAnimation] = useState(false);
  const [caughtBottle, setCaughtBottle] = useState<DriftBottle | null>(null);
  const [keepingBottle, setKeepingBottle] = useState(false);
  const [throwingBack, setThrowingBack] = useState(false);

  // Active Bottle Chat state
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [fallbackActiveChat, setFallbackActiveChat] = useState<BottleChatThread | null>(null);
  const [liveChatMessages, setLiveChatMessages] = useState<BottleChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChatMsg, setSendingChatMsg] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [removingChat, setRemovingChat] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const bottleSuggestions = useMemo(
    () => BOTTLE_SUGGESTION_KEYS.map((key) => t(key)),
    [t]
  );
  const reportReasons = useMemo(
    () => REPORT_REASON_KEYS.map((key) => t(key)),
    [t]
  );

  const formatGenderPreferenceLabel = (pref: BottleGenderPreference): string => {
    if (pref === 'male') return t('male');
    if (pref === 'female') return t('pvGenderFemale');
    return t('wbPrefAnyShort');
  };

  // Report modal state (usable from Read Bottle screen or Bottle Chat options)
  const [reportTarget, setReportTarget] = useState<{
    user: UserProfile;
    bottleId?: string;
    fromReadScreen?: boolean;
  } | null>(null);
  const [selectedReportReasonIdx, setSelectedReportReasonIdx] = useState(0);

  const [locallyReadBottleMap, setLocallyReadBottleMap] = useState<Record<string, number>>({});

  const isBottleChatUnread = useCallback(
    (chat: BottleChatThread): boolean => {
      if (chat.lastSenderId === currentUser.id) return false;
      if (chat.isRead === true) return false;
      if (Array.isArray(chat.readByIds) && chat.readByIds.includes(currentUser.id)) return false;
      if ((locallyReadBottleMap[chat.id] || 0) >= chat.updatedAtMs) return false;
      return true;
    },
    [currentUser.id, locallyReadBottleMap]
  );

  const unreadBottleChats = useMemo(
    () => bottleChats.filter(isBottleChatUnread),
    [bottleChats, isBottleChatUnread]
  );

  const markBottleChatsRead = useCallback(
    (chatIds: string[]) => {
      const cleanIds = Array.from(new Set(chatIds.filter(Boolean)));
      if (cleanIds.length === 0) return;
      const updates: Record<string, number> = {};
      cleanIds.forEach((id) => {
        const matched = bottleChats.find((c) => c.id === id);
        updates[id] = Math.max(Date.now(), matched?.updatedAtMs || 0);
      });
      setLocallyReadBottleMap((prev) => ({ ...prev, ...updates }));
      void onMarkBottleChatsRead?.(cleanIds);
    },
    [bottleChats, onMarkBottleChatsRead]
  );

  // Automatically mark unread bottle conversations as read when opening Mailbox or a Bottle Chat
  useEffect(() => {
    if (!open) return;
    if (view === 'mailbox' && mailboxTab === 'messages') {
      const unreadIds = unreadBottleChats.map((c) => c.id);
      if (unreadIds.length > 0) {
        markBottleChatsRead(unreadIds);
      }
    } else if (view === 'chat' && activeChatId) {
      const currentThread = bottleChats.find((c) => c.id === activeChatId);
      if (currentThread && isBottleChatUnread(currentThread)) {
        markBottleChatsRead([activeChatId]);
      }
    }
  }, [
    open,
    view,
    mailboxTab,
    activeChatId,
    bottleChats,
    unreadBottleChats,
    isBottleChatUnread,
    markBottleChatsRead,
  ]);

  const activeChat = useMemo(
    () =>
      (activeChatId ? bottleChats.find((c) => c.id === activeChatId) : null) ||
      (fallbackActiveChat && fallbackActiveChat.id === activeChatId ? fallbackActiveChat : null),
    [activeChatId, bottleChats, fallbackActiveChat]
  );

  // Reset sub-view cleanly whenever opened
  useEffect(() => {
    if (!open) {
      setView('home');
      setCaughtBottle(null);
      setActiveChatId(null);
      setFallbackActiveChat(null);
      setPrefSheetOpen(false);
      setVipUpgradeModalOpen(false);
      setChatMenuOpen(false);
      setConfirmRemoveOpen(false);
      setReportTarget(null);
    }
  }, [open]);

  // Subscribe to real-time messages in active bottle chat (Firebase mode)
  useEffect(() => {
    if (!open || view !== 'chat' || !activeChatId || !isFirebaseMode) {
      if (!isFirebaseMode && activeChatId) {
        setLiveChatMessages(demoBottleMessagesByChatId[activeChatId] || []);
      } else {
        setLiveChatMessages([]);
      }
      return;
    }
    const unsub = subscribeToBottleChatMessages(activeChatId, setLiveChatMessages);
    return () => unsub();
  }, [open, view, activeChatId, isFirebaseMode, demoBottleMessagesByChatId]);

  const displayedChatMessages = useMemo(
    () =>
      isFirebaseMode
        ? liveChatMessages
        : activeChatId
        ? demoBottleMessagesByChatId[activeChatId] || []
        : [],
    [isFirebaseMode, liveChatMessages, activeChatId, demoBottleMessagesByChatId]
  );

  useEffect(() => {
    if (view === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [view, displayedChatMessages.length]);

  // Back button hierarchy inside Wish Bottle
  useRegisterBackHandler(
    open && reportTarget !== null,
    () => setReportTarget(null),
    72
  );
  useRegisterBackHandler(
    open && confirmRemoveOpen,
    () => setConfirmRemoveOpen(false),
    71
  );
  useRegisterBackHandler(
    open && vipUpgradeModalOpen,
    () => setVipUpgradeModalOpen(false),
    70
  );
  useRegisterBackHandler(
    open && prefSheetOpen,
    () => setPrefSheetOpen(false),
    69
  );
  useRegisterBackHandler(
    open && view !== 'home',
    () => {
      if (view === 'chat') {
        setChatMenuOpen(false);
        setView('mailbox');
      } else {
        setView('home');
      }
    },
    66
  );
  useRegisterBackHandler(open && view === 'home', onClose, 62);

  if (!open) return null;

  const resolveBottleAuthorProfile = (bottle: DriftBottle): UserProfile => {
    const known = users.find((u) => u.id === bottle.authorId);
    if (known) return known;
    return {
      id: bottle.authorId,
      numericId: '100000',
      name: bottle.authorName,
      avatar: bottle.authorAvatar,
      frame: bottle.authorFrame || 'none',
      gender: bottle.authorGender || 'male',
      age: bottle.authorAge || 22,
      countryCode: bottle.authorCountryCode || 'SA',
      countryFlag: bottle.authorFlag || '🇸🇦',
      countryNameAr: '',
      city: bottle.city || '',
      distanceKm: 5,
      distanceLabel: '5km',
      online: true,
      lastActiveMinutes: 0,
      lastActiveLabel: 'نشط',
      bio: '',
      vipTier: bottle.authorVipTier || 'none',
      photoVerified: false,
      socialLinks: [],
      zodiac: 'الميزان',
      heightCm: 170,
      relationship: 'صداقة وتعارف',
      interests: [],
    };
  };

  const handleSelectPreference = async (pref: BottleGenderPreference) => {
    if (pref !== 'any' && !isVipSubscriber) {
      setPrefSheetOpen(false);
      setVipUpgradeModalOpen(true);
      return;
    }
    if (pref === effectiveGenderPref) {
      setPrefSheetOpen(false);
      return;
    }
    setSavingPref(true);
    try {
      await onUpdateGenderPreference(pref);
      setPrefSheetOpen(false);
      onToast(t('wbToastPrefUpdated', { pref: formatGenderPreferenceLabel(pref) }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('wbToastPrefSaveErr'));
    } finally {
      setSavingPref(false);
    }
  };

  const handleTriggerCatch = async () => {
    if (isCatchingAnimation) return;

    if (remainingCatchCount <= 0) {
      onToast(t('wbToastCatchLimit', { max: MAX_BOTTLES_CAUGHT_PER_DAY }));
      return;
    }

    const activeChatBottleIds = new Set(bottleChats.map((c) => c.bottleId));
    const seenSet = new Set(quotaState.seenBottleIds);

    // Filter eligible floating bottles
    const baseCandidates = floatingBottles.filter(
      (b) =>
        (b.status === undefined || b.status === 'floating') &&
        b.authorId !== currentUser.id &&
        !blockedIds.includes(b.authorId) &&
        !activeChatBottleIds.has(b.id)
    );

    const genderMatched =
      effectiveGenderPref === 'any'
        ? baseCandidates
        : baseCandidates.filter((b) => (b.authorGender || 'male') === effectiveGenderPref);

    if (genderMatched.length === 0) {
      if (effectiveGenderPref !== 'any' && baseCandidates.length > 0) {
        onToast(
          t('wbToastNoGenderMatch', {
            pref: formatGenderPreferenceLabel(effectiveGenderPref),
          })
        );
      } else {
        onToast(t('wbToastSeaQuiet'));
      }
      return;
    }

    // Prefer unseen bottles first; if all unseen are exhausted, pick randomly from matched pool
    const unseenCandidates = genderMatched.filter((b) => !seenSet.has(b.id));
    const pool = unseenCandidates.length > 0 ? unseenCandidates : genderMatched;
    const picked = pool[Math.floor(Math.random() * pool.length)];

    setIsCatchingAnimation(true);
    try {
      await new Promise((r) => setTimeout(r, 420));
      await onCatchBottle(picked);
      setCaughtBottle(picked);
      setView('read');
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('wbToastCatchErr'));
    } finally {
      setIsCatchingAnimation(false);
    }
  };

  const handleSubmitCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingBottle) return;
    if (remainingSendCount <= 0) {
      onToast(t('wbToastSendLimit', { max: MAX_BOTTLES_SENT_PER_DAY }));
      return;
    }
    const clean = composeText.trim();
    if (!clean) {
      onToast(t('wbToastEmptyMsg'));
      return;
    }
    setSendingBottle(true);
    try {
      await onSendBottle(clean, 'ocean-teal');
      setComposeText('');
      setView('home');
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('wbToastSendErr'));
    } finally {
      setSendingBottle(false);
    }
  };

  const handleKeepCaughtBottle = async () => {
    if (!caughtBottle || keepingBottle) return;
    setKeepingBottle(true);
    try {
      const createdThread = await onKeepBottle(caughtBottle);
      if (createdThread) {
        setFallbackActiveChat(createdThread);
        setActiveChatId(createdThread.id);
        setCaughtBottle(null);
        setView('chat');
      } else {
        setCaughtBottle(null);
        setMailboxTab('messages');
        setView('mailbox');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('wbToastKeepErr'));
      setCaughtBottle(null);
      setView('home');
    } finally {
      setKeepingBottle(false);
    }
  };

  const handleTossBack = async () => {
    if (!caughtBottle || throwingBack) return;
    setThrowingBack(true);
    try {
      await onTossBackBottle(caughtBottle);
      setCaughtBottle(null);
      setView('home');
      onToast(t('wbToastTossedBack'));
    } finally {
      setThrowingBack(false);
    }
  };

  const handleSendChatMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat || !chatInput.trim() || sendingChatMsg) return;
    const text = chatInput.trim();
    setChatInput('');
    setSendingChatMsg(true);
    try {
      await onSendBottleChatMessage(activeChat.id, text);
    } catch (err) {
      setChatInput(text);
      onToast(err instanceof Error ? err.message : t('wbToastChatSendErr'));
    } finally {
      setSendingChatMsg(false);
    }
  };

  const handleConfirmRemoveChat = async () => {
    if (!activeChat || removingChat) return;
    setRemovingChat(true);
    try {
      await onRemoveBottleChat(activeChat.id, activeChat.bottleId);
      setConfirmRemoveOpen(false);
      setChatMenuOpen(false);
      setActiveChatId(null);
      setFallbackActiveChat(null);
      setMailboxTab('messages');
      setView('mailbox');
      onToast(t('wbToastChatRemoved'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : t('wbToastChatRemoveErr'));
    } finally {
      setRemovingChat(false);
    }
  };

  const handleConfirmReport = async () => {
    if (!reportTarget) return;
    const reasonText = reportReasons[selectedReportReasonIdx] || reportReasons[0];
    onReportBottleUser(reportTarget.user, t('wbReportPrefix', { reason: reasonText }));
    const wasFromRead = reportTarget.fromReadScreen;
    const bottleRef = caughtBottle;
    setReportTarget(null);
    if (wasFromRead && bottleRef) {
      await onTossBackBottle(bottleRef);
      setCaughtBottle(null);
      setView('home');
    }
  };

  const cycleSuggestion = () => {
    const nextIdx = (suggestionIdx + 1) % bottleSuggestions.length;
    setSuggestionIdx(nextIdx);
    setComposeText(bottleSuggestions[nextIdx].slice(0, MAX_MESSAGE_LENGTH));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-center"
      dir={dir}
    >
      <div className="relative w-full max-w-[430px] h-[100dvh] flex flex-col overflow-hidden bg-slate-50 dark:bg-[#101820] shadow-2xl">
        {/* ================================================================
            VIEW 1: MAIN SEA & FLOATING BOTTLES HOME SCREEN
        ================================================================= */}
        {view === 'home' && (
          <div className="relative flex-1 flex flex-col overflow-hidden bg-gradient-to-b from-[#0C3B57] via-[#0F5D78] to-[#0E7490]">
            {/* Warm sunlit horizon glow matching app identity */}
            <div
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full opacity-35 blur-3xl"
              style={{
                background: 'radial-gradient(circle, #FFD6A5 0%, #FF6B8B 45%, transparent 72%)',
              }}
            />

            {/* Top Navigation Bar */}
            <header className="relative z-20 pt-safe-4 px-4 pb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/15 backdrop-blur-md text-white flex items-center justify-center hover:bg-white/25 transition-colors shrink-0"
                aria-label={t('back')}
              >
                <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
              </button>

              <div className="text-center min-w-0">
                <h2 className="text-base font-extrabold text-white tracking-wide truncate">
                  {t('bottleCardTitle')}
                </h2>
                <p className="text-[11px] text-cyan-100/85 truncate">
                  {t('bottleCardSubtitle')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (unreadBottleChats.length > 0) {
                    markBottleChatsRead(unreadBottleChats.map((c) => c.id));
                  }
                  setMailboxTab('messages');
                  setView('mailbox');
                }}
                className="relative min-h-[44px] px-3 py-1.5 rounded-2xl bg-white/15 backdrop-blur-md text-white flex items-center gap-1.5 hover:bg-white/25 transition-colors shrink-0 leading-snug"
                aria-label={t('chatMessagesTab')}
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span className="text-xs font-extrabold leading-snug">{t('chatMessagesTab')}</span>
                {unreadBottleChats.length > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {unreadBottleChats.length}
                  </span>
                )}
              </button>
            </header>

            {/* Gender Preference Filter Bar + Daily Quotas Summary */}
            <div className="relative z-20 px-4 flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setPrefSheetOpen(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-white text-xs font-bold flex items-center gap-2 hover:bg-white/25 transition-colors leading-snug"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>
                  {t('wbPrefLabel')}{' '}
                  <strong className="text-amber-200">{formatGenderPreferenceLabel(effectiveGenderPref)}</strong>
                </span>
                {!isVipSubscriber && (
                  <Lock className="w-3 h-3 text-amber-200/90 shrink-0" />
                )}
              </button>

              <div className="text-[11px] font-bold text-cyan-100/90 tabular-nums shrink-0">
                {t('wbInSeaCount', {
                  count: floatingBottles.filter((b) => b.authorId !== currentUser.id).length,
                })}
              </div>
            </div>

            {/* Interactive Ocean Canvas with Bobbing Bottles */}
            <div className="relative flex-1 flex flex-col items-center justify-center overflow-hidden px-4">
              {/* Horizon Sun / Moon Orb */}
              <div className="pointer-events-none absolute top-8 w-24 h-24 rounded-full bg-gradient-to-b from-amber-200/80 to-rose-300/35 blur-[1px]" />

              {/* Layered Animated Sea Waves */}
              <svg
                viewBox="0 0 460 120"
                className="pointer-events-none absolute bottom-24 left-0 w-[112%] text-[#14B8A6]/25 animate-sea-wave"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,45 C75,15 150,75 230,45 C310,15 385,75 460,45 L460,120 L0,120 Z"
                  fill="currentColor"
                />
              </svg>
              <svg
                viewBox="0 0 460 120"
                className="pointer-events-none absolute bottom-10 right-0 w-[112%] text-[#06B6D4]/25 animate-sea-wave"
                preserveAspectRatio="none"
                style={{ animationDelay: '-2.2s' }}
              >
                <path
                  d="M0,55 C85,85 160,25 245,55 C330,85 395,30 460,55 L460,120 L0,120 Z"
                  fill="currentColor"
                />
              </svg>
              <svg
                viewBox="0 0 460 120"
                className="pointer-events-none absolute bottom-0 left-0 w-[112%] text-[#083344]/35 animate-sea-wave"
                preserveAspectRatio="none"
                style={{ animationDelay: '-4s' }}
              >
                <path
                  d="M0,50 C90,20 175,80 265,50 C355,20 405,75 460,50 L460,120 L0,120 Z"
                  fill="currentColor"
                />
              </svg>

              {/* Floating Interactive Bottles on the Water */}
              <div className="relative z-10 w-full max-w-[340px] h-64 flex items-center justify-center">
                {/* Secondary left bobbing bottle */}
                <button
                  type="button"
                  onClick={handleTriggerCatch}
                  disabled={isCatchingAnimation}
                  className="absolute left-3 top-6 p-2 rounded-3xl hover:bg-white/10 active:scale-95 transition-transform animate-bottle-bob-slow"
                  aria-label={t('wbCatchFloatingAria')}
                  style={{ animationDelay: '-1.4s' }}
                >
                  <BottleArtSvg color="#FDA4AF" className="w-16 h-16 drop-shadow-lg opacity-90" />
                </button>

                {/* Primary Center Floating Bottle */}
                <button
                  type="button"
                  onClick={handleTriggerCatch}
                  disabled={isCatchingAnimation}
                  className={`group relative p-5 rounded-full bg-white/10 border border-white/20 backdrop-blur-xs shadow-xl active:scale-95 transition-transform ${
                    isCatchingAnimation ? 'scale-110 opacity-75' : 'animate-bottle-bob'
                  }`}
                  aria-label={t('wbCatchRandomAria')}
                >
                  <BottleArtSvg color="#5EEAD4" className="w-24 h-24 drop-shadow-xl" />
                  <span className="mt-1 block text-xs font-extrabold text-white">
                    {isCatchingAnimation ? t('wbCatchingBtn') : t('wbTapToCatch')}
                  </span>
                </button>

                {/* Secondary right bobbing bottle */}
                <button
                  type="button"
                  onClick={handleTriggerCatch}
                  disabled={isCatchingAnimation}
                  className="absolute right-4 bottom-8 p-2 rounded-3xl hover:bg-white/10 active:scale-95 transition-transform animate-bottle-bob-slow"
                  aria-label={t('wbCatchFloatingAria')}
                  style={{ animationDelay: '-2.7s' }}
                >
                  <BottleArtSvg color="#FDE68A" className="w-14 h-14 drop-shadow-lg opacity-90" />
                </button>
              </div>
            </div>

            {/* Bottom Thumb-Zone Action Deck */}
            <div className="relative z-20 pb-safe px-4 pb-5 pt-3 bg-gradient-to-t from-[#062436] via-[#062436]/90 to-transparent space-y-2.5">
              {/* Two Main CTAs: Catch Random Bottle & Write a Bottle */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleTriggerCatch}
                  disabled={isCatchingAnimation}
                  className="min-h-[58px] rounded-2xl bg-white text-[#0C4A6E] px-3 py-2.5 shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  <Compass className="w-5 h-5 text-teal-600 shrink-0" />
                  <div className={isRtl ? 'text-right' : 'text-left'}>
                    <div className="text-xs font-extrabold leading-snug">
                      {t('wbCatchBtnTitle')}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500 tabular-nums leading-snug">
                      {t('wbRemainingQuota', {
                        rem: remainingCatchCount,
                        max: MAX_BOTTLES_CAUGHT_PER_DAY,
                      })}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setView('compose')}
                  className="min-h-[58px] rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white px-3 py-2.5 shadow-lg flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all"
                >
                  <Edit3 className="w-5 h-5 text-white shrink-0" />
                  <div className={isRtl ? 'text-right' : 'text-left'}>
                    <div className="text-xs font-extrabold leading-snug">
                      {t('wbWriteBtnTitle')}
                    </div>
                    <div className="text-[10px] font-bold text-rose-100 tabular-nums leading-snug">
                      {t('wbRemainingQuota', {
                        rem: remainingSendCount,
                        max: MAX_BOTTLES_SENT_PER_DAY,
                      })}
                    </div>
                  </div>
                </button>
              </div>

              {/* Shortcut to Messages & My Bottles */}
              <button
                type="button"
                onClick={() => {
                  setMailboxTab('messages');
                  setView('mailbox');
                }}
                className="w-full min-h-[46px] rounded-2xl bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-extrabold flex items-center justify-between px-4 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Waves className="w-4 h-4 text-cyan-200" />
                  <span>{t('wbMailboxShortcutTitle')}</span>
                </span>
                <span className="text-[11px] text-cyan-100 tabular-nums">
                  {t('wbMailboxShortcutSummary', {
                    chats: bottleChats.length,
                    sent: mySentBottles.length,
                  })}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ================================================================
            VIEW 2: COMPOSE WISH BOTTLE SCREEN (MAX 10/DAY)
        ================================================================= */}
        {view === 'compose' && (
          <div className="flex-1 flex flex-col bg-[#FAFAFA] dark:bg-[#121212] overflow-hidden">
            <header className="pt-safe-3 px-4 pb-3 bg-white dark:bg-[#1A1A1A] border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView('home')}
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center justify-center"
                aria-label={t('back')}
              >
                <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
              </button>
              <div className="text-center">
                <h2 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                  {t('wbComposeTitle')}
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {t('wbComposeRemaining', {
                    rem: remainingSendCount,
                    max: MAX_BOTTLES_SENT_PER_DAY,
                  })}
                </p>
              </div>
              <div className="w-[44px]" />
            </header>

            <form
              onSubmit={handleSubmitCompose}
              className="flex-1 overflow-y-auto px-4 py-5 flex flex-col justify-between gap-4"
            >
              <div className="flex-1 flex flex-col justify-center gap-3">
                {/* Calm Unified Sky-Blue Stationery Card */}
                <div className="rounded-3xl p-5 border border-sky-200/90 dark:border-sky-800/70 bg-gradient-to-br from-[#EAF6FF] via-[#F4FAFF] to-[#DCEFFF] dark:from-[#0E293D] dark:via-[#12334D] dark:to-[#0A1F2E] shadow-xs flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                      {t('wbYourSeaMessage')}
                    </span>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        composeText.length >= MAX_MESSAGE_LENGTH
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {composeText.length} / {MAX_MESSAGE_LENGTH}
                    </span>
                  </div>

                  <textarea
                    value={composeText}
                    onChange={(e) =>
                      setComposeText(e.target.value.slice(0, MAX_MESSAGE_LENGTH))
                    }
                    rows={8}
                    disabled={remainingSendCount <= 0}
                    placeholder={t('wbComposePlaceholder')}
                    className="w-full min-h-[190px] bg-transparent resize-none text-sm leading-relaxed focus:outline-none text-slate-800 dark:text-sky-50 placeholder:text-sky-700/45 dark:placeholder:text-sky-200/45"
                  />

                  <div className="mt-4 pt-3.5 border-t border-sky-200/80 dark:border-sky-800/60 flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      {t('wbSenderPrefix')} {currentUser.name} {currentUser.countryFlag}
                    </div>
                    <button
                      type="button"
                      onClick={cycleSuggestion}
                      disabled={remainingSendCount <= 0}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/90 dark:bg-sky-950/60 text-slate-800 dark:text-sky-100 border border-sky-200/70 dark:border-sky-700/50 text-xs font-extrabold flex items-center gap-1.5 shadow-2xs hover:bg-white transition-colors disabled:opacity-50 leading-snug whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#FB176C] shrink-0" />
                      <span>{t('wbSuggestReadyBtn')}</span>
                    </button>
                  </div>
                </div>

                {/* Daily Limit Warning if 10/10 reached */}
                {remainingSendCount <= 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold leading-relaxed">
                    {t('wbDailyLimitWarning', { max: MAX_BOTTLES_SENT_PER_DAY })}
                  </div>
                )}
              </div>

              <div className="pb-safe pt-1 shrink-0">
                <button
                  type="submit"
                  disabled={remainingSendCount <= 0 || !composeText.trim() || sendingBottle}
                  className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 active:scale-[0.98] disabled:opacity-50 text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition-all whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>
                    {sendingBottle
                      ? t('wbSendingBottleBtn')
                      : remainingSendCount <= 0
                      ? t('wbSendLimitDoneBtn', { max: MAX_BOTTLES_SENT_PER_DAY })
                      : t('wbSendBottleBtn')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================================================================
            VIEW 3: READ CAUGHT BOTTLE SCREEN (MAX 20/DAY)
        ================================================================= */}
        {view === 'read' && caughtBottle && (() => {
          const theme = getThemeConfig(caughtBottle.themeColor);
          const authorProfile = resolveBottleAuthorProfile(caughtBottle);
          return (
            <div className="flex-1 flex flex-col bg-gradient-to-b from-[#0E566E] via-[#0B3C50] to-[#082433] overflow-hidden">
              <header className="pt-safe-3 px-4 pb-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setView('home')}
                  className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/15 text-white flex items-center justify-center"
                  aria-label={t('wbReadBackAria')}
                >
                  <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
                </button>

                <div className="text-center">
                  <h2 className="text-sm font-extrabold text-white">{t('wbReadHeaderTitle')}</h2>
                  <p className="text-[11px] text-cyan-100/85 tabular-nums">
                    {t('wbReadDailyCount', {
                      count: quotaState.caughtCount,
                      max: MAX_BOTTLES_CAUGHT_PER_DAY,
                      rem: remainingCatchCount,
                    })}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      user: authorProfile,
                      bottleId: caughtBottle.id,
                      fromReadScreen: true,
                    })
                  }
                  className="min-h-[44px] px-3 rounded-2xl bg-rose-500/25 border border-rose-300/30 text-rose-100 text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{t('wbReportBtn')}</span>
                </button>
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col justify-center">
                <div
                  className={`rounded-3xl p-5 border shadow-2xl ${theme.cardBgClass} ${theme.borderClass}`}
                >
                  {/* Sender Header */}
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-black/8 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => onSelectUser(authorProfile)}
                      className="flex items-center gap-3 text-start min-w-0"
                    >
                      <AvatarWithFrame
                        src={caughtBottle.authorAvatar}
                        name={caughtBottle.authorName}
                        frame={caughtBottle.authorFrame || 'none'}
                        vipTier={caughtBottle.authorVipTier || 'none'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-sm font-extrabold truncate ${theme.textClass}`}>
                            {caughtBottle.authorName}
                          </span>
                          <VipBadge
                            tier={caughtBottle.authorVipTier || 'none'}
                            subscriptionCount={authorProfile.subscriptionCount}
                            compact
                          />
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <CountryFlag
                            code={caughtBottle.authorCountryCode}
                            flag={caughtBottle.authorFlag}
                            size="xs"
                          />
                          <AgeGenderBadge
                            gender={caughtBottle.authorGender || 'male'}
                            age={caughtBottle.authorAge || 22}
                          />
                          {caughtBottle.city && (
                            <span className={`text-[11px] font-semibold ${theme.subTextClass}`}>
                              · {caughtBottle.city}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Bottle Message Body */}
                  <div className="py-5">
                    <p
                      className={`text-base font-medium leading-loose whitespace-pre-wrap break-words ${theme.textClass}`}
                    >
                      {caughtBottle.message}
                    </p>
                  </div>

                  {/* Date & Time */}
                  <div className="pt-3 border-t border-black/8 dark:border-white/10 flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span className={theme.subTextClass}>
                      {t('wbSentDate', { date: caughtBottle.timestamp })}
                    </span>
                    <Sparkles className={`w-4 h-4 ${theme.subTextClass}`} />
                  </div>
                </div>
              </div>

              {/* Keep vs Throw Back Actions */}
              <div className="pb-safe px-4 pb-5 pt-2 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleTossBack}
                  disabled={throwingBack || keepingBottle}
                  className="min-h-[50px] rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Waves className="w-4 h-4" />
                  <span>{throwingBack ? t('wbTossingBack') : t('wbTossBackBtn')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleKeepCaughtBottle}
                  disabled={keepingBottle || throwingBack}
                  className="min-h-[50px] rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{keepingBottle ? t('wbKeeping') : t('wbKeepBtn')}</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* ================================================================
            VIEW 4: MAILBOX ("Messages" & "My Bottles")
        ================================================================= */}
        {view === 'mailbox' && (
          <div className="flex-1 flex flex-col bg-[#FAFAFA] dark:bg-[#121212] overflow-hidden">
            <header className="pt-safe-3 px-4 pb-3 bg-white dark:bg-[#1A1A1A] border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setView('home')}
                className="min-h-[44px] px-3 rounded-2xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 text-xs font-extrabold flex items-center gap-1.5"
              >
                <ArrowRight className={`w-4 h-4 ${!isRtl ? 'rotate-180' : ''}`} />
                <span>{t('wbBackToSeaBtn')}</span>
              </button>
              <h2 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {t('wbMailboxTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setView('compose')}
                className="min-h-[44px] px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center gap-1 transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t('wbNewBtn')}</span>
              </button>
            </header>

            {/* Two Clear Tabs: Messages / My Bottles */}
            <div className="px-4 pt-3 pb-2 bg-white dark:bg-[#1A1A1A] border-b border-neutral-100 dark:border-neutral-800">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-neutral-100 dark:bg-[#121212]">
                <button
                  type="button"
                  onClick={() => setMailboxTab('messages')}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-all ${
                    mailboxTab === 'messages'
                      ? 'bg-white dark:bg-[#242424] text-[#FB176C] shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {t('wbTabMessagesCount', { count: bottleChats.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setMailboxTab('my-bottles')}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold transition-all ${
                    mailboxTab === 'my-bottles'
                      ? 'bg-white dark:bg-[#242424] text-cyan-700 dark:text-cyan-300 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {t('wbTabMyBottlesCount', { count: mySentBottles.length })}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 pb-safe space-y-2.5">
              {mailboxTab === 'messages' ? (
                bottleChats.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-16 h-16 rounded-full bg-cyan-50 dark:bg-cyan-950/40 mx-auto flex items-center justify-center">
                      <Mail className="w-7 h-7 text-cyan-600 dark:text-cyan-400" />
                    </div>
                    <p className="text-sm font-bold text-neutral-700 dark:text-neutral-200">
                      {t('wbEmptyChatsTitle')}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-[260px] mx-auto">
                      {t('wbEmptyChatsDesc')}
                    </p>
                  </div>
                ) : (
                  bottleChats.map((thread) => (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => {
                        markBottleChatsRead([thread.id]);
                        setActiveChatId(thread.id);
                        setFallbackActiveChat(thread);
                        setChatMenuOpen(false);
                        setView('chat');
                      }}
                      className="w-full p-3.5 rounded-2xl bg-white dark:bg-[#1B1B1B] border border-neutral-100 dark:border-neutral-800 flex items-center gap-3 text-start hover:border-[#FB176C]/40 transition-colors"
                    >
                      <AvatarWithFrame
                        src={thread.partner.avatar}
                        name={thread.partner.name}
                        frame={thread.partner.frame}
                        vipTier={thread.partner.vipTier}
                        hasCustomStoreFrame={thread.partner.hasCustomStoreFrame}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-extrabold text-neutral-900 dark:text-white truncate">
                              {thread.partner.name}
                            </span>
                            <CountryFlag
                              code={thread.partner.countryCode}
                              flag={thread.partner.countryFlag}
                              size="xs"
                            />
                          </div>
                          <span className="text-[10px] text-neutral-400 tabular-nums shrink-0">
                            {translateChatSystemText(thread.lastTimestamp, t)}
                          </span>
                        </div>
                        <div className="text-[11px] text-cyan-700 dark:text-cyan-300 truncate mt-0.5">
                          {t('wbBottleLabelPrefix', { msg: thread.bottleMessage })}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                          {translateChatSystemText(thread.lastMessagePreview, t)}
                        </div>
                      </div>
                    </button>
                  ))
                )
              ) : mySentBottles.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/30 mx-auto flex items-center justify-center">
                    <BottleArtSvg color="#FB176C" className="w-10 h-10" />
                  </div>
                  <p className="text-sm font-bold text-neutral-700 dark:text-neutral-200">
                    {t('wbEmptySentTitle')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('compose')}
                    className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all"
                  >
                    {t('wbWriteFirstBtn')}
                  </button>
                </div>
              ) : (
                mySentBottles.map((bottle) => {
                  const isKept = bottle.status === 'kept';
                  const relatedChat = bottleChats.find((c) => c.bottleId === bottle.id);
                  const theme = getThemeConfig(bottle.themeColor);
                  return (
                    <div
                      key={bottle.id}
                      className={`p-4 rounded-2xl border space-y-2.5 ${theme.cardBgClass} ${theme.borderClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold ${
                            isKept
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {t('wbStatusLabel')} {isKept ? t('wbStatusKept') : t('wbStatusLost')}
                        </span>
                        <span className={`text-[11px] tabular-nums ${theme.subTextClass}`}>
                          {translateChatSystemText(bottle.timestamp, t)}
                        </span>
                      </div>

                      <p className={`text-sm leading-relaxed ${theme.textClass}`}>
                        {bottle.message}
                      </p>

                      <div className="pt-2 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-2">
                        {isKept ? (
                          <>
                            <span className={`text-[11px] font-bold ${theme.subTextClass}`}>
                              {t('wbKeptBy', {
                                name: bottle.keptByName || t('wbMemberFallback'),
                              })}
                            </span>
                            {relatedChat && (
                              <button
                                type="button"
                                onClick={() => {
                                  markBottleChatsRead([relatedChat.id]);
                                  setActiveChatId(relatedChat.id);
                                  setFallbackActiveChat(relatedChat);
                                  setView('chat');
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-extrabold flex items-center gap-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>{t('wbOpenChatBtn')}</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <span className={`text-[11px] ${theme.subTextClass}`}>
                              {bottle.status === 'lost'
                                ? t('wbBottleLostHint')
                                : t('wbBottleFloatingHint')}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onDeleteMySentBottle(bottle.id)}
                              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/70 dark:bg-black/25 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t('delete')}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ================================================================
            VIEW 5: BOTTLE CHAT SCREEN (PINNED BOTTLE + MENU: REPORT / REMOVE)
        ================================================================= */}
        {view === 'chat' && activeChat && (() => {
          const bottleTheme = getThemeConfig(activeChat.bottleThemeColor);
          return (
            <div className="flex-1 flex flex-col bg-[#FAFAFA] dark:bg-[#121212] overflow-hidden">
              {/* Top Bar with Options Menu (Report & Remove) */}
              <header className="relative z-30 pt-safe-3 px-4 pb-3 bg-white dark:bg-[#1A1A1A] border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setChatMenuOpen(false);
                      setView('mailbox');
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center justify-center shrink-0"
                    aria-label={t('wbBackToMessagesAria')}
                  >
                    <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectUser(activeChat.partner)}
                    className="flex items-center gap-2.5 text-start min-w-0"
                  >
                    <AvatarWithFrame
                      src={activeChat.partner.avatar}
                      name={activeChat.partner.name}
                      frame={activeChat.partner.frame}
                      vipTier={activeChat.partner.vipTier}
                      hasCustomStoreFrame={activeChat.partner.hasCustomStoreFrame}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-neutral-900 dark:text-white truncate">
                          {activeChat.partner.name}
                        </span>
                        <CountryFlag
                          code={activeChat.partner.countryCode}
                          flag={activeChat.partner.countryFlag}
                          size="xs"
                        />
                      </div>
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                        {t('wbChatHeaderSubtitle')}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Top Options Menu Button */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setChatMenuOpen((v) => !v)}
                    className="min-h-[44px] min-w-[44px] rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center justify-center"
                    aria-label={t('wbChatOptionsAria')}
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>

                  {chatMenuOpen && (
                    <div className="absolute left-0 top-12 w-40 rounded-2xl bg-white dark:bg-[#222] border border-neutral-200 dark:border-neutral-700 shadow-xl overflow-hidden z-40">
                      <button
                        type="button"
                        onClick={() => {
                          setChatMenuOpen(false);
                          setReportTarget({
                            user: activeChat.partner,
                            bottleId: activeChat.bottleId,
                            fromReadScreen: false,
                          });
                        }}
                        className="w-full min-h-[44px] px-3.5 text-start text-xs font-extrabold text-amber-600 dark:text-amber-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                      >
                        <Flag className="w-4 h-4" />
                        <span>{t('wbReportBtn')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChatMenuOpen(false);
                          setConfirmRemoveOpen(true);
                        }}
                        className="w-full min-h-[44px] px-3.5 text-start text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{t('wbRemoveBtn')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </header>

              {/* Pinned Original Bottle Card at the Top */}
              <div className="px-4 pt-3 pb-2 bg-white/80 dark:bg-[#161616] border-b border-neutral-100 dark:border-neutral-800">
                <div
                  className={`rounded-2xl p-3.5 border ${bottleTheme.cardBgClass} ${bottleTheme.borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-[11px] font-extrabold ${bottleTheme.subTextClass}`}>
                      {t('wbOriginalBottleMsg')}
                    </span>
                    <span className={`text-[10px] tabular-nums ${bottleTheme.subTextClass}`}>
                      {activeChat.bottleTimestamp}
                    </span>
                  </div>
                  <p className={`text-xs font-semibold leading-relaxed ${bottleTheme.textClass}`}>
                    {activeChat.bottleMessage}
                  </p>
                </div>
              </div>

              {/* Conversation Messages */}
              <div
                ref={chatScrollRef}
                onClick={() => chatMenuOpen && setChatMenuOpen(false)}
                className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5"
              >
                {displayedChatMessages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    {t('wbFirstMsgPrompt')}
                  </div>
                ) : (
                  displayedChatMessages.map((msg) => {
                    const isMine = msg.senderId === currentUser.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            isMine
                              ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white rounded-tr-xs'
                              : 'bg-white dark:bg-[#222] text-neutral-900 dark:text-neutral-100 border border-neutral-100 dark:border-neutral-800 rounded-tl-xs'
                          }`}
                        >
                          <p className="break-words">{msg.text}</p>
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-neutral-400 tabular-nums">
                          {translateChatSystemText(msg.timestamp, t)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Chat Input Composer */}
              <form
                onSubmit={handleSendChatMsg}
                className="p-3 pb-safe bg-white dark:bg-[#1A1A1A] border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={900}
                  placeholder={t('wbChatInputPlaceholder')}
                  className="flex-1 min-h-[44px] px-4 rounded-2xl bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-white text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || sendingChatMsg}
                  className="min-h-[44px] min-w-[44px] rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white flex items-center justify-center shrink-0 transition-all"
                  aria-label={t('send')}
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          );
        })()}

        {/* ================================================================
            SUB-MODAL A: GENDER PREFERENCE SELECTOR SHEET
        ================================================================= */}
        {prefSheetOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/55 backdrop-blur-xs flex items-end justify-center"
            onClick={() => setPrefSheetOpen(false)}
          >
            <div
              className="w-full bg-white dark:bg-[#1E1E1E] rounded-t-3xl p-5 pb-safe space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
                <div>
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    {t('wbPrefSheetTitle')}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {t('wbPrefSheetSubtitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrefSheetOpen(false)}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(
                [
                  { id: 'any' as const, label: t('wbPrefAnyFull'), vipOnly: false },
                  { id: 'male' as const, label: t('male'), vipOnly: true },
                  { id: 'female' as const, label: t('pvGenderFemale'), vipOnly: true },
                ] as const
              ).map((option) => {
                const selected = effectiveGenderPref === option.id;
                const locked = option.vipOnly && !isVipSubscriber;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={savingPref}
                    onClick={() => void handleSelectPreference(option.id)}
                    className={`w-full min-h-[52px] px-4 rounded-2xl border flex items-center justify-between transition-colors ${
                      selected
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-[#FB176C] text-[#FB176C]'
                        : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-100'
                    }`}
                  >
                    <span className="text-xs font-extrabold">{option.label}</span>
                    {locked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        <Lock className="w-3.5 h-3.5" />
                        <span>VIP / SVIP</span>
                      </span>
                    ) : (
                      <span className="text-xs font-bold">
                        {selected ? t('wbPrefActive') : t('wbPrefChoose')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================
            SUB-MODAL B: VIP SUBSCRIPTION GATE FOR GENDER PREFERENCE
        ================================================================= */}
        {vipUpgradeModalOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-5"
            onClick={() => setVipUpgradeModalOpen(false)}
          >
            <div
              className="w-full max-w-[360px] rounded-3xl bg-white dark:bg-[#1E1E1E] p-5 text-center space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white mx-auto flex items-center justify-center shadow-lg">
                <Crown className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                  {t('wbVipGateTitle')}
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {t('wbVipGateDesc')}
                </p>
              </div>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setVipUpgradeModalOpen(false);
                    onClose();
                    onOpenVipCarousel();
                  }}
                  className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
                >
                  <Crown className="w-4 h-4" />
                  <span>{t('wbVipGateOpenSubs')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVipUpgradeModalOpen(false)}
                  className="w-full min-h-[44px] rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold"
                >
                  {t('wbVipGateContinueFree')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            SUB-MODAL C: ABUSE REPORT DIALOG
        ================================================================= */}
        {reportTarget && (
          <div
            className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setReportTarget(null)}
          >
            <div
              className="w-full max-w-[370px] rounded-3xl bg-white dark:bg-[#1E1E1E] p-5 space-y-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Flag className="w-4 h-4 text-rose-500" />
                  <span>{t('wbReportModalTitle')}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[36px] min-w-[36px] rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {reportReasons.map((reason, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedReportReasonIdx(idx)}
                    className={`w-full min-h-[44px] px-3.5 rounded-2xl border text-start text-xs font-bold transition-colors ${
                      selectedReportReasonIdx === idx
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-700 dark:text-rose-300'
                        : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleConfirmReport()}
                className="w-full min-h-[46px] rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold"
              >
                {t('wbReportSubmitBtn')}
              </button>
            </div>
          </div>
        )}

        {/* ================================================================
            SUB-MODAL D: CONFIRM REMOVE BOTTLE CHAT
        ================================================================= */}
        {confirmRemoveOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-5"
            onClick={() => setConfirmRemoveOpen(false)}
          >
            <div
              className="w-full max-w-[340px] rounded-3xl bg-white dark:bg-[#1E1E1E] p-5 text-center space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                {t('wbRemoveModalTitle')}
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {t('wbRemoveModalDesc')}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmRemoveOpen(false)}
                  className="min-h-[44px] rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  disabled={removingChat}
                  onClick={() => void handleConfirmRemoveChat()}
                  className="min-h-[44px] rounded-2xl bg-rose-500 text-white text-xs font-extrabold disabled:opacity-50"
                >
                  {removingChat ? t('wbRemoving') : t('wbRemoveConfirmBtn')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
