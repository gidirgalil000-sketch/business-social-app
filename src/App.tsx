import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, clearRememberedLoginData } from './firebase';
import {
  BottleChatMessage,
  BottleChatThread,
  BottleGenderPreference,
  BottleThemeId,
  BottleUserQuotaState,
  CallSession,
  CallStatus,
  ChatMessage,
  ChatThread,
  DriftBottle,
  FrameId,
  MainTab,
  MessageReplyTo,
  MessageStatus,
  NearbyGroup,
  PermissionState,
  ProfileVisitor,
  SupportAnnouncement,
  SupportChatMessage,
  SupportThreadState,
  SystemErrorLog,
  UserProfile,
  UserReport,
  VipTierId,
  VirtualGift,
  VoiceChatRoom,
} from './types/app';
import { buildCallRoomId } from './config/callsConfig';
import { isCapacitorNative } from './utils/apiBase';
import { OFFICIAL_SUPPORT_USER, VIRTUAL_GIFTS } from './data/mockData';
import { OnboardingFlow, PendingFirebaseAuthUser } from './components/OnboardingFlow';
import {
  SmartLandingPage,
  shouldShowSmartLandingPage,
  dismissSmartLandingPage,
} from './components/SmartLandingPage';
import appBrandIcon from '../assets/icon-only.png';
import { NearbyScreen } from './components/NearbyScreen';
import { ChatScreen } from './components/ChatScreen';
import { DiscoverScreen } from './components/DiscoverScreen';
import { ContactsScreen } from './components/ContactsScreen';
import { MeScreen } from './components/MeScreen';
import { GiftLeaderboardScreen } from './components/GiftLeaderboardScreen';
import { AdminDashboardScreen } from './components/AdminDashboardScreen';
import {
  SUPERSTAR_BASE_COST,
  SUPERSTAR_OUTBID_STEP,
  SUPERSTAR_STAY_MS,
  SuperstarSeatUser,
  SuperstarStageState,
} from './components/SuperstarScreen';
import {
  PermissionKind,
  PermissionModal,
} from './components/SharedModals';
import { UserProfileScreen } from './components/UserProfileScreen';
import { GroupRoomModal } from './components/GroupRoomModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IncomingCallModal } from './components/IncomingCallModal';
import { RealTimeCallModal } from './components/RealTimeCallModal';
import { AvatarWithFrame } from './components/AvatarWithFrame';
import { OfflineIndicator } from './components/PWAInstallButton';
import { BackNavigationProvider, useRegisterBackHandler } from './utils/backNavigation';
import { useI18n } from './i18n/index.tsx';
import {
  ActiveGiftCelebration,
  GiftCelebrationOverlay,
  IncomingGiftCelebrationPayload,
} from './components/GiftCelebrationOverlay';
import {
  adminPublishSupportAnnouncement,
  adminRemoveUserPhotoInFirestore,
  adminReplyToSupportTicketInFirestore,
  adminUpdateReportStatusInFirestore,
  adminUpdateUserInFirestore,
  awardVideoAdRewardInFirestore,
  banGroupMemberInFirestore,
  bookSuperstarSeatInFirestore,
  buildDefaultVoiceSeats,
  buildLeaderboardWithGifts,
  captureReferralFromUrl,
  claimDailySpinRewardInFirestore,
  cleanupExpiredSuperstarSeatsInFirestore,
  clearAllSystemErrorsInFirestore,
  clearChatHistoryFirestore,
  computeNextPhotosAfterRemoval,
  computeUserGiftStats,
  createCallInviteInFirestore,
  createGroupInFirestore,
  CreateGroupResult,
  createVoiceRoomInFirestore,
  DAILY_SPIN_COOLDOWN_MS,
  DailySpinClaimResult,
  deductPointsForAdvancedSearchInFirestore,
  deleteChatMessageFirestore,
  deleteChatThreadFirestore,
  deleteFirebaseAccountCompletely,
  deleteGroupInFirestore,
  deleteSentBottleInFirestore,
  deleteSystemErrorInFirestore,
  emptySuperstarStage,
  fetchDiscoverableUsersPage,
  fetchMorePublicGroupsPage,
  fetchMoreVoiceRoomsPage,
  fetchOlderChatMessagesPage,
  fetchPublicGroupsPageWithCursor,
  fetchSingleUserForAdmin,
  fetchTotalUsersCountForAdmin,
  fetchUserProfile,
  FirestoreDocCursor,
  formatBottleDateTimeArabic,
  formatFirebaseErrorSummary,
  formatVisitTimeArabic,
  getChatDocId,
  getMaxNearbyGroupsForTier,
  getTodayBottleDayKey,
  GiftTxRecord,
  GroupChatMessage,
  GroupMessagePayload,
  INVITEE_WELCOME_BONUS_POINTS,
  isFirebaseAdminEmail,
  isSupportThreadLocked,
  isUserActivelyOnline,
  joinGroupInFirestore,
  JoinGroupResult,
  joinVoiceRoomPresenceInFirestore,
  keepBottleAndStartChatInFirestore,
  kickGroupMemberInFirestore,
  kickUserFromVoiceRoomInFirestore,
  leaveGroupInFirestore,
  leaveVoiceRoomSeatsInFirestore,
  markBottleChatsReadInFirestore,
  markChatMessagesDeliveredFirestore,
  markChatMessagesReadFirestore,
  markSupportThreadReadFirestore,
  MAX_BOTTLES_CAUGHT_PER_DAY,
  MAX_BOTTLES_SENT_PER_DAY,
  NEW_USER_WELCOME_POINTS,
  ONLINE_ACTIVE_WINDOW_MS,
  WELCOME_SUPPORT_BONUS_MESSAGE,
  ProfileVisitorRecord,
  recordBottleCatchAttemptInFirestore,
  recordProfileVisitInFirestore,
  redeemReferralCodeInFirestore,
  ReferralRedeemResult,
  removeBottleChatInFirestore,
  searchUsersInFirestoreForAdmin,
  sendBottleChatMessageInFirestore,
  sendChatMessageFirestore,
  sendGiftInFirestore,
  sendSupportMessageFirestore,
  sendVoiceRoomMessageFirestore,
  setChatTypingStatusFirestore,
  setLikeInFirestore,
  setPhotoLikeInFirestore,
  setSystemErrorLoggerUser,
  setUserPresenceInFirestore,
  signOutFirebase,
  formatChatEvidenceText,
  submitReportInFirestore,
  subscribeToAllUsersForAdmin,
  subscribeToBottleChats,
  subscribeToBottleUserState,
  subscribeToCallDocument,
  subscribeToChatMessages,
  subscribeToCurrentUser,
  subscribeToDiscoverableUsers,
  CUSTOM_LOCATION_COOLDOWN_MS,
  CustomLocationUpdateResult,
  setCustomMapLocationInFirestore,
  subscribeToFloatingBottles,
  subscribeToGiftTransactions,
  subscribeToIncomingCalls,
  subscribeToMyLikesCombined,
  subscribeToMySentBottles,
  subscribeToMySupportMessages,
  subscribeToMySupportThread,
  subscribeToOwnPhotoLikeCounts,
  subscribeToProfileVisitors,
  subscribeToPublicGroups,
  subscribeToReportsForAdmin,
  subscribeToSuperstarSeats,
  subscribeToSupportAnnouncements,
  subscribeToSystemErrorsForAdmin,
  subscribeToUserChats,
  subscribeToUserPrivate,
  subscribeToVoiceRooms,
  SUPPORT_REPLY_LOCK_MS,
  throwDriftBottleInFirestore,
  toggleGroupModeratorInFirestore,
  toggleMessageReactionFirestore,
  toggleVoiceRoomFollowInFirestore,
  toggleVoiceRoomSeatInFirestore,
  toggleVoiceRoomSeatLockInFirestore,
  toggleVoiceRoomSeatMuteInFirestore,
  touchUserActivityInFirestore,
  updateBottleGenderPreferenceInFirestore,
  updateCallStatusInFirestore,
  updateGroupPrivacyInFirestore,
  updateUserLocationInFirestore,
  updateUserOwnFieldsInFirestore,
  updateUserPrivateInFirestore,
  updateUserProfileInFirestore,
  updateVoiceRoomNameInFirestore,
} from './services/firebaseService';
import {
  formatCooldownRemainingArabic,
  getFallbackCityCoordinates,
  isValidCoordinates,
  resolveUserDistance,
  reverseGeocodeCoordinates,
  roundCoordinate,
} from './utils/geolocation';
import { buildScopedPhotoKey } from './utils/photoKey';
import {
  compareUsersByVipPriority,
  getExclusiveVipFrameId,
  getNextSubscriptionCount,
  isExclusiveVipWingFrame,
  isLegacyAutoVipFrame,
  sortChatThreadsByPriority,
} from './utils/vipPriority';
import type {
  VoiceRoomGiftMeta,
  VoiceRoomSeatToggleOptions,
} from './components/VoiceRoomModal';
import {
  getBrowserNotificationPermission,
  getSoundSettings,
  playMessageNotificationChime,
  requestBrowserNotificationPermission,
  setSoundSettings,
  showBrowserNotification,
  unlockAudioContext,
} from './utils/soundAndNotifications';
import {
  DEFAULT_TEMP_BAN_REASON,
  formatRemainingHoursMinutes,
  isUserTempChatBanned,
} from './utils/tempBan';
import {
  MapPin,
  MessageCircle,
  LayoutGrid,
  Users,
  IdCard,
  Loader2,
  Ban,
  LogOut,
  X,
  Clock,
  ShieldAlert,
} from 'lucide-react';

const OFFICIAL_SUPPORT_BASE_THREAD: ChatThread = {
  id: 'c-support',
  userId: OFFICIAL_SUPPORT_USER.id,
  user: OFFICIAL_SUPPORT_USER,
  unreadCount: 0,
  lastMessagePreview: 'مرحباً بك في تطبيق بزنس (Business)! لا تتردد في إبلاغنا عن أي مشكلة',
  lastMessageType: 'text',
  lastTimestamp: '',
  isPinned: true,
  messages: [
    {
      id: 'm-sup-1',
      senderId: OFFICIAL_SUPPORT_USER.id,
      type: 'text',
      text: 'مرحباً بك في تطبيق بزنس (Business)! لا تتردد في إبلاغنا عن أي مشكلة أو اقتراح لتحسين تجربتك.',
      timestamp: 'الدعم الرسمي',
    },
  ],
};

interface GlobalBackHandlersProps {
  hasPermissionModal: boolean;
  onDismissPermissionModal: () => void;
  hasIncomingCall: boolean;
  onDismissIncomingCall: () => void;
  hasActiveCall: boolean;
  onDismissActiveCall: () => void;
  hasTempBanModal: boolean;
  onDismissTempBanModal: () => void;
  adminOpen: boolean;
  onCloseAdmin: () => void;
  leaderboardOpen: boolean;
  onCloseLeaderboard: () => void;
}

const GlobalBackHandlers: React.FC<GlobalBackHandlersProps> = ({
  hasPermissionModal,
  onDismissPermissionModal,
  hasIncomingCall,
  onDismissIncomingCall,
  hasActiveCall,
  onDismissActiveCall,
  hasTempBanModal,
  onDismissTempBanModal,
  adminOpen,
  onCloseAdmin,
  leaderboardOpen,
  onCloseLeaderboard,
}) => {
  useRegisterBackHandler(hasPermissionModal, onDismissPermissionModal, 100);
  useRegisterBackHandler(hasIncomingCall, onDismissIncomingCall, 99);
  useRegisterBackHandler(hasActiveCall, onDismissActiveCall, 98);
  useRegisterBackHandler(hasTempBanModal, onDismissTempBanModal, 96);
  useRegisterBackHandler(adminOpen, onCloseAdmin, 76);
  useRegisterBackHandler(leaderboardOpen, onCloseLeaderboard, 75);
  return null;
};

const CACHED_PROFILE_STORAGE_PREFIX = 'biz_cached_profile_v1_';
const PERSISTED_SESSION_UID_KEY = 'biz_persisted_session_uid_v1';
const MANUAL_LOGOUT_FLAG_KEY = 'biz_manual_logout_v1';

function sanitizeUserForLocalCache(user: UserProfile): UserProfile {
  const { linkedAccounts: _linked, birthDate: _dob, ...safeUser } = user;
  return safeUser;
}

function readCachedProfile(uid: string): { user: UserProfile; pointsBalance: number } | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(`${CACHED_PROFILE_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: UserProfile; pointsBalance?: number };
    if (parsed?.user && parsed.user.id === uid) {
      return {
        user: parsed.user,
        pointsBalance: typeof parsed.pointsBalance === 'number' ? parsed.pointsBalance : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedProfile(uid: string, user: UserProfile, pointsBalance: number): void {
  if (!uid) return;
  try {
    localStorage.setItem(
      `${CACHED_PROFILE_STORAGE_PREFIX}${uid}`,
      JSON.stringify({ user: sanitizeUserForLocalCache(user), pointsBalance })
    );
  } catch {
    // ignore storage quota errors
  }
}

function clearCachedProfile(uid: string | null | undefined): void {
  if (!uid) return;
  try {
    localStorage.removeItem(`${CACHED_PROFILE_STORAGE_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

function readPersistedSessionUid(): string | null {
  try {
    if (localStorage.getItem(MANUAL_LOGOUT_FLAG_KEY) === '1') {
      return null;
    }
    const uid = localStorage.getItem(PERSISTED_SESSION_UID_KEY)?.trim();
    return uid || null;
  } catch {
    return null;
  }
}

function writePersistedSessionUid(uid: string): void {
  if (!uid) return;
  try {
    localStorage.setItem(PERSISTED_SESSION_UID_KEY, uid);
    localStorage.removeItem(MANUAL_LOGOUT_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
}

function markManualLogout(uid: string | null | undefined): void {
  clearCachedProfile(uid);
  try {
    localStorage.removeItem(PERSISTED_SESSION_UID_KEY);
    localStorage.setItem(MANUAL_LOGOUT_FLAG_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

const MAIN_TABS_ORDER: MainTab[] = ['nearby', 'chat', 'discover', 'contacts', 'me'];

type UnifiedNavStep =
  | { tab: 'nearby'; nearbySub: 'people' | 'groups' | 'vip' }
  | { tab: 'chat'; chatSub: 'messages' | 'foryou' }
  | { tab: 'discover' }
  | { tab: 'contacts'; contactsSub: 'friends' | 'groups' }
  | { tab: 'me' };

const UNIFIED_SWIPE_SEQUENCE: UnifiedNavStep[] = [
  { tab: 'nearby', nearbySub: 'people' },
  { tab: 'nearby', nearbySub: 'groups' },
  { tab: 'nearby', nearbySub: 'vip' },
  { tab: 'chat', chatSub: 'messages' },
  { tab: 'chat', chatSub: 'foryou' },
  { tab: 'discover' },
  { tab: 'contacts', contactsSub: 'friends' },
  { tab: 'contacts', contactsSub: 'groups' },
  { tab: 'me' },
];

export default function App() {
  const { t, dir, isRtl } = useI18n();
  const [authMode, setAuthMode] = useState<'loading' | 'firebase' | 'demo' | null>('loading');
  const authModeRef = useRef(authMode);
  authModeRef.current = authMode;
  const [sessionRestoreDelayed, setSessionRestoreDelayed] = useState(false);
  const retrySessionRestoreRef = useRef<(() => void) | null>(null);

  const [pendingFirebaseUser, setPendingFirebaseUser] =
    useState<PendingFirebaseAuthUser | null>(null);
  const [showLandingPage, setShowLandingPage] = useState<boolean>(() =>
    shouldShowSmartLandingPage()
  );
  const handleContinueInBrowser = useCallback(() => {
    dismissSmartLandingPage();
    setShowLandingPage(false);
  }, []);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  useEffect(() => {
    if (currentUser && showLandingPage) {
      dismissSmartLandingPage();
      setShowLandingPage(false);
    }
  }, [currentUser, showLandingPage]);
  const [activeTab, setActiveTab] = useState<MainTab>('nearby');
  const [nearbySubTab, setNearbySubTab] = useState<'people' | 'groups' | 'vip'>('people');
  const [chatSubTab, setChatSubTab] = useState<'messages' | 'foryou'>('messages');
  const [contactsSubTab, setContactsSubTab] = useState<'friends' | 'groups'>('friends');
  const [tabTransitionDir, setTabTransitionDir] = useState<'from-left' | 'from-right' | null>(null);
  const mainSwipeRef = useRef<{
    startX: number;
    startY: number;
    locked: 'horizontal' | 'vertical' | null;
  } | null>(null);
  const [navAnimState, setNavAnimState] = useState<{ tab: MainTab; seq: number }>({
    tab: 'nearby',
    seq: 0,
  });
  const [darkMode, setDarkMode] = useState(false);

  // Live points balance (starts at 0P for new accounts!)
  const [pointsBalance, setPointsBalance] = useState<number>(0);
  const [ownedFrames, setOwnedFrames] = useState<FrameId[]>(['none']);
  const [claimedTaskIds, setClaimedTaskIds] = useState<string[]>([]);
  const [lastDailySpinAtMs, setLastDailySpinAtMs] = useState<number | null>(null);

  // Permissions state
  const [permissions, setPermissions] = useState<PermissionState>({
    location: 'prompt',
    cameraMic: 'prompt',
    contacts: 'prompt',
  });
  const [pendingPermissionModal, setPendingPermissionModal] =
    useState<PermissionKind | null>(null);
  const [pendingCameraMicAction, setPendingCameraMicAction] = useState<
    (() => void) | null
  >(null);
  const [isSyncingLocation, setIsSyncingLocation] = useState(false);
  const locationSyncInFlightRef = useRef(false);
  const lastLocationSyncMsRef = useRef(0);

  // Real-time Firestore state + cursor-based Infinite Scroll extras
  const [realUsers, setRealUsers] = useState<UserProfile[]>([]);
  const [extraRealUsers, setExtraRealUsers] = useState<UserProfile[]>([]);
  const nearbyUsersCursorRef = useRef<FirestoreDocCursor>(null);
  const nearbyUsersHasPaginatedRef = useRef(false);
  const [hasMoreNearbyUsers, setHasMoreNearbyUsers] = useState(false);
  const [loadingMoreNearbyUsers, setLoadingMoreNearbyUsers] = useState(false);

  const [realGroups, setRealGroups] = useState<NearbyGroup[]>([]);
  const [extraRealGroups, setExtraRealGroups] = useState<NearbyGroup[]>([]);
  const nearbyGroupsCursorRef = useRef<FirestoreDocCursor>(null);
  const nearbyGroupsHasPaginatedRef = useRef(false);
  const [hasMoreNearbyGroups, setHasMoreNearbyGroups] = useState(false);
  const [loadingMoreNearbyGroups, setLoadingMoreNearbyGroups] = useState(false);

  const [realVoiceRooms, setRealVoiceRooms] = useState<VoiceChatRoom[]>([]);
  const [extraRealVoiceRooms, setExtraRealVoiceRooms] = useState<VoiceChatRoom[]>([]);
  const voiceRoomsCursorRef = useRef<FirestoreDocCursor>(null);
  const voiceRoomsHasPaginatedRef = useRef(false);
  const [hasMoreVoiceRooms, setHasMoreVoiceRooms] = useState(false);
  const [loadingMoreVoiceRooms, setLoadingMoreVoiceRooms] = useState(false);

  const [realChatSummaries, setRealChatSummaries] = useState<
    {
      chatId: string;
      partnerUid: string;
      lastMessagePreview: string;
      lastMessageType: 'text' | 'voice' | 'gift' | 'image' | 'video';
      lastSenderId: string;
      lastMessageStatus: MessageStatus;
      isPartnerTyping: boolean;
      lastTimestamp: string;
      updatedAtMs: number;
    }[]
  >([]);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const realChatSummariesRef = useRef(realChatSummaries);
  realChatSummariesRef.current = realChatSummaries;
  const realUsersRef = useRef(realUsers);
  realUsersRef.current = realUsers;
  const [activeRealMessages, setActiveRealMessages] = useState<ChatMessage[]>([]);
  const [olderRealMessages, setOlderRealMessages] = useState<ChatMessage[]>([]);
  const chatMessagesCursorRef = useRef<FirestoreDocCursor>(null);
  const chatMessagesHasPaginatedRef = useRef(false);
  const [hasMoreOlderMessages, setHasMoreOlderMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [nearbyRefreshTick, setNearbyRefreshTick] = useState(0);
  const [seenChatTimestamps, setSeenChatTimestamps] = useState<Record<string, number>>((): Record<string, number> => {
    try {
      const savedSupportMs = Number(localStorage.getItem('linda_seen_support_ms') || '0');
      return savedSupportMs > 0 ? { 'c-support': savedSupportMs } : {};
    } catch {
      return {};
    }
  });
  const [realLikedIds, setRealLikedIds] = useState<string[]>([]);
  const [realMyLikedPhotoScopedKeys, setRealMyLikedPhotoScopedKeys] = useState<string[]>([]);
  const [realOwnPhotoLikeCounts, setRealOwnPhotoLikeCounts] = useState<Record<string, number>>({});
  const [localLikedPhotoScopedKeys, setLocalLikedPhotoScopedKeys] = useState<string[]>([]);
  const [optimisticPhotoLikes, setOptimisticPhotoLikes] = useState<Record<string, boolean>>({});
  const [giftTxs, setGiftTxs] = useState<GiftTxRecord[]>([]);
  const [demoGiftTxs, setDemoGiftTxs] = useState<GiftTxRecord[]>([]);
  const [realVisitorRecords, setRealVisitorRecords] = useState<ProfileVisitorRecord[]>([]);
  const [demoVisitors, setDemoVisitors] = useState<ProfileVisitor[]>([]);
  const lastRecordedVisitRef = useRef<Record<string, number>>({});

  // Local / Demo social data state (no mock users/conversations seeded)
  const [localGroups, setLocalGroups] = useState<NearbyGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [demoGroupMessages, setDemoGroupMessages] = useState<
    Record<string, GroupChatMessage[]>
  >({});
  const [demoVoiceRooms, setDemoVoiceRooms] = useState<VoiceChatRoom[]>([]);
  const [localThreads, setLocalThreads] = useState<ChatThread[]>([OFFICIAL_SUPPORT_BASE_THREAD]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [pendingChatDraft, setPendingChatDraft] = useState<{
    threadId: string;
    user: UserProfile;
  } | null>(null);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const activeThreadIdRef = useRef(activeThreadId);
  activeThreadIdRef.current = activeThreadId;

  const [forYouDeck, setForYouDeck] = useState<UserProfile[]>([]);
  const [deckHistory, setDeckHistory] = useState<UserProfile[]>([]);
  const deckHistoryRef = useRef(deckHistory);
  deckHistoryRef.current = deckHistory;
  const [matches, setMatches] = useState<UserProfile[]>([]);

  const [friendIds, setFriendIds] = useState<string[]>([]);
  const friendIdsRef = useRef(friendIds);
  friendIdsRef.current = friendIds;
  const [localLikedIds, setLocalLikedIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const blockedIdsRef = useRef(blockedIds);
  blockedIdsRef.current = blockedIds;

  // Drift / Wish Bottles State (Firebase + Demo Mode)
  const [realFloatingBottles, setRealFloatingBottles] = useState<DriftBottle[]>([]);
  const [realMySentBottles, setRealMySentBottles] = useState<DriftBottle[]>([]);
  const [realBottleChats, setRealBottleChats] = useState<BottleChatThread[]>([]);
  const [realBottleQuotaState, setRealBottleQuotaState] = useState<BottleUserQuotaState>(() => ({
    dayKey: getTodayBottleDayKey(),
    sentCount: 0,
    caughtCount: 0,
    genderPreference: 'any',
    seenBottleIds: [],
  }));

  const [demoFloatingBottles, setDemoFloatingBottles] = useState<DriftBottle[]>([]);
  const [demoMySentBottles, setDemoMySentBottles] = useState<DriftBottle[]>([]);
  const [demoBottleChats, setDemoBottleChats] = useState<BottleChatThread[]>([]);
  const [demoBottleMessagesByChatId, setDemoBottleMessagesByChatId] = useState<
    Record<string, BottleChatMessage[]>
  >({});
  const [demoBottleQuotaState, setDemoBottleQuotaState] = useState<BottleUserQuotaState>(() => ({
    dayKey: getTodayBottleDayKey(),
    sentCount: 0,
    caughtCount: 0,
    genderPreference: 'any',
    seenBottleIds: [],
  }));

  // Sound & Notifications Preferences + In-app notification banner
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getSoundSettings());
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [inAppNotifBanner, setInAppNotifBanner] = useState<{
    chatId: string;
    user: UserProfile;
    preview: string;
  } | null>(null);
  const notifBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevChatTimestampsRef = useRef<Record<string, number>>({});
  const lastNotifiedCallIdRef = useRef<string | null>(null);

  // Global overlays
  const [selectedProfileUser, setSelectedProfileUser] = useState<UserProfile | null>(null);
  const [giftModalUser, setGiftModalUser] = useState<UserProfile | null>(null);
  const [vipCarouselExternal, setVipCarouselExternal] = useState(false);
  const [walletModalExternal, setWalletModalExternal] = useState(false);
  const [editInfoExternal, setEditInfoExternal] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [activeGiftCelebration, setActiveGiftCelebration] =
    useState<ActiveGiftCelebration | null>(null);
  const [exitPromptToast, setExitPromptToast] = useState(false);
  const exitPromptTimerRef = useRef<number | null>(null);

  // Real-time Audio/Video Call Signaling State
  const [activeCall, setActiveCall] = useState<{
    callId: string | null;
    roomID: string;
    mode: 'voice' | 'video';
    remoteUser: UserProfile;
    status: CallStatus;
    isCaller: boolean;
  } | null>(null);
  const activeCallRef = useRef(activeCall);
  activeCallRef.current = activeCall;
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);

  // Admin & Support Broadcast / Ticket state
  const [adminRealUsers, setAdminRealUsers] = useState<UserProfile[]>([]);
  const [adminTotalUsersCount, setAdminTotalUsersCount] = useState<number | null>(null);
  const [realReports, setRealReports] = useState<UserReport[]>([]);
  const [realSystemErrors, setRealSystemErrors] = useState<SystemErrorLog[]>([]);
  const [realSupportAnnouncements, setRealSupportAnnouncements] = useState<SupportAnnouncement[]>([]);
  const [realSupportThreadState, setRealSupportThreadState] = useState<SupportThreadState | null>(null);
  const [realLastReadSupportAtMs, setRealLastReadSupportAtMs] = useState<number>(0);
  const [realSupportMessages, setRealSupportMessages] = useState<SupportChatMessage[]>([]);
  const prevFirebaseUidRef = useRef<string | null>(null);
  const [demoUsersState, setDemoUsersState] = useState<UserProfile[]>([]);
  const [demoReports, setDemoReports] = useState<UserReport[]>([]);
  const [demoSupportAnnouncements, setDemoSupportAnnouncements] = useState<SupportAnnouncement[]>([]);
  const [demoSupportThreadState, setDemoSupportThreadState] = useState<SupportThreadState | null>(null);
  const [supportLockTick, setSupportLockTick] = useState(0);
  const [tempBanNowMs, setTempBanNowMs] = useState(() => Date.now());
  const [tempBanModalOpen, setTempBanModalOpen] = useState(false);
  const shownTempBanUntilRef = useRef<number | null>(null);

  // Superstar 3-tier stage seats (loaded live from Firestore)
  const [superstarStage, setSuperstarStage] = useState<SuperstarStageState>(() =>
    emptySuperstarStage()
  );
  const activePresenceUidRef = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Mark native Capacitor runtime & capture ?ref=CODE immediately on boot
  useEffect(() => {
    document.documentElement.classList.toggle('is-capacitor-native', isCapacitorNative());
    try {
      captureReferralFromUrl();
    } catch {
      // ignore URL/storage issues
    }
  }, []);

  // Keep native Android StatusBar overlaid and icon contrast matched to the active header
  useEffect(() => {
    if (!isCapacitorNative()) return;
    const isLightHeader =
      Boolean(currentUser) &&
      activeTab === 'discover' &&
      !darkMode &&
      !activeCall &&
      !incomingCall &&
      !adminOpen &&
      !leaderboardOpen &&
      !selectedProfileUser;
    void StatusBar.setStyle({
      style: isLightHeader ? Style.Light : Style.Dark,
    }).catch(() => {});
    void SystemBars.setStyle({
      style: isLightHeader ? SystemBarsStyle.Light : SystemBarsStyle.Dark,
      bar: SystemBarType.StatusBar,
    }).catch(() => {});
  }, [
    currentUser,
    activeTab,
    darkMode,
    activeCall,
    incomingCall,
    adminOpen,
    leaderboardOpen,
    selectedProfileUser,
  ]);

  // Unlock Web Audio API on first user gesture & keep browser notification permission synced
  useEffect(() => {
    const handleUnlock = () => {
      try {
        unlockAudioContext();
      } catch {
        // ignore audio errors
      }
    };
    const syncPermission = () => {
      try {
        setBrowserNotifPermission(getBrowserNotificationPermission());
      } catch {
        // ignore permission check errors
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { once: true, passive: true });
    window.addEventListener('focus', syncPermission);
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('focus', syncPermission);
    };
  }, []);

  // Listen to Firebase Auth state changes & strictly await authStateReady() before any login redirect
  useEffect(() => {
    let disposed = false;
    let authStateReadyResolved = false;
    let hydratingUid: string | null = null;
    const persistedUidOnBoot = readPersistedSessionUid();

    const applyCachedSession = (cached: { user: UserProfile; pointsBalance: number }) => {
      setSessionRestoreDelayed(false);
      setPendingFirebaseUser(null);
      const nowTs = Date.now();
      setCurrentUser({
        ...cached.user,
        online: true,
        isOnline: true,
        lastActiveMinutes: 0,
        lastSeenMs: nowTs,
        lastActiveMs: nowTs,
        lastSeenLabel: 'على الإنترنت الآن',
        lastActiveLabel: 'على الإنترنت الآن',
      });
      setPointsBalance(cached.pointsBalance);
      setLastDailySpinAtMs(cached.user.lastDailySpinAtMs ?? null);
      setAuthMode('firebase');
    };

    const hydrateAuthenticatedUser = async (
      fbUser: NonNullable<typeof auth.currentUser>
    ) => {
      if (disposed || authModeRef.current === 'demo') return;
      if (hydratingUid === fbUser.uid && currentUserRef.current?.id === fbUser.uid) {
        return;
      }
      hydratingUid = fbUser.uid;

      writePersistedSessionUid(fbUser.uid);

      // Immediately restore cached profile if available so user enters main UI without delay (even offline)
      const cached = readCachedProfile(fbUser.uid);
      if (cached) {
        applyCachedSession(cached);
      }

      // Mark authenticated user online safely
      activePresenceUidRef.current = fbUser.uid;
      void setUserPresenceInFirestore(fbUser.uid, true).catch(() => {});

      for (let attempt = 0; attempt < 3; attempt++) {
        if (disposed) return;
        try {
          const existing = await Promise.race([
            fetchUserProfile(fbUser.uid),
            new Promise<never>((_, reject) =>
              window.setTimeout(() => reject(new Error('profile_fetch_timeout')), 8000)
            ),
          ]);
          if (disposed) return;

          if (existing) {
            setSessionRestoreDelayed(false);
            writePersistedSessionUid(fbUser.uid);
            writeCachedProfile(fbUser.uid, existing.user, existing.pointsBalance);
            setPendingFirebaseUser(null);
            const nowTs = Date.now();
            setCurrentUser({
              ...existing.user,
              online: true,
              isOnline: true,
              lastActiveMinutes: 0,
              lastSeenMs: nowTs,
              lastActiveMs: nowTs,
              lastSeenLabel: 'على الإنترنت الآن',
              lastActiveLabel: 'على الإنترنت الآن',
            });
            setPointsBalance(existing.pointsBalance);
            setLastDailySpinAtMs(existing.user.lastDailySpinAtMs ?? null);
            setAuthMode('firebase');
            return;
          }

          // Firestore explicitly confirmed no profile doc exists yet -> Step 2 onboarding gate
          setSessionRestoreDelayed(false);
          clearCachedProfile(fbUser.uid);
          const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
          setPendingFirebaseUser({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || '',
            photoURL: fbUser.photoURL || undefined,
            provider: isGoogle ? 'google' : 'email',
          });
          setAuthMode(null);
          return;
        } catch {
          if (disposed) return;
          // If cached session is already active, keep the user signed in (onSnapshot syncs when online)
          if (cached) return;
          if (attempt < 2) {
            await new Promise((resolve) => window.setTimeout(resolve, 1500 * (attempt + 1)));
          }
        }
      }

      // Authenticated user has no cached profile yet and network is offline/unreachable:
      // never log them out; let them retry or auto-recover once back online.
      if (!disposed && !cached) {
        setSessionRestoreDelayed(true);
      }
    };

    retrySessionRestoreRef.current = () => {
      const fbUser = auth.currentUser;
      if (fbUser) {
        hydratingUid = null;
        setSessionRestoreDelayed(false);
        void hydrateAuthenticatedUser(fbUser);
        return;
      }
      // If auth hasn't resolved yet, re-await authStateReady before deciding
      void auth.authStateReady().then(() => {
        if (disposed) return;
        authStateReadyResolved = true;
        if (auth.currentUser) {
          hydratingUid = null;
          setSessionRestoreDelayed(false);
          void hydrateAuthenticatedUser(auth.currentUser);
        } else {
          setSessionRestoreDelayed(false);
          setAuthMode((prev) => (prev === 'demo' ? 'demo' : null));
        }
      });
    };

    const handleOnlineRecovery = () => {
      if (disposed) return;
      const fbUser = auth.currentUser;
      if (fbUser && authModeRef.current === 'loading') {
        hydratingUid = null;
        setSessionRestoreDelayed(false);
        void hydrateAuthenticatedUser(fbUser);
      }
    };
    window.addEventListener('online', handleOnlineRecovery);

    // Safety watchdog only if IndexedDB/Auth stalls completely beyond 12s
    const authWatchdog = window.setTimeout(() => {
      if (disposed || authModeRef.current !== 'loading') return;
      try {
        const currentFbUser = auth.currentUser;
        if (currentFbUser) {
          const cached = readCachedProfile(currentFbUser.uid);
          if (cached) {
            applyCachedSession(cached);
            return;
          }
          setSessionRestoreDelayed(true);
          return;
        }
      } catch {
        // ignore auth cache read error
      }
      // If user had a persisted session and authStateReady still hasn't completed,
      // stay on restore/retry screen rather than redirecting prematurely to login.
      if (persistedUidOnBoot && !authStateReadyResolved) {
        setSessionRestoreDelayed(true);
        return;
      }
      setAuthMode((prev) => (prev === 'demo' ? 'demo' : null));
    }, 12000);

    // Strictly await Firebase Auth persistence (IndexedDB / localStorage) readiness
    // before ever permitting redirect to the login screen.
    void auth
      .authStateReady()
      .then(async () => {
        if (disposed) return;
        authStateReadyResolved = true;
        window.clearTimeout(authWatchdog);

        if (authModeRef.current === 'demo') return;

        const restoredUser = auth.currentUser;
        if (restoredUser) {
          await hydrateAuthenticatedUser(restoredUser);
          return;
        }

        clearCachedProfile(persistedUidOnBoot);
        if (authModeRef.current === 'loading') {
          setAuthMode((prev) => (prev === 'demo' ? 'demo' : null));
        }
      })
      .catch(() => {
        if (disposed) return;
        authStateReadyResolved = true;
      });

    const unsub = onAuthStateChanged(
      auth,
      async (fbUser) => {
        if (disposed) return;
        if (authModeRef.current === 'demo') return;

        if (!fbUser) {
          // Do NOT redirect to login during initial loading before authStateReady() finishes
          if (!authStateReadyResolved) {
            return;
          }
          window.clearTimeout(authWatchdog);
          hydratingUid = null;
          clearCachedProfile(activePresenceUidRef.current || persistedUidOnBoot);
          activePresenceUidRef.current = null;
          setSessionRestoreDelayed(false);
          setPendingFirebaseUser(null);
          setCurrentUser(null);
          setAuthMode(null);
          return;
        }

        authStateReadyResolved = true;
        window.clearTimeout(authWatchdog);
        await hydrateAuthenticatedUser(fbUser);
      },
      () => {
        if (disposed) return;
        window.clearTimeout(authWatchdog);
        if (authStateReadyResolved && !auth.currentUser) {
          setAuthMode((prev) => (prev === 'demo' ? 'demo' : null));
        }
      }
    );

    return () => {
      disposed = true;
      retrySessionRestoreRef.current = null;
      window.clearTimeout(authWatchdog);
      window.removeEventListener('online', handleOnlineRecovery);
      try {
        unsub();
      } catch {
        // ignore unsubscribe error
      }
    };
  }, []);

  // Continuously persist authenticated session metadata & sanitized profile in localStorage
  useEffect(() => {
    setSystemErrorLoggerUser(
      currentUser
        ? { id: currentUser.id, numericId: currentUser.numericId, name: currentUser.name }
        : null
    );
    if (authMode !== 'firebase' || !currentUser?.id) return;
    writePersistedSessionUid(currentUser.id);
    writeCachedProfile(currentUser.id, currentUser, pointsBalance);
  }, [authMode, currentUser, pointsBalance]);

  // Attach real-time Firestore listeners ONLY when authenticated with Firebase
  const firebaseUid = authMode === 'firebase' ? currentUser?.id || null : null;
  const isRealAdmin = Boolean(
    authMode === 'firebase' && isFirebaseAdminEmail(auth.currentUser?.email)
  );
  const canAccessAdmin = isRealAdmin;

  useEffect(() => {
    if (!canAccessAdmin && adminOpen) {
      setAdminOpen(false);
    }
  }, [canAccessAdmin, adminOpen]);
  const activeSupportThreadState =
    authMode === 'firebase' ? realSupportThreadState : demoSupportThreadState;
  const isSupportLocked = useMemo(() => {
    void supportLockTick;
    return isSupportThreadLocked(activeSupportThreadState, Date.now());
  }, [activeSupportThreadState, supportLockTick]);

  useEffect(() => {
    if (!isSupportLocked || !activeSupportThreadState?.lastUserMessageAtMs) return;
    const remainingMs =
      activeSupportThreadState.lastUserMessageAtMs + SUPPORT_REPLY_LOCK_MS - Date.now();
    if (remainingMs <= 0) {
      setSupportLockTick((n) => n + 1);
      return;
    }
    const timerId = window.setTimeout(() => {
      setSupportLockTick((n) => n + 1);
    }, Math.min(remainingMs + 50, 2147483647));
    return () => window.clearTimeout(timerId);
  }, [isSupportLocked, activeSupportThreadState?.lastUserMessageAtMs]);

  const showInAppBanner = useCallback(
    (payload: { chatId: string; user: UserProfile; preview: string }) => {
      if (notifBannerTimerRef.current) {
        clearTimeout(notifBannerTimerRef.current);
      }
      setInAppNotifBanner(payload);
      notifBannerTimerRef.current = setTimeout(() => {
        setInAppNotifBanner(null);
      }, 4500);
    },
    []
  );

  const seenGiftEventIdsRef = useRef<Set<string>>(new Set());
  const recentGiftSignatureTimesRef = useRef<Map<string, number>>(new Map());

  const resolveGiftForCelebration = useCallback(
    (giftId?: string, giftName?: string, giftCost?: number): VirtualGift => {
      const byId = giftId ? VIRTUAL_GIFTS.find((g) => g.id === giftId) : undefined;
      if (byId) return byId;
      const trimmedName = (giftName || giftId || '').trim();
      const byName = trimmedName
        ? VIRTUAL_GIFTS.find((g) => g.nameAr === trimmedName)
        : undefined;
      if (byName) return byName;
      return {
        id: giftId || 'gift-heart',
        nameAr: trimmedName || 'هدية',
        cost: typeof giftCost === 'number' && giftCost > 0 ? giftCost : 100,
        category: 'gift',
        accentColor: '#FF6B8B',
      };
    },
    []
  );

  const triggerGiftCelebration = useCallback(
    (payload: IncomingGiftCelebrationPayload & { skipChime?: boolean }) => {
      const resolvedGift = resolveGiftForCelebration(
        payload.giftId,
        payload.giftName,
        payload.giftCost
      );
      const now = Date.now();
      const eventId = payload.eventId;
      if (eventId && seenGiftEventIdsRef.current.has(eventId)) {
        return;
      }

      const signature = `${payload.senderId}_${payload.receiverId}_${resolvedGift.id}`;
      const lastTriggerAt = recentGiftSignatureTimesRef.current.get(signature) ?? 0;

      if (!payload.isLocalSend && now - lastTriggerAt < 8000) {
        if (eventId) seenGiftEventIdsRef.current.add(eventId);
        return;
      }

      if (eventId) {
        seenGiftEventIdsRef.current.add(eventId);
        if (seenGiftEventIdsRef.current.size > 400) {
          const oldest = seenGiftEventIdsRef.current.values().next().value;
          if (oldest) seenGiftEventIdsRef.current.delete(oldest);
        }
      }

      recentGiftSignatureTimesRef.current.set(signature, now);
      for (const [k, ts] of recentGiftSignatureTimesRef.current.entries()) {
        if (now - ts > 60000) {
          recentGiftSignatureTimesRef.current.delete(k);
        }
      }

      setActiveGiftCelebration({
        id: `gift-celebrate-${now}-${Math.random().toString(36).slice(2, 7)}`,
        gift: resolvedGift,
        senderName: payload.senderName || 'عضو',
        receiverName: payload.receiverName || currentUserRef.current?.name || '',
      });

      if (!payload.isLocalSend && !payload.skipChime && soundEnabledRef.current) {
        playMessageNotificationChime();
      }
    },
    [resolveGiftForCelebration]
  );

  useEffect(() => {
    if (prevFirebaseUidRef.current && prevFirebaseUidRef.current !== firebaseUid) {
      try {
        localStorage.removeItem('linda_seen_support_ms');
      } catch {
        // Ignore storage failure
      }
      setSeenChatTimestamps((prev) => ({ ...prev, 'c-support': 0 }));
    }
    prevFirebaseUidRef.current = firebaseUid;

    if (!firebaseUid) {
      setRealUsers([]);
      setRealGroups([]);
      setRealVoiceRooms([]);
      setRealChatSummaries([]);
      setRealLikedIds([]);
      setRealMyLikedPhotoScopedKeys([]);
      setRealOwnPhotoLikeCounts({});
      setOptimisticPhotoLikes({});
      setGiftTxs([]);
      setRealSupportAnnouncements([]);
      setRealSupportThreadState(null);
      setRealUsers([]);
      setExtraRealUsers([]);
      nearbyUsersCursorRef.current = null;
      nearbyUsersHasPaginatedRef.current = false;
      setHasMoreNearbyUsers(false);
      setLoadingMoreNearbyUsers(false);

      setRealGroups([]);
      setExtraRealGroups([]);
      nearbyGroupsCursorRef.current = null;
      nearbyGroupsHasPaginatedRef.current = false;
      setHasMoreNearbyGroups(false);
      setLoadingMoreNearbyGroups(false);

      setRealVoiceRooms([]);
      setExtraRealVoiceRooms([]);
      voiceRoomsCursorRef.current = null;
      voiceRoomsHasPaginatedRef.current = false;
      setHasMoreVoiceRooms(false);
      setLoadingMoreVoiceRooms(false);

      setActiveRealMessages([]);
      setOlderRealMessages([]);
      chatMessagesCursorRef.current = null;
      chatMessagesHasPaginatedRef.current = false;
      setHasMoreOlderMessages(false);
      setLoadingOlderMessages(false);

      setRealLastReadSupportAtMs(0);
      setRealSupportMessages([]);
      setSuperstarStage(emptySuperstarStage());
      setRealVisitorRecords([]);
      setRealFloatingBottles([]);
      setRealMySentBottles([]);
      setRealBottleChats([]);
      setRealBottleQuotaState({
        dayKey: getTodayBottleDayKey(),
        sentCount: 0,
        caughtCount: 0,
        genderPreference: 'any',
        seenBottleIds: [],
      });
      setIncomingCall(null);
      setActiveCall(null);
      setLastDailySpinAtMs(null);
      setFriendIds([]);
      prevChatTimestampsRef.current = {};
      seenGiftEventIdsRef.current.clear();
      recentGiftSignatureTimesRef.current.clear();
      return;
    }

    let initialChatLoad = true;
    let initialAnnLoad = true;
    let initialSupportMsgsLoad = true;
    let initialGiftLoad = true;
    let knownAnnIds = new Set<string>();
    let knownSupportMsgIds = new Set<string>();
    const knownGiftTxIds = new Set<string>();

    const unsubs = [
      subscribeToCurrentUser(firebaseUid, ({ user, pointsBalance: pts }) => {
        writeCachedProfile(firebaseUid, user, pts);
        setCurrentUser((prev) => ({
          ...user,
          receivedGifts: prev?.receivedGifts,
          myClips: prev?.myClips,
        }));
        setPointsBalance(pts);
        setLastDailySpinAtMs(user.lastDailySpinAtMs ?? null);
      }),
      subscribeToUserPrivate(firebaseUid, (priv) => {
        const nextOwned: FrameId[] = priv.ownedFrames.length > 0 ? priv.ownedFrames : ['none'];
        setOwnedFrames(nextOwned);
        setClaimedTaskIds(priv.claimedTaskIds);
        setBlockedIds(priv.blockedIds);
        setFriendIds(priv.friendIds);
        if (typeof priv.lastReadSupportAtMs === 'number' && priv.lastReadSupportAtMs > 0) {
          setRealLastReadSupportAtMs((prev) => Math.max(prev, priv.lastReadSupportAtMs!));
        }
      }),
      subscribeToDiscoverableUsers(firebaseUid, setRealUsers, (meta) => {
        if (!nearbyUsersHasPaginatedRef.current) {
          nearbyUsersCursorRef.current = meta.lastDoc;
          setHasMoreNearbyUsers(meta.hasMore);
        }
      }),
      subscribeToUserChats(firebaseUid, (items) => {
        // Auto-mark newly received 'sent' messages as 'delivered' while app is active
        items.forEach((c) => {
          if (c.lastSenderId && c.lastSenderId !== firebaseUid && c.lastMessageStatus === 'sent') {
            void markChatMessagesDeliveredFirestore(c.chatId, firebaseUid);
          }
        });

        if (initialChatLoad) {
          const initialMap: Record<string, number> = {};
          items.forEach((c) => {
            initialMap[c.chatId] = c.updatedAtMs;
          });
          prevChatTimestampsRef.current = initialMap;
          initialChatLoad = false;
          setRealChatSummaries(items);
          return;
        }

        const prevMap = prevChatTimestampsRef.current;
        const nextMap: Record<string, number> = {};
        items.forEach((c) => {
          nextMap[c.chatId] = c.updatedAtMs;
          const prevTs = prevMap[c.chatId] || 0;
          const isNewIncoming =
            Boolean(c.lastSenderId) &&
            c.lastSenderId !== firebaseUid &&
            !blockedIdsRef.current.includes(c.partnerUid) &&
            c.updatedAtMs > prevTs;

          if (isNewIncoming) {
            const partnerProfile =
              realUsersRef.current.find((u) => u.id === c.partnerUid) || {
                ...OFFICIAL_SUPPORT_USER,
                id: c.partnerUid,
                numericId: c.partnerUid.slice(0, 6),
                name: 'رسالة جديدة',
                isOfficialSupport: false,
                bio: '',
                online: true,
                isOnline: true,
              };
            const isCurrentlyInThisChat =
              activeTabRef.current === 'chat' && activeThreadIdRef.current === c.chatId;

            if (soundEnabledRef.current) {
              playMessageNotificationChime();
            }
            if (c.lastMessageType === 'gift') {
              const rawGiftName = (c.lastMessagePreview || '')
                .replace(/^🎁\s*أرسل\s*/, '')
                .replace(/^🎁\s*/, '')
                .trim();
              triggerGiftCelebration({
                eventId: `chat-gift:${c.chatId}:${c.updatedAtMs}`,
                giftId: rawGiftName,
                giftName: rawGiftName,
                senderId: c.partnerUid,
                senderName: partnerProfile.name,
                receiverId: firebaseUid,
                receiverName: currentUserRef.current?.name || '',
                skipChime: true,
              });
            } else if (!isCurrentlyInThisChat || document.hidden) {
              if (!isCurrentlyInThisChat) {
                showInAppBanner({
                  chatId: c.chatId,
                  user: partnerProfile,
                  preview: c.lastMessagePreview || 'رسالة جديدة',
                });
              }
            }
            if (document.hidden) {
              showBrowserNotification({
                title: partnerProfile.name,
                body: c.lastMessagePreview || 'أرسل لك رسالة جديدة',
                icon: partnerProfile.avatar,
                tag: `chat-${c.chatId}`,
                onClick: () => {
                  const targetTs = Math.max(Date.now() + 1000, c.updatedAtMs + 1000);
                  setSeenChatTimestamps((prev) => ({ ...prev, [c.chatId]: targetTs }));
                  setActiveThreadId(c.chatId);
                  setActiveTab('chat');
                },
              });
            }
          }
        });
        prevChatTimestampsRef.current = nextMap;
        setRealChatSummaries(items);
      }),
      subscribeToPublicGroups(firebaseUid, setRealGroups, (meta) => {
        if (!nearbyGroupsHasPaginatedRef.current) {
          nearbyGroupsCursorRef.current = meta.lastPublicDoc;
          setHasMoreNearbyGroups(meta.hasMorePublic);
        }
      }),
      subscribeToVoiceRooms(setRealVoiceRooms, (meta) => {
        if (!voiceRoomsHasPaginatedRef.current) {
          voiceRoomsCursorRef.current = meta.lastDoc;
          setHasMoreVoiceRooms(meta.hasMore);
        }
      }),
      subscribeToMyLikesCombined(firebaseUid, ({ likedIds, likedPhotoScopedKeys }) => {
        setRealLikedIds(likedIds);
        setRealMyLikedPhotoScopedKeys(likedPhotoScopedKeys);
      }),
      subscribeToOwnPhotoLikeCounts(firebaseUid, setRealOwnPhotoLikeCounts),
      subscribeToGiftTransactions((items) => {
        setGiftTxs(items);
        if (initialGiftLoad) {
          items.forEach((tx) => knownGiftTxIds.add(tx.id));
          initialGiftLoad = false;
          return;
        }
        const nowMs = Date.now();
        items.forEach((tx) => {
          if (knownGiftTxIds.has(tx.id)) return;
          knownGiftTxIds.add(tx.id);
          if (
            tx.receiverId === firebaseUid &&
            tx.senderId !== firebaseUid &&
            !blockedIdsRef.current.includes(tx.senderId) &&
            (tx.createdAtMs === undefined || nowMs - tx.createdAtMs < 180000)
          ) {
            triggerGiftCelebration({
              eventId: `gift-tx:${tx.id}`,
              giftId: tx.giftId,
              giftName: tx.giftName,
              giftCost: tx.cost,
              senderId: tx.senderId,
              senderName: tx.senderName,
              receiverId: tx.receiverId,
              receiverName: tx.receiverName || currentUserRef.current?.name || '',
            });
          }
        });
      }),
      subscribeToSupportAnnouncements((anns) => {
        if (initialAnnLoad) {
          knownAnnIds = new Set(anns.map((a) => a.id));
          initialAnnLoad = false;
          setRealSupportAnnouncements(anns);
          return;
        }
        const newest = anns[anns.length - 1];
        if (newest && !knownAnnIds.has(newest.id)) {
          knownAnnIds.add(newest.id);
          if (soundEnabledRef.current) {
            playMessageNotificationChime();
          }
          if (!(activeTabRef.current === 'chat' && activeThreadIdRef.current === 'c-support')) {
            showInAppBanner({
              chatId: 'c-support',
              user: OFFICIAL_SUPPORT_USER,
              preview: newest.title || newest.message,
            });
          }
        }
        setRealSupportAnnouncements(anns);
      }),
      subscribeToMySupportThread(firebaseUid, setRealSupportThreadState),
      subscribeToMySupportMessages(firebaseUid, (msgs) => {
        if (initialSupportMsgsLoad) {
          knownSupportMsgIds = new Set(msgs.map((m) => m.id));
          initialSupportMsgsLoad = false;
          setRealSupportMessages(msgs);
          return;
        }
        const newestAdminMsg = [...msgs]
          .reverse()
          .find((m) => m.senderRole === 'admin' && !knownSupportMsgIds.has(m.id));
        msgs.forEach((m) => knownSupportMsgIds.add(m.id));
        if (newestAdminMsg) {
          if (soundEnabledRef.current) {
            playMessageNotificationChime();
          }
          if (!(activeTabRef.current === 'chat' && activeThreadIdRef.current === 'c-support')) {
            showInAppBanner({
              chatId: 'c-support',
              user: OFFICIAL_SUPPORT_USER,
              preview: newestAdminMsg.text || 'رد جديد من فريق الدعم',
            });
          }
        }
        setRealSupportMessages(msgs);
      }),
      subscribeToSuperstarSeats(setSuperstarStage),
      subscribeToFloatingBottles(setRealFloatingBottles),
      subscribeToMySentBottles(firebaseUid, setRealMySentBottles),
      subscribeToBottleChats(firebaseUid, setRealBottleChats),
      subscribeToBottleUserState(firebaseUid, setRealBottleQuotaState),
      subscribeToIncomingCalls(firebaseUid, (call) => {
        if (call && activeCallRef.current?.callId === call.id) return;
        setIncomingCall(call);
        if (
          call &&
          call.status === 'ringing' &&
          call.id !== lastNotifiedCallIdRef.current
        ) {
          lastNotifiedCallIdRef.current = call.id;
          if (document.hidden) {
            showBrowserNotification({
              title: 'مكالمة واردة في بزنس',
              body: `${call.callerName} يتصل بك (${call.type === 'video' ? 'فيديو' : 'صوت'})`,
              icon: call.callerAvatar,
              tag: `call-${call.id}`,
            });
          }
        }
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid, showInAppBanner]);

  // Listen to active call status transitions (ringing -> accepted / rejected / ended)
  useEffect(() => {
    const callId = activeCall?.callId;
    if (!callId || authMode !== 'firebase') return;

    const unsub = subscribeToCallDocument(callId, (updated) => {
      if (!updated) {
        setActiveCall(null);
        return;
      }
      if (updated.status === 'rejected') {
        setActiveCall(null);
        showToast('تم رفض المكالمة');
        return;
      }
      if (updated.status === 'ended' || updated.status === 'missed') {
        setActiveCall(null);
        showToast('انتهت المكالمة');
        return;
      }
      setActiveCall((prev) =>
        prev && prev.callId === callId ? { ...prev, status: updated.status } : prev
      );
    });

    return () => unsub();
  }, [activeCall?.callId, authMode]);

  // Real-time Online / Offline Presence Lifecycle tied strictly to genuine session activity
  useEffect(() => {
    if (!firebaseUid) {
      activePresenceUidRef.current = null;
      return;
    }

    activePresenceUidRef.current = firebaseUid;
    let lastInteractionAtMs = Date.now();
    let isSessionMarkedActive = true;
    let lastInteractionTouchAttemptMs = 0;

    void setUserPresenceInFirestore(firebaseUid, true, { updateActivity: true });
    void touchUserActivityInFirestore(firebaseUid, true);

    const recordUserInteraction = () => {
      const now = Date.now();
      lastInteractionAtMs = now;
      if (document.visibilityState !== 'visible') return;
      if (!isSessionMarkedActive) {
        isSessionMarkedActive = true;
        lastInteractionTouchAttemptMs = now;
        void setUserPresenceInFirestore(firebaseUid, true, { updateActivity: true });
        return;
      }
      if (now - lastInteractionTouchAttemptMs >= 180000) {
        lastInteractionTouchAttemptMs = now;
        void touchUserActivityInFirestore(firebaseUid);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const recentlyInteracted = Date.now() - lastInteractionAtMs <= 30000;
        isSessionMarkedActive = false;
        void setUserPresenceInFirestore(firebaseUid, false, {
          updateActivity: recentlyInteracted,
        });
      } else if (document.visibilityState === 'visible') {
        lastInteractionAtMs = Date.now();
        isSessionMarkedActive = true;
        void auth.currentUser?.getIdToken(false).catch(() => {});
        void setUserPresenceInFirestore(firebaseUid, true, { updateActivity: true });
        void touchUserActivityInFirestore(firebaseUid, true);
      }
    };

    const handleFocus = () => {
      lastInteractionAtMs = Date.now();
      isSessionMarkedActive = true;
      void auth.currentUser?.getIdToken(false).catch(() => {});
      void setUserPresenceInFirestore(firebaseUid, true, { updateActivity: true });
      void touchUserActivityInFirestore(firebaseUid, true);
    };

    const handleOnline = () => {
      lastInteractionAtMs = Date.now();
      isSessionMarkedActive = true;
      void auth.currentUser?.getIdToken(false).catch(() => {});
      void setUserPresenceInFirestore(firebaseUid, true, { updateActivity: true });
      void touchUserActivityInFirestore(firebaseUid, true);
    };

    const handlePageLeave = () => {
      const recentlyInteracted = Date.now() - lastInteractionAtMs <= 30000;
      isSessionMarkedActive = false;
      void setUserPresenceInFirestore(firebaseUid, false, {
        updateActivity: recentlyInteracted,
      });
    };

    const heartbeatId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const now = Date.now();
      const hasOngoingCall = Boolean(activeCallRef.current);
      const isActiveWithinWindow =
        hasOngoingCall || now - lastInteractionAtMs <= ONLINE_ACTIVE_WINDOW_MS;

      if (isActiveWithinWindow) {
        isSessionMarkedActive = true;
        void touchUserActivityInFirestore(firebaseUid);
      } else if (isSessionMarkedActive) {
        // User left tab open without interacting past the 4-minute window -> mark inactive without pushing lastActive forward
        isSessionMarkedActive = false;
        void setUserPresenceInFirestore(firebaseUid, false, { updateActivity: false });
      }
    }, 180000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('beforeunload', handlePageLeave);
    window.addEventListener('pagehide', handlePageLeave);
    window.addEventListener('pointerdown', recordUserInteraction, { passive: true });
    window.addEventListener('keydown', recordUserInteraction, { passive: true });
    window.addEventListener('touchstart', recordUserInteraction, { passive: true });
    window.addEventListener('scroll', recordUserInteraction, { passive: true });

    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('beforeunload', handlePageLeave);
      window.removeEventListener('pagehide', handlePageLeave);
      window.removeEventListener('pointerdown', recordUserInteraction);
      window.removeEventListener('keydown', recordUserInteraction);
      window.removeEventListener('touchstart', recordUserInteraction);
      window.removeEventListener('scroll', recordUserInteraction);
    };
  }, [firebaseUid]);

  // Attach admin-only Firestore listeners ONLY when signed in as gidirgalil000@gmail.com
  useEffect(() => {
    if (!firebaseUid || !isRealAdmin) {
      setAdminRealUsers([]);
      setRealReports([]);
      setRealSystemErrors([]);
      return;
    }

    const unsubs = [
      subscribeToAllUsersForAdmin(setAdminRealUsers),
      subscribeToReportsForAdmin(setRealReports),
      subscribeToSystemErrorsForAdmin(setRealSystemErrors),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid, isRealAdmin]);

  // Fetch accurate total registered users count via Firestore getCountFromServer for Admin dashboard
  useEffect(() => {
    if (!firebaseUid || !isRealAdmin) {
      setAdminTotalUsersCount(null);
      return;
    }
    let cancelled = false;
    void fetchTotalUsersCountForAdmin()
      .then((count) => {
        if (!cancelled && typeof count === 'number') {
          setAdminTotalUsersCount(count);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [firebaseUid, isRealAdmin, adminOpen]);

  // Subscribe to profile visitors ONLY for paid VIP / SVIP / ultimate VIP subscribers
  const currentUserVipTier = currentUser?.vipTier ?? 'none';
  useEffect(() => {
    if (!firebaseUid || currentUserVipTier === 'none') {
      setRealVisitorRecords([]);
      return;
    }
    const unsub = subscribeToProfileVisitors(firebaseUid, setRealVisitorRecords);
    return () => unsub();
  }, [firebaseUid, currentUserVipTier]);

  // Subscribe to messages of the currently open real Firestore chat thread
  const isActiveRealChat = Boolean(
    firebaseUid &&
      activeThreadId &&
      realChatSummaries.some((c) => c.chatId === activeThreadId)
  );

  useEffect(() => {
    setOlderRealMessages([]);
    chatMessagesCursorRef.current = null;
    chatMessagesHasPaginatedRef.current = false;
    setHasMoreOlderMessages(false);
    setLoadingOlderMessages(false);

    if (!isActiveRealChat || !activeThreadId) {
      setActiveRealMessages([]);
      return;
    }
    const unsub = subscribeToChatMessages(activeThreadId, setActiveRealMessages, (meta) => {
      if (!chatMessagesHasPaginatedRef.current) {
        chatMessagesCursorRef.current = meta.earliestDoc;
        setHasMoreOlderMessages(meta.hasMoreOlder);
      }
    });
    return () => unsub();
  }, [isActiveRealChat, activeThreadId]);

  // Automatically mark incoming messages as 'read' when the chat thread is visible & open
  useEffect(() => {
    if (!isActiveRealChat || !activeThreadId || !firebaseUid) return;
    const syncRead = () => {
      if (document.visibilityState !== 'visible') return;
      const summary = realChatSummariesRef.current.find((c) => c.chatId === activeThreadId);
      const summaryTs = summary?.updatedAtMs || 0;
      const targetTs = Math.max(Date.now() + 1000, summaryTs + 1000);
      setSeenChatTimestamps((prev) => {
        if ((prev[activeThreadId] || 0) >= targetTs) return prev;
        return { ...prev, [activeThreadId]: targetTs };
      });
      const hasUnreadSummary =
        Boolean(summary) &&
        summary!.lastSenderId !== firebaseUid &&
        summary!.lastMessageStatus !== 'read';
      const hasUnreadMsg = activeRealMessages.some(
        (m) => m.senderId !== firebaseUid && m.status !== 'read'
      );
      if (hasUnreadSummary || hasUnreadMsg) {
        void markChatMessagesReadFirestore(activeThreadId, firebaseUid);
      }
    };
    syncRead();
    document.addEventListener('visibilitychange', syncRead);
    return () => document.removeEventListener('visibilitychange', syncRead);
  }, [isActiveRealChat, activeThreadId, firebaseUid, activeRealMessages, realChatSummaries]);

  // Clear UI-only draft chat once persisted or once user navigates away without sending
  useEffect(() => {
    if (!pendingChatDraft) return;
    const existsInFirestore =
      authMode === 'firebase' &&
      realChatSummaries.some((c) => c.chatId === pendingChatDraft.threadId);
    const existsLocally = localThreads.some((tItem) => tItem.id === pendingChatDraft.threadId);
    if (
      existsInFirestore ||
      existsLocally ||
      activeTab !== 'chat' ||
      activeThreadId !== pendingChatDraft.threadId
    ) {
      setPendingChatDraft(null);
    }
  }, [pendingChatDraft, authMode, realChatSummaries, localThreads, activeTab, activeThreadId]);

  // Keep ForYou deck synced strictly with real Firestore users (including live online status)
  useEffect(() => {
    const activeReal = realUsers.filter((u) => !u.isBanned);
    const activeMap = new Map(activeReal.map((u) => [u.id, u]));
    const historyIds = new Set(deckHistoryRef.current.map((u) => u.id));
    setForYouDeck((prev) => {
      const updatedExisting = prev
        .map((u) => activeMap.get(u.id))
        .filter((u): u is UserProfile => Boolean(u));
      const existingIds = new Set(updatedExisting.map((u) => u.id));
      const freshReal = activeReal.filter(
        (u) => !existingIds.has(u.id) && !historyIds.has(u.id)
      );
      return [...freshReal, ...updatedExisting];
    });
  }, [realUsers]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Probe browser geolocation permission state safely without blocking startup
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let permStatus: PermissionStatus | null = null;
    const syncState = (state: PermissionState['location']) => {
      if (!active) return;
      setPermissions((prev) => (prev.location === state ? prev : { ...prev, location: state }));
    };

    try {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (!active) return;
          permStatus = status;
          if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
            syncState(status.state);
          }
          status.onchange = () => {
            if (
              status.state === 'granted' ||
              status.state === 'denied' ||
              status.state === 'prompt'
            ) {
              syncState(status.state);
            }
          };
        })
        .catch(() => {});
    } catch {
      // Ignore unsupported navigator.permissions.query('geolocation')
    }

    return () => {
      active = false;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  const syncCurrentUserLocation = useCallback(
    (options?: { interactive?: boolean; clearCustomLocation?: boolean }) => {
      const interactive = Boolean(options?.interactive);
      const clearCustomLocation = Boolean(options?.clearCustomLocation);

      // Never overwrite a user's chosen map location with background auto-GPS sync
      if (!interactive && !clearCustomLocation && currentUserRef.current?.isCustomLocation) {
        return;
      }

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (interactive) {
          showToast('تحديد الموقع غير مدعوم في هذا المتصفح، يتم استخدام آخر مدينة مسجلة');
        }
        return;
      }
      if (locationSyncInFlightRef.current) return;
      if (!interactive && !clearCustomLocation && Date.now() - lastLocationSyncMsRef.current < 60000) {
        return;
      }

      locationSyncInFlightRef.current = true;
      setIsSyncingLocation(true);

      try {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            locationSyncInFlightRef.current = false;
            setIsSyncingLocation(false);
            lastLocationSyncMsRef.current = Date.now();

            // Prevent an in-flight background GPS callback from overwriting a custom map location
            if (!clearCustomLocation && currentUserRef.current?.isCustomLocation) {
              return;
            }

            const safeLat = roundCoordinate(position.coords.latitude);
            const safeLng = roundCoordinate(position.coords.longitude);
            const updatedAtMs = Date.now();

            setPermissions((prev) =>
              prev.location === 'granted' ? prev : { ...prev, location: 'granted' }
            );
            setCurrentUser((prev) => {
              if (!prev) return prev;
              if (!clearCustomLocation && prev.isCustomLocation) return prev;
              const nextUser: UserProfile = {
                ...prev,
                latitude: safeLat,
                longitude: safeLng,
                locationUpdatedAtMs: updatedAtMs,
                ...(clearCustomLocation ? { isCustomLocation: false } : {}),
              };
              if (authModeRef.current === 'firebase' && prev.id) {
                const cachedPts =
                  readCachedProfile(prev.id)?.pointsBalance ?? nextUser.pointsBalance ?? 0;
                writeCachedProfile(prev.id, nextUser, cachedPts);
              }
              return nextUser;
            });

            const activeUser = currentUserRef.current;
            if (authModeRef.current === 'firebase' && activeUser?.id) {
              void updateUserLocationInFirestore(activeUser.id, safeLat, safeLng, {
                clearCustomLocation,
              });
            }

            if (interactive) {
              showToast(
                clearCustomLocation
                  ? 'تمت العودة إلى موقعك الحقيقي (GPS) وتحديث المسافات'
                  : 'تم تفعيل الموقع وتحديث المسافات بدقة'
              );
            }
          },
          (geoErr) => {
            locationSyncInFlightRef.current = false;
            setIsSyncingLocation(false);

            if (geoErr?.code === 1) {
              setPermissions((prev) => ({ ...prev, location: 'denied' }));
              if (interactive) {
                showToast('لم يتم السماح بالموقع، سيتم استخدام آخر مدينة مسجلة');
              }
            } else if (interactive) {
              showToast('تعذّر تحديد موقعك حالياً، يتم استخدام آخر موقع مسجل');
            }
          },
          {
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 60000,
          }
        );
      } catch {
        locationSyncInFlightRef.current = false;
        setIsSyncingLocation(false);
        if (interactive) {
          showToast('تعذّر الوصول للموقع حالياً، يتم استخدام آخر موقع مسجل');
        }
      }
    },
    [showToast]
  );

  // Automatically refresh current user's coordinates when opening the Nearby tab if granted
  useEffect(() => {
    if (!currentUser?.id) return;
    if (
      activeTab === 'nearby' &&
      permissions.location === 'granted' &&
      !currentUser.isCustomLocation
    ) {
      syncCurrentUserLocation({ interactive: false });
    }
  }, [activeTab, currentUser?.id, currentUser?.isCustomLocation, permissions.location, syncCurrentUserLocation]);

  const handleRefreshNearby = useCallback(async () => {
    const activeUser = currentUserRef.current;
    const nowMs = Date.now();

    if (authModeRef.current === 'firebase' && activeUser?.id) {
      void setUserPresenceInFirestore(activeUser.id, true).catch(() => {});

      if (!activeUser.isCustomLocation && permissions.location === 'granted') {
        lastLocationSyncMsRef.current = 0;
        syncCurrentUserLocation({ interactive: false });
      }

      const [freshUsersPage, freshGroupsPage] = await Promise.all([
        fetchDiscoverableUsersPage(activeUser.id, null).catch(() => null),
        fetchPublicGroupsPageWithCursor(activeUser.id).catch(() => null),
      ]);

      if (freshUsersPage) {
        nearbyUsersHasPaginatedRef.current = false;
        nearbyUsersCursorRef.current = freshUsersPage.lastDoc;
        setHasMoreNearbyUsers(freshUsersPage.hasMore);
        setExtraRealUsers([]);
        setRealUsers(freshUsersPage.users);
      }
      if (freshGroupsPage) {
        nearbyGroupsHasPaginatedRef.current = false;
        nearbyGroupsCursorRef.current = freshGroupsPage.lastPublicDoc;
        setHasMoreNearbyGroups(freshGroupsPage.hasMorePublic);
        setExtraRealGroups([]);
        setRealGroups(freshGroupsPage.groups);
      }
    }

    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            online: true,
            isOnline: true,
            lastSeenMs: nowMs,
            lastActiveMs: nowMs,
          }
        : prev
    );
    setNearbyRefreshTick((n) => n + 1);
  }, [permissions.location, syncCurrentUserLocation]);

  const handleConfirmCustomMapLocation = useCallback(
    async (coords: {
      latitude: number;
      longitude: number;
      city?: string;
      countryCode?: string;
      countryNameAr?: string;
      countryFlag?: string;
    }): Promise<CustomLocationUpdateResult> => {
      const activeUser = currentUserRef.current;
      if (!activeUser?.id || !isValidCoordinates(coords.latitude, coords.longitude)) {
        return {
          updated: false,
          reason: 'invalid',
          lastCustomLocationAtMs: activeUser?.lastCustomLocationAtMs ?? null,
          nextEligibleAtMs: null,
        };
      }

      const safeLat = roundCoordinate(coords.latitude);
      const safeLng = roundCoordinate(coords.longitude);
      const cleanCity = coords.city?.trim() || undefined;
      const cleanCountryCode = coords.countryCode?.trim().toUpperCase() || undefined;
      const cleanCountryNameAr = coords.countryNameAr?.trim() || undefined;
      const cleanCountryFlag = coords.countryFlag?.trim() || undefined;
      const isPaidVip =
        activeUser.vipTier === 'vip' ||
        activeUser.vipTier === 'svip' ||
        activeUser.vipTier === 'ultimate';

      const nowMs = Date.now();
      const lastChangeMs = activeUser.lastCustomLocationAtMs ?? null;
      if (!isPaidVip && lastChangeMs && nowMs - lastChangeMs < CUSTOM_LOCATION_COOLDOWN_MS) {
        const remaining = lastChangeMs + CUSTOM_LOCATION_COOLDOWN_MS - nowMs;
        showToast(
          `يمكنك تغيير الموقع مجاناً مرة كل 24 ساعة. المتبقي: ${formatCooldownRemainingArabic(remaining)}`
        );
        return {
          updated: false,
          reason: 'cooldown',
          lastCustomLocationAtMs: lastChangeMs,
          nextEligibleAtMs: lastChangeMs + CUSTOM_LOCATION_COOLDOWN_MS,
        };
      }

      if (authModeRef.current === 'firebase') {
        const res = await setCustomMapLocationInFirestore(
          activeUser.id,
          safeLat,
          safeLng,
          activeUser.vipTier,
          cleanCity,
          {
            countryCode: cleanCountryCode,
            countryNameAr: cleanCountryNameAr,
            countryFlag: cleanCountryFlag,
          }
        );
        if (!res.updated) {
          if (res.lastCustomLocationAtMs) {
            setCurrentUser((prev) =>
              prev ? { ...prev, lastCustomLocationAtMs: res.lastCustomLocationAtMs } : prev
            );
          }
          if (res.reason === 'cooldown' && res.nextEligibleAtMs) {
            showToast(
              `تم استهلاك المحاولة المجانية اليوم. المتبقي: ${formatCooldownRemainingArabic(
                res.nextEligibleAtMs - Date.now()
              )}`
            );
          }
          return res;
        }

        const updatedAtMs = Date.now();
        const appliedCity = res.city || cleanCity || activeUser.city;
        const appliedCountryName =
          res.countryNameAr || cleanCountryNameAr || activeUser.countryNameAr;
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const nextUser: UserProfile = {
            ...prev,
            latitude: res.latitude ?? safeLat,
            longitude: res.longitude ?? safeLng,
            city: res.city || cleanCity || prev.city,
            countryCode: res.countryCode || cleanCountryCode || prev.countryCode,
            countryNameAr: res.countryNameAr || cleanCountryNameAr || prev.countryNameAr,
            countryFlag: res.countryFlag || cleanCountryFlag || prev.countryFlag,
            isCustomLocation: true,
            lastCustomLocationAtMs: res.lastCustomLocationAtMs ?? updatedAtMs,
            locationUpdatedAtMs: updatedAtMs,
          };
          const cachedPts =
            readCachedProfile(activeUser.id)?.pointsBalance ?? nextUser.pointsBalance ?? 0;
          writeCachedProfile(activeUser.id, nextUser, cachedPts);
          return nextUser;
        });
        const labelParts = [
          appliedCity,
          appliedCountryName && appliedCountryName !== appliedCity ? appliedCountryName : '',
        ].filter(Boolean);
        showToast(
          labelParts.length > 0
            ? `تم تغيير موقعك إلى ${labelParts.join('، ')} وتحديث القريبين والملف الشخصي`
            : 'تم تغيير موقعك على الخريطة وتحديث القريبين والملف الشخصي'
        );
        return res;
      }

      // Demo mode
      const appliedCity = cleanCity || activeUser.city;
      const appliedCountryName = cleanCountryNameAr || activeUser.countryNameAr;
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const nextUser: UserProfile = {
          ...prev,
          latitude: safeLat,
          longitude: safeLng,
          city: cleanCity || prev.city,
          countryCode: cleanCountryCode || prev.countryCode,
          countryNameAr: cleanCountryNameAr || prev.countryNameAr,
          countryFlag: cleanCountryFlag || prev.countryFlag,
          isCustomLocation: true,
          lastCustomLocationAtMs: nowMs,
          locationUpdatedAtMs: nowMs,
        };
        const cachedPts =
          readCachedProfile(activeUser.id)?.pointsBalance ?? nextUser.pointsBalance ?? 0;
        writeCachedProfile(activeUser.id, nextUser, cachedPts);
        return nextUser;
      });
      const labelParts = [
        appliedCity,
        appliedCountryName && appliedCountryName !== appliedCity ? appliedCountryName : '',
      ].filter(Boolean);
      showToast(
        labelParts.length > 0
          ? `تم تغيير موقعك إلى ${labelParts.join('، ')} وتحديث القريبين والملف الشخصي`
          : 'تم تغيير موقعك على الخريطة وتحديث القريبين والملف الشخصي'
      );
      return {
        updated: true,
        latitude: safeLat,
        longitude: safeLng,
        city: cleanCity,
        countryCode: cleanCountryCode,
        countryNameAr: cleanCountryNameAr,
        countryFlag: cleanCountryFlag,
        lastCustomLocationAtMs: nowMs,
        nextEligibleAtMs: isPaidVip ? null : nowMs + CUSTOM_LOCATION_COOLDOWN_MS,
      };
    },
    [showToast]
  );

  const handleResetToRealGpsLocation = useCallback(async (): Promise<void> => {
    const activeUser = currentUserRef.current;
    if (!activeUser?.id) return;

    const persistRealLocation = async (
      safeLat: number,
      safeLng: number,
      message: string,
      resolvedDetails?: {
        city?: string;
        countryCode?: string;
        countryNameAr?: string;
        countryFlag?: string;
      }
    ) => {
      if (authModeRef.current === 'firebase') {
        await updateUserLocationInFirestore(activeUser.id, safeLat, safeLng, {
          clearCustomLocation: true,
          city: resolvedDetails?.city,
          countryCode: resolvedDetails?.countryCode,
          countryNameAr: resolvedDetails?.countryNameAr,
          countryFlag: resolvedDetails?.countryFlag,
          throwOnError: true,
        });
      }
      const updatedAtMs = Date.now();
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const nextUser: UserProfile = {
          ...prev,
          latitude: safeLat,
          longitude: safeLng,
          city: resolvedDetails?.city || prev.city,
          countryCode: resolvedDetails?.countryCode || prev.countryCode,
          countryNameAr: resolvedDetails?.countryNameAr || prev.countryNameAr,
          countryFlag: resolvedDetails?.countryFlag || prev.countryFlag,
          isCustomLocation: false,
          locationUpdatedAtMs: updatedAtMs,
        };
        const cachedPts =
          readCachedProfile(activeUser.id)?.pointsBalance ?? nextUser.pointsBalance ?? 0;
        writeCachedProfile(activeUser.id, nextUser, cachedPts);
        return nextUser;
      });
      showToast(message);
    };

    const applyFallbackRealLocation = async (message: string) => {
      const cityFallback = getFallbackCityCoordinates(activeUser.city, activeUser.countryCode);
      const targetLat = cityFallback?.latitude ?? activeUser.latitude ?? 24.7136;
      const targetLng = cityFallback?.longitude ?? activeUser.longitude ?? 46.6753;
      const safeLat = roundCoordinate(targetLat);
      const safeLng = roundCoordinate(targetLng);
      await persistRealLocation(safeLat, safeLng, message);
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      try {
        await applyFallbackRealLocation('تمت العودة لموقع مدينتك المسجل (GPS غير مدعوم في المتصفح)');
      } catch (err) {
        const errObj =
          err instanceof Error ? err : new Error('تعذّر حفظ الموقع الحقيقي في قاعدة البيانات.');
        showToast(errObj.message);
        throw errObj;
      }
      return;
    }

    setIsSyncingLocation(true);
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finishOk = () => {
        if (settled) return;
        settled = true;
        setIsSyncingLocation(false);
        resolve();
      };
      const finishErr = (err: unknown) => {
        if (settled) return;
        settled = true;
        setIsSyncingLocation(false);
        const errObj =
          err instanceof Error ? err : new Error('تعذّر حفظ الموقع الحقيقي في قاعدة البيانات.');
        showToast(errObj.message);
        reject(errObj);
      };

      try {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            lastLocationSyncMsRef.current = Date.now();
            const safeLat = roundCoordinate(position.coords.latitude);
            const safeLng = roundCoordinate(position.coords.longitude);

            setPermissions((prev) =>
              prev.location === 'granted' ? prev : { ...prev, location: 'granted' }
            );

            void reverseGeocodeCoordinates(safeLat, safeLng, { timeoutMs: 3000 })
              .catch(() => null)
              .then((resolved) =>
                persistRealLocation(
                  safeLat,
                  safeLng,
                  'تمت العودة إلى موقعك الحقيقي (GPS) وتحديث القريبين والملف الشخصي',
                  resolved
                    ? {
                        city: resolved.city,
                        countryCode: resolved.countryCode,
                        countryNameAr: resolved.countryNameAr,
                        countryFlag: resolved.countryFlag,
                      }
                    : undefined
                )
              )
              .then(finishOk, finishErr);
          },
          (geoErr) => {
            if (geoErr?.code === 1) {
              setPermissions((prev) => ({ ...prev, location: 'denied' }));
            }
            void applyFallbackRealLocation(
              geoErr?.code === 1
                ? 'إذن GPS مغلق — تمت العودة إلى موقع مدينتك المسجل'
                : 'تعذّر قراءة GPS الآن — تمت العودة إلى موقع مدينتك المسجل'
            ).then(finishOk, finishErr);
          },
          {
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 60000,
          }
        );
      } catch {
        void applyFallbackRealLocation('تعذّر قراءة GPS الآن — تمت العودة إلى موقع مدينتك المسجل').then(
          finishOk,
          finishErr
        );
      }
    });
  }, [showToast]);

  const triggerExitPromptToast = useCallback(() => {
    setExitPromptToast(true);
    if (exitPromptTimerRef.current !== null) {
      window.clearTimeout(exitPromptTimerRef.current);
    }
    exitPromptTimerRef.current = window.setTimeout(() => {
      setExitPromptToast(false);
      exitPromptTimerRef.current = null;
    }, 2000);
  }, []);

  const handleReturnToNearby = useCallback(() => {
    setActiveTab('nearby');
    setNavAnimState((prev) => ({ tab: 'nearby', seq: prev.seq + 1 }));
  }, []);

  const activeGiftTxs = authMode === 'firebase' ? giftTxs : demoGiftTxs;

  const handleLoadMoreNearbyUsers = useCallback(async () => {
    const activeUid = currentUserRef.current?.id;
    if (
      authModeRef.current !== 'firebase' ||
      !activeUid ||
      !hasMoreNearbyUsers ||
      loadingMoreNearbyUsers ||
      !nearbyUsersCursorRef.current
    ) {
      return;
    }
    setLoadingMoreNearbyUsers(true);
    try {
      const page = await fetchDiscoverableUsersPage(activeUid, nearbyUsersCursorRef.current);
      nearbyUsersHasPaginatedRef.current = true;
      nearbyUsersCursorRef.current = page.lastDoc;
      setHasMoreNearbyUsers(page.hasMore);
      if (page.users.length > 0) {
        setExtraRealUsers((prev) => {
          const map = new Map(prev.map((u) => [u.id, u]));
          page.users.forEach((u) => map.set(u.id, u));
          return Array.from(map.values());
        });
      }
    } catch {
      // Ignore transient pagination error; next scroll trigger retries cleanly
    } finally {
      setLoadingMoreNearbyUsers(false);
    }
  }, [hasMoreNearbyUsers, loadingMoreNearbyUsers]);

  const handleLoadMoreGroups = useCallback(async () => {
    const activeUid = currentUserRef.current?.id;
    if (
      authModeRef.current !== 'firebase' ||
      !activeUid ||
      !hasMoreNearbyGroups ||
      loadingMoreNearbyGroups ||
      !nearbyGroupsCursorRef.current
    ) {
      return;
    }
    setLoadingMoreNearbyGroups(true);
    try {
      const page = await fetchMorePublicGroupsPage(activeUid, nearbyGroupsCursorRef.current);
      nearbyGroupsHasPaginatedRef.current = true;
      nearbyGroupsCursorRef.current = page.lastDoc;
      setHasMoreNearbyGroups(page.hasMore);
      if (page.groups.length > 0) {
        setExtraRealGroups((prev) => {
          const map = new Map(prev.map((g) => [g.id, g]));
          page.groups.forEach((g) => map.set(g.id, g));
          return Array.from(map.values());
        });
      }
    } catch {
      // Ignore transient pagination error
    } finally {
      setLoadingMoreNearbyGroups(false);
    }
  }, [hasMoreNearbyGroups, loadingMoreNearbyGroups]);

  const handleLoadMoreVoiceRooms = useCallback(async () => {
    if (
      authModeRef.current !== 'firebase' ||
      !hasMoreVoiceRooms ||
      loadingMoreVoiceRooms ||
      !voiceRoomsCursorRef.current
    ) {
      return;
    }
    setLoadingMoreVoiceRooms(true);
    try {
      const page = await fetchMoreVoiceRoomsPage(voiceRoomsCursorRef.current);
      voiceRoomsHasPaginatedRef.current = true;
      voiceRoomsCursorRef.current = page.lastDoc;
      setHasMoreVoiceRooms(page.hasMore);
      if (page.rooms.length > 0) {
        setExtraRealVoiceRooms((prev) => {
          const map = new Map(prev.map((r) => [r.id, r]));
          page.rooms.forEach((r) => map.set(r.id, r));
          return Array.from(map.values());
        });
      }
    } catch {
      // Ignore transient pagination error
    } finally {
      setLoadingMoreVoiceRooms(false);
    }
  }, [hasMoreVoiceRooms, loadingMoreVoiceRooms]);

  const handleLoadOlderChatMessages = useCallback(async () => {
    const targetThreadId = activeThreadIdRef.current;
    if (
      authModeRef.current !== 'firebase' ||
      !targetThreadId ||
      !hasMoreOlderMessages ||
      loadingOlderMessages ||
      !chatMessagesCursorRef.current
    ) {
      return;
    }
    setLoadingOlderMessages(true);
    try {
      const page = await fetchOlderChatMessagesPage(targetThreadId, chatMessagesCursorRef.current);
      if (activeThreadIdRef.current !== targetThreadId) return;
      chatMessagesHasPaginatedRef.current = true;
      chatMessagesCursorRef.current = page.earliestDoc;
      setHasMoreOlderMessages(page.hasMoreOlder);
      if (page.messages.length > 0) {
        setOlderRealMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const uniqueOlder = page.messages.filter((m) => !seen.has(m.id));
          return [...uniqueOlder, ...prev];
        });
      }
    } catch {
      // Ignore transient pagination error
    } finally {
      setLoadingOlderMessages(false);
    }
  }, [hasMoreOlderMessages, loadingOlderMessages]);

  const combinedRealUsers = useMemo(() => {
    if (extraRealUsers.length === 0) return realUsers;
    const map = new Map<string, UserProfile>();
    realUsers.forEach((u) => map.set(u.id, u));
    extraRealUsers.forEach((u) => {
      if (!map.has(u.id)) map.set(u.id, u);
    });
    return Array.from(map.values());
  }, [realUsers, extraRealUsers]);

  realUsersRef.current = combinedRealUsers;

  const combinedRealVoiceRooms = useMemo(() => {
    if (extraRealVoiceRooms.length === 0) return realVoiceRooms;
    const map = new Map<string, VoiceChatRoom>();
    realVoiceRooms.forEach((r) => map.set(r.id, r));
    extraRealVoiceRooms.forEach((r) => {
      if (!map.has(r.id)) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [realVoiceRooms, extraRealVoiceRooms]);

  // 100% Real Firestore registered users only (excluding banned users from public lists)
  // Computes real Haversine distance in km against currentUser coordinates (or last city fallback)
  const users = useMemo(
    () =>
      combinedRealUsers
        .filter((u) => !u.isBanned)
        .map((u) => {
          const stats = computeUserGiftStats(activeGiftTxs, u.id);
          const resolvedDist = currentUser
            ? resolveUserDistance(currentUser, u)
            : { distanceKm: u.distanceKm, distanceLabel: u.distanceLabel };
          return {
            ...u,
            distanceKm: resolvedDist.distanceKm,
            distanceLabel: resolvedDist.distanceLabel,
            receivedGifts:
              stats.receivedGifts.length > 0 ? stats.receivedGifts : u.receivedGifts,
            charismaScore: stats.charismaScore,
            receivedGiftsCount: stats.receivedGiftsCount,
          };
        })
        .sort((a, b) => compareUsersByVipPriority(a, b)),
    [
      combinedRealUsers,
      activeGiftTxs,
      currentUser?.latitude,
      currentUser?.longitude,
      currentUser?.city,
      currentUser?.countryCode,
      currentUser?.countryNameAr,
      currentUser?.isCustomLocation,
      nearbyRefreshTick,
    ]
  );

  const realUserIds = useMemo(
    () => new Set(combinedRealUsers.map((u) => u.id)),
    [combinedRealUsers]
  );

  // 100% Real Firestore groups
  const groups = useMemo(() => {
    if (authMode !== 'firebase') return localGroups;
    if (extraRealGroups.length === 0) return realGroups;
    const map = new Map<string, NearbyGroup>();
    realGroups.forEach((g) => map.set(g.id, g));
    extraRealGroups.forEach((g) => {
      if (!map.has(g.id)) map.set(g.id, g);
    });
    return Array.from(map.values());
  }, [authMode, realGroups, extraRealGroups, localGroups]);

  const activeGroup = useMemo(
    () => (activeGroupId ? groups.find((g) => g.id === activeGroupId) ?? null : null),
    [activeGroupId, groups]
  );

  const latestSupportIncomingMs = useMemo(() => {
    const activeAnnouncements =
      authMode === 'firebase' ? realSupportAnnouncements : demoSupportAnnouncements;
    const latestAnnMs =
      activeAnnouncements.length > 0
        ? activeAnnouncements[activeAnnouncements.length - 1].createdAtMs
        : 0;
    const latestAdminMsgMs =
      authMode === 'firebase'
        ? Math.max(
            realSupportThreadState?.lastAdminReplyAtMs || 0,
            realSupportThreadState?.welcomeBonusAtMs || 0,
            realSupportMessages
              .filter((m) => m.senderRole === 'admin')
              .reduce((maxMs, m) => Math.max(maxMs, m.createdAtMs), 0)
          )
        : Math.max(
            demoSupportThreadState?.lastAdminReplyAtMs || 0,
            demoSupportThreadState?.welcomeBonusAtMs || 0,
            (demoSupportThreadState?.isRead === false || (demoSupportThreadState?.unreadCount ?? 0) > 0)
              ? demoSupportThreadState?.updatedAtMs || 0
              : 0
          );
    return Math.max(latestAnnMs, latestAdminMsgMs);
  }, [
    authMode,
    realSupportAnnouncements,
    demoSupportAnnouncements,
    realSupportMessages,
    realSupportThreadState?.lastAdminReplyAtMs,
    realSupportThreadState?.welcomeBonusAtMs,
    demoSupportThreadState?.lastAdminReplyAtMs,
    demoSupportThreadState?.welcomeBonusAtMs,
    demoSupportThreadState?.isRead,
    demoSupportThreadState?.unreadCount,
    demoSupportThreadState?.updatedAtMs,
  ]);
  const latestSupportIncomingMsRef = useRef(latestSupportIncomingMs);
  latestSupportIncomingMsRef.current = latestSupportIncomingMs;

  const markThreadSeenNow = useCallback((threadId: string) => {
    if (!threadId) return;
    const summary = realChatSummariesRef.current.find((c) => c.chatId === threadId);
    const referenceMs =
      threadId === 'c-support'
        ? latestSupportIncomingMsRef.current
        : summary?.updatedAtMs || 0;
    const seenAtMs = Math.max(Date.now() + 1000, referenceMs + 1000);

    setSeenChatTimestamps((prev) => {
      if ((prev[threadId] || 0) >= seenAtMs) return prev;
      return { ...prev, [threadId]: seenAtMs };
    });

    setLocalThreads((prev) =>
      prev.map((th) => (th.id === threadId && th.unreadCount > 0 ? { ...th, unreadCount: 0 } : th))
    );

    if (threadId === 'c-support') {
      try {
        localStorage.setItem('linda_seen_support_ms', String(seenAtMs));
      } catch {
        // Ignore storage failure
      }

      if (authModeRef.current === 'firebase') {
        setRealLastReadSupportAtMs((prev) => Math.max(prev, seenAtMs));
        setRealSupportThreadState((prev) =>
          prev
            ? {
                ...prev,
                unreadCount: 0,
                isRead: true,
                userLastReadAtMs: Math.max(prev.userLastReadAtMs || 0, seenAtMs),
              }
            : prev
        );
        setRealSupportMessages((prev) =>
          prev.some((m) => m.senderRole === 'admin' && m.status !== 'read')
            ? prev.map((m) => (m.senderRole === 'admin' ? { ...m, status: 'read' } : m))
            : prev
        );
        const uid = currentUserRef.current?.id;
        if (uid) {
          void markSupportThreadReadFirestore(uid, latestSupportIncomingMsRef.current);
        }
      } else {
        setDemoSupportThreadState((prev) =>
          prev
            ? {
                ...prev,
                unreadCount: 0,
                isRead: true,
                userLastReadAtMs: Math.max(prev.userLastReadAtMs || 0, seenAtMs),
              }
            : prev
        );
      }
    }
  }, []);

  // Automatically clear Support unread state & persist read status whenever Support chat is open
  useEffect(() => {
    if (activeTab !== 'chat' || activeThreadId !== 'c-support') return;
    const hasUnreadThreadDoc =
      authMode === 'firebase'
        ? Boolean(
            realSupportThreadState &&
              (realSupportThreadState.isRead === false || (realSupportThreadState.unreadCount ?? 0) > 0)
          )
        : Boolean(
            demoSupportThreadState &&
              (demoSupportThreadState.isRead === false || (demoSupportThreadState.unreadCount ?? 0) > 0)
          );
    const hasUnreadAdminMessages =
      authMode === 'firebase' &&
      realSupportMessages.some((m) => m.senderRole === 'admin' && m.status !== 'read');
    const needsLocalSeenBump =
      latestSupportIncomingMs > 0 && (seenChatTimestamps['c-support'] || 0) <= latestSupportIncomingMs;
    const needsFirestoreReadSync =
      authMode === 'firebase' &&
      latestSupportIncomingMs > 0 &&
      Math.max(realLastReadSupportAtMs, realSupportThreadState?.userLastReadAtMs || 0) <
        latestSupportIncomingMs;

    if (
      hasUnreadThreadDoc ||
      hasUnreadAdminMessages ||
      needsLocalSeenBump ||
      needsFirestoreReadSync
    ) {
      markThreadSeenNow('c-support');
    }
  }, [
    activeTab,
    activeThreadId,
    authMode,
    latestSupportIncomingMs,
    realLastReadSupportAtMs,
    realSupportThreadState,
    demoSupportThreadState,
    realSupportMessages,
    seenChatTimestamps,
    markThreadSeenNow,
  ]);

  const combinedActiveRealMessages = useMemo(() => {
    const uid = currentUser?.id;
    const merged = (() => {
      if (olderRealMessages.length === 0) return activeRealMessages;
      const liveIds = new Set(activeRealMessages.map((m) => m.id));
      const filteredOlder = olderRealMessages.filter((m) => !liveIds.has(m.id));
      return [...filteredOlder, ...activeRealMessages];
    })();
    if (!uid) return merged;
    return merged.filter((m) => !m.deletedFor?.includes(uid));
  }, [olderRealMessages, activeRealMessages, currentUser?.id]);

  // Merge Official Support thread + Support broadcast announcements + 1-on-1 Support tickets + Real Firestore chat threads
  const threads = useMemo(() => {
    const supportBase =
      localThreads.find((th) => th.id === 'c-support') || OFFICIAL_SUPPORT_BASE_THREAD;
    const activeAnnouncements =
      authMode === 'firebase' ? realSupportAnnouncements : demoSupportAnnouncements;
    const latestAnnMs =
      activeAnnouncements.length > 0
        ? activeAnnouncements[activeAnnouncements.length - 1].createdAtMs
        : 0;
    const annEntries: Array<{ createdAtMs: number; message: ChatMessage }> = activeAnnouncements.map(
      (ann) => ({
        createdAtMs: ann.createdAtMs,
        message: {
          id: `supp-ann-${ann.id}`,
          senderId: OFFICIAL_SUPPORT_USER.id,
          type: 'text',
          text: ann.title ? `📢 ${ann.title}\n${ann.message}` : ann.message,
          timestamp: ann.timestamp,
        },
      })
    );

    const localizedGreeting = {
      id: 'm-sup-1',
      senderId: OFFICIAL_SUPPORT_USER.id,
      type: 'text' as const,
      text: t('supportGreetingFull'),
      timestamp: t('supportThreadTag'),
    };

    const ticketEntries: Array<{ createdAtMs: number; message: ChatMessage }> =
      authMode === 'firebase'
        ? realSupportMessages.map((m) => ({
            createdAtMs: m.createdAtMs,
            message: m,
          }))
        : supportBase.messages
            .filter((m) => m.id !== 'm-sup-1')
            .map((m, idx) => ({
              createdAtMs: idx + 1,
              message: m,
            }));

    const activeSuppState =
      authMode === 'firebase' ? realSupportThreadState : demoSupportThreadState;

    const welcomeEntries: Array<{ createdAtMs: number; message: ChatMessage }> =
      activeSuppState?.welcomeBonusMessage
        ? [
            {
              createdAtMs:
                activeSuppState.welcomeBonusAtMs || activeSuppState.updatedAtMs || 1,
              message: {
                id: 'm-sup-welcome-100p',
                senderId: OFFICIAL_SUPPORT_USER.id,
                type: 'text',
                text: activeSuppState.welcomeBonusMessage,
                status:
                  activeSuppState.isRead === true ||
                  (activeSuppState.userLastReadAtMs || 0) >=
                    (activeSuppState.welcomeBonusAtMs || 0)
                    ? 'read'
                    : 'delivered',
                timestamp: activeSuppState.welcomeBonusAtMs
                  ? new Date(activeSuppState.welcomeBonusAtMs).toLocaleTimeString('ar-SA', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : t('chatJustNow'),
              },
            },
          ]
        : [];

    const timelineEntries = [...welcomeEntries, ...annEntries, ...ticketEntries].sort(
      (a, b) => a.createdAtMs - b.createdAtMs
    );
    const mergedSupportMessages: ChatMessage[] = [
      localizedGreeting,
      ...timelineEntries.map((entry) => entry.message),
    ];

    const persistedSupportSeenMs = Math.max(
      seenChatTimestamps['c-support'] || 0,
      authMode === 'firebase'
        ? Math.max(realLastReadSupportAtMs, realSupportThreadState?.userLastReadAtMs || 0)
        : demoSupportThreadState?.userLastReadAtMs || 0
    );
    const hasUnseenAnnouncement = latestAnnMs > 0 && persistedSupportSeenMs < latestAnnMs;
    const hasUnreadAdminMsg =
      authMode === 'firebase' &&
      realSupportMessages.some(
        (m) => m.senderRole === 'admin' && m.status !== 'read' && persistedSupportSeenMs < m.createdAtMs
      );
    const hasUnreadSupportDoc =
      Boolean(activeSuppState) &&
      (activeSuppState!.isRead === false || (activeSuppState!.unreadCount ?? 0) > 0) &&
      persistedSupportSeenMs <
        Math.max(
          activeSuppState!.lastAdminReplyAtMs || 0,
          activeSuppState!.welcomeBonusAtMs || 0,
          activeSuppState!.updatedAtMs
        );
    const hasUnseenSupport =
      activeThreadId !== 'c-support' &&
      (hasUnseenAnnouncement || hasUnreadAdminMsg || hasUnreadSupportDoc);

    const latestMessageObj = mergedSupportMessages[mergedSupportMessages.length - 1];
    const latestSupportPreview =
      mergedSupportMessages.length > 1 && latestMessageObj
        ? latestMessageObj.type === 'voice'
          ? t('chatVoicePreview')
          : latestMessageObj.type === 'image'
          ? t('chatImagePreview')
          : latestMessageObj.type === 'video'
          ? t('chatVideoPreview')
          : latestMessageObj.text || t('supportGreetingShort')
        : t('supportGreetingShort');
    const latestSupportTimestamp =
      mergedSupportMessages.length > 1 && latestMessageObj
        ? latestMessageObj.timestamp
        : supportBase.lastTimestamp;

    const latestMessageType: ChatThread['lastMessageType'] =
      latestMessageObj?.type === 'voice' ||
      latestMessageObj?.type === 'image' ||
      latestMessageObj?.type === 'video' ||
      latestMessageObj?.type === 'gift'
        ? latestMessageObj.type
        : 'text';

    const supportThread: ChatThread = {
      ...supportBase,
      user: OFFICIAL_SUPPORT_USER,
      unreadCount: hasUnseenSupport ? 1 : 0,
      lastMessagePreview: latestSupportPreview,
      lastMessageType: latestMessageType,
      lastSenderId: latestMessageObj?.senderId,
      lastTimestamp: latestSupportTimestamp,
      messages: mergedSupportMessages,
    };

    const draftThread: ChatThread | null =
      pendingChatDraft && activeThreadId === pendingChatDraft.threadId
        ? {
            id: pendingChatDraft.threadId,
            userId: pendingChatDraft.user.id,
            user: pendingChatDraft.user,
            unreadCount: 0,
            lastMessagePreview: '',
            lastMessageType: 'text',
            lastTimestamp: t('chatJustNow'),
            messages: [],
          }
        : null;

    if (!currentUser || authMode !== 'firebase') {
      const nonSupportLocals = localThreads.filter((tItem) => tItem.id !== 'c-support');
      const hasDraft = Boolean(
        draftThread && !nonSupportLocals.some((tItem) => tItem.id === draftThread.id)
      );
      return sortChatThreadsByPriority([
        supportThread,
        ...nonSupportLocals,
        ...(hasDraft && draftThread ? [draftThread] : []),
      ]);
    }

    const userMap = new Map(users.map((u) => [u.id, u]));
    const firestoreThreads: ChatThread[] = realChatSummaries.map((c) => {
      const partner = userMap.get(c.partnerUid) || {
        ...OFFICIAL_SUPPORT_USER,
        id: c.partnerUid,
        numericId: '000000',
        name: t('chatDefaultMemberName'),
        isOfficialSupport: false,
        bio: '',
        online: false,
        isOnline: false,
        lastSeenLabel: t('chatOfflineLabel'),
        lastActiveLabel: t('chatOfflineLabel'),
      };
      const isUnread =
        c.lastSenderId !== currentUser.id &&
        c.lastMessageStatus !== 'read' &&
        (seenChatTimestamps[c.chatId] || 0) < c.updatedAtMs &&
        activeThreadId !== c.chatId;

      return {
        id: c.chatId,
        userId: c.partnerUid,
        user: partner,
        unreadCount: isUnread ? 1 : 0,
        lastMessagePreview: c.lastMessagePreview || '',
        lastMessageType: c.lastMessageType,
        lastSenderId: c.lastSenderId,
        lastMessageStatus: c.lastMessageStatus,
        lastTimestamp: c.lastTimestamp,
        updatedAtMs: c.updatedAtMs,
        isPartnerTyping: c.isPartnerTyping,
        messages: c.chatId === activeThreadId ? combinedActiveRealMessages : [],
      };
    });

    const hasDraft = Boolean(
      draftThread && !firestoreThreads.some((tItem) => tItem.id === draftThread.id)
    );
    return sortChatThreadsByPriority([
      supportThread,
      ...firestoreThreads,
      ...(hasDraft && draftThread ? [draftThread] : []),
    ]);
  }, [
    authMode,
    currentUser,
    users,
    realChatSummaries,
    realSupportAnnouncements,
    realSupportMessages,
    realSupportThreadState,
    realLastReadSupportAtMs,
    demoSupportAnnouncements,
    demoSupportThreadState,
    seenChatTimestamps,
    activeThreadId,
    combinedActiveRealMessages,
    localThreads,
    pendingChatDraft,
    t,
  ]);

  const likedIds = useMemo(
    () => Array.from(new Set([...realLikedIds, ...localLikedIds])),
    [realLikedIds, localLikedIds]
  );

  const likedPhotoScopedKeys = useMemo(() => {
    const base =
      authMode === 'firebase' ? realMyLikedPhotoScopedKeys : localLikedPhotoScopedKeys;
    const next = new Set(base);
    Object.entries(optimisticPhotoLikes).forEach(([scopedKey, isLiked]) => {
      if (isLiked) next.add(scopedKey);
      else next.delete(scopedKey);
    });
    return next;
  }, [authMode, realMyLikedPhotoScopedKeys, localLikedPhotoScopedKeys, optimisticPhotoLikes]);

  const ownPhotoLikeCounts = useMemo(
    () => (authMode === 'firebase' ? realOwnPhotoLikeCounts : {}),
    [authMode, realOwnPhotoLikeCounts]
  );

  const leaderboardUsersMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    users.forEach((u) => map.set(u.id, u));
    if (currentUser) map.set(currentUser.id, currentUser);
    return map;
  }, [users, currentUser]);

  const leaderboardGlobal = useMemo(
    () => buildLeaderboardWithGifts([], activeGiftTxs, leaderboardUsersMap),
    [activeGiftTxs, leaderboardUsersMap]
  );

  const leaderboardByTimeframe = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const filterSince = (days: number) =>
      activeGiftTxs.filter(
        (tx) => tx.createdAtMs === undefined || tx.createdAtMs >= now - days * dayMs
      );
    return {
      weekly: buildLeaderboardWithGifts([], filterSince(7), leaderboardUsersMap),
      monthly: buildLeaderboardWithGifts([], filterSince(30), leaderboardUsersMap),
      yearly: buildLeaderboardWithGifts([], filterSince(365), leaderboardUsersMap),
    };
  }, [activeGiftTxs, leaderboardUsersMap]);

  const effectiveCurrentUser = useMemo(() => {
    if (!currentUser) return null;
    const stats = computeUserGiftStats(activeGiftTxs, currentUser.id);
    return {
      ...currentUser,
      receivedGifts:
        stats.receivedGifts.length > 0 ? stats.receivedGifts : currentUser.receivedGifts,
      charismaScore: stats.charismaScore,
      receivedGiftsCount: stats.receivedGiftsCount,
    };
  }, [currentUser, activeGiftTxs]);

  const isTempBanned = isUserTempChatBanned(effectiveCurrentUser, tempBanNowMs, isRealAdmin);
  const isTempBannedNow = useCallback(
    () => isUserTempChatBanned(currentUserRef.current, Date.now(), isRealAdmin),
    [isRealAdmin]
  );

  // Total unread badge across visible threads
  const totalUnreadCount = useMemo(() => {
    return threads
      .filter((t) => !blockedIds.includes(t.userId))
      .reduce((sum, t) => sum + t.unreadCount, 0);
  }, [threads, blockedIds]);

  const handleOnboardingComplete = (
    user: UserProfile,
    isNewAccount: boolean,
    options?: {
      isDemo?: boolean;
      firebaseUid?: string;
      initialPointsBalance?: number;
      referralAwarded?: boolean;
      inviterName?: string;
      referralReason?: ReferralRedeemResult['reason'];
    }
  ) => {
    const resolvedInitialPoints =
      typeof options?.initialPointsBalance === 'number'
        ? options.initialPointsBalance
        : isNewAccount
        ? NEW_USER_WELCOME_POINTS
        : pointsBalance;
    const resolvedUser: UserProfile = isNewAccount
      ? { ...user, pointsBalance: resolvedInitialPoints }
      : user;

    setPendingFirebaseUser(null);
    setCurrentUser(resolvedUser);
    setPointsBalance(resolvedInitialPoints);
    setAuthMode(options?.isDemo ? 'demo' : 'firebase');

    if (isNewAccount) {
      const welcomeNowMs = Date.now();
      try {
        localStorage.removeItem('linda_seen_support_ms');
      } catch {
        // Ignore storage failure
      }
      setSeenChatTimestamps((prev) => ({ ...prev, 'c-support': 0 }));
      setRealLastReadSupportAtMs(0);
      const welcomeSupportState: SupportThreadState = {
        uid: options?.firebaseUid || resolvedUser.id,
        status: 'replied',
        lastUserMessageAtMs: 0,
        lastAdminReplyText: WELCOME_SUPPORT_BONUS_MESSAGE,
        lastAdminReplyAtMs: welcomeNowMs,
        welcomeBonusMessage: WELCOME_SUPPORT_BONUS_MESSAGE,
        welcomeBonusAtMs: welcomeNowMs,
        unreadCount: 1,
        isRead: false,
        updatedAtMs: welcomeNowMs,
      };
      if (options?.isDemo) {
        setDemoSupportThreadState(welcomeSupportState);
      } else {
        setRealSupportThreadState((prev) => prev || welcomeSupportState);
      }
    }

    if (!options?.isDemo) {
      const uid = options?.firebaseUid || resolvedUser.id;
      writePersistedSessionUid(uid);
      writeCachedProfile(uid, resolvedUser, resolvedInitialPoints);
      activePresenceUidRef.current = uid;
      void setUserPresenceInFirestore(uid, true).catch(() => {});
    }
    setActiveTab('nearby');
    if (options?.referralAwarded) {
      setTimeout(() => {
        showToast('تم تفعيل كود الدعوة وحصلت على +50 نقطة ترحيبية!');
      }, 650);
    } else if (options?.referralReason === 'invalid-code') {
      setTimeout(() => {
        showToast('تم إنشاء حسابك، لكن كود الدعوة المدخل غير موجود');
      }, 650);
    } else if (options?.referralReason === 'self-referral') {
      setTimeout(() => {
        showToast('لا يمكنك استخدام كود الدعوة الخاص بك');
      }, 650);
    } else if (options?.referralReason === 'device-limit') {
      setTimeout(() => {
        showToast('تم استلام مكافأة دعوة على هذا الجهاز مسبقاً');
      }, 650);
    }
    if (permissions.location === 'prompt') {
      setTimeout(() => setPendingPermissionModal('location'), 450);
    }
  };

  const handleRedeemReferralCode = async (code: string): Promise<ReferralRedeemResult> => {
    if (!currentUser) return { awarded: false, reason: 'error' };
    if (authMode === 'firebase') {
      const res = await redeemReferralCodeInFirestore(currentUser.id, code);
      if (res.awarded) {
        const nextBalance = res.newPointsBalance ?? pointsBalance + INVITEE_WELCOME_BONUS_POINTS;
        setPointsBalance(nextBalance);
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                pointsBalance: nextBalance,
                invitedBy: res.inviterUid,
                usedInviteCode: res.usedInviteCode,
              }
            : prev
        );
        setClaimedTaskIds((prev) =>
          prev.includes('referral-redeemed') ? prev : [...prev, 'referral-redeemed']
        );
        showToast('تم تفعيل كود الدعوة وحصلت على +50 نقطة ترحيبية!');
      }
      return res;
    }

    const clean = code.trim();
    if (!clean) return { awarded: false, reason: 'empty' };
    if (clean === currentUser.inviteCode || clean === currentUser.numericId || clean === currentUser.id) {
      return { awarded: false, reason: 'self-referral' };
    }
    if (currentUser.invitedBy || claimedTaskIds.includes('referral-redeemed')) {
      return { awarded: false, reason: 'already-redeemed' };
    }
    const nextBalance = pointsBalance + INVITEE_WELCOME_BONUS_POINTS;
    setPointsBalance(nextBalance);
    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            pointsBalance: nextBalance,
            invitedBy: clean,
            usedInviteCode: clean,
          }
        : prev
    );
    setClaimedTaskIds((prev) => [...prev, 'referral-redeemed']);
    showToast('تم تفعيل كود الدعوة وحصلت على +50 نقطة ترحيبية!');
    return {
      awarded: true,
      inviterUid: clean,
      usedInviteCode: clean,
      bonusPoints: INVITEE_WELCOME_BONUS_POINTS,
      newPointsBalance: nextBalance,
    };
  };

  const videoAdRewardInFlightRef = useRef(false);
  const handleCompleteVideoAdReward = async (): Promise<void> => {
    if (!currentUser) {
      const msg = 'يرجى تسجيل الدخول أولاً لإضافة النقاط.';
      showToast(msg);
      throw new Error(msg);
    }
    if (videoAdRewardInFlightRef.current) return;
    videoAdRewardInFlightRef.current = true;
    try {
      let nextBalance: number;
      if (authMode === 'firebase') {
        nextBalance = await awardVideoAdRewardInFirestore(currentUser.id, 5);
      } else {
        nextBalance = pointsBalance + 5;
      }
      setPointsBalance(nextBalance);
      setCurrentUser((prev) => (prev ? { ...prev, pointsBalance: nextBalance } : prev));
      showToast('تمت إضافة +5 نقاط إلى رصيدك!');
    } catch (err) {
      const reason =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'تعذّر إضافة النقاط إلى قاعدة البيانات، يرجى المحاولة مرة أخرى';
      showToast(reason);
      throw new Error(reason);
    } finally {
      videoAdRewardInFlightRef.current = false;
    }
  };

  const dailySpinInFlightRef = useRef(false);
  const handleClaimDailySpinReward = async (points: number): Promise<DailySpinClaimResult> => {
    if (!currentUser) {
      const msg = 'يرجى تسجيل الدخول أولاً لاستلام المكافأة اليومية.';
      showToast(msg);
      throw new Error(msg);
    }
    if (dailySpinInFlightRef.current) {
      throw new Error('جاري تنفيذ العملية، يرجى الانتظار...');
    }
    dailySpinInFlightRef.current = true;
    try {
      if (authMode === 'firebase') {
        const res = await claimDailySpinRewardInFirestore(currentUser.id, points);
        setLastDailySpinAtMs(res.lastDailySpinAtMs);
        if (res.awarded) {
          const updatedPts = res.newPointsBalance ?? pointsBalance + res.pointsAwarded;
          setPointsBalance(updatedPts);
          setCurrentUser((prev) => (prev ? { ...prev, pointsBalance: updatedPts } : prev));
          showToast(`تهانينا! ربحت +${res.pointsAwarded}P من عجلة المكافأة اليومية 🎉`);
        } else {
          showToast('لقد استلمت مكافأتك اليوم بالفعل، عد غداً للدوران القادم!');
        }
        return res;
      }

      // Demo mode fallback
      const nowMs = Date.now();
      if (lastDailySpinAtMs && nowMs - lastDailySpinAtMs < DAILY_SPIN_COOLDOWN_MS) {
        showToast('لقد استلمت مكافأتك اليوم بالفعل!');
        return {
          awarded: false,
          pointsAwarded: 0,
          lastDailySpinAtMs,
          nextEligibleAtMs: lastDailySpinAtMs + DAILY_SPIN_COOLDOWN_MS,
        };
      }
      const nextBalance = pointsBalance + points;
      setPointsBalance(nextBalance);
      setCurrentUser((prev) => (prev ? { ...prev, pointsBalance: nextBalance } : prev));
      setLastDailySpinAtMs(nowMs);
      showToast(`تهانينا! ربحت +${points}P من عجلة المكافأة اليومية 🎉`);
      return {
        awarded: true,
        pointsAwarded: points,
        newPointsBalance: nextBalance,
        lastDailySpinAtMs: nowMs,
        nextEligibleAtMs: nowMs + DAILY_SPIN_COOLDOWN_MS,
      };
    } catch (err) {
      const reason =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'تعذّر إضافة المكافأة إلى قاعدة البيانات، حاول مرة أخرى.';
      showToast(reason);
      throw new Error(reason);
    } finally {
      dailySpinInFlightRef.current = false;
    }
  };

  const handlePermissionAllow = (kind: PermissionKind) => {
    setPendingPermissionModal(null);
    if (kind === 'contacts') {
      setPermissions((prev) => ({ ...prev, contacts: 'granted' }));
      const next = pointsBalance + 50;
      setPointsBalance(next);
      if (authMode === 'firebase' && currentUser) {
        void updateUserOwnFieldsInFirestore(currentUser.id, { pointsBalance: next });
      }
      showToast('تمت مزامنة جهات الاتصال وحصلت على +50P مكافأة!');
    } else if (kind === 'location') {
      setPermissions((prev) => ({ ...prev, location: 'granted' }));
      syncCurrentUserLocation({ interactive: true });
    } else {
      setPermissions((prev) => ({ ...prev, [kind]: 'granted' }));
      showToast('تم تفعيل الكاميرا والميكروفون');
      if (pendingCameraMicAction) {
        const action = pendingCameraMicAction;
        setPendingCameraMicAction(null);
        setTimeout(() => action(), 60);
      }
    }
  };

  const handlePermissionSkip = (kind: PermissionKind) => {
    setPermissions((prev) => ({ ...prev, [kind]: 'denied' }));
    setPendingPermissionModal(null);
    if (kind === 'cameraMic') {
      setPendingCameraMicAction(null);
    }
  };

  const ensureCameraMicPermission = (onAllowed?: () => void): boolean => {
    if (permissions.cameraMic === 'granted') {
      onAllowed?.();
      return true;
    }
    setPendingCameraMicAction(() => onAllowed || null);
    setPendingPermissionModal('cameraMic');
    return false;
  };

  const handleSelectProfileUser = (target: UserProfile) => {
    setSelectedProfileUser(target);
    if (!currentUser || !target.id || target.id === currentUser.id || target.isOfficialSupport) {
      return;
    }
    const nowMs = Date.now();
    const lastSentMs = lastRecordedVisitRef.current[target.id] || 0;
    if (nowMs - lastSentMs < 60000) {
      return;
    }
    lastRecordedVisitRef.current[target.id] = nowMs;

    if (authMode === 'firebase') {
      void recordProfileVisitInFirestore(currentUser, target.id);
    } else {
      setDemoVisitors((prev) => [
        {
          id: target.id,
          user: target,
          visitedAt: 'الآن',
          visitedAtMs: nowMs,
        },
        ...prev.filter((item) => item.id !== target.id),
      ]);
    }
  };

  const handleOpenChatWithUser = (user: UserProfile) => {
    if (!currentUser) return;
    setLeaderboardOpen(false);
    setSelectedProfileUser(null);

    if (authMode === 'firebase' && realUserIds.has(user.id)) {
      const chatId = getChatDocId(currentUser.id, user.id);
      const existsInFirestore = realChatSummaries.some((c) => c.chatId === chatId);
      if (existsInFirestore) {
        setPendingChatDraft(null);
        markThreadSeenNow(chatId);
      } else {
        setPendingChatDraft({ threadId: chatId, user });
      }
      setActiveThreadId(chatId);
      setActiveTab('chat');
      return;
    }

    const existing = localThreads.find((tItem) => tItem.userId === user.id);
    if (existing) {
      setPendingChatDraft(null);
      markThreadSeenNow(existing.id);
      setActiveThreadId(existing.id);
    } else {
      const draftId = `c-${user.id}-${Date.now()}`;
      setPendingChatDraft({ threadId: draftId, user });
      setActiveThreadId(draftId);
    }
    setActiveTab('chat');
  };

  const handleSelectThread = (threadId: string | null) => {
    if (!threadId || (pendingChatDraft && pendingChatDraft.threadId !== threadId)) {
      setPendingChatDraft(null);
    }
    if (threadId) {
      markThreadSeenNow(threadId);
    }
    setActiveThreadId(threadId);
  };

  const handleDismissAllUnread = useCallback(async () => {
    const readAtMs = Math.max(Date.now() + 5000, latestSupportIncomingMsRef.current + 1000);
    const updates: Record<string, number> = {
      'c-support': readAtMs,
    };

    try {
      localStorage.setItem('linda_seen_support_ms', String(readAtMs));
    } catch {
      // Ignore storage failure
    }

    threads.forEach((th) => {
      updates[th.id] = readAtMs;
    });

    realChatSummariesRef.current.forEach((c) => {
      updates[c.chatId] = Math.max(readAtMs, (c.updatedAtMs || 0) + 1000);
    });

    setSeenChatTimestamps((prev) => ({ ...prev, ...updates }));
    setLocalThreads((prev) =>
      prev.map((t) => (t.unreadCount > 0 ? { ...t, unreadCount: 0 } : t))
    );
    if (authModeRef.current === 'firebase') {
      setRealLastReadSupportAtMs((prev) => Math.max(prev, readAtMs));
    }
    setRealSupportThreadState((prev) =>
      prev ? { ...prev, unreadCount: 0, isRead: true, userLastReadAtMs: readAtMs } : prev
    );
    setRealSupportMessages((prev) =>
      prev.some((m) => m.senderRole === 'admin' && m.status !== 'read')
        ? prev.map((m) => (m.senderRole === 'admin' ? { ...m, status: 'read' } : m))
        : prev
    );
    setDemoSupportThreadState((prev) =>
      prev ? { ...prev, unreadCount: 0, isRead: true, userLastReadAtMs: readAtMs } : prev
    );

    const uid = currentUserRef.current?.id;
    if (authModeRef.current === 'firebase' && uid) {
      const unreadChats = realChatSummariesRef.current.filter(
        (c) => c.lastSenderId !== uid && c.lastMessageStatus !== 'read'
      );
      await Promise.allSettled([
        ...unreadChats.map((c) => markChatMessagesReadFirestore(c.chatId, uid)),
        markSupportThreadReadFirestore(uid, latestSupportIncomingMsRef.current),
      ]);
    }

    showToast('تم تجاهل الرسائل غير المقروءة');
  }, [showToast, threads]);

  const handleTypingChange = useCallback((threadId: string, isTyping: boolean) => {
    const uid = currentUserRef.current?.id;
    if (
      authModeRef.current === 'firebase' &&
      uid &&
      realChatSummariesRef.current.some((c) => c.chatId === threadId)
    ) {
      void setChatTypingStatusFirestore(threadId, uid, isTyping);
    }
  }, []);

  const handleSendMessage = async (
    threadId: string,
    payload: {
      type: 'text' | 'voice' | 'image' | 'video';
      text?: string;
      voiceDurationSec?: number;
      voiceUrl?: string;
      imageUrl?: string;
      videoUrl?: string;
      replyTo?: MessageReplyTo;
    }
  ): Promise<void> => {
    if (!currentUser) return;
    const targetThread = threads.find((t) => t.id === threadId);
    const isSupportTarget = Boolean(
      targetThread?.user.isOfficialSupport || threadId === 'c-support'
    );

    if (!isSupportTarget && isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return;
    }

    if (isSupportTarget) {
      if (isSupportLocked) {
        showToast(t('supportSpamLockNotice'));
        return;
      }

      const nowLabel = t('chatJustNow');
      const preview =
        payload.type === 'voice'
          ? t('chatVoiceLabel')
          : payload.type === 'image'
          ? t('chatImagePreview')
          : payload.type === 'video'
          ? t('chatVideoPreview')
          : payload.text || '';

      if (authMode === 'firebase') {
        try {
          await sendSupportMessageFirestore(currentUser, payload);
        } catch (err) {
          const reason =
            err instanceof Error && err.message.trim()
              ? err.message
              : t('supportSpamLockNotice');
          showToast(reason);
        }
        return;
      }

      const nowMs = Date.now();
      const newSupportMsg: ChatMessage = {
        id: `m-${nowMs}`,
        senderId: currentUser.id,
        type: payload.type,
        text: payload.text,
        voiceDurationSec: payload.voiceDurationSec,
        voiceUrl: payload.voiceUrl,
        imageUrl: payload.imageUrl,
        videoUrl: payload.videoUrl,
        replyTo: payload.replyTo,
        status: 'sent',
        timestamp: nowLabel,
      };

      setLocalThreads((prev) =>
        prev.map((th) =>
          th.id === 'c-support'
            ? {
                ...th,
                lastMessagePreview: preview,
                lastMessageType: payload.type,
                lastSenderId: currentUser.id,
                lastMessageStatus: 'sent',
                lastTimestamp: nowLabel,
                messages: [...th.messages, newSupportMsg],
              }
            : th
        )
      );
      setDemoSupportThreadState({
        uid: currentUser.id,
        status: 'waiting_admin',
        lastUserMessageText: preview,
        lastUserMessageAtMs: nowMs,
        unreadCount: 0,
        isRead: true,
        userLastReadAtMs: nowMs,
        updatedAtMs: nowMs,
      });
      const ticketReason =
        payload.type === 'text' && payload.text?.trim() ? payload.text.trim() : preview;
      setDemoReports((prev) => [
        {
          id: `sup-rep-${nowMs}`,
          reporterId: currentUser.id,
          reporterName: currentUser.name,
          reportedUserId: OFFICIAL_SUPPORT_USER.id,
          reportedUserName: OFFICIAL_SUPPORT_USER.name,
          reason: ticketReason,
          status: 'new',
          ticketType: 'support',
          supportThreadUid: currentUser.id,
          timestamp: nowLabel,
          createdAtMs: nowMs,
        },
        ...prev,
      ]);
      return;
    }

    if (
      authMode === 'firebase' &&
      targetThread &&
      (realUserIds.has(targetThread.userId) ||
        realChatSummaries.some((c) => c.chatId === threadId))
    ) {
      if (blockedIds.includes(targetThread.userId)) {
        showToast(t('chatBlockedNotice'));
        return;
      }
      const partner = combinedRealUsers.find((u) => u.id === targetThread.userId);
      const initialStatus: MessageStatus = isUserActivelyOnline(partner) ? 'delivered' : 'sent';
      try {
        await sendChatMessageFirestore(currentUser.id, targetThread.userId, {
          ...payload,
          initialStatus,
        });
      } catch {
        showToast('تعذّر إرسال الرسالة بعد عدة محاولات، يرجى التحقق من الشبكة.');
      }
      return;
    }

    if (targetThread && blockedIds.includes(targetThread.userId)) {
      showToast(t('chatBlockedNotice'));
      return;
    }

    const nowLabel = t('chatJustNow');
    const newMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      senderId: currentUser.id,
      type: payload.type,
      text: payload.text,
      voiceDurationSec: payload.voiceDurationSec,
      voiceUrl: payload.voiceUrl,
      imageUrl: payload.imageUrl,
      videoUrl: payload.videoUrl,
      replyTo: payload.replyTo,
      status: 'read',
      timestamp: nowLabel,
    };

    const preview =
      payload.type === 'voice'
        ? t('chatVoiceLabel')
        : payload.type === 'image'
        ? t('chatImagePreview')
        : payload.type === 'video'
        ? t('chatVideoPreview')
        : payload.text || '';

    const nextMsgType: ChatThread['lastMessageType'] =
      payload.type === 'voice'
        ? 'voice'
        : payload.type === 'image'
        ? 'image'
        : payload.type === 'video'
        ? 'video'
        : 'text';

    setLocalThreads((prev) => {
      if (prev.some((tItem) => tItem.id === threadId)) {
        return prev.map((tItem) =>
          tItem.id === threadId
            ? {
                ...tItem,
                lastMessagePreview: preview,
                lastMessageType: nextMsgType,
                lastSenderId: currentUser.id,
                lastMessageStatus: 'read',
                lastTimestamp: nowLabel,
                messages: [...tItem.messages, newMsg],
              }
            : tItem
        );
      }
      if (!targetThread) return prev;
      return [
        {
          ...targetThread,
          lastMessagePreview: preview,
          lastMessageType: nextMsgType,
          lastSenderId: currentUser.id,
          lastMessageStatus: 'read',
          lastTimestamp: nowLabel,
          messages: [newMsg],
        },
        ...prev,
      ];
    });
    if (pendingChatDraft?.threadId === threadId) {
      setPendingChatDraft(null);
    }

    if (targetThread) {
      setTimeout(() => {
        setLocalThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, isPartnerTyping: true } : t))
        );
      }, 300);

      setTimeout(() => {
        const replyText = t('memberAutoReply');
        setLocalThreads((prev) =>
          prev.map((th) =>
            th.id === threadId
              ? {
                  ...th,
                  isPartnerTyping: false,
                  lastMessagePreview: replyText,
                  lastMessageType: 'text',
                  lastSenderId: targetThread.userId,
                  lastMessageStatus: 'read',
                  lastTimestamp: t('chatJustNow'),
                  messages: [
                    ...th.messages,
                    {
                      id: `m-rep-${Date.now()}`,
                      senderId: targetThread.userId,
                      type: 'text',
                      text: replyText,
                      status: 'read',
                      timestamp: t('chatJustNow'),
                    },
                  ],
                }
              : th
          )
        );
      }, 1250);
    }
  };

  const handleToggleReaction = (threadId: string, messageId: string, emoji: string) => {
    if (!currentUser) return;
    if (authMode === 'firebase' && realChatSummaries.some((c) => c.chatId === threadId)) {
      void toggleMessageReactionFirestore(threadId, messageId, currentUser.id, emoji);
      return;
    }

    setLocalThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              messages: t.messages.map((m) => {
                if (m.id !== messageId) return m;
                const curr = m.reactions || {};
                const list = curr[emoji] || [];
                const nextReactions = { ...curr };
                if (list.includes(currentUser.id)) {
                  const filtered = list.filter((id) => id !== currentUser.id);
                  if (filtered.length > 0) nextReactions[emoji] = filtered;
                  else delete nextReactions[emoji];
                } else {
                  nextReactions[emoji] = [...list, currentUser.id];
                }
                return { ...m, reactions: nextReactions };
              }),
            }
          : t
      )
    );
  };

  const handleDeleteMessage = (threadId: string, messageId: string) => {
    if (!currentUser) return;
    const targetThread = threads.find((th) => th.id === threadId);
    const visibleMsgs = targetThread
      ? targetThread.messages.filter((m) => !m.deletedFor?.includes(currentUser.id))
      : [];
    const isLatestMessage = Boolean(
      visibleMsgs.length > 0 && visibleMsgs[visibleMsgs.length - 1]?.id === messageId
    );
    if (
      authMode === 'firebase' &&
      threadId !== 'c-support' &&
      !localThreads.some((lt) => lt.id === threadId)
    ) {
      setOlderRealMessages((prev) => prev.filter((m) => m.id !== messageId));
      void deleteChatMessageFirestore(threadId, messageId, currentUser.id, {
        isLatestMessage,
      })
        .then(() => {
          showToast(t('chatMessageDeletedToast'));
        })
        .catch(() => {
          showToast('تعذّر حذف الرسالة، يرجى المحاولة مرة أخرى');
        });
      return;
    }
    setLocalThreads((prev) =>
      prev.map((tItem) => {
        if (tItem.id !== threadId) return tItem;
        const prevVisible = tItem.messages.filter((m) => !m.deletedFor?.includes(currentUser.id));
        const wasLast = prevVisible[prevVisible.length - 1]?.id === messageId;
        const nextMessages = tItem.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                deletedFor: Array.from(new Set([...(m.deletedFor || []), currentUser.id])),
              }
            : m
        );
        if (!wasLast) {
          return { ...tItem, messages: nextMessages };
        }
        const remainingVisible = nextMessages.filter(
          (m) => !m.deletedFor?.includes(currentUser.id)
        );
        const nextLast = remainingVisible[remainingVisible.length - 1];
        const nextLastPreview = !nextLast
          ? ''
          : nextLast.type === 'voice'
          ? t('chatVoicePreview')
          : nextLast.type === 'image'
          ? t('chatImagePreview')
          : nextLast.type === 'video'
          ? t('chatVideoPreview')
          : nextLast.type === 'gift'
          ? `🎁 ${nextLast.giftName || t('chatGiftFallback')}`
          : nextLast.type === 'ai-song'
          ? `🎵 ${nextLast.songTitle || t('chatAiSongFallback')}`
          : nextLast.text || '';
        const nextLastType: ChatThread['lastMessageType'] =
          !nextLast || nextLast.type === 'system'
            ? 'text'
            : nextLast.type === 'ai-song'
            ? 'gift'
            : nextLast.type;
        return {
          ...tItem,
          messages: nextMessages,
          lastMessagePreview: nextLastPreview,
          lastMessageType: nextLastType,
          lastSenderId: nextLast ? nextLast.senderId : currentUser.id,
          lastMessageStatus: nextLast?.status || 'read',
          lastTimestamp: nextLast ? nextLast.timestamp : tItem.lastTimestamp,
        };
      })
    );
    showToast(t('chatMessageDeletedToast'));
  };

  const handleClearChatHistory = (threadId: string) => {
    if (!currentUser) return;
    if (authMode === 'firebase' && realChatSummaries.some((c) => c.chatId === threadId)) {
      void clearChatHistoryFirestore(threadId, currentUser.id);
      showToast(t('chatHistoryClearedToast'));
      return;
    }
    setLocalThreads((prev) =>
      prev.map((tItem) =>
        tItem.id === threadId
          ? {
              ...tItem,
              messages: [],
              unreadCount: 0,
              lastMessagePreview: t('chatHistoryClearedPreview'),
              lastMessageType: 'text',
              lastTimestamp: t('chatJustNow'),
            }
          : tItem
      )
    );
    showToast(t('chatHistoryClearedToast'));
  };

  const handleDeleteChat = (threadId: string) => {
    if (threadId === 'c-support') {
      showToast(t('chatCannotDeleteSupport'));
      return;
    }
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
    }
    if (authMode === 'firebase' && realChatSummaries.some((c) => c.chatId === threadId)) {
      void deleteChatThreadFirestore(threadId);
      showToast(t('chatDeletedToast'));
      return;
    }
    setLocalThreads((prev) => prev.filter((tItem) => tItem.id !== threadId));
    showToast(t('chatDeletedToast'));
  };

  const handleCreateVoiceRoom = async (
    name: string,
    topicTag: string
  ): Promise<VoiceChatRoom | null> => {
    if (!effectiveCurrentUser) return null;
    if (isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return null;
    }
    if (authMode === 'firebase') {
      try {
        const created = await createVoiceRoomInFirestore(effectiveCurrentUser, { name, topicTag });
        showToast(`تم إنشاء غرفة "${created.name}" بنجاح 🎙️`);
        return created;
      } catch {
        showToast('تعذر إنشاء الغرفة الصوتية');
        return null;
      }
    }

    const demoRoom: VoiceChatRoom = {
      id: `vr-${Date.now()}`,
      hostId: effectiveCurrentUser.id,
      name,
      avatar: effectiveCurrentUser.avatar,
      hostName: effectiveCurrentUser.name,
      regionTitle: effectiveCurrentUser.city
        ? `${effectiveCurrentUser.city}، ${effectiveCurrentUser.countryNameAr}`
        : effectiveCurrentUser.countryNameAr,
      countryCode: effectiveCurrentUser.countryCode,
      countryFlag: effectiveCurrentUser.countryFlag,
      activeCount: 1,
      topicTag,
      isHot: true,
      followerIds: [],
      participantIds: [effectiveCurrentUser.id],
      kickedUserIds: [],
      seats: buildDefaultVoiceSeats(effectiveCurrentUser),
      initialMessages: [
        {
          id: `vrm-${Date.now()}`,
          senderId: effectiveCurrentUser.id,
          sender: effectiveCurrentUser.name,
          text: `مرحباً بكم في غرفة "${name}" 🎙️`,
        },
      ],
    };
    setDemoVoiceRooms((prev) => [demoRoom, ...prev]);
    showToast(`تم إنشاء غرفة "${name}" بنجاح 🎙️`);
    return demoRoom;
  };

  const handleJoinVoiceRoomPresence = async (
    roomId: string
  ): Promise<{ ok: boolean; kicked?: boolean; reason?: string }> => {
    if (!effectiveCurrentUser) return { ok: false, reason: 'يرجى تسجيل الدخول أولاً' };
    if (authMode === 'firebase') {
      return joinVoiceRoomPresenceInFirestore(roomId, effectiveCurrentUser.id);
    }
    const targetRoom = demoVoiceRooms.find((r) => r.id === roomId);
    if (!targetRoom) return { ok: false, reason: 'الغرفة غير موجودة' };
    if (targetRoom.kickedUserIds?.includes(effectiveCurrentUser.id)) {
      return {
        ok: false,
        kicked: true,
        reason: 'تم طردك من هذه الغرفة ولا يمكنك الدخول إليها',
      };
    }
    setDemoVoiceRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const prevParticipants = r.participantIds || [];
        const nextParticipants = prevParticipants.includes(effectiveCurrentUser.id)
          ? prevParticipants
          : [...prevParticipants, effectiveCurrentUser.id];
        const occupiedCount = r.seats.filter((s) => Boolean(s.userName)).length;
        return {
          ...r,
          participantIds: nextParticipants,
          activeCount: Math.max(occupiedCount, nextParticipants.length),
        };
      })
    );
    return { ok: true };
  };

  const handleKickVoiceRoomUser = async (
    roomId: string,
    targetUserId: string
  ): Promise<boolean> => {
    if (!effectiveCurrentUser || !targetUserId) return false;
    if (authMode === 'firebase') {
      const res = await kickUserFromVoiceRoomInFirestore(
        roomId,
        effectiveCurrentUser.id,
        targetUserId
      );
      if (res.ok) {
        showToast('تم طرد المستخدم من الغرفة الصوتية');
      } else if (res.reason) {
        showToast(res.reason);
      }
      return res.ok;
    }

    const room = demoVoiceRooms.find((r) => r.id === roomId);
    if (!room || room.hostId !== effectiveCurrentUser.id) {
      showToast('فقط صاحب الغرفة يمكنه طرد الأعضاء');
      return false;
    }
    if (targetUserId === effectiveCurrentUser.id) {
      showToast('لا يمكن طرد صاحب الغرفة');
      return false;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const nextSeats = r.seats.map((s) =>
          s.userId === targetUserId
            ? {
                ...s,
                userId: null,
                userName: null,
                avatar: null,
                isMuted: false,
                isSpeaking: false,
              }
            : s
        );
        const nextParticipants = (r.participantIds || []).filter((id) => id !== targetUserId);
        const prevKicked = r.kickedUserIds || [];
        const nextKicked = prevKicked.includes(targetUserId)
          ? prevKicked
          : [...prevKicked, targetUserId];
        const occupiedCount = nextSeats.filter((s) => Boolean(s.userName)).length;
        return {
          ...r,
          seats: nextSeats,
          participantIds: nextParticipants,
          kickedUserIds: nextKicked,
          activeCount: Math.max(occupiedCount, nextParticipants.length),
        };
      })
    );
    showToast('تم طرد المستخدم من الغرفة الصوتية');
    return true;
  };

  const handleToggleVoiceSeat = async (
    roomId: string,
    seatIndex: number,
    options?: VoiceRoomSeatToggleOptions
  ): Promise<boolean> => {
    if (!effectiveCurrentUser) return false;
    const activeRoomsList = authMode === 'firebase' ? combinedRealVoiceRooms : demoVoiceRooms;
    const matchedRoom = activeRoomsList.find((r) => r.id === roomId);
    const matchedSeat = matchedRoom?.seats.find((s) => s.seatIndex === seatIndex);
    const isLeavingOwnSeat = Boolean(
      matchedSeat &&
        ((matchedSeat.userId && matchedSeat.userId === effectiveCurrentUser.id) ||
          matchedSeat.userName === effectiveCurrentUser.name)
    );
    if (!isLeavingOwnSeat && isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return false;
    }
    if (authMode === 'firebase') {
      const res = await toggleVoiceRoomSeatInFirestore(
        roomId,
        seatIndex,
        effectiveCurrentUser,
        options
      );
      if (typeof res.newPointsBalance === 'number') {
        setPointsBalance(res.newPointsBalance);
        setCurrentUser((prev) =>
          prev ? { ...prev, pointsBalance: res.newPointsBalance } : prev
        );
      }
      if (!res.ok && res.reason) {
        showToast(res.reason);
      }
      return res.ok;
    }

    const room = demoVoiceRooms.find((r) => r.id === roomId);
    if (!room) return false;
    if (room.kickedUserIds?.includes(effectiveCurrentUser.id)) {
      showToast('تم طردك من هذه الغرفة الصوتية');
      return false;
    }
    const target = room.seats.find((s) => s.seatIndex === seatIndex);
    if (!target) return false;

    if (target.isLocked) {
      showToast('هذا المقعد مغلق من قِبل صاحب الغرفة 🔒');
      return false;
    }

    const isHost = Boolean(room.hostId && room.hostId === effectiveCurrentUser.id);
    const isHostPresent =
      isHost ||
      Boolean(
        room.hostId &&
          (room.participantIds?.includes(room.hostId) ||
            room.seats.some((s) => s.userId === room.hostId))
      );
    const isSubscriber =
      effectiveCurrentUser.vipTier === 'vip' ||
      effectiveCurrentUser.vipTier === 'svip' ||
      effectiveCurrentUser.vipTier === 'ultimate';
    const requiredCost = !target.userName && !isHost && !isHostPresent && !isSubscriber ? 50 : 0;

    if (requiredCost > 0) {
      if (pointsBalance < requiredCost) {
        showToast(`رصيدك غير كافٍ (تحتاج ${requiredCost}P لأخذ المايك عند غياب صاحب الغرفة)`);
        return false;
      }
      const nextBalance = pointsBalance - requiredCost;
      setPointsBalance(nextBalance);
      setCurrentUser((prev) => (prev ? { ...prev, pointsBalance: nextBalance } : prev));
    }

    setDemoVoiceRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const t = r.seats.find((s) => s.seatIndex === seatIndex);
        if (!t) return r;
        let nextSeats = r.seats;
        let nextParticipants = r.participantIds || [];
        if (!t.userName) {
          if (!nextParticipants.includes(effectiveCurrentUser.id)) {
            nextParticipants = [...nextParticipants, effectiveCurrentUser.id];
          }
          nextSeats = r.seats.map((s) => {
            if (s.seatIndex === seatIndex) {
              return {
                ...s,
                userId: effectiveCurrentUser.id,
                userName: effectiveCurrentUser.name,
                avatar: effectiveCurrentUser.avatar,
                isMuted: false,
                isSpeaking: true,
                isLocked: false,
              };
            }
            if (
              (s.userId && s.userId === effectiveCurrentUser.id) ||
              s.userName === effectiveCurrentUser.name
            ) {
              return {
                ...s,
                userId: null,
                userName: null,
                avatar: null,
                isMuted: false,
                isSpeaking: false,
              };
            }
            return s;
          });
        } else if (
          (t.userId && t.userId === effectiveCurrentUser.id) ||
          t.userName === effectiveCurrentUser.name
        ) {
          nextSeats = r.seats.map((s) =>
            s.seatIndex === seatIndex
              ? {
                  ...s,
                  userId: null,
                  userName: null,
                  avatar: null,
                  isMuted: false,
                  isSpeaking: false,
                }
              : s
          );
        }
        const occupiedCount = nextSeats.filter((s) => Boolean(s.userName)).length;
        return {
          ...r,
          seats: nextSeats,
          participantIds: nextParticipants,
          activeCount: Math.max(occupiedCount, nextParticipants.length),
        };
      })
    );
    return true;
  };

  const handleToggleVoiceSeatLock = async (roomId: string, seatIndex: number): Promise<void> => {
    if (!effectiveCurrentUser) return;
    if (authMode === 'firebase') {
      const ok = await toggleVoiceRoomSeatLockInFirestore(
        roomId,
        seatIndex,
        effectiveCurrentUser.id
      );
      if (!ok) {
        showToast('فقط مضيف الغرفة يمكنه قفل أو فتح المقاعد');
      }
      return;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId || room.hostId !== effectiveCurrentUser.id) return room;
        const nextSeats = room.seats.map((s) => {
          if (s.seatIndex !== seatIndex) return s;
          const nextLocked = !s.isLocked;
          return nextLocked
            ? {
                ...s,
                isLocked: true,
                userId: null,
                userName: null,
                avatar: null,
                isMuted: false,
                isSpeaking: false,
              }
            : { ...s, isLocked: false };
        });
        const occupiedCount = nextSeats.filter((s) => Boolean(s.userName)).length;
        return {
          ...room,
          seats: nextSeats,
          activeCount: Math.max(occupiedCount, (room.participantIds || []).length),
        };
      })
    );
  };

  const handleUpdateVoiceRoomName = async (roomId: string, newName: string): Promise<void> => {
    if (!effectiveCurrentUser || !newName.trim()) return;
    if (authMode === 'firebase') {
      await updateVoiceRoomNameInFirestore(roomId, newName.trim());
      return;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, name: newName.trim() } : r))
    );
  };

  const handleToggleVoiceRoomFollow = async (roomId: string): Promise<void> => {
    if (!effectiveCurrentUser) return;
    if (authMode === 'firebase') {
      const nowFollowing = await toggleVoiceRoomFollowInFirestore(
        roomId,
        effectiveCurrentUser.id
      );
      showToast(nowFollowing ? 'تمت متابعة الغرفة بنجاح ❤️' : 'تم إلغاء متابعة الغرفة');
      return;
    }
    let followedNow = false;
    setDemoVoiceRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const curr = r.followerIds || [];
        const exists = curr.includes(effectiveCurrentUser.id);
        followedNow = !exists;
        return {
          ...r,
          followerIds: exists
            ? curr.filter((id) => id !== effectiveCurrentUser.id)
            : [...curr, effectiveCurrentUser.id],
        };
      })
    );
    showToast(followedNow ? 'تمت متابعة الغرفة بنجاح ❤️' : 'تم إلغاء متابعة الغرفة');
  };

  const handleToggleVoiceMute = (roomId: string) => {
    if (!effectiveCurrentUser) return;
    if (isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return;
    }
    if (authMode === 'firebase') {
      void toggleVoiceRoomSeatMuteInFirestore(roomId, effectiveCurrentUser);
      return;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const nextSeats = room.seats.map((s) =>
          (s.userId && s.userId === effectiveCurrentUser.id) ||
          s.userName === effectiveCurrentUser.name
            ? { ...s, isMuted: !s.isMuted, isSpeaking: s.isMuted }
            : s
        );
        return { ...room, seats: nextSeats };
      })
    );
  };

  const handleLeaveVoiceRoomSeats = (roomId: string) => {
    if (!effectiveCurrentUser) return;
    if (authMode === 'firebase') {
      void leaveVoiceRoomSeatsInFirestore(roomId, effectiveCurrentUser);
      return;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((room) => {
        if (room.id !== roomId) return room;
        const nextSeats = room.seats.map((s) =>
          (s.userId && s.userId === effectiveCurrentUser.id) ||
          s.userName === effectiveCurrentUser.name
            ? {
                ...s,
                userId: null,
                userName: null,
                avatar: null,
                isMuted: false,
                isSpeaking: false,
              }
            : s
        );
        const nextParticipants = (room.participantIds || []).filter(
          (id) => id !== effectiveCurrentUser.id
        );
        const occupiedCount = nextSeats.filter((s) => Boolean(s.userName)).length;
        return {
          ...room,
          seats: nextSeats,
          participantIds: nextParticipants,
          activeCount: Math.max(occupiedCount, nextParticipants.length),
        };
      })
    );
  };

  const handleSendVoiceRoomMessage = async (
    roomId: string,
    text: string,
    replyTo?: { sender: string; text: string },
    giftMeta?: VoiceRoomGiftMeta
  ): Promise<void> => {
    if (!effectiveCurrentUser || !text.trim()) return;
    if (isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return;
    }
    if (authMode === 'firebase') {
      await sendVoiceRoomMessageFirestore(roomId, effectiveCurrentUser, text, replyTo, giftMeta);
      return;
    }
    setDemoVoiceRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              initialMessages: [
                ...r.initialMessages,
                {
                  id: `vrm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  senderId: effectiveCurrentUser.id,
                  sender: effectiveCurrentUser.name,
                  text,
                  type: giftMeta?.type || 'text',
                  giftId: giftMeta?.giftId,
                  giftName: giftMeta?.giftName,
                  giftCost: giftMeta?.giftCost,
                  recipientId: giftMeta?.recipientId,
                  recipientName: giftMeta?.recipientName,
                  replyTo,
                },
              ],
            }
          : r
      )
    );
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundSettings(next);
    if (next) {
      unlockAudioContext();
      playMessageNotificationChime();
    }
    showToast(next ? 'تم تفعيل أصوات الإشعارات والرنين' : 'تم كتم أصوات الإشعارات والرنين');
  };

  const handleRequestBrowserNotif = async () => {
    const perm = await requestBrowserNotificationPermission();
    setBrowserNotifPermission(perm);
    if (perm === 'granted') {
      showToast('تم تفعيل إشعارات المتصفح في الخلفية بنجاح');
    } else if (perm === 'denied') {
      showToast('تم حظر الإشعارات من إعدادات المتصفح');
    } else if (perm === 'unsupported') {
      showToast('متصفحك لا يدعم إشعارات الويب');
    }
  };

  const handleStartCall = (targetUser: UserProfile, mode: 'voice' | 'video') => {
    if (!currentUser) return;
    if (targetUser.isOfficialSupport) {
      showToast('حساب الدعم الرسمي متاح للرسائل النصية والصوتية فقط');
      return;
    }
    if (isTempBannedNow()) {
      setTempBanNowMs(Date.now());
      setTempBanModalOpen(true);
      return;
    }
    if (blockedIds.includes(targetUser.id)) {
      showToast(t('chatBlockedNotice'));
      return;
    }

    if (authMode === 'firebase' && realUserIds.has(targetUser.id)) {
      void createCallInviteInFirestore(currentUser, targetUser, mode)
        .then((session) => {
          setActiveCall({
            callId: session.id,
            roomID: session.roomID,
            mode,
            remoteUser: targetUser,
            status: 'ringing',
            isCaller: true,
          });
        })
        .catch(() => {
          showToast('تعذر بدء المكالمة، يرجى المحاولة مرة أخرى');
        });
      return;
    }

    setActiveCall({
      callId: null,
      roomID: buildCallRoomId(currentUser.id, targetUser.id),
      mode,
      remoteUser: targetUser,
      status: 'accepted',
      isCaller: true,
    });
  };

  const handleAcceptIncomingCall = (call: CallSession) => {
    const startAcceptedCall = () => {
      void updateCallStatusInFirestore(call.id, 'accepted');
      const matchedProfile =
        combinedRealUsers.find((u) => u.id === call.callerId) ||
        adminRealUsers.find((u) => u.id === call.callerId) || {
          ...OFFICIAL_SUPPORT_USER,
          id: call.callerId,
          numericId: call.callerId.slice(0, 6),
          name: call.callerName,
          avatar: call.callerAvatar,
          countryCode: call.callerCountryCode,
          countryFlag: call.callerCountryFlag,
          isOfficialSupport: false,
          bio: '',
          online: true,
          isOnline: true,
        };
      setIncomingCall(null);
      setActiveCall({
        callId: call.id,
        roomID: call.roomID,
        mode: call.type,
        remoteUser: matchedProfile,
        status: 'accepted',
        isCaller: false,
      });
    };

    ensureCameraMicPermission(startAcceptedCall);
  };

  const handleRejectIncomingCall = (call: CallSession) => {
    void updateCallStatusInFirestore(call.id, 'rejected');
    setIncomingCall(null);
  };

  const handleEndActiveCall = () => {
    if (activeCall?.callId) {
      const nextStatus: CallStatus =
        activeCall.status === 'ringing' && activeCall.isCaller ? 'missed' : 'ended';
      void updateCallStatusInFirestore(activeCall.callId, nextStatus);
    }
    setActiveCall(null);
  };

  const handleSendGift = (targetUser: UserProfile, gift: VirtualGift): boolean => {
    if (!currentUser) return false;
    if (blockedIds.includes(targetUser.id)) {
      showToast(t('chatBlockedNotice'));
      return false;
    }
    if (pointsBalance < gift.cost) {
      showToast('رصيد النقاط غير كافٍ، اشحن محفظتك أولاً');
      return false;
    }

    const isRealReceiver = realUserIds.has(targetUser.id);
    const hadFrameBeforeGift = Boolean(
      gift.category === 'frame' && gift.frameId && ownedFrames.includes(gift.frameId)
    );
    setPointsBalance((p) => Math.max(0, p - gift.cost));

    if (gift.category === 'frame' && gift.frameId) {
      setOwnedFrames((prev) =>
        prev.includes(gift.frameId!) ? prev : [...prev, gift.frameId!]
      );
    }

    if (authMode === 'firebase') {
      void sendGiftInFirestore(
        currentUser,
        targetUser,
        isRealReceiver,
        gift,
        ownedFrames
      )
        .then((ok) => {
          if (!ok) {
            setPointsBalance((p) => p + gift.cost);
            if (gift.category === 'frame' && gift.frameId && !hadFrameBeforeGift) {
              setOwnedFrames((prev) => prev.filter((f) => f !== gift.frameId));
            }
            showToast('تعذّر إتمام إرسال الهدية، يرجى التحقق من رصيدك والمحاولة مرة أخرى.');
          }
        })
        .catch(() => {
          setPointsBalance((p) => p + gift.cost);
          if (gift.category === 'frame' && gift.frameId && !hadFrameBeforeGift) {
            setOwnedFrames((prev) => prev.filter((f) => f !== gift.frameId));
          }
          showToast('تعذّر إرسال الهدية بسبب انقطاع الشبكة، تم استرجاع النقاط.');
        });
    }

    // If receiver is not a real Firestore user (or demo mode), update local demo gift record & thread
    if (!isRealReceiver || authMode !== 'firebase') {
      setDemoGiftTxs((prev) => [
        ...prev,
        {
          id: `demo-gift-${Date.now()}`,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderAvatar: currentUser.avatar,
          senderFrame: currentUser.frame,
          senderCountryCode: currentUser.countryCode,
          senderCountryFlag: currentUser.countryFlag,
          senderVipTier: currentUser.vipTier,
          receiverId: targetUser.id,
          receiverName: targetUser.name,
          giftId: gift.id,
          giftName: gift.nameAr,
          cost: gift.cost,
          createdAtMs: Date.now(),
        },
      ]);

      const thread = localThreads.find((t) => t.userId === targetUser.id);
      const giftMsg: ChatMessage = {
        id: `mg-${Date.now()}`,
        senderId: currentUser.id,
        type: gift.category === 'ai-song' ? 'ai-song' : 'gift',
        giftId: gift.id,
        giftName: gift.nameAr,
        giftCost: gift.cost,
        songTitle: gift.category === 'ai-song' ? gift.nameAr : undefined,
        timestamp: 'الآن',
      };

      if (thread) {
        setLocalThreads((prev) =>
          prev.map((tItem) =>
            tItem.id === thread.id
              ? {
                  ...tItem,
                  lastMessagePreview: `🎁 أرسل ${gift.nameAr}`,
                  lastMessageType: 'gift',
                  lastTimestamp: 'الآن',
                  messages: [...tItem.messages, giftMsg],
                }
              : tItem
          )
        );
      } else if (pendingChatDraft?.user.id === targetUser.id) {
        const draftId = pendingChatDraft.threadId;
        setLocalThreads((prev) => [
          {
            id: draftId,
            userId: targetUser.id,
            user: pendingChatDraft.user,
            unreadCount: 0,
            lastMessagePreview: `🎁 أرسل ${gift.nameAr}`,
            lastMessageType: 'gift',
            lastSenderId: currentUser.id,
            lastTimestamp: 'الآن',
            messages: [giftMsg],
          },
          ...prev,
        ]);
        setPendingChatDraft(null);
      }
    }

    triggerGiftCelebration({
      giftId: gift.id,
      giftName: gift.nameAr,
      giftCost: gift.cost,
      senderId: currentUser.id,
      senderName: currentUser.name,
      receiverId: targetUser.id,
      receiverName: targetUser.name,
      isLocalSend: true,
    });
    return true;
  };

  const handleCreateGroup = async (
    name: string,
    regionHeader: string,
    description: string,
    isPublic = true
  ): Promise<CreateGroupResult> => {
    if (!currentUser) return { ok: false, reason: 'error' };
    const maxAllowed = getMaxNearbyGroupsForTier(currentUser.vipTier);

    if (authMode === 'firebase') {
      const res = await createGroupInFirestore(
        currentUser,
        name,
        regionHeader,
        description,
        isPublic
      );
      if (!res.ok) {
        if (res.reason === 'limit_reached') {
          const allowed = res.maxAllowed ?? maxAllowed;
          showToast(
            `وصلت إلى الحد الأقصى المسموح به (${
              allowed === 1 ? 'مجموعة واحدة فقط' : `${allowed} مجموعات`
            }) لعضويتك الحالية`
          );
        }
        return res;
      }
      showToast(`تم إنشاء مجموعة "${name}" بنجاح`);
      return res;
    }

    const myDemoCount = localGroups.filter(
      (g) => !g.creatorId || g.creatorId === currentUser.id
    ).length;
    if (myDemoCount >= maxAllowed) {
      showToast(
        `وصلت إلى الحد الأقصى المسموح به (${
          maxAllowed === 1 ? 'مجموعة واحدة فقط' : `${maxAllowed} مجموعات`
        }) لعضويتك الحالية`
      );
      return {
        ok: false,
        reason: 'limit_reached',
        maxAllowed,
        currentCount: myDemoCount,
      };
    }

    const newGroup: NearbyGroup = {
      id: `g-${Date.now()}`,
      name,
      avatar: currentUser.avatar,
      regionHeader,
      distanceKm: 1,
      memberCount: 1,
      maxMembers: 50,
      description,
      creatorId: currentUser.id,
      isPublic,
      adminIds: [],
      memberIds: [currentUser.id],
      joined: true,
    };
    setLocalGroups((prev) => [newGroup, ...prev]);
    showToast(`تم إنشاء مجموعة "${name}" بنجاح`);
    return { ok: true };
  };

  const handleOpenGroup = (group: NearbyGroup) => {
    if (currentUser && group.bannedIds?.includes(currentUser.id)) {
      showToast('تم حظرك من هذه المجموعة ولا يمكنك فتحها أو الانضمام إليها مجدداً.');
      return;
    }
    setActiveGroupId(group.id);
  };

  const handleSendDemoGroupMessage = (groupId: string, payload: GroupMessagePayload) => {
    if (!currentUser) return;
    const nowLabel = new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMsg: GroupChatMessage = {
      id: `gm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      type: payload.type || 'text',
      text: payload.text || '',
      imageUrl: payload.imageUrl,
      videoUrl: payload.videoUrl,
      voiceUrl: payload.voiceUrl,
      voiceDurationSec: payload.voiceDurationSec,
      giftId: payload.giftId,
      giftName: payload.giftName,
      giftCost: payload.giftCost,
      recipientId: payload.recipientId,
      recipientName: payload.recipientName,
      replyTo: payload.replyTo,
      timestamp: nowLabel,
    };
    setDemoGroupMessages((prev) => ({
      ...prev,
      [groupId]: [...(prev[groupId] || []), newMsg],
    }));
  };

  const handleToggleGroupPrivacy = async (
    groupId: string,
    nextIsPublic: boolean
  ): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await updateGroupPrivacyInFirestore(groupId, nextIsPublic);
      showToast(nextIsPublic ? 'أصبحت المجموعة عامة الآن' : 'أصبحت المجموعة خاصة الآن');
      return;
    }
    setLocalGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, isPublic: nextIsPublic } : g))
    );
    showToast(nextIsPublic ? 'أصبحت المجموعة عامة الآن' : 'أصبحت المجموعة خاصة الآن');
  };

  const handleToggleGroupModerator = async (
    groupId: string,
    targetUserId: string,
    makeModerator: boolean
  ): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await toggleGroupModeratorInFirestore(groupId, targetUserId, makeModerator);
      showToast(makeModerator ? 'تم تعيين العضو مشرفاً' : 'تمت إزالة صلاحية المشرف');
      return;
    }
    setLocalGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const currAdmins = g.adminIds || [];
        return {
          ...g,
          adminIds: makeModerator
            ? Array.from(new Set([...currAdmins, targetUserId]))
            : currAdmins.filter((id) => id !== targetUserId),
        };
      })
    );
    showToast(makeModerator ? 'تم تعيين العضو مشرفاً' : 'تمت إزالة صلاحية المشرف');
  };

  const handleKickGroupMember = async (
    groupId: string,
    targetUserId: string
  ): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await kickGroupMemberInFirestore(groupId, targetUserId);
      showToast('تم طرد العضو من المجموعة');
      return;
    }
    setLocalGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const nextMembers = (g.memberIds || []).filter((id) => id !== targetUserId);
        return {
          ...g,
          memberIds: nextMembers,
          adminIds: (g.adminIds || []).filter((id) => id !== targetUserId),
          memberCount: Math.max(1, g.memberCount - 1),
        };
      })
    );
    showToast('تم طرد العضو من المجموعة');
  };

  const handleBanGroupMember = async (
    groupId: string,
    targetUserId: string
  ): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await banGroupMemberInFirestore(groupId, targetUserId);
      showToast('تم حظر العضو من المجموعة نهائياً');
      return;
    }
    setLocalGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const wasMember = (g.memberIds || []).includes(targetUserId);
        const nextMembers = (g.memberIds || []).filter((id) => id !== targetUserId);
        const nextBanned = Array.from(new Set([...(g.bannedIds || []), targetUserId]));
        return {
          ...g,
          memberIds: nextMembers,
          adminIds: (g.adminIds || []).filter((id) => id !== targetUserId),
          bannedIds: nextBanned,
          memberCount: wasMember ? Math.max(1, g.memberCount - 1) : g.memberCount,
        };
      })
    );
    showToast('تم حظر العضو من المجموعة نهائياً');
  };

  const handleLeaveGroup = async (groupId: string): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await leaveGroupInFirestore(groupId, currentUser.id);
      setActiveGroupId(null);
      showToast('تمت مغادرة المجموعة');
      return;
    }
    setLocalGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              joined: false,
              memberIds: (g.memberIds || []).filter((id) => id !== currentUser.id),
              adminIds: (g.adminIds || []).filter((id) => id !== currentUser.id),
              memberCount: Math.max(1, g.memberCount - 1),
            }
          : g
      )
    );
    setActiveGroupId(null);
    showToast('تمت مغادرة المجموعة');
  };

  const handleDeleteGroup = async (groupId: string): Promise<void> => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      await deleteGroupInFirestore(groupId);
      setActiveGroupId(null);
      showToast('تم حذف المجموعة بنجاح');
      return;
    }
    setLocalGroups((prev) => prev.filter((g) => g.id !== groupId));
    setActiveGroupId(null);
    showToast('تم حذف المجموعة بنجاح');
  };

  const handleSendGroupGiftToMember = async (
    _groupId: string,
    targetUser: UserProfile,
    gift: VirtualGift
  ): Promise<boolean> => {
    return handleSendGift(targetUser, gift);
  };

  const handleJoinGroup = async (group: NearbyGroup) => {
    if (currentUser && group.bannedIds?.includes(currentUser.id)) {
      showToast('تم حظرك من هذه المجموعة ولا يمكنك الانضمام إليها مجدداً.');
      return;
    }

    if (authMode === 'firebase' && currentUser && groups.some((g) => g.id === group.id)) {
      if (group.joined) {
        setActiveGroupId(group.id);
        return;
      }
      const res: JoinGroupResult = await joinGroupInFirestore(group.id, currentUser.id);
      if (res.ok) {
        if (res.reason !== 'already_member') {
          showToast(`انضممت إلى "${group.name}" بنجاح`);
        }
        setActiveGroupId(group.id);
      } else if (res.reason === 'banned') {
        showToast('تم حظرك من هذه المجموعة ولا يمكنك الانضمام إليها مجدداً.');
      } else if (res.reason === 'full') {
        showToast('عذراً، المجموعة ممتلئة ولا يمكن الانضمام حالياً');
      } else if (res.reason === 'not_found') {
        showToast('هذه المجموعة لم تعد موجودة');
      } else {
        showToast('تعذّر الانضمام إلى المجموعة، يرجى المحاولة مرة أخرى.');
      }
      return;
    }

    setLocalGroups((prev) =>
      prev.map((g) =>
        g.id === group.id
          ? {
              ...g,
              joined: true,
              memberIds: currentUser
                ? Array.from(new Set([...(g.memberIds || []), currentUser.id]))
                : g.memberIds,
              memberCount: g.joined
                ? g.memberCount
                : Math.min(g.maxMembers, g.memberCount + 1),
            }
          : g
      )
    );
    if (!group.joined) {
      showToast(`انضممت إلى "${group.name}" بنجاح`);
    }
    setActiveGroupId(group.id);
  };

  const syncedVipWingForUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (authMode !== 'firebase' || !currentUser || currentUser.vipTier === 'none') return;
    if (currentUser.hasCustomStoreFrame) return;
    const expectedWing = getExclusiveVipFrameId(currentUser.vipTier);
    if (expectedWing === 'none' || currentUser.frame === expectedWing) return;
    const shouldUpgradeToWing =
      currentUser.frame === 'none' ||
      isExclusiveVipWingFrame(currentUser.frame) ||
      isLegacyAutoVipFrame(currentUser.frame, currentUser.vipTier);
    if (!shouldUpgradeToWing) return;
    const syncKey = `${currentUser.id}:${currentUser.vipTier}:${expectedWing}`;
    if (syncedVipWingForUidRef.current === syncKey) return;
    syncedVipWingForUidRef.current = syncKey;
    setCurrentUser((prev) =>
      prev ? { ...prev, frame: expectedWing, hasCustomStoreFrame: false } : prev
    );
    void updateUserOwnFieldsInFirestore(currentUser.id, {
      frame: expectedWing,
      hasCustomStoreFrame: false,
    });
  }, [authMode, currentUser]);

  const handlePurchaseVip = (_tier: Exclude<VipTierId, 'none'>) => {
    showToast('قريباً — بوابة الدفع الإلكتروني قيد التفعيل، ترقبوا الإطلاق قريباً!');
  };

  const handleBookSuperstarSeat = async (
    tier: 1 | 2 | 3,
    slotIndex: number,
    cost: number
  ): Promise<boolean> => {
    if (!currentUser) return false;

    if (authMode === 'firebase') {
      try {
        const result = await bookSuperstarSeatInFirestore(currentUser, tier, slotIndex, cost);
        setPointsBalance(result.nextBalance);
        setCurrentUser((prev) =>
          prev ? { ...prev, pointsBalance: result.nextBalance } : prev
        );
        if (result.demotedUserName && result.demotedToRank) {
          showToast(
            `مبارك! تم حجز مقعدك لمدة 7 أيام ونقل ${result.demotedUserName} للمركز #${result.demotedToRank} ⭐`
          );
        } else {
          showToast('مبارك! تم حجز مقعدك في منصة سوبر ستار لمدة 7 أيام ⭐');
        }
        return true;
      } catch (error) {
        console.error('Superstar seat booking error:', error);
        const rawMessage = error instanceof Error ? error.message.trim() : '';
        const msg =
          rawMessage && !rawMessage.startsWith('{')
            ? rawMessage
            : 'تعذّر إتمام الحجز حالياً، يرجى المحاولة مرة أخرى.';
        showToast(msg);
        return false;
      }
    }

    // Local demo fallback (not connected to Firestore)
    if (pointsBalance < cost) {
      showToast(`رصيدك الحالي غير كافٍ (${cost}P مطلوب)`);
      return false;
    }

    const nowMs = Date.now();
    const targetSeatId = `tier${tier}_${slotIndex}`;
    const existingTarget =
      tier === 1
        ? superstarStage.tier1
        : tier === 2
        ? superstarStage.tier2[slotIndex]
        : superstarStage.tier3[slotIndex];

    const minRequired =
      existingTarget && existingTarget.userId !== currentUser.id
        ? Math.max(SUPERSTAR_BASE_COST[tier], existingTarget.cost + SUPERSTAR_OUTBID_STEP)
        : SUPERSTAR_BASE_COST[tier];

    if (cost < minRequired) {
      showToast(`يلزم ${minRequired}P على الأقل للمنافسة على هذا المقعد`);
      return false;
    }

    setPointsBalance(pointsBalance - cost);

    const mySeat: SuperstarSeatUser = {
      seatId: targetSeatId,
      tier,
      slotIndex,
      userId: currentUser.id,
      name: currentUser.name,
      avatar: currentUser.avatar,
      countryCode: currentUser.countryCode,
      countryFlag: currentUser.countryFlag,
      vipTier: currentUser.vipTier,
      frame: isExclusiveVipWingFrame(currentUser.frame)
        ? currentUser.frame
        : tier === 1
        ? 'gold-crown'
        : currentUser.frame,
      cost,
      bookedAtMs: nowMs,
      expiresAtMs: nowMs + SUPERSTAR_STAY_MS,
      isCurrentUser: true,
    };

    setSuperstarStage((prev) => {
      const cleanedTier1 = prev.tier1?.userId === currentUser.id ? null : prev.tier1;
      const cleanedTier2 = prev.tier2.map((s) => (s?.userId === currentUser.id ? null : s));
      const cleanedTier3 = prev.tier3.map((s) => (s?.userId === currentUser.id ? null : s));
      const next: SuperstarStageState = {
        tier1: cleanedTier1,
        tier2: [...cleanedTier2],
        tier3: [...cleanedTier3],
      };

      const displaced =
        tier === 1 ? prev.tier1 : tier === 2 ? prev.tier2[slotIndex] : prev.tier3[slotIndex];

      if (tier === 1) next.tier1 = mySeat;
      else if (tier === 2) next.tier2[slotIndex] = mySeat;
      else next.tier3[slotIndex] = mySeat;

      if (displaced && displaced.userId !== currentUser.id && displaced.expiresAtMs > nowMs) {
        const orderedSlots: Array<{ tier: 1 | 2 | 3; slotIndex: number }> = [
          { tier: 1, slotIndex: 0 },
          { tier: 2, slotIndex: 0 },
          { tier: 2, slotIndex: 1 },
          ...Array.from({ length: 15 }, (_, i) => ({ tier: 3 as const, slotIndex: i })),
        ];
        const targetIdx = orderedSlots.findIndex(
          (s) => s.tier === tier && s.slotIndex === slotIndex
        );
        const getSlot = (t: 1 | 2 | 3, i: number) =>
          t === 1 ? next.tier1 : t === 2 ? next.tier2[i] : next.tier3[i];

        let demoteSlot: { tier: 1 | 2 | 3; slotIndex: number } | null = null;
        for (let i = targetIdx + 1; i < orderedSlots.length; i++) {
          const cand = orderedSlots[i];
          if (!getSlot(cand.tier, cand.slotIndex)) {
            demoteSlot = cand;
            break;
          }
        }
        if (!demoteSlot && displaced.tier === 3) {
          for (let i = 0; i < targetIdx; i++) {
            const cand = orderedSlots[i];
            if (cand.tier === 3 && !getSlot(cand.tier, cand.slotIndex)) {
              demoteSlot = cand;
              break;
            }
          }
        }
        if (demoteSlot) {
          const moved: SuperstarSeatUser = {
            ...displaced,
            seatId: `tier${demoteSlot.tier}_${demoteSlot.slotIndex}`,
            tier: demoteSlot.tier,
            slotIndex: demoteSlot.slotIndex,
          };
          if (demoteSlot.tier === 2) next.tier2[demoteSlot.slotIndex] = moved;
          else if (demoteSlot.tier === 3) next.tier3[demoteSlot.slotIndex] = moved;
        }
      }

      return next;
    });

    showToast('مبارك! تم حجز مقعدك في منصة سوبر ستار لمدة 7 أيام ⭐');
    return true;
  };

  const handleToggleLike = (uid: string, type: 'like' | 'match' = 'like') => {
    const currentlyLiked = likedIds.includes(uid);
    if (authMode === 'firebase' && currentUser && realUserIds.has(uid)) {
      void setLikeInFirestore(currentUser.id, uid, !currentlyLiked, type);
      return;
    }
    setLocalLikedIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  const handleTogglePhotoLike = useCallback(
    async (targetUser: UserProfile, photoUrl: string) => {
      const actorId = currentUser?.id || effectiveCurrentUser?.id;
      if (
        !actorId ||
        !targetUser?.id ||
        targetUser.id === actorId ||
        targetUser.isOfficialSupport ||
        !photoUrl
      ) {
        return;
      }
      const scopedKey = buildScopedPhotoKey(targetUser.id, photoUrl);
      if (!scopedKey) return;
      const currentlyLiked = likedPhotoScopedKeys.has(scopedKey);
      const nextLiked = !currentlyLiked;

      if (authMode === 'firebase' && currentUser) {
        setOptimisticPhotoLikes((prev) => ({ ...prev, [scopedKey]: nextLiked }));
        try {
          await setPhotoLikeInFirestore(currentUser.id, targetUser.id, photoUrl, nextLiked);
        } catch {
          showToast('تعذّر تحديث الإعجاب بالصورة، يرجى المحاولة مرة أخرى');
        } finally {
          setOptimisticPhotoLikes((prev) => {
            if (!(scopedKey in prev)) return prev;
            const copy = { ...prev };
            delete copy[scopedKey];
            return copy;
          });
        }
        return;
      }

      setLocalLikedPhotoScopedKeys((prev) =>
        nextLiked
          ? Array.from(new Set([...prev, scopedKey]))
          : prev.filter((k) => k !== scopedKey)
      );
    },
    [authMode, currentUser, effectiveCurrentUser?.id, likedPhotoScopedKeys, showToast]
  );

  const handleToggleFriend = useCallback(
    (target: UserProfile | string) => {
      const uid = typeof target === 'string' ? target : target.id;
      if (!uid || uid === OFFICIAL_SUPPORT_USER.id || uid === effectiveCurrentUser?.id) {
        return;
      }
      const targetUserObj =
        typeof target === 'string'
          ? users.find((u) => u.id === uid) ||
            threads.find((t) => t.userId === uid)?.user ||
            adminRealUsers.find((u) => u.id === uid) ||
            null
          : target;
      const displayName = targetUserObj?.name || 'المستخدم';
      const currentFriends = Array.from(new Set(friendIdsRef.current));
      const exists = currentFriends.includes(uid);
      const nextFriends = exists
        ? currentFriends.filter((x) => x !== uid)
        : Array.from(new Set([...currentFriends, uid]));

      friendIdsRef.current = nextFriends;
      setFriendIds(nextFriends);

      if (authMode === 'firebase' && currentUser) {
        void updateUserPrivateInFirestore(currentUser.id, {
          friendIds: nextFriends,
        });
      }
      showToast(
        exists
          ? `تمت إزالة ${displayName} من قائمة الأصدقاء`
          : `تمت إضافة ${displayName} إلى قائمة الأصدقاء`
      );
    },
    [authMode, currentUser, effectiveCurrentUser?.id, users, threads, adminRealUsers, showToast]
  );

  const handleReportSubmission = (
    reportedUser: UserProfile,
    reason: string,
    details?: string
  ) => {
    if (!effectiveCurrentUser) return;
    const latestReported =
      users.find((u) => u.id === reportedUser.id) ||
      adminRealUsers.find((u) => u.id === reportedUser.id);
    const resolvedReported: UserProfile = latestReported
      ? {
          ...reportedUser,
          avatar: latestReported.avatar || reportedUser.avatar,
          photos:
            Array.isArray(latestReported.photos) && latestReported.photos.length > 0
              ? latestReported.photos
              : reportedUser.photos,
        }
      : reportedUser;
    const cleanDetails = details?.trim() ? details.trim().slice(0, 500) : undefined;
    const matchingThread = threads.find((t) => t.userId === resolvedReported.id);
    const localMessages = matchingThread?.messages ?? [];
    if (authMode === 'firebase') {
      void submitReportInFirestore(
        effectiveCurrentUser,
        resolvedReported,
        reason,
        localMessages,
        cleanDetails
      );
    } else {
      const evidence = formatChatEvidenceText(effectiveCurrentUser, resolvedReported, localMessages);
      const newRep: UserReport = {
        id: `rep-${Date.now()}`,
        reporterId: effectiveCurrentUser.id,
        reporterName: effectiveCurrentUser.name,
        reportedUserId: resolvedReported.id,
        reportedUserName: resolvedReported.name,
        reportedUserAvatar: resolvedReported.avatar,
        reportedUserPhotos:
          Array.isArray(resolvedReported.photos) && resolvedReported.photos.length > 0
            ? [...resolvedReported.photos]
            : undefined,
        reason,
        details: cleanDetails,
        chatEvidence: evidence.text || undefined,
        chatEvidenceCount: evidence.count,
        status: 'new',
        ticketType: 'abuse',
        timestamp: 'الآن',
        createdAtMs: Date.now(),
      };
      setDemoReports((prev) => [newRep, ...prev]);
    }
    showToast('تم استلام بلاغك بنجاح، ستتم مراجعته واتخاذ الإجراء اللازم خلال 24 ساعة');
  };

  const handleBlockUser = async (targetUid: string): Promise<void> => {
    if (!effectiveCurrentUser || !targetUid || targetUid === OFFICIAL_SUPPORT_USER.id) return;
    const nextBlocked = blockedIds.includes(targetUid)
      ? blockedIds
      : [...blockedIds, targetUid];
    setBlockedIds(nextBlocked);
    if (authMode === 'firebase') {
      try {
        await updateUserPrivateInFirestore(effectiveCurrentUser.id, {
          blockedIds: nextBlocked,
        });
      } catch {
        showToast('تعذّر تحديث قائمة الحظر في السحابة');
        return;
      }
    }
    showToast('تم حظر المستخدم مع الاحتفاظ بسجل المحادثة للقراءة فقط');
  };

  const handleUnblockUser = async (targetUid: string): Promise<void> => {
    if (!effectiveCurrentUser || !targetUid) return;
    const nextBlocked = blockedIds.filter((x) => x !== targetUid);
    setBlockedIds(nextBlocked);
    if (authMode === 'firebase') {
      try {
        await updateUserPrivateInFirestore(effectiveCurrentUser.id, {
          blockedIds: nextBlocked,
        });
      } catch {
        showToast('تعذّر إلغاء الحظر في قاعدة البيانات');
        return;
      }
    }
    showToast('تم إلغاء الحظر واستعادة إمكانية المراسلة');
  };

  const isInMainShell =
    authMode !== 'loading' &&
    Boolean(effectiveCurrentUser) &&
    !(effectiveCurrentUser?.isBanned && !isRealAdmin);

  // Automatic expiration timer & live countdown refresh for temporary chat/voice ban
  const activeTempBanUntilMs = effectiveCurrentUser?.chatBanUntilMs ?? null;
  useEffect(() => {
    if (isRealAdmin || !activeTempBanUntilMs || activeTempBanUntilMs <= Date.now()) {
      return;
    }
    const remainingMs = activeTempBanUntilMs - Date.now();
    const expireTimer = window.setTimeout(() => {
      setTempBanNowMs(Date.now());
    }, Math.min(remainingMs + 50, 2147483647));

    const tickInterval = window.setInterval(() => {
      setTempBanNowMs(Date.now());
    }, 30000);

    return () => {
      window.clearTimeout(expireTimer);
      window.clearInterval(tickInterval);
    };
  }, [activeTempBanUntilMs, isRealAdmin]);

  // Auto-open official notice when restriction starts, and auto-lift cleanly when expired or removed
  useEffect(() => {
    if (!isInMainShell || !effectiveCurrentUser) {
      setTempBanModalOpen(false);
      return;
    }
    if (isTempBanned && typeof effectiveCurrentUser.chatBanUntilMs === 'number') {
      if (shownTempBanUntilRef.current !== effectiveCurrentUser.chatBanUntilMs) {
        shownTempBanUntilRef.current = effectiveCurrentUser.chatBanUntilMs;
        setTempBanNowMs(Date.now());
        setTempBanModalOpen(true);
      }
      return;
    }
    if (shownTempBanUntilRef.current !== null) {
      shownTempBanUntilRef.current = null;
      setTempBanModalOpen(false);
      showToast('انتهت مدة التقييد المؤقت، يمكنك الآن الدردشة والمشاركة في الغرف الصوتية');
    }
  }, [isInMainShell, isTempBanned, effectiveCurrentUser, showToast]);

  // Automatically remove restricted user from any occupied voice room mic seat
  useEffect(() => {
    if (authMode !== 'firebase' || !isTempBanned || !effectiveCurrentUser) return;
    combinedRealVoiceRooms.forEach((room) => {
      const seated = room.seats.some(
        (s) =>
          (s.userId && s.userId === effectiveCurrentUser.id) ||
          s.userName === effectiveCurrentUser.name
      );
      if (seated) {
        void leaveVoiceRoomSeatsInFirestore(room.id, effectiveCurrentUser);
      }
    });
  }, [authMode, isTempBanned, effectiveCurrentUser, combinedRealVoiceRooms]);

  return (
    <BackNavigationProvider
      activeTab={isInMainShell ? activeTab : 'nearby'}
      onReturnToNearby={handleReturnToNearby}
      onShowExitToast={triggerExitPromptToast}
    >
      {(() => {
        if (authMode === 'loading') {
          return (
      <div className="min-h-dvh w-full bg-neutral-100 dark:bg-[#0A0A0A] flex justify-center">
        <div className="w-full max-w-[430px] min-h-dvh bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] flex flex-col items-center justify-center text-white gap-4 px-6 text-center shadow-2xl">
          <div className="w-[84px] h-[84px] rounded-3xl overflow-hidden border-2 border-white/85 ring-4 ring-white/20 shadow-[0_14px_34px_rgba(0,0,0,0.22)]">
            <img
              src={appBrandIcon}
              alt={t('appName')}
              className="w-full h-full object-cover select-none"
              draggable={false}
            />
          </div>
          {!sessionRestoreDelayed ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-white" />
              <p className="text-sm font-bold">{t('restoringSession')}</p>
            </>
          ) : (
            <div className="space-y-3 max-w-[270px]">
              <p className="text-sm font-extrabold">{t('accountStillSignedIn')}</p>
              <p className="text-xs text-white/90 leading-relaxed">
                {t('sessionRestoreDelayedDesc')}
              </p>
              <button
                type="button"
                onClick={() => retrySessionRestoreRef.current?.()}
                className="w-full py-2.5 rounded-2xl bg-white text-[#FB176C] font-extrabold text-xs shadow-md hover:bg-white/95 transition-colors"
              >
                {t('retryNow')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  markManualLogout(auth.currentUser?.uid);
                  clearRememberedLoginData();
                  await signOutFirebase().catch(() => {});
                  setSessionRestoreDelayed(false);
                  setAuthMode(null);
                  setCurrentUser(null);
                }}
                className="w-full py-2 rounded-xl text-white/85 hover:text-white text-[11px] font-bold underline underline-offset-2"
              >
                {t('logoutAndSwitchAccount')}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!effectiveCurrentUser) {
    if (showLandingPage && !pendingFirebaseUser) {
      return <SmartLandingPage onContinueInBrowser={handleContinueInBrowser} />;
    }
    return (
      <div className="min-h-dvh w-full bg-neutral-100 dark:bg-[#0A0A0A] flex justify-center">
        <div className="w-full max-w-[430px] min-h-dvh shadow-2xl overflow-hidden bg-white dark:bg-[#121212]">
          <OnboardingFlow
            pendingFirebaseUser={pendingFirebaseUser}
            onComplete={handleOnboardingComplete}
          />
        </div>
      </div>
    );
  }

  if (effectiveCurrentUser.isBanned && !isRealAdmin) {
    return (
      <div
        dir={dir}
        className="min-h-dvh w-full bg-neutral-100 dark:bg-[#0A0A0A] flex justify-center"
      >
        <div className="w-full max-w-[430px] min-h-dvh bg-white dark:bg-[#121212] flex flex-col items-center justify-center p-6 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/40 text-[#FF4D4F] flex items-center justify-center">
            <Ban className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white">
            {t('accountBannedTitle')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-[290px]">
            {t('accountBannedDesc')}
          </p>
          <button
            type="button"
            onClick={async () => {
              if (authMode === 'firebase' && currentUser) {
                markManualLogout(currentUser.id);
                clearRememberedLoginData();
                await setUserPresenceInFirestore(currentUser.id, false, { updateActivity: false }).catch(() => {});
                await signOutFirebase().catch(() => {});
              }
              activePresenceUidRef.current = null;
              setAuthMode(null);
              setCurrentUser(null);
              setAdminOpen(false);
            }}
            className="w-full max-w-[260px] py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all shadow-md shadow-[#FB176C]/25"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('settingsLogout')}</span>
          </button>
        </div>
      </div>
    );
  }

  const adminUsersList: UserProfile[] =
    authMode === 'firebase'
      ? adminRealUsers
      : [
          { ...effectiveCurrentUser, pointsBalance },
          ...demoUsersState,
        ];

  const allKnownUsers = [effectiveCurrentUser, OFFICIAL_SUPPORT_USER, ...users];
  const rawSelectedProfileUser = selectedProfileUser
    ? selectedProfileUser.id === effectiveCurrentUser.id
      ? effectiveCurrentUser
      : users.find((u) => u.id === selectedProfileUser.id) ||
        adminRealUsers.find((u) => u.id === selectedProfileUser.id) ||
        selectedProfileUser
    : null;
  const resolvedSelectedProfileUser = rawSelectedProfileUser
    ? rawSelectedProfileUser.id === effectiveCurrentUser.id
      ? effectiveCurrentUser
      : (() => {
          const stats = computeUserGiftStats(activeGiftTxs, rawSelectedProfileUser.id);
          return {
            ...rawSelectedProfileUser,
            receivedGifts:
              stats.receivedGifts.length > 0
                ? stats.receivedGifts
                : rawSelectedProfileUser.receivedGifts,
            charismaScore: stats.charismaScore,
            receivedGiftsCount: stats.receivedGiftsCount,
          };
        })()
    : null;
  const friendCandidateMap = new Map<string, UserProfile>();
  users.forEach((u) => {
    if (!u.isBanned) friendCandidateMap.set(u.id, u);
  });
  threads.forEach((t) => {
    if (
      t.user &&
      !t.user.isOfficialSupport &&
      !t.user.isBanned &&
      !friendCandidateMap.has(t.user.id)
    ) {
      friendCandidateMap.set(t.user.id, t.user);
    }
  });
  adminRealUsers.forEach((u) => {
    if (!u.isBanned && !friendCandidateMap.has(u.id)) {
      friendCandidateMap.set(u.id, u);
    }
  });
  const friendUsers: UserProfile[] = Array.from(new Set(friendIds))
    .filter(
      (fid) =>
        fid !== OFFICIAL_SUPPORT_USER.id &&
        fid !== effectiveCurrentUser.id &&
        !blockedIds.includes(fid)
    )
    .map((fid) => friendCandidateMap.get(fid))
    .filter((u): u is UserProfile => Boolean(u));
  const blockedUsers: UserProfile[] = Array.from(new Set(blockedIds)).map((bid) => {
    const found =
      friendCandidateMap.get(bid) ||
      users.find((u) => u.id === bid) ||
      adminRealUsers.find((u) => u.id === bid);
    if (found) return found;
    return {
      ...OFFICIAL_SUPPORT_USER,
      id: bid,
      numericId: '000000',
      name: t('chatDefaultMemberName'),
      avatar: '',
      isOfficialSupport: false,
      bio: '',
      online: false,
      isOnline: false,
    };
  });

  const isCurrentUserVipSubscriber =
    effectiveCurrentUser.vipTier === 'vip' ||
    effectiveCurrentUser.vipTier === 'svip' ||
    effectiveCurrentUser.vipTier === 'ultimate';

  const resolvedVisitors: ProfileVisitor[] = !isCurrentUserVipSubscriber
    ? []
    : authMode === 'firebase'
    ? realVisitorRecords.map((rec) => {
        const liveUser =
          users.find((u) => u.id === rec.visitorId) ||
          adminRealUsers.find((u) => u.id === rec.visitorId);
        const fallbackUser: UserProfile = {
          id: rec.visitorId,
          numericId: '000000',
          name: rec.visitorName,
          avatar: rec.visitorAvatar,
          frame: rec.visitorFrame,
          gender: rec.visitorGender,
          age: rec.visitorAge,
          countryCode: rec.visitorCountryCode,
          countryFlag: rec.visitorCountryFlag,
          countryNameAr: '',
          city: rec.visitorCity,
          distanceKm: 0,
          distanceLabel: '',
          online: false,
          isOnline: false,
          lastActiveMinutes: 15,
          lastActiveLabel: 'مستخدم مسجل',
          bio: '',
          vipTier: rec.visitorVipTier,
          photoVerified: false,
          socialLinks: [],
          zodiac: 'الميزان',
          heightCm: 0,
          relationship: '',
          interests: [],
        };
        return {
          id: rec.id,
          user: liveUser || fallbackUser,
          visitedAt: formatVisitTimeArabic(rec.visitedAtMs),
          visitedAtMs: rec.visitedAtMs,
        };
      })
    : demoVisitors.map((v) => ({
        ...v,
        visitedAt: v.visitedAtMs ? formatVisitTimeArabic(v.visitedAtMs) : v.visitedAt,
      }));

  // Bottom Navigation Items
  const navItems: {
    id: MainTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    hotBadge?: boolean;
  }[] = [
    {
      id: 'nearby',
      label: t('navNearby'),
      icon: <MapPin className="w-[19px] h-[19px]" />,
      hotBadge: true,
    },
    {
      id: 'chat',
      label: t('navChat'),
      icon: <MessageCircle className="w-[19px] h-[19px]" />,
      badge: totalUnreadCount,
    },
    { id: 'discover', label: t('navDiscover'), icon: <LayoutGrid className="w-[19px] h-[19px]" /> },
    { id: 'contacts', label: t('navContacts'), icon: <Users className="w-[19px] h-[19px]" /> },
    { id: 'me', label: t('navMe'), icon: <IdCard className="w-[19px] h-[19px]" /> },
  ];

  const switchMainTab = (nextTab: MainTab) => {
    if (nextTab !== activeTab) {
      const prevIdx = MAIN_TABS_ORDER.indexOf(activeTab);
      const nextIdx = MAIN_TABS_ORDER.indexOf(nextTab);
      if (prevIdx !== -1 && nextIdx !== -1) {
        const advancing = nextIdx > prevIdx;
        setTabTransitionDir(
          isRtl
            ? advancing
              ? 'from-left'
              : 'from-right'
            : advancing
            ? 'from-right'
            : 'from-left'
        );
      }
      if (nextTab === 'nearby') {
        setNearbySubTab('people');
      } else if (nextTab === 'chat') {
        setChatSubTab('messages');
      } else if (nextTab === 'contacts') {
        setContactsSubTab('friends');
      }
      setActiveTab(nextTab);
    }
    setNavAnimState((prev) => ({ tab: nextTab, seq: prev.seq + 1 }));
  };

  const getCurrentUnifiedSwipeIndex = (): number => {
    if (activeTab === 'nearby') {
      if (nearbySubTab === 'people') return 0;
      if (nearbySubTab === 'groups') return 1;
      return 2;
    }
    if (activeTab === 'chat') {
      return chatSubTab === 'messages' ? 3 : 4;
    }
    if (activeTab === 'discover') return 5;
    if (activeTab === 'contacts') {
      return contactsSubTab === 'friends' ? 6 : 7;
    }
    return 8;
  };

  const applyUnifiedSwipeStep = (target: UnifiedNavStep, directionSign: 1 | -1) => {
    const dirClass: 'from-left' | 'from-right' = isRtl
      ? directionSign > 0
        ? 'from-left'
        : 'from-right'
      : directionSign > 0
      ? 'from-right'
      : 'from-left';

    if (target.tab !== activeTab) {
      setTabTransitionDir(dirClass);
      setActiveTab(target.tab);
      setNavAnimState((prev) => ({ tab: target.tab, seq: prev.seq + 1 }));
    }
    if (target.tab === 'nearby') {
      setNearbySubTab(target.nearbySub);
    } else if (target.tab === 'chat') {
      setChatSubTab(target.chatSub);
    } else if (target.tab === 'contacts') {
      setContactsSubTab(target.contactsSub);
    }
  };

  return (
    <>
      <GlobalBackHandlers
        hasPermissionModal={pendingPermissionModal !== null}
        onDismissPermissionModal={() => {
          if (pendingPermissionModal) handlePermissionSkip(pendingPermissionModal);
        }}
        hasIncomingCall={incomingCall !== null}
        onDismissIncomingCall={() => {
          if (incomingCall) handleRejectIncomingCall(incomingCall);
        }}
        hasActiveCall={activeCall !== null}
        onDismissActiveCall={handleEndActiveCall}
        hasTempBanModal={tempBanModalOpen}
        onDismissTempBanModal={() => setTempBanModalOpen(false)}
        adminOpen={adminOpen}
        onCloseAdmin={() => setAdminOpen(false)}
        leaderboardOpen={leaderboardOpen}
        onCloseLeaderboard={() => setLeaderboardOpen(false)}
      />
      <div className="min-h-dvh w-full bg-neutral-200/70 dark:bg-[#080808] flex justify-center">
        {/* Mobile Capacitor Viewport Frame: max-w-[430px] centered on desktop, 100vw/100dvh on mobile */}
        <div className="relative w-full max-w-[430px] h-[100dvh] bg-white dark:bg-[#121212] shadow-2xl overflow-hidden flex flex-col">
        {/* Active Screen Viewport */}
        <main
          className="flex-1 overflow-hidden relative"
          onTouchStart={(e) => {
            if (
              e.touches.length !== 1 ||
              activeThreadId ||
              selectedProfileUser ||
              giftModalUser ||
              leaderboardOpen ||
              adminOpen ||
              tempBanModalOpen ||
              activeCall ||
              incomingCall ||
              pendingPermissionModal
            ) {
              mainSwipeRef.current = null;
              return;
            }
            const targetEl = e.target as HTMLElement | null;
            if (
              targetEl?.closest(
                '.fixed.inset-0, [role="dialog"], .leaflet-container, input, textarea, select, [data-no-tab-swipe="true"]'
              )
            ) {
              mainSwipeRef.current = null;
              return;
            }
            let node: HTMLElement | null = targetEl;
            while (node && node !== e.currentTarget) {
              if (node.scrollWidth > node.clientWidth + 6) {
                const ovX = window.getComputedStyle(node).overflowX;
                if (ovX === 'auto' || ovX === 'scroll') {
                  mainSwipeRef.current = null;
                  return;
                }
              }
              node = node.parentElement;
            }
            const touch = e.touches[0];
            mainSwipeRef.current = {
              startX: touch.clientX,
              startY: touch.clientY,
              locked: null,
            };
          }}
          onTouchMove={(e) => {
            const swipe = mainSwipeRef.current;
            if (!swipe || e.touches.length !== 1) return;
            const touch = e.touches[0];
            const absDx = Math.abs(touch.clientX - swipe.startX);
            const absDy = Math.abs(touch.clientY - swipe.startY);
            if (!swipe.locked) {
              if (absDx < 12 && absDy < 12) return;
              if (absDy >= absDx * 0.85) {
                swipe.locked = 'vertical';
              } else if (absDx >= 16 && absDx > absDy * 1.4) {
                swipe.locked = 'horizontal';
              }
            }
          }}
          onTouchEnd={(e) => {
            const swipe = mainSwipeRef.current;
            mainSwipeRef.current = null;
            if (!swipe || swipe.locked !== 'horizontal') return;
            const touch = e.changedTouches[0];
            if (!touch) return;
            const dx = touch.clientX - swipe.startX;
            const dy = touch.clientY - swipe.startY;
            const absDx = Math.abs(dx);
            const absDy = Math.abs(dy);
            if (absDx < 50 || absDx <= absDy * 1.2) return;

            const currentIdx = getCurrentUnifiedSwipeIndex();
            const step: 1 | -1 = isRtl ? (dx > 0 ? 1 : -1) : dx < 0 ? 1 : -1;
            const nextIdx = currentIdx + step;
            if (nextIdx >= 0 && nextIdx < UNIFIED_SWIPE_SEQUENCE.length) {
              applyUnifiedSwipeStep(UNIFIED_SWIPE_SEQUENCE[nextIdx], step);
            }
          }}
          onTouchCancel={() => {
            mainSwipeRef.current = null;
          }}
        >
          <div
            key={activeTab}
            className={`h-full w-full ${
              tabTransitionDir === 'from-left'
                ? 'animate-tab-from-left'
                : tabTransitionDir === 'from-right'
                ? 'animate-tab-from-right'
                : ''
            }`}
          >
          {activeTab === 'nearby' && (
            <NearbyScreen
              currentUser={effectiveCurrentUser}
              pointsBalance={pointsBalance}
              users={users}
              groups={groups}
              blockedIds={blockedIds}
              currentUserTier={effectiveCurrentUser.vipTier}
              locationPermission={permissions.location}
              isSyncingLocation={isSyncingLocation}
              activeSubTab={nearbySubTab}
              onSubTabChange={setNearbySubTab}
              onRequestLocationPermission={() => syncCurrentUserLocation({ interactive: true })}
              onConfirmCustomLocation={handleConfirmCustomMapLocation}
              onResetToRealGps={handleResetToRealGpsLocation}
              onRefreshNearby={handleRefreshNearby}
              hasMoreUsers={authMode === 'firebase' && hasMoreNearbyUsers}
              loadingMoreUsers={loadingMoreNearbyUsers}
              onLoadMoreUsers={handleLoadMoreNearbyUsers}
              hasMoreGroups={authMode === 'firebase' && hasMoreNearbyGroups}
              loadingMoreGroups={loadingMoreNearbyGroups}
              onLoadMoreGroups={handleLoadMoreGroups}
              onSelectUser={handleSelectProfileUser}
              onCreateGroup={handleCreateGroup}
              onJoinGroup={handleJoinGroup}
              onOpenGroup={handleOpenGroup}
              onOpenVipCarousel={() => {
                setActiveTab('me');
                setVipCarouselExternal(true);
              }}
              onDeductAdvancedSearchPoints={async (cost: number) => {
                if (cost <= 0) return true;
                if (pointsBalance < cost) {
                  showToast(
                    `رصيدك غير كافٍ للبحث المتقدم (تحتاج ${cost} نقطة ورصيدك الحالي ${pointsBalance} نقطة)`
                  );
                  return false;
                }
                if (authMode === 'firebase') {
                  const res = await deductPointsForAdvancedSearchInFirestore(
                    effectiveCurrentUser.id,
                    cost
                  );
                  setPointsBalance(res.newBalance);
                  setCurrentUser((prev) =>
                    prev ? { ...prev, pointsBalance: res.newBalance } : prev
                  );
                  showToast(`تم خصم ${cost} نقطة وتطبيق البحث المتقدم`);
                  return true;
                }
                const nextBalance = Math.max(0, pointsBalance - cost);
                setPointsBalance(nextBalance);
                setCurrentUser((prev) =>
                  prev ? { ...prev, pointsBalance: nextBalance } : prev
                );
                showToast(`تم خصم ${cost} نقطة وتطبيق البحث المتقدم`);
                return true;
              }}
            />
          )}

          {activeTab === 'chat' && (
            <ChatScreen
              currentUser={effectiveCurrentUser}
              threads={threads}
              forYouDeck={forYouDeck}
              matches={matches}
              activeThreadId={activeThreadId}
              pointsBalance={pointsBalance}
              blockedIds={blockedIds}
              giftModalOpenForUser={giftModalUser}
              activeSubTab={chatSubTab}
              onSubTabChange={setChatSubTab}
              onSetActiveThreadId={handleSelectThread}
              onSendMessage={handleSendMessage}
              onSendGift={handleSendGift}
              onCloseGiftModalExternal={() => setGiftModalUser(null)}
              onOpenWalletTopUp={() => {
                setActiveTab('me');
                setWalletModalExternal(true);
              }}
              onSelectUser={handleSelectProfileUser}
              onLikeFromDeck={(u) => {
                setDeckHistory((h) => [u, ...h]);
                setForYouDeck((d) => d.slice(1));
                if (authMode === 'firebase' && realUserIds.has(u.id)) {
                  void setLikeInFirestore(effectiveCurrentUser.id, u.id, true, 'match');
                } else {
                  setLocalLikedIds((l) => (l.includes(u.id) ? l : [...l, u.id]));
                }
                setMatches((m) => (m.some((x) => x.id === u.id) ? m : [u, ...m]));
                showToast(`تطابقت مع ${u.name}! ❤️`);
              }}
              onRejectFromDeck={(u) => {
                setDeckHistory((h) => [u, ...h]);
                setForYouDeck((d) => d.slice(1));
              }}
              onUndoDeck={() => {
                if (deckHistory.length === 0) return;
                const [last, ...rest] = deckHistory;
                setDeckHistory(rest);
                setForYouDeck((d) => [last, ...d]);
              }}
              canUndoDeck={deckHistory.length > 0}
              onBlockUser={(id) => {
                void handleBlockUser(id);
              }}
              onUnblockUser={(id) => {
                void handleUnblockUser(id);
              }}
              onReportUser={(u, reason) => {
                handleReportSubmission(u, reason);
              }}
              onRequestCameraMic={ensureCameraMicPermission}
              onStartCall={handleStartCall}
              isActiveRealChat={isActiveRealChat}
              onTypingChange={handleTypingChange}
              onToggleReaction={handleToggleReaction}
              onDeleteMessage={handleDeleteMessage}
              onClearChatHistory={handleClearChatHistory}
              onDeleteChat={handleDeleteChat}
              onToast={showToast}
              friendIds={friendIds}
              onToggleFriend={handleToggleFriend}
              isSupportLocked={isSupportLocked}
              isTempBanned={isTempBanned}
              onDismissAllUnread={handleDismissAllUnread}
              onOpenTempBanNotice={() => {
                setTempBanNowMs(Date.now());
                setTempBanModalOpen(true);
              }}
              hasMoreOlderMessages={isActiveRealChat && hasMoreOlderMessages}
              loadingOlderMessages={loadingOlderMessages}
              onLoadOlderMessages={handleLoadOlderChatMessages}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverScreen
              currentUser={effectiveCurrentUser}
              pointsBalance={pointsBalance}
              users={users.filter((u) => !blockedIds.includes(u.id))}
              blockedIds={blockedIds}
              voiceRooms={authMode === 'firebase' ? combinedRealVoiceRooms : demoVoiceRooms}
              hasMoreVoiceRooms={authMode === 'firebase' && hasMoreVoiceRooms}
              loadingMoreVoiceRooms={loadingMoreVoiceRooms}
              onLoadMoreVoiceRooms={handleLoadMoreVoiceRooms}
              superstarStage={superstarStage}
              floatingBottles={authMode === 'firebase' ? realFloatingBottles : demoFloatingBottles}
              mySentBottles={authMode === 'firebase' ? realMySentBottles : demoMySentBottles}
              bottleChats={authMode === 'firebase' ? realBottleChats : demoBottleChats}
              bottleQuotaState={
                authMode === 'firebase' ? realBottleQuotaState : demoBottleQuotaState
              }
              demoBottleMessagesByChatId={demoBottleMessagesByChatId}
              visitors={resolvedVisitors}
              isFirebaseMode={authMode === 'firebase'}
              onCreateVoiceRoom={handleCreateVoiceRoom}
              onJoinVoiceRoomPresence={handleJoinVoiceRoomPresence}
              onKickVoiceRoomUser={handleKickVoiceRoomUser}
              onToggleVoiceSeat={handleToggleVoiceSeat}
              onToggleVoiceSeatLock={handleToggleVoiceSeatLock}
              onToggleVoiceMute={handleToggleVoiceMute}
              onUpdateVoiceRoomName={handleUpdateVoiceRoomName}
              onToggleVoiceRoomFollow={handleToggleVoiceRoomFollow}
              onLeaveVoiceRoomSeats={handleLeaveVoiceRoomSeats}
              onSendVoiceRoomMessage={handleSendVoiceRoomMessage}
              onSendVoiceRoomGift={handleSendGift}
              onIncomingGiftCelebration={triggerGiftCelebration}
              isTempVoiceBanned={isTempBanned}
              onOpenTempBanNotice={() => {
                setTempBanNowMs(Date.now());
                setTempBanModalOpen(true);
              }}
              onUpdateBottleGenderPreference={async (pref: BottleGenderPreference) => {
                if (authMode === 'firebase') {
                  await updateBottleGenderPreferenceInFirestore(
                    effectiveCurrentUser.id,
                    effectiveCurrentUser.vipTier,
                    pref
                  );
                  return;
                }
                const isVip =
                  effectiveCurrentUser.vipTier === 'vip' ||
                  effectiveCurrentUser.vipTier === 'svip' ||
                  effectiveCurrentUser.vipTier === 'ultimate';
                if (pref !== 'any' && !isVip) {
                  throw new Error('تفضيل الجنس متاح لمشتركي VIP و SVIP و ultimate VIP فقط.');
                }
                setDemoBottleQuotaState((prev) => ({ ...prev, genderPreference: pref }));
              }}
              onSendBottle={async (message: string, themeColor: BottleThemeId) => {
                if (authMode === 'firebase') {
                  await throwDriftBottleInFirestore(effectiveCurrentUser, {
                    message,
                    themeColor,
                  });
                  showToast('تم إلقاء زجاجتك في البحر بنجاح!');
                  return;
                }
                const todayKey = getTodayBottleDayKey();
                const currentSent =
                  demoBottleQuotaState.dayKey === todayKey ? demoBottleQuotaState.sentCount : 0;
                if (currentSent >= MAX_BOTTLES_SENT_PER_DAY) {
                  throw new Error(
                    `وصلت للحد الأقصى اليومي (${MAX_BOTTLES_SENT_PER_DAY} زجاجات في اليوم).`
                  );
                }
                const nowMs = Date.now();
                const nb: DriftBottle = {
                  id: `b-${nowMs}`,
                  authorName: effectiveCurrentUser.name,
                  authorFlag: effectiveCurrentUser.countryFlag,
                  authorCountryCode: effectiveCurrentUser.countryCode,
                  authorAvatar: effectiveCurrentUser.avatar,
                  authorId: effectiveCurrentUser.id,
                  authorFrame: effectiveCurrentUser.frame,
                  authorGender: effectiveCurrentUser.gender,
                  authorAge: effectiveCurrentUser.age,
                  authorVipTier: effectiveCurrentUser.vipTier,
                  message,
                  themeColor,
                  status: 'floating',
                  timestamp: formatBottleDateTimeArabic(nowMs),
                  createdAtMs: nowMs,
                  city: effectiveCurrentUser.city,
                };
                setDemoMySentBottles((prev) => [nb, ...prev]);
                setDemoFloatingBottles((prev) => [nb, ...prev]);
                setDemoBottleQuotaState((prev) => ({
                  ...prev,
                  dayKey: todayKey,
                  sentCount: (prev.dayKey === todayKey ? prev.sentCount : 0) + 1,
                }));
                showToast('تم إلقاء زجاجتك في البحر بنجاح!');
              }}
              onCatchBottle={async (bottle: DriftBottle) => {
                if (authMode === 'firebase') {
                  await recordBottleCatchAttemptInFirestore(
                    effectiveCurrentUser.id,
                    effectiveCurrentUser.vipTier,
                    bottle.id,
                    true
                  );
                  return;
                }
                const todayKey = getTodayBottleDayKey();
                const currentCaught =
                  demoBottleQuotaState.dayKey === todayKey ? demoBottleQuotaState.caughtCount : 0;
                if (currentCaught >= MAX_BOTTLES_CAUGHT_PER_DAY) {
                  throw new Error(
                    `استهلكت الحد اليومي لالتقاط الزجاجات (${MAX_BOTTLES_CAUGHT_PER_DAY} زجاجة اليوم).`
                  );
                }
                setDemoBottleQuotaState((prev) => ({
                  ...prev,
                  dayKey: todayKey,
                  caughtCount: (prev.dayKey === todayKey ? prev.caughtCount : 0) + 1,
                  seenBottleIds: [
                    bottle.id,
                    ...prev.seenBottleIds.filter((x) => x !== bottle.id),
                  ].slice(0, 100),
                }));
              }}
              onTossBackBottle={async (bottle: DriftBottle) => {
                if (authMode === 'firebase') {
                  return;
                }
                setDemoBottleQuotaState((prev) => ({
                  ...prev,
                  seenBottleIds: [
                    bottle.id,
                    ...prev.seenBottleIds.filter((x) => x !== bottle.id),
                  ].slice(0, 100),
                }));
              }}
              onKeepBottle={async (bottle: DriftBottle) => {
                if (authMode === 'firebase') {
                  const thread = await keepBottleAndStartChatInFirestore(
                    effectiveCurrentUser,
                    bottle
                  );
                  showToast('تم الاحتفاظ بالزجاجة وبدء المحادثة!');
                  return thread;
                }
                const nowMs = Date.now();
                const thread: BottleChatThread = {
                  id: bottle.id,
                  bottleId: bottle.id,
                  bottleMessage: bottle.message,
                  bottleThemeColor: bottle.themeColor || 'ocean-teal',
                  bottleTimestamp: bottle.timestamp,
                  bottleCreatedAtMs: bottle.createdAtMs || nowMs,
                  authorId: bottle.authorId,
                  catcherId: effectiveCurrentUser.id,
                  partner: {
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
                    lastActiveLabel: 'متصل',
                    bio: '',
                    vipTier: bottle.authorVipTier || 'none',
                    photoVerified: false,
                    socialLinks: [],
                    zodiac: 'الميزان',
                    heightCm: 0,
                    relationship: '',
                    interests: [],
                  },
                  lastMessagePreview: 'تم الاحتفاظ بالزجاجة وبدء المحادثة',
                  lastSenderId: effectiveCurrentUser.id,
                  lastTimestamp: 'الآن',
                  updatedAtMs: nowMs,
                };
                setDemoFloatingBottles((prev) =>
                  prev.map((b) =>
                    b.id === bottle.id
                      ? {
                          ...b,
                          status: 'kept',
                          keptById: effectiveCurrentUser.id,
                          keptByName: effectiveCurrentUser.name,
                        }
                      : b
                  )
                );
                setDemoBottleChats((prev) => [
                  thread,
                  ...prev.filter((c) => c.id !== thread.id),
                ]);
                showToast('تم الاحتفاظ بالزجاجة وبدء المحادثة!');
                return thread;
              }}
              onDeleteMySentBottle={async (bottleId: string) => {
                if (authMode === 'firebase') {
                  await deleteSentBottleInFirestore(bottleId);
                  showToast('تم حذف الزجاجة');
                  return;
                }
                setDemoMySentBottles((prev) => prev.filter((b) => b.id !== bottleId));
                setDemoFloatingBottles((prev) => prev.filter((b) => b.id !== bottleId));
                showToast('تم حذف الزجاجة');
              }}
              onSendBottleChatMessage={async (chatId: string, text: string) => {
                if (authMode === 'firebase') {
                  await sendBottleChatMessageInFirestore(chatId, effectiveCurrentUser, text);
                  return;
                }
                const nowMs = Date.now();
                const msg: BottleChatMessage = {
                  id: `bm-${nowMs}`,
                  senderId: effectiveCurrentUser.id,
                  senderName: effectiveCurrentUser.name,
                  text,
                  timestamp: 'الآن',
                  createdAtMs: nowMs,
                };
                setDemoBottleMessagesByChatId((prev) => ({
                  ...prev,
                  [chatId]: [...(prev[chatId] || []), msg],
                }));
                setDemoBottleChats((prev) =>
                  prev.map((c) =>
                    c.id === chatId
                      ? {
                          ...c,
                          lastMessagePreview: text,
                          lastSenderId: effectiveCurrentUser.id,
                          lastTimestamp: 'الآن',
                          updatedAtMs: nowMs,
                        }
                      : c
                  )
                );
              }}
              onRemoveBottleChat={async (chatId: string, bottleId: string) => {
                if (authMode === 'firebase') {
                  await removeBottleChatInFirestore(chatId, bottleId);
                  return;
                }
                setDemoBottleChats((prev) => prev.filter((c) => c.id !== chatId));
                setDemoMySentBottles((prev) =>
                  prev.map((b) => (b.id === bottleId ? { ...b, status: 'lost' } : b))
                );
                setDemoFloatingBottles((prev) =>
                  prev.map((b) => (b.id === bottleId ? { ...b, status: 'lost' } : b))
                );
              }}
              onMarkBottleChatsRead={async (chatIds: string[]) => {
                if (chatIds.length === 0) return;
                const uid = effectiveCurrentUser.id;
                const idSet = new Set(chatIds);
                const applyLocalRead = (chats: BottleChatThread[]) =>
                  chats.map((c) =>
                    idSet.has(c.id)
                      ? {
                          ...c,
                          isRead: true,
                          readByIds: Array.from(new Set([...(c.readByIds || []), uid])),
                        }
                      : c
                  );
                if (authMode === 'firebase') {
                  setRealBottleChats(applyLocalRead);
                  await markBottleChatsReadInFirestore(uid, chatIds);
                  return;
                }
                setDemoBottleChats(applyLocalRead);
              }}
              onReportBottleUser={(u, reason) => {
                handleReportSubmission(u, reason);
              }}
              onBookSuperstarSeat={handleBookSuperstarSeat}
              onCleanupExpiredSuperstarSeats={(seatIds) => {
                if (authMode === 'firebase') {
                  void cleanupExpiredSuperstarSeatsInFirestore(seatIds);
                }
              }}
              onSelectUser={handleSelectProfileUser}
              onSelectUserById={(uid) => {
                if (uid === effectiveCurrentUser.id) {
                  setSelectedProfileUser({ ...effectiveCurrentUser, pointsBalance });
                  return;
                }
                const found = allKnownUsers.find((u) => u.id === uid);
                if (found) {
                  handleSelectProfileUser(found);
                  return;
                }
                if (authMode === 'firebase') {
                  void fetchUserProfile(uid)
                    .then((res) => {
                      if (res) handleSelectProfileUser(res.user);
                      else showToast('ملف هذا العضو غير متاح حالياً');
                    })
                    .catch(() => showToast('تعذّر تحميل ملف العضو'));
                } else {
                  showToast('ملف هذا العضو خاص');
                }
              }}
              onRequestCameraMic={ensureCameraMicPermission}
              onOpenVipCarousel={() => {
                setActiveTab('me');
                setVipCarouselExternal(true);
              }}
              onOpenStore={() => {
                setActiveTab('me');
                setWalletModalExternal(true);
              }}
              onOpenLeaderboard={() => setLeaderboardOpen(true)}
              onToast={showToast}
            />
          )}

          {activeTab === 'contacts' && (
            <ContactsScreen
              friends={friendUsers}
              groups={groups}
              blockedUsers={blockedUsers}
              activeSubTab={contactsSubTab}
              onSubTabChange={setContactsSubTab}
              onSelectUser={handleSelectProfileUser}
              onStartChat={handleOpenChatWithUser}
              onJoinGroup={handleJoinGroup}
              onOpenGroup={handleOpenGroup}
              onInviteFriends={() => setPendingPermissionModal('contacts')}
              onUnblockUser={(id) => {
                void handleUnblockUser(id);
              }}
            />
          )}

          {activeTab === 'me' && (
            <MeScreen
              currentUser={effectiveCurrentUser}
              pointsBalance={pointsBalance}
              darkMode={darkMode}
              permissions={permissions}
              superstarStage={superstarStage}
              ownedFrames={ownedFrames}
              claimedTaskIds={claimedTaskIds}
              ownPhotoLikeCounts={ownPhotoLikeCounts}
              vipCarouselOpenExternal={vipCarouselExternal}
              walletModalOpenExternal={walletModalExternal}
              editInfoOpenExternal={editInfoExternal}
              onCloseVipCarouselExternal={() => setVipCarouselExternal(false)}
              onCloseWalletModalExternal={() => setWalletModalExternal(false)}
              onCloseEditInfoExternal={() => setEditInfoExternal(false)}
              onUpdateProfile={async (updated, options) => {
                setCurrentUser(updated);
                if (authMode === 'firebase') {
                  try {
                    await updateUserProfileInFirestore(
                      effectiveCurrentUser.id,
                      updated,
                      pointsBalance
                    );
                    if (!options?.silentToast) {
                      showToast('تم تحديث ملفك الشخصي بنجاح');
                    }
                  } catch (err) {
                    if (!options?.silentToast) {
                      showToast('تعذّر حفظ التعديلات في قاعدة البيانات');
                    }
                    throw err;
                  }
                  return;
                }
                if (!options?.silentToast) {
                  showToast('تم تحديث ملفك الشخصي بنجاح');
                }
              }}
              onBuyOrEquipFrame={(frame, cost, label) => {
                const isRestoringVipDefault = frame === 'none';
                const targetFrame: FrameId = isRestoringVipDefault
                  ? effectiveCurrentUser.vipTier !== 'none'
                    ? getExclusiveVipFrameId(effectiveCurrentUser.vipTier)
                    : 'none'
                  : frame;
                const nextCustomFlag = !isRestoringVipDefault;

                const isOwned =
                  frame === 'none' ||
                  ownedFrames.includes(frame) ||
                  effectiveCurrentUser.vipTier === 'ultimate';
                if (isOwned) {
                  setCurrentUser((u) =>
                    u ? { ...u, frame: targetFrame, hasCustomStoreFrame: nextCustomFlag } : u
                  );
                  if (authMode === 'firebase') {
                    void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                      frame: targetFrame,
                      hasCustomStoreFrame: nextCustomFlag,
                    });
                  }
                  showToast(
                    isRestoringVipDefault
                      ? effectiveCurrentUser.vipTier !== 'none'
                        ? 'تمت استعادة إطار الأجنحة الخاص بباقتك'
                        : 'تمت إزالة الإطار'
                      : `تم تفعيل ${label}`
                  );
                  return;
                }
                if (pointsBalance < cost) {
                  showToast(
                    `تحتاج ${cost}P لشراء ${label}. اشحن رصيدك أو اربح نقاطاً مجانية`
                  );
                  return;
                }
                const nextBalance = pointsBalance - cost;
                const nextFrames = ownedFrames.includes(frame)
                  ? ownedFrames
                  : [...ownedFrames, frame];
                setPointsBalance(nextBalance);
                setOwnedFrames(nextFrames);
                setCurrentUser((u) =>
                  u ? { ...u, frame: targetFrame, hasCustomStoreFrame: true } : u
                );
                if (authMode === 'firebase') {
                  void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                    pointsBalance: nextBalance,
                    frame: targetFrame,
                    hasCustomStoreFrame: true,
                  });
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    ownedFrames: nextFrames,
                  });
                }
                showToast(`تم شراء وتفعيل ${label}!`);
              }}
              onPurchaseVip={handlePurchaseVip}
              onClaimTask={(taskId, points, label) => {
                if (taskId === 'invite-friends') return;
                const nextClaimed = claimedTaskIds.includes(taskId)
                  ? claimedTaskIds
                  : [...claimedTaskIds, taskId];
                const nextBalance = pointsBalance + points;
                setClaimedTaskIds(nextClaimed);
                setPointsBalance(nextBalance);
                if (authMode === 'firebase') {
                  void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                    pointsBalance: nextBalance,
                  });
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    claimedTaskIds: nextClaimed,
                  });
                }
                showToast(`ممتاز! أكملت "${label}" وحصلت على +${points}P`);
              }}
              onTopUpPoints={(_amount) => {
                showToast('قريباً — بوابة الدفع الإلكتروني قيد التفعيل، ترقبوا الإطلاق قريباً!');
              }}
              onBookSuperstarSeat={handleBookSuperstarSeat}
              onCleanupExpiredSuperstarSeats={(seatIds) => {
                if (authMode === 'firebase') {
                  void cleanupExpiredSuperstarSeatsInFirestore(seatIds);
                }
              }}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onSelectUserById={(uid) => {
                if (uid === effectiveCurrentUser.id) {
                  setSelectedProfileUser({ ...effectiveCurrentUser, pointsBalance });
                  return;
                }
                const found = allKnownUsers.find((u) => u.id === uid);
                if (found) {
                  handleSelectProfileUser(found);
                  return;
                }
                if (authMode === 'firebase') {
                  void fetchUserProfile(uid)
                    .then((res) => {
                      if (res) handleSelectProfileUser(res.user);
                      else showToast('ملف هذا العضو غير متاح حالياً');
                    })
                    .catch(() => showToast('تعذّر تحميل ملف العضو'));
                } else {
                  showToast('ملف هذا العضو خاص');
                }
              }}
              onLogout={async () => {
                clearRememberedLoginData();
                if (authMode === 'firebase' && effectiveCurrentUser) {
                  markManualLogout(effectiveCurrentUser.id);
                  await setUserPresenceInFirestore(effectiveCurrentUser.id, false, { updateActivity: false }).catch(() => {});
                  await signOutFirebase().catch(() => {});
                }
                activePresenceUidRef.current = null;
                setAdminOpen(false);
                setAuthMode(null);
                setCurrentUser(null);
                setActiveThreadId(null);
              }}
              onDeleteAccount={async () => {
                if (!effectiveCurrentUser) return;
                if (authMode === 'firebase') {
                  try {
                    await deleteFirebaseAccountCompletely(effectiveCurrentUser.id);
                    clearRememberedLoginData();
                    markManualLogout(effectiveCurrentUser.id);
                  } catch (err) {
                    const code =
                      typeof err === 'object' && err !== null && 'code' in err
                        ? String((err as { code?: unknown }).code || '')
                        : '';
                    if (code === 'auth/requires-recent-login') {
                      showToast('لحماية حسابك، يرجى تسجيل الخروج ثم إعادة تسجيل الدخول أولاً قبل حذف الحساب');
                    } else {
                      showToast('تعذّر حذف الحساب حالياً، يرجى المحاولة مرة أخرى');
                    }
                    return;
                  }
                } else {
                  clearRememberedLoginData();
                }
                activePresenceUidRef.current = null;
                setAdminOpen(false);
                setAuthMode(null);
                setCurrentUser(null);
                setActiveThreadId(null);
                setPointsBalance(0);
              }}
              onToast={showToast}
              canAccessAdmin={canAccessAdmin}
              isDemoMode={authMode === 'demo'}
              onOpenAdminDashboard={canAccessAdmin ? () => setAdminOpen(true) : undefined}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              browserNotifPermission={browserNotifPermission}
              onRequestBrowserNotif={() => {
                void handleRequestBrowserNotif();
              }}
              onRedeemReferralCode={handleRedeemReferralCode}
              onCompleteVideoAdReward={handleCompleteVideoAdReward}
              lastDailySpinAtMs={lastDailySpinAtMs}
              onClaimDailySpinReward={handleClaimDailySpinReward}
              isSyncingLocation={isSyncingLocation}
              onConfirmCustomLocation={handleConfirmCustomMapLocation}
              onResetToRealGps={handleResetToRealGpsLocation}
              blockedUsers={blockedUsers}
              onUnblockUser={handleUnblockUser}
            />
          )}
          </div>
        </main>

        {/* Bottom 5-Tab Navigation Bar (Hidden during full-screen inside-chat) */}
        {!activeThreadId && (
          <nav
            className="mb-0 bg-white/95 dark:bg-[#1E1E1E]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 pb-safe-nav shrink-0 z-30 relative overflow-visible"
            aria-label={t('mainNavLabel')}
          >
            <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
              <defs>
                <linearGradient id="brand-nav-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FB176C" />
                  <stop offset="50%" stopColor="#FB4E36" />
                  <stop offset="100%" stopColor="#FEA804" />
                </linearGradient>
              </defs>
            </svg>
            <div className="grid grid-cols-5 h-[58px] overflow-visible">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                const isJustTapped = navAnimState.tab === item.id && navAnimState.seq > 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => switchMainTab(item.id)}
                    className={`group relative overflow-visible pt-1 flex flex-col items-center justify-center gap-0.5 select-none transition-colors duration-300 ease-out active:scale-90 ${
                      isActive
                        ? 'text-[#FB176C]'
                        : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300'
                    }`}
                  >
                    {/* Smooth active top indicator line */}
                    <span
                      className={`absolute top-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FEA804] transition-all duration-300 ease-out ${
                        isActive ? 'w-7 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'
                      }`}
                    />

                    <div className="relative overflow-visible flex items-center justify-center w-8 h-6">
                      {/* Soft progressive background glow for active tab */}
                      <span
                        className={`absolute inset-0 rounded-xl bg-gradient-to-br from-[#FB176C]/15 via-[#FB4E36]/12 to-[#FEA804]/15 dark:from-[#FB176C]/22 dark:to-[#FEA804]/20 transition-all duration-300 ease-out ${
                          isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                        }`}
                      />

                      {/* Tap ripple halo burst */}
                      {isJustTapped && (
                        <span
                          key={`halo-${item.id}-${navAnimState.seq}`}
                          className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#FB176C]/25 to-[#FEA804]/25 pointer-events-none animate-nav-halo"
                        />
                      )}

                      {/* Icon with spring pop on tap + smooth scale/elevation */}
                      <span
                        key={isJustTapped ? `icon-${item.id}-${navAnimState.seq}` : `icon-${item.id}`}
                        className={`relative z-10 flex items-center justify-center transition-all duration-300 ease-out group-active:scale-90 ${
                          isActive ? '[&_svg]:[stroke:url(#brand-nav-gradient)]' : ''
                        } ${
                          isJustTapped
                            ? 'animate-nav-pop'
                            : isActive
                            ? 'scale-105 -translate-y-0.5'
                            : 'scale-100 translate-y-0'
                        }`}
                      >
                        {item.icon}
                      </span>

                      {item.hotBadge && (
                        <span className="absolute -top-2 -right-3 z-20 px-1.5 py-[1px] rounded-full bg-[#FF4D4F] text-white text-[8.5px] font-extrabold leading-none tracking-tight flex items-center justify-center border border-white dark:border-[#1E1E1E] shadow-xs pointer-events-none">
                          HOT
                        </span>
                      )}

                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="absolute -top-1.5 -left-2 z-20 min-w-[18px] h-[16px] px-1 rounded-full bg-[#FF4D4F] text-white text-[10px] font-extrabold flex items-center justify-center border border-white dark:border-[#1E1E1E] tabular-nums transition-transform duration-300 ease-out">
                          {item.badge}
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[11px] text-center leading-tight px-0.5 transition-colors duration-300 ease-out ${
                        isActive
                          ? 'font-bold bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] bg-clip-text text-transparent'
                          : 'font-semibold'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Gift Senders Top 20 Leaderboard Overlay */}
        {leaderboardOpen && (
          <GiftLeaderboardScreen
            leaderboardGlobal={leaderboardGlobal}
            leaderboardByTimeframe={leaderboardByTimeframe}
            onBack={() => setLeaderboardOpen(false)}
            onSelectUserById={(uid) => {
              const found = allKnownUsers.find((u) => u.id === uid);
              if (found) handleSelectProfileUser(found);
              else showToast('ملف هذا العضو خاص');
            }}
          />
        )}

        {/* Group Chat & Details Room */}
        {activeGroup && (
          <ErrorBoundary
            onDismiss={() => setActiveGroupId(null)}
            dismissLabel="إغلاق نافذة المجموعة"
          >
            <GroupRoomModal
              group={activeGroup}
              currentUser={effectiveCurrentUser}
              pointsBalance={pointsBalance}
              allUsers={allKnownUsers}
              isFirebaseMode={authMode === 'firebase'}
              demoMessages={demoGroupMessages[activeGroup.id] || []}
              onClose={() => setActiveGroupId(null)}
              onJoinGroup={handleJoinGroup}
              onSendDemoMessage={handleSendDemoGroupMessage}
              onToggleGroupPrivacy={handleToggleGroupPrivacy}
              onToggleModerator={handleToggleGroupModerator}
              onKickMember={handleKickGroupMember}
              onBanMember={handleBanGroupMember}
              onLeaveGroup={handleLeaveGroup}
              onDeleteGroup={handleDeleteGroup}
              onSendGiftToMember={handleSendGroupGiftToMember}
              onIncomingGiftCelebration={triggerGiftCelebration}
              onReportGroup={(grp, creatorProfile, reason) => {
                handleReportSubmission(
                  creatorProfile,
                  `بلاغ عن مجموعة "${grp.name}": ${reason}`
                );
              }}
              onSelectUserById={(uid) => {
                if (uid === effectiveCurrentUser.id) {
                  handleSelectProfileUser(effectiveCurrentUser);
                  return;
                }
                const found = users.find((u) => u.id === uid);
                if (found) {
                  handleSelectProfileUser(found);
                } else if (authMode === 'firebase') {
                  void fetchUserProfile(uid).then((profile) => {
                    if (profile) handleSelectProfileUser(profile.user);
                  });
                }
              }}
              onRequestCameraMic={ensureCameraMicPermission}
              onOpenWalletTopUp={() => {
                setActiveGroupId(null);
                setActiveTab('me');
                setWalletModalExternal(true);
              }}
              onToast={showToast}
            />
          </ErrorBoundary>
        )}

        {/* Full-Screen User Personal Profile (Details + Photos) */}
        <UserProfileScreen
          key={resolvedSelectedProfileUser?.id || 'no-profile'}
          user={resolvedSelectedProfileUser}
          isOwnProfile={resolvedSelectedProfileUser?.id === effectiveCurrentUser.id}
          isFriend={
            resolvedSelectedProfileUser
              ? friendIds.includes(resolvedSelectedProfileUser.id)
              : false
          }
          isLiked={
            resolvedSelectedProfileUser
              ? likedIds.includes(resolvedSelectedProfileUser.id)
              : false
          }
          isBlocked={
            resolvedSelectedProfileUser
              ? blockedIds.includes(resolvedSelectedProfileUser.id)
              : false
          }
          likedPhotoScopedKeys={likedPhotoScopedKeys}
          ownPhotoLikeCounts={
            resolvedSelectedProfileUser?.id === effectiveCurrentUser.id
              ? ownPhotoLikeCounts
              : undefined
          }
          onClose={() => setSelectedProfileUser(null)}
          onStartChat={handleOpenChatWithUser}
          onOpenGift={(u) => {
            handleOpenChatWithUser(u);
            setGiftModalUser(u);
          }}
          onToggleFriend={handleToggleFriend}
          onToggleLike={(uid) => handleToggleLike(uid, 'like')}
          onTogglePhotoLike={(targetUser, photoUrl) => {
            void handleTogglePhotoLike(targetUser, photoUrl);
          }}
          onToggleBlock={(uid) => {
            if (blockedIds.includes(uid)) {
              void handleUnblockUser(uid);
            } else {
              void handleBlockUser(uid);
            }
            setSelectedProfileUser(null);
          }}
          onReport={(u, reason, details) => {
            handleReportSubmission(u, reason, details);
          }}
          onEditOwnProfile={() => {
            setActiveTab('me');
            setEditInfoExternal(true);
          }}
        />

        {/* Secret Admin Dashboard Overlay */}
        {adminOpen && canAccessAdmin && (
          <AdminDashboardScreen
            users={adminUsersList}
            totalUsersCount={authMode === 'firebase' ? adminTotalUsersCount : adminUsersList.length}
            reports={authMode === 'firebase' ? realReports : demoReports}
            announcements={
              authMode === 'firebase' ? realSupportAnnouncements : demoSupportAnnouncements
            }
            systemErrors={realSystemErrors}
            isDemoMode={authMode === 'demo'}
            onSearchUsersInFirestore={
              authMode === 'firebase' ? searchUsersInFirestoreForAdmin : undefined
            }
            onFetchSingleUserForAdmin={
              authMode === 'firebase' ? fetchSingleUserForAdmin : undefined
            }
            onBack={() => setAdminOpen(false)}
            onAdjustUserPoints={async (user, delta) => {
              const nextBalance = Math.max(0, (user.pointsBalance || 0) + delta);
              if (authMode === 'firebase') {
                try {
                  await adminUpdateUserInFirestore(user.id, { pointsBalance: nextBalance });
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Admin points update failed:', {
                    targetUid: user.id,
                    nextBalance,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر تحديث رصيد النقاط (${techDetail})`);
                  return;
                }
              } else if (user.id === effectiveCurrentUser.id) {
                setPointsBalance(nextBalance);
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) => (x.id === user.id ? { ...x, pointsBalance: nextBalance } : x))
                );
              }
              showToast(
                delta > 0
                  ? `تم شحن +${delta}P لحساب ${user.name}`
                  : `تم خصم ${Math.abs(delta)}P من حساب ${user.name}`
              );
            }}
            onSetUserVip={async (user, tier) => {
              const nextFrame: FrameId = getExclusiveVipFrameId(tier);
              const nextCount =
                tier !== 'none'
                  ? getNextSubscriptionCount(user.vipTier, user.subscriptionCount)
                  : user.subscriptionCount;
              const nowMs = Date.now();
              if (authMode === 'firebase') {
                try {
                  await adminUpdateUserInFirestore(user.id, {
                    vipTier: tier,
                    frame: nextFrame,
                    hasCustomStoreFrame: false,
                  });
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Admin VIP update failed:', {
                    targetUid: user.id,
                    tier,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر تحديث باقة VIP (${techDetail})`);
                  return;
                }
              } else if (user.id === effectiveCurrentUser.id) {
                setCurrentUser((prev) =>
                  prev
                    ? {
                        ...prev,
                        vipTier: tier,
                        frame: nextFrame,
                        hasCustomStoreFrame: false,
                        subscriptionCount: nextCount,
                        lastSubscribedAtMs: tier !== 'none' ? nowMs : prev.lastSubscribedAtMs,
                      }
                    : prev
                );
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) =>
                    x.id === user.id
                      ? {
                          ...x,
                          vipTier: tier,
                          frame: nextFrame,
                          hasCustomStoreFrame: false,
                          subscriptionCount: nextCount,
                          lastSubscribedAtMs: tier !== 'none' ? nowMs : x.lastSubscribedAtMs,
                        }
                      : x
                  )
                );
              }
              showToast(
                tier === 'none'
                  ? `تم إلغاء باقة VIP عن ${user.name}`
                  : `تم تفعيل باقة ${tier.toUpperCase()} لـ ${user.name}`
              );
            }}
            onToggleUserBan={async (user) => {
              const nextBanned = !user.isBanned;
              if (authMode === 'firebase') {
                try {
                  await adminUpdateUserInFirestore(user.id, { isBanned: nextBanned });
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Admin permanent ban update failed:', {
                    targetUid: user.id,
                    nextBanned,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر تحديث حالة الحظر النهائي (${techDetail})`);
                  return;
                }
              } else if (user.id === effectiveCurrentUser.id) {
                showToast('لا يمكنك حظر حساب المعاينة النشط في الوضع التجريبي');
                return;
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) => (x.id === user.id ? { ...x, isBanned: nextBanned } : x))
                );
              }
              showToast(
                nextBanned
                  ? `تم حظر ${user.name} نهائياً`
                  : `تم فك الحظر عن ${user.name}`
              );
            }}
            onSetTempChatBan={async (user, durationHours) => {
              const untilMs =
                durationHours === null
                  ? null
                  : Date.now() + durationHours * 60 * 60 * 1000;
              const reason = durationHours === null ? null : DEFAULT_TEMP_BAN_REASON;
              if (authMode === 'firebase') {
                try {
                  await adminUpdateUserInFirestore(user.id, {
                    chatBanUntilMs: untilMs,
                    chatBanReason: reason,
                  });
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Temp chat ban update failed:', {
                    targetUid: user.id,
                    untilMs,
                    reason,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر تحديث حالة الحظر المؤقت في قاعدة البيانات (${techDetail})`);
                  return;
                }
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) =>
                    x.id === user.id
                      ? {
                          ...x,
                          chatBanUntilMs: untilMs,
                          chatBanReason: reason || undefined,
                        }
                      : x
                  )
                );
              }
              if (durationHours === null) {
                showToast(`تم فك تقييد الدردشة والصوت عن ${user.name} فوراً`);
              } else {
                const durationLabel =
                  durationHours === 24
                    ? '24 ساعة'
                    : durationHours === 72
                    ? '3 أيام'
                    : '7 أيام';
                showToast(`تم تقييد ${user.name} من الدردشة والصوت لمدة ${durationLabel}`);
              }
            }}
            onBanFromReport={(rep) => {
              if (authMode === 'firebase') {
                if (rep.reportedUserId && rep.reportedUserId !== 'support-official') {
                  void adminUpdateUserInFirestore(rep.reportedUserId, { isBanned: true });
                }
                void adminUpdateReportStatusInFirestore(rep.id, 'resolved');
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) =>
                    x.id === rep.reportedUserId ? { ...x, isBanned: true } : x
                  )
                );
                setDemoReports((prev) =>
                  prev.map((r) => (r.id === rep.id ? { ...r, status: 'resolved' } : r))
                );
              }
              showToast(`تم حظر ${rep.reportedUserName} وإغلاق البلاغ`);
            }}
            onDismissReport={(rep) => {
              if (authMode === 'firebase') {
                void adminUpdateReportStatusInFirestore(rep.id, 'dismissed');
              } else {
                setDemoReports((prev) =>
                  prev.map((r) => (r.id === rep.id ? { ...r, status: 'dismissed' } : r))
                );
              }
              showToast('تم إغلاق البلاغ');
            }}
            onDeleteUserPhotos={async (targetUserId, targetUserName) => {
              if (authMode === 'firebase') {
                try {
                  await adminUpdateUserInFirestore(targetUserId, { clearPhotos: true });
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Admin delete offending photo failed:', {
                    targetUid: targetUserId,
                    targetUserName,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر حذف الصورة المخالفة (${techDetail})`);
                  return;
                }
                setAdminRealUsers((prev) =>
                  prev.map((x) =>
                    x.id === targetUserId
                      ? { ...x, avatar: '', photos: [], photoVerified: false }
                      : x
                  )
                );
                if (targetUserId === effectiveCurrentUser.id) {
                  setCurrentUser((prev) =>
                    prev
                      ? { ...prev, avatar: '', photos: [], photoVerified: false }
                      : prev
                  );
                }
              } else {
                if (targetUserId === effectiveCurrentUser.id) {
                  setCurrentUser((prev) =>
                    prev
                      ? { ...prev, avatar: '', photos: [], photoVerified: false }
                      : prev
                  );
                } else {
                  setDemoUsersState((prev) =>
                    prev.map((x) =>
                      x.id === targetUserId
                        ? { ...x, avatar: '', photos: [], photoVerified: false }
                        : x
                    )
                  );
                }
              }
              showToast('تم حذف الصورة المخالفة وإرجاع الحساب للصورة الافتراضية');
            }}
            onDeleteSingleUserPhoto={async (targetUserId, targetUserName, photoUrl) => {
              if (authMode === 'firebase') {
                let result: { nextAvatar: string; nextPhotos: string[] };
                try {
                  result = await adminRemoveUserPhotoInFirestore(targetUserId, photoUrl);
                } catch (err) {
                  const techDetail = formatFirebaseErrorSummary(err);
                  console.error('Admin single photo deletion failed:', {
                    targetUid: targetUserId,
                    targetUserName,
                    photoUrl,
                    techDetail,
                    error: err,
                  });
                  showToast(`تعذّر حذف الصورة المحددة (${techDetail})`);
                  return;
                }
                setAdminRealUsers((prev) =>
                  prev.map((x) =>
                    x.id === targetUserId
                      ? {
                          ...x,
                          avatar: result.nextAvatar,
                          photos: result.nextPhotos,
                          photoVerified: result.nextAvatar ? x.photoVerified : false,
                        }
                      : x
                  )
                );
                if (targetUserId === effectiveCurrentUser.id) {
                  setCurrentUser((prev) =>
                    prev
                      ? {
                          ...prev,
                          avatar: result.nextAvatar,
                          photos: result.nextPhotos,
                          photoVerified: result.nextAvatar ? prev.photoVerified : false,
                        }
                      : prev
                  );
                }
              } else {
                if (targetUserId === effectiveCurrentUser.id) {
                  setCurrentUser((prev) => {
                    if (!prev) return prev;
                    const { nextAvatar, nextPhotos } = computeNextPhotosAfterRemoval(
                      prev.avatar,
                      prev.photos || [],
                      photoUrl
                    );
                    return {
                      ...prev,
                      avatar: nextAvatar,
                      photos: nextPhotos,
                      photoVerified: nextAvatar ? prev.photoVerified : false,
                    };
                  });
                } else {
                  setDemoUsersState((prev) =>
                    prev.map((x) => {
                      if (x.id !== targetUserId) return x;
                      const { nextAvatar, nextPhotos } = computeNextPhotosAfterRemoval(
                        x.avatar,
                        x.photos || [],
                        photoUrl
                      );
                      return {
                        ...x,
                        avatar: nextAvatar,
                        photos: nextPhotos,
                        photoVerified: nextAvatar ? x.photoVerified : false,
                      };
                    })
                  );
                }
              }
              showToast('تم حذف الصورة المحددة بنجاح');
            }}
            onReplyToSupportTicket={async (rep, replyText) => {
              const cleanReply = replyText.trim();
              if (!cleanReply) return;
              if (authMode === 'firebase') {
                const targetUid = rep.supportThreadUid || rep.reporterId;
                const targetUser = adminRealUsers.find((u) => u.id === targetUid);
                await adminReplyToSupportTicketInFirestore({
                  reportId: rep.id,
                  targetUid,
                  targetUserName: rep.reporterName,
                  targetUserAvatar: targetUser?.avatar || '',
                  originalMessage: rep.reason,
                  replyText: cleanReply,
                });
              } else {
                const nowMs = Date.now();
                const nowLabel = t('chatJustNow');
                setDemoReports((prev) =>
                  prev.map((r) =>
                    r.id === rep.id
                      ? {
                          ...r,
                          status: 'resolved',
                          adminReply: cleanReply,
                          repliedAtMs: nowMs,
                        }
                      : r
                  )
                );
                setLocalThreads((prev) =>
                  prev.map((th) =>
                    th.id === 'c-support'
                      ? {
                          ...th,
                          lastMessagePreview: cleanReply,
                          lastMessageType: 'text',
                          lastSenderId: OFFICIAL_SUPPORT_USER.id,
                          lastMessageStatus: 'read',
                          lastTimestamp: nowLabel,
                          messages: [
                            ...th.messages,
                            {
                              id: `m-admin-${nowMs}`,
                              senderId: OFFICIAL_SUPPORT_USER.id,
                              type: 'text',
                              text: cleanReply,
                              status: 'read',
                              timestamp: nowLabel,
                            },
                          ],
                        }
                      : th
                  )
                );
                setDemoSupportThreadState((prev) =>
                  prev
                    ? {
                        ...prev,
                        status: 'replied',
                        lastAdminReplyText: cleanReply,
                        lastAdminReplyAtMs: nowMs,
                        unreadCount: 1,
                        isRead: false,
                        updatedAtMs: nowMs,
                      }
                    : {
                        uid: rep.supportThreadUid || rep.reporterId,
                        status: 'replied',
                        lastUserMessageAtMs: rep.createdAtMs,
                        lastAdminReplyText: cleanReply,
                        lastAdminReplyAtMs: nowMs,
                        unreadCount: 1,
                        isRead: false,
                        updatedAtMs: nowMs,
                      }
                );
              }
              showToast('تم إرسال الرد إلى محادثة Support الخاصة بالمستخدم');
            }}
            onSendSupportBroadcast={(message, title) => {
              if (authMode === 'firebase') {
                void adminPublishSupportAnnouncement(
                  effectiveCurrentUser.id,
                  message,
                  title
                );
              } else {
                const newAnn: SupportAnnouncement = {
                  id: `ann-${Date.now()}`,
                  title,
                  message,
                  senderName: 'Support',
                  timestamp: 'الآن',
                  createdAtMs: Date.now(),
                };
                setDemoSupportAnnouncements((prev) => [...prev, newAnn]);
              }
              showToast('تم إرسال رسالة Support الجماعية إلى جميع المستخدمين!');
            }}
            onDeleteSystemError={async (errorId) => {
              await deleteSystemErrorInFirestore(errorId);
              setRealSystemErrors((prev) => prev.filter((item) => item.id !== errorId));
              showToast('تم حذف سجل العطل بنجاح');
            }}
            onClearAllSystemErrors={async () => {
              const ids = realSystemErrors.map((item) => item.id);
              await clearAllSystemErrorsInFirestore(ids);
              setRealSystemErrors([]);
              showToast('تم مسح جميع سجلات الأعطال بنجاح');
            }}
          />
        )}

        {/* Incoming Real-Time Call Ringing Popup */}
        <IncomingCallModal
          call={incomingCall}
          soundEnabled={soundEnabled}
          onAccept={handleAcceptIncomingCall}
          onReject={handleRejectIncomingCall}
        />

        {/* Active Real-Time ZEGOCLOUD Audio / Video Call Room */}
        <RealTimeCallModal
          open={Boolean(activeCall)}
          mode={activeCall?.mode || 'voice'}
          remoteUser={activeCall?.remoteUser || null}
          localUserId={effectiveCurrentUser.id}
          localUserName={effectiveCurrentUser.name}
          roomId={activeCall?.roomID}
          callStatus={activeCall?.status || 'accepted'}
          isCaller={activeCall?.isCaller ?? true}
          onEndCall={handleEndActiveCall}
        />

        {/* Permission Explanation Modal */}
        <PermissionModal
          kind={pendingPermissionModal}
          onAllow={handlePermissionAllow}
          onSkip={handlePermissionSkip}
        />

        {/* Official Temporary Chat & Voice Restriction Alert Modal */}
        {tempBanModalOpen && isTempBanned && effectiveCurrentUser.chatBanUntilMs && (
          <div
            dir={dir}
            className="fixed inset-0 z-[88] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          >
            <div className="w-full max-w-[355px] bg-white dark:bg-[#1E1E1E] rounded-3xl shadow-2xl border border-amber-200 dark:border-amber-900/50 p-5 text-center space-y-3.5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center border border-amber-200 dark:border-amber-800/50">
                <ShieldAlert className="w-7 h-7" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-neutral-900 dark:text-white">
                  حسابك مقيد مؤقتاً
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {effectiveCurrentUser.chatBanReason || DEFAULT_TEMP_BAN_REASON}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 px-3.5 py-2.5 flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300">
                <Clock className="w-4 h-4 shrink-0" />
                <span className="text-xs font-extrabold tabular-nums">
                  الوقت المتبقي لفك التقييد:{' '}
                  {formatRemainingHoursMinutes(effectiveCurrentUser.chatBanUntilMs, tempBanNowMs).label}
                </span>
              </div>

              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                يمكنك الاستمرار في تصفح التطبيق بحرية، وسيتم فك القيود عن الدردشة الخاصة والغرف الصوتية تلقائياً فور انتهاء المدة.
              </p>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTempBanModalOpen(false)}
                  className="w-full py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition-colors"
                >
                  حسناً، فهمت
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTempBanModalOpen(false);
                    setSelectedProfileUser(null);
                    setActiveGroupId(null);
                    setActiveTab('chat');
                    setChatSubTab('messages');
                    markThreadSeenNow('c-support');
                    setActiveThreadId('c-support');
                  }}
                  className="w-full py-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-colors"
                >
                  التواصل مع الدعم (Support)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clickable In-App Top Message Notification Banner */}
        {inAppNotifBanner && (
          <div
            dir={dir}
            className="fixed top-3 left-1/2 -translate-x-1/2 z-[92] w-[92%] max-w-[395px] animate-in fade-in slide-in-from-top-3 duration-200"
          >
            <div className="flex items-center gap-2.5 bg-white/95 dark:bg-[#1E1E1E]/95 backdrop-blur-md border border-pink-100 dark:border-neutral-800 rounded-2xl shadow-2xl p-2.5">
              <button
                type="button"
                onClick={() => {
                  const targetChatId = inAppNotifBanner.chatId;
                  setInAppNotifBanner(null);
                  markThreadSeenNow(targetChatId);
                  setActiveThreadId(targetChatId);
                  setActiveTab('chat');
                }}
                className="flex-1 min-w-0 flex items-center gap-2.5 text-right"
              >
                <AvatarWithFrame
                  src={inAppNotifBanner.user.avatar}
                  name={inAppNotifBanner.user.name}
                  frame={inAppNotifBanner.user.frame}
                  vipTier={inAppNotifBanner.user.vipTier}
                  hasCustomStoreFrame={inAppNotifBanner.user.hasCustomStoreFrame}
                  size="xs"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-neutral-900 dark:text-white truncate">
                      {inAppNotifBanner.user.name}
                    </span>
                    <span className="text-[10px] font-bold text-[#FB176C] shrink-0">
                      رسالة جديدة
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-300 truncate mt-0.5">
                    {inAppNotifBanner.preview}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setInAppNotifBanner(null)}
                aria-label="إغلاق الإشعار"
                className="w-7 h-7 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center text-neutral-400 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Offline Connectivity Indicator */}
        <OfflineIndicator />

        {/* Floating Animated Gift Celebration Card (12.5s non-blocking center overlay) */}
        <GiftCelebrationOverlay
          celebration={activeGiftCelebration}
          onComplete={() => setActiveGiftCelebration(null)}
        />

        {/* Toast Feedback Banner */}
        {toastMsg && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[90] w-[90%] max-w-[380px] pointer-events-none">
            <div className="bg-neutral-900/90 dark:bg-white/95 text-white dark:text-neutral-900 px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold text-center">
              {toastMsg}
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
      })()}

      {/* Android Double-Back Exit Toast */}
      {exitPromptToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[95] pointer-events-none max-w-[90%]">
          <div className="bg-neutral-900/90 dark:bg-white/95 text-white dark:text-neutral-900 px-4 py-2 rounded-full shadow-lg text-xs font-bold text-center">
            {t('pressAgainToExit')}
          </div>
        </div>
      )}
    </BackNavigationProvider>
  );
}
