import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import {
  CallSession,
  CallStatus,
  ChatMessage,
  ChatThread,
  DriftBottle,
  FrameId,
  MainTab,
  NearbyGroup,
  PermissionState,
  SupportAnnouncement,
  UserProfile,
  UserReport,
  VipTierId,
  VirtualGift,
} from './types/app';
import { buildCallRoomId } from './config/callsConfig';
import {
  INITIAL_CHAT_THREADS,
  OFFICIAL_SUPPORT_USER,
} from './data/mockData';
import { OnboardingFlow, PendingFirebaseAuthUser } from './components/OnboardingFlow';
import { NearbyScreen } from './components/NearbyScreen';
import { ChatScreen } from './components/ChatScreen';
import { DiscoverScreen } from './components/DiscoverScreen';
import { ContactsScreen } from './components/ContactsScreen';
import { MeScreen } from './components/MeScreen';
import { GiftLeaderboardScreen } from './components/GiftLeaderboardScreen';
import { AdminDashboardScreen } from './components/AdminDashboardScreen';
import { SuperstarSeatUser, SuperstarStageState } from './components/SuperstarScreen';
import {
  PermissionKind,
  PermissionModal,
} from './components/SharedModals';
import { UserProfileScreen } from './components/UserProfileScreen';
import { IncomingCallModal } from './components/IncomingCallModal';
import { RealTimeCallModal } from './components/RealTimeCallModal';
import {
  adminPublishSupportAnnouncement,
  adminUpdateReportStatusInFirestore,
  adminUpdateUserInFirestore,
  bookSuperstarSeatInFirestore,
  buildLeaderboardWithGifts,
  createCallInviteInFirestore,
  createGroupInFirestore,
  deleteFirebaseAccountCompletely,
  emptySuperstarStage,
  ensureFirestoreChatThread,
  fetchUserProfile,
  getChatDocId,
  isFirebaseAdminEmail,
  joinGroupInFirestore,
  sendChatMessageFirestore,
  sendGiftInFirestore,
  setChatTypingStatusFirestore,
  setLikeInFirestore,
  setUserPresenceInFirestore,
  signOutFirebase,
  submitReportInFirestore,
  subscribeToAllUsersForAdmin,
  subscribeToCallDocument,
  subscribeToChatMessages,
  subscribeToCurrentUser,
  subscribeToDiscoverableUsers,
  subscribeToGiftTransactions,
  subscribeToIncomingCalls,
  subscribeToPublicGroups,
  subscribeToReportsForAdmin,
  subscribeToSuperstarSeats,
  subscribeToSupportAnnouncements,
  subscribeToUserChats,
  subscribeToUserLikes,
  subscribeToUserPrivate,
  updateCallStatusInFirestore,
  updateUserOwnFieldsInFirestore,
  updateUserPrivateInFirestore,
  updateUserProfileInFirestore,
} from './services/firebaseService';
import { MapPin, MessageCircle, Globe, Users, IdCard, Loader2, Ban, LogOut } from 'lucide-react';

export default function App() {
  const [authMode, setAuthMode] = useState<'loading' | 'firebase' | 'demo' | null>('loading');
  const authModeRef = useRef(authMode);
  authModeRef.current = authMode;

  const [pendingFirebaseUser, setPendingFirebaseUser] =
    useState<PendingFirebaseAuthUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('nearby');
  const [navAnimState, setNavAnimState] = useState<{ tab: MainTab; seq: number }>({
    tab: 'nearby',
    seq: 0,
  });
  const [darkMode, setDarkMode] = useState(false);

  // Live points balance (starts at 0P for new accounts!)
  const [pointsBalance, setPointsBalance] = useState<number>(0);
  const [ownedFrames, setOwnedFrames] = useState<FrameId[]>(['none']);
  const [claimedTaskIds, setClaimedTaskIds] = useState<string[]>([]);
  const [monthlyChatPackActive, setMonthlyChatPackActive] = useState(false);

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

  // Real-time Firestore state
  const [realUsers, setRealUsers] = useState<UserProfile[]>([]);
  const [realGroups, setRealGroups] = useState<NearbyGroup[]>([]);
  const [realChatSummaries, setRealChatSummaries] = useState<
    {
      chatId: string;
      partnerUid: string;
      lastMessagePreview: string;
      lastMessageType: 'text' | 'voice' | 'gift' | 'image';
      lastSenderId: string;
      isPartnerTyping: boolean;
      lastTimestamp: string;
      updatedAtMs: number;
    }[]
  >([]);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const realChatSummariesRef = useRef(realChatSummaries);
  realChatSummariesRef.current = realChatSummaries;
  const [activeRealMessages, setActiveRealMessages] = useState<ChatMessage[]>([]);
  const [seenChatTimestamps, setSeenChatTimestamps] = useState<Record<string, number>>({});
  const [realLikedIds, setRealLikedIds] = useState<string[]>([]);
  const [giftTxs, setGiftTxs] = useState<
    {
      id: string;
      senderId: string;
      senderName: string;
      senderAvatar: string;
      senderFrame: FrameId;
      senderCountryCode: string;
      senderCountryFlag: string;
      senderVipTier: VipTierId;
      receiverId: string;
      receiverName: string;
      giftId: string;
      giftName: string;
      cost: number;
    }[]
  >([]);

  // Local / Demo social data state (no mock users/conversations seeded)
  const [localGroups, setLocalGroups] = useState<NearbyGroup[]>([]);
  const [localThreads, setLocalThreads] = useState<ChatThread[]>([INITIAL_CHAT_THREADS[0]]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [forYouDeck, setForYouDeck] = useState<UserProfile[]>([]);
  const [deckHistory, setDeckHistory] = useState<UserProfile[]>([]);
  const deckHistoryRef = useRef(deckHistory);
  deckHistoryRef.current = deckHistory;
  const [matches, setMatches] = useState<UserProfile[]>([]);

  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [localLikedIds, setLocalLikedIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  const [bottles, setBottles] = useState<DriftBottle[]>([]);

  // Global overlays
  const [selectedProfileUser, setSelectedProfileUser] = useState<UserProfile | null>(null);
  const [giftModalUser, setGiftModalUser] = useState<UserProfile | null>(null);
  const [vipCarouselExternal, setVipCarouselExternal] = useState(false);
  const [walletModalExternal, setWalletModalExternal] = useState(false);
  const [editInfoExternal, setEditInfoExternal] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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

  // Admin & Support Broadcast state
  const [adminRealUsers, setAdminRealUsers] = useState<UserProfile[]>([]);
  const [realReports, setRealReports] = useState<UserReport[]>([]);
  const [realSupportAnnouncements, setRealSupportAnnouncements] = useState<SupportAnnouncement[]>([]);
  const [demoUsersState, setDemoUsersState] = useState<UserProfile[]>([]);
  const [demoReports, setDemoReports] = useState<UserReport[]>([]);
  const [demoSupportAnnouncements, setDemoSupportAnnouncements] = useState<SupportAnnouncement[]>([]);

  // Superstar 3-tier stage seats (loaded live from Firestore)
  const [superstarStage, setSuperstarStage] = useState<SuperstarStageState>(() =>
    emptySuperstarStage()
  );
  const activePresenceUidRef = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Listen to Firebase Auth state changes to auto-restore signed-in sessions & update presence
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        activePresenceUidRef.current = null;
        setPendingFirebaseUser(null);
        setAuthMode((prev) => (prev === 'demo' ? 'demo' : null));
        return;
      }
      if (authModeRef.current === 'demo') return;

      try {
        const existing = await fetchUserProfile(fbUser.uid);
        if (existing) {
          activePresenceUidRef.current = fbUser.uid;
          void setUserPresenceInFirestore(fbUser.uid, true);
          setPendingFirebaseUser(null);
          setCurrentUser(existing.user);
          setPointsBalance(existing.pointsBalance);
          setAuthMode('firebase');
        } else {
          const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
          setPendingFirebaseUser({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || '',
            photoURL: fbUser.photoURL || undefined,
            provider: isGoogle ? 'google' : 'email',
          });
          setAuthMode(null);
        }
      } catch {
        setAuthMode(null);
      }
    });
    return () => unsub();
  }, []);

  // Attach real-time Firestore listeners ONLY when authenticated with Firebase
  const firebaseUid = authMode === 'firebase' ? currentUser?.id || null : null;
  const isRealAdmin = Boolean(
    authMode === 'firebase' && isFirebaseAdminEmail(auth.currentUser?.email)
  );
  const canAccessAdmin = isRealAdmin || authMode === 'demo';

  useEffect(() => {
    if (!firebaseUid) {
      setRealUsers([]);
      setRealGroups([]);
      setRealChatSummaries([]);
      setRealLikedIds([]);
      setGiftTxs([]);
      setRealSupportAnnouncements([]);
      setSuperstarStage(emptySuperstarStage());
      setIncomingCall(null);
      setActiveCall(null);
      return;
    }

    const unsubs = [
      subscribeToCurrentUser(firebaseUid, ({ user, pointsBalance: pts }) => {
        setCurrentUser((prev) => ({
          ...user,
          receivedGifts: prev?.receivedGifts,
          myClips: prev?.myClips,
        }));
        setPointsBalance(pts);
      }),
      subscribeToUserPrivate(firebaseUid, (priv) => {
        setOwnedFrames(priv.ownedFrames.length > 0 ? priv.ownedFrames : ['none']);
        setClaimedTaskIds(priv.claimedTaskIds);
        setMonthlyChatPackActive(priv.monthlyChatPackActive);
        setBlockedIds(priv.blockedIds);
      }),
      subscribeToDiscoverableUsers(firebaseUid, setRealUsers),
      subscribeToUserChats(firebaseUid, setRealChatSummaries),
      subscribeToPublicGroups(firebaseUid, setRealGroups),
      subscribeToUserLikes(firebaseUid, setRealLikedIds),
      subscribeToGiftTransactions(setGiftTxs),
      subscribeToSupportAnnouncements(setRealSupportAnnouncements),
      subscribeToSuperstarSeats(setSuperstarStage),
      subscribeToIncomingCalls(firebaseUid, (call) => {
        if (call && activeCallRef.current?.callId === call.id) return;
        setIncomingCall(call);
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid]);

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

  // Real-time Online / Offline Presence Lifecycle (App open, visibilitychange, beforeunload, pagehide)
  useEffect(() => {
    if (!firebaseUid) {
      activePresenceUidRef.current = null;
      return;
    }

    activePresenceUidRef.current = firebaseUid;
    void setUserPresenceInFirestore(firebaseUid, true);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void setUserPresenceInFirestore(firebaseUid, false);
      } else if (document.visibilityState === 'visible') {
        void setUserPresenceInFirestore(firebaseUid, true);
      }
    };

    const handlePageLeave = () => {
      void setUserPresenceInFirestore(firebaseUid, false);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handlePageLeave);
    window.addEventListener('pagehide', handlePageLeave);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handlePageLeave);
      window.removeEventListener('pagehide', handlePageLeave);
    };
  }, [firebaseUid]);

  // Attach admin-only Firestore listeners ONLY when signed in as gidirgalil000@gmail.com
  useEffect(() => {
    if (!firebaseUid || !isRealAdmin) {
      setAdminRealUsers([]);
      setRealReports([]);
      return;
    }

    const unsubs = [
      subscribeToAllUsersForAdmin(setAdminRealUsers),
      subscribeToReportsForAdmin(setRealReports),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUid, isRealAdmin]);

  // Subscribe to messages of the currently open real Firestore chat thread
  const isActiveRealChat = Boolean(
    firebaseUid &&
      activeThreadId &&
      realChatSummaries.some((c) => c.chatId === activeThreadId)
  );

  useEffect(() => {
    if (!isActiveRealChat || !activeThreadId) {
      setActiveRealMessages([]);
      return;
    }
    const unsub = subscribeToChatMessages(activeThreadId, setActiveRealMessages);
    return () => unsub();
  }, [isActiveRealChat, activeThreadId]);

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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // 100% Real Firestore registered users only (excluding banned users from public lists)
  const users = useMemo(
    () => realUsers.filter((u) => !u.isBanned),
    [realUsers]
  );

  const realUserIds = useMemo(() => new Set(realUsers.map((u) => u.id)), [realUsers]);

  // 100% Real Firestore groups
  const groups = useMemo(
    () => (authMode === 'firebase' ? realGroups : localGroups),
    [authMode, realGroups, localGroups]
  );

  // Merge Official Support thread + Support broadcast announcements + Real Firestore chat threads ONLY
  const threads = useMemo(() => {
    const supportBase =
      localThreads.find((t) => t.id === 'c-support') || INITIAL_CHAT_THREADS[0];
    const activeAnnouncements =
      authMode === 'firebase' ? realSupportAnnouncements : demoSupportAnnouncements;
    const latestAnnMs =
      activeAnnouncements.length > 0
        ? activeAnnouncements[activeAnnouncements.length - 1].createdAtMs
        : 0;
    const annMessages: ChatMessage[] = activeAnnouncements.map((ann) => ({
      id: `supp-ann-${ann.id}`,
      senderId: OFFICIAL_SUPPORT_USER.id,
      type: 'text',
      text: ann.title ? `📢 ${ann.title}\n${ann.message}` : ann.message,
      timestamp: ann.timestamp,
    }));
    const hasUnseenSupport =
      latestAnnMs > 0 &&
      (seenChatTimestamps['c-support'] || 0) < latestAnnMs &&
      activeThreadId !== 'c-support';

    const supportThread: ChatThread = {
      ...supportBase,
      user: OFFICIAL_SUPPORT_USER,
      unreadCount: supportBase.unreadCount + (hasUnseenSupport ? 1 : 0),
      lastMessagePreview:
        annMessages.length > 0
          ? annMessages[annMessages.length - 1].text || supportBase.lastMessagePreview
          : supportBase.lastMessagePreview,
      lastTimestamp:
        activeAnnouncements.length > 0
          ? activeAnnouncements[activeAnnouncements.length - 1].timestamp
          : supportBase.lastTimestamp,
      messages: [...supportBase.messages, ...annMessages],
    };

    if (!currentUser || authMode !== 'firebase') {
      return [supportThread];
    }

    const userMap = new Map(users.map((u) => [u.id, u]));
    const firestoreThreads: ChatThread[] = realChatSummaries.map((c) => {
      const partner = userMap.get(c.partnerUid) || {
        ...OFFICIAL_SUPPORT_USER,
        id: c.partnerUid,
        numericId: '000000',
        name: 'عضو بزنس',
        isOfficialSupport: false,
        bio: '',
        online: false,
        isOnline: false,
        lastSeenLabel: 'غير متصل',
        lastActiveLabel: 'غير متصل',
      };
      const isUnread =
        c.lastSenderId !== currentUser.id &&
        (seenChatTimestamps[c.chatId] || 0) < c.updatedAtMs &&
        activeThreadId !== c.chatId;

      return {
        id: c.chatId,
        userId: c.partnerUid,
        user: partner,
        unreadCount: isUnread ? 1 : 0,
        lastMessagePreview: c.lastMessagePreview || 'بدأت محادثة جديدة',
        lastMessageType: c.lastMessageType,
        lastTimestamp: c.lastTimestamp,
        isPartnerTyping: c.isPartnerTyping,
        messages: c.chatId === activeThreadId ? activeRealMessages : [],
      };
    });

    return [supportThread, ...firestoreThreads];
  }, [
    authMode,
    currentUser,
    users,
    realChatSummaries,
    realSupportAnnouncements,
    demoSupportAnnouncements,
    seenChatTimestamps,
    activeThreadId,
    activeRealMessages,
    localThreads,
  ]);

  const likedIds = useMemo(
    () => Array.from(new Set([...realLikedIds, ...localLikedIds])),
    [realLikedIds, localLikedIds]
  );

  const leaderboardGlobal = useMemo(
    () => buildLeaderboardWithGifts([], giftTxs),
    [giftTxs]
  );

  const receivedGiftsForCurrentUser = useMemo(() => {
    if (!currentUser || authMode !== 'firebase') return currentUser?.receivedGifts;
    const incoming = giftTxs.filter((g) => g.receiverId === currentUser.id);
    if (incoming.length === 0) return currentUser.receivedGifts;
    const grouped = new Map<
      string,
      { id: string; giftId: string; nameAr: string; fromName: string; count: number }
    >();
    for (const g of incoming) {
      const key = `${g.giftId}_${g.senderId}`;
      const prev = grouped.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        grouped.set(key, {
          id: g.id,
          giftId: g.giftId,
          nameAr: g.giftName,
          fromName: g.senderName,
          count: 1,
        });
      }
    }
    return Array.from(grouped.values());
  }, [authMode, currentUser, giftTxs]);

  const effectiveCurrentUser = useMemo(() => {
    if (!currentUser) return null;
    if (!receivedGiftsForCurrentUser) return currentUser;
    return { ...currentUser, receivedGifts: receivedGiftsForCurrentUser };
  }, [currentUser, receivedGiftsForCurrentUser]);

  // Total unread badge across visible threads
  const totalUnreadCount = useMemo(() => {
    return threads
      .filter((t) => !blockedIds.includes(t.userId))
      .reduce((sum, t) => sum + t.unreadCount, 0);
  }, [threads, blockedIds]);

  const handleOnboardingComplete = (
    user: UserProfile,
    isNewAccount: boolean,
    options?: { isDemo?: boolean; firebaseUid?: string; initialPointsBalance?: number }
  ) => {
    setPendingFirebaseUser(null);
    setCurrentUser(user);
    setPointsBalance(
      typeof options?.initialPointsBalance === 'number'
        ? options.initialPointsBalance
        : isNewAccount
        ? 0
        : pointsBalance
    );
    setAuthMode(options?.isDemo ? 'demo' : 'firebase');
    if (!options?.isDemo) {
      const uid = options?.firebaseUid || user.id;
      activePresenceUidRef.current = uid;
      void setUserPresenceInFirestore(uid, true);
    }
    setActiveTab('nearby');
    if (permissions.location === 'prompt') {
      setTimeout(() => setPendingPermissionModal('location'), 450);
    }
  };

  const handlePermissionAllow = (kind: PermissionKind) => {
    setPermissions((prev) => ({ ...prev, [kind]: 'granted' }));
    setPendingPermissionModal(null);
    if (kind === 'contacts') {
      const next = pointsBalance + 50;
      setPointsBalance(next);
      if (authMode === 'firebase' && currentUser) {
        void updateUserOwnFieldsInFirestore(currentUser.id, { pointsBalance: next });
      }
      showToast('تمت مزامنة جهات الاتصال وحصلت على +50P مكافأة!');
    } else if (kind === 'location') {
      showToast('تم تفعيل الموقع لعرض المسافات القريبة بدقة');
    } else {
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

  const handleOpenChatWithUser = (user: UserProfile) => {
    if (!currentUser) return;
    setLeaderboardOpen(false);
    setSelectedProfileUser(null);

    if (authMode === 'firebase' && realUserIds.has(user.id)) {
      const chatId = getChatDocId(currentUser.id, user.id);
      setSeenChatTimestamps((prev) => ({ ...prev, [chatId]: Date.now() }));
      setActiveThreadId(chatId);
      setActiveTab('chat');
      void ensureFirestoreChatThread(currentUser.id, user.id);
      return;
    }

    const existing = localThreads.find((t) => t.userId === user.id);
    if (existing) {
      setLocalThreads((prev) =>
        prev.map((t) => (t.id === existing.id ? { ...t, unreadCount: 0 } : t))
      );
      setActiveThreadId(existing.id);
    } else {
      const newThread: ChatThread = {
        id: `c-${user.id}-${Date.now()}`,
        userId: user.id,
        user,
        unreadCount: 0,
        lastMessagePreview: 'بدأت محادثة جديدة',
        lastMessageType: 'text',
        lastTimestamp: 'الآن',
        messages: [],
      };
      setLocalThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThread.id);
    }
    setActiveTab('chat');
  };

  const handleSelectThread = (threadId: string | null) => {
    if (threadId) {
      setSeenChatTimestamps((prev) => ({ ...prev, [threadId]: Date.now() }));
      setLocalThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
      );
    }
    setActiveThreadId(threadId);
  };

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

  const handleSendMessage = (
    threadId: string,
    payload: {
      type: 'text' | 'voice' | 'image';
      text?: string;
      voiceDurationSec?: number;
      voiceUrl?: string;
      imageUrl?: string;
    }
  ) => {
    if (!currentUser) return;
    const targetThread = threads.find((t) => t.id === threadId);
    if (
      authMode === 'firebase' &&
      targetThread &&
      (realUserIds.has(targetThread.userId) ||
        realChatSummaries.some((c) => c.chatId === threadId))
    ) {
      void sendChatMessageFirestore(currentUser.id, targetThread.userId, payload);
      return;
    }

    const nowLabel = 'الآن';
    const newMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      senderId: currentUser.id,
      type: payload.type,
      text: payload.text,
      voiceDurationSec: payload.voiceDurationSec,
      voiceUrl: payload.voiceUrl,
      imageUrl: payload.imageUrl,
      timestamp: nowLabel,
    };

    const preview =
      payload.type === 'voice'
        ? 'رسالة صوتية'
        : payload.type === 'image'
        ? '📷 صورة'
        : payload.text || '';

    setLocalThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              lastMessagePreview: preview,
              lastMessageType:
                payload.type === 'voice'
                  ? 'voice'
                  : payload.type === 'image'
                  ? 'image'
                  : 'text',
              lastTimestamp: nowLabel,
              messages: [...t.messages, newMsg],
            }
          : t
      )
    );

    if (targetThread) {
      setTimeout(() => {
        setLocalThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, isPartnerTyping: true } : t))
        );
      }, 300);

      setTimeout(() => {
        const replyText = targetThread.user.isOfficialSupport
          ? 'تم استلام رسالتك من فريق دعم بزنس (Business). سنراجع طلبك فوراً!'
          : 'أهلاً بك! أسعدني تواصلك معي في بزنس 🌸';
        setLocalThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  isPartnerTyping: false,
                  lastMessagePreview: replyText,
                  lastMessageType: 'text',
                  lastTimestamp: 'الآن',
                  messages: [
                    ...t.messages,
                    {
                      id: `m-rep-${Date.now()}`,
                      senderId: targetThread.userId,
                      type: 'text',
                      text: replyText,
                      timestamp: 'الآن',
                    },
                  ],
                }
              : t
          )
        );
      }, 1250);
    }
  };

  const handleStartCall = (targetUser: UserProfile, mode: 'voice' | 'video') => {
    if (!currentUser) return;
    if (targetUser.isOfficialSupport) {
      showToast('حساب الدعم الرسمي متاح للرسائل النصية والصوتية فقط');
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
        realUsers.find((u) => u.id === call.callerId) ||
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
    if (pointsBalance < gift.cost) {
      showToast('رصيد النقاط غير كافٍ، اشحن محفظتك أولاً');
      return false;
    }

    const isRealReceiver = realUserIds.has(targetUser.id);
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
      );
    }

    // If receiver is a mock user (or not a real Firestore chat), show locally in thread
    if (!isRealReceiver || authMode !== 'firebase') {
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
          prev.map((t) =>
            t.id === thread.id
              ? {
                  ...t,
                  lastMessagePreview: `🎁 أرسل ${gift.nameAr}`,
                  lastMessageType: 'gift',
                  lastTimestamp: 'الآن',
                  messages: [...t.messages, giftMsg],
                }
              : t
          )
        );
      }
    }

    showToast(`تم إرسال ${gift.nameAr} إلى ${targetUser.name}!`);
    return true;
  };

  const handleCreateGroup = (name: string, regionHeader: string, description: string) => {
    if (!currentUser) return;
    if (authMode === 'firebase') {
      void createGroupInFirestore(currentUser, name, regionHeader, description);
      showToast(`تم إنشاء مجموعة "${name}" بنجاح`);
      return;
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
      joined: true,
    };
    setLocalGroups((prev) => [newGroup, ...prev]);
    showToast(`تم إنشاء مجموعة "${name}" بنجاح`);
  };

  const handleJoinGroup = (group: NearbyGroup) => {
    if (authMode === 'firebase' && currentUser && realGroups.some((g) => g.id === group.id)) {
      if (group.joined) {
        showToast(`أنت عضو بالفعل في "${group.name}"`);
        return;
      }
      void joinGroupInFirestore(group.id, currentUser.id).then((joined) => {
        showToast(
          joined ? `انضممت إلى "${group.name}" بنجاح` : `أنت عضو بالفعل أو المجموعة ممتلئة`
        );
      });
      return;
    }

    setLocalGroups((prev) =>
      prev.map((g) =>
        g.id === group.id
          ? {
              ...g,
              joined: true,
              memberCount: g.joined
                ? g.memberCount
                : Math.min(g.maxMembers, g.memberCount + 1),
            }
          : g
      )
    );
    showToast(
      group.joined
        ? `أنت عضو بالفعل في "${group.name}"`
        : `انضممت إلى "${group.name}" بنجاح`
    );
  };

  const handlePurchaseVip = (tier: Exclude<VipTierId, 'none'>) => {
    if (!currentUser) return;
    const nextFrame: FrameId =
      tier === 'ultimate' ? 'gold-crown' : tier === 'svip' ? 'flame-vip' : 'pink-rose';
    setCurrentUser({ ...currentUser, vipTier: tier, frame: nextFrame });
    if (authMode === 'firebase') {
      void updateUserOwnFieldsInFirestore(currentUser.id, {
        vipTier: tier,
        frame: nextFrame,
      });
    }
    showToast(`مبارك! تم تفعيل اشتراك ${tier.toUpperCase()} بنجاح`);
  };

  const handleBookSuperstarSeat = (
    tier: 1 | 2 | 3,
    slotIndex: number,
    cost: number
  ): boolean => {
    if (!currentUser) return false;
    if (pointsBalance < cost) {
      showToast(`رصيدك الحالي غير كافٍ (${cost}P مطلوب)`);
      return false;
    }

    const nextBalance = pointsBalance - cost;
    setPointsBalance(nextBalance);
    if (authMode === 'firebase') {
      void bookSuperstarSeatInFirestore(currentUser, tier, slotIndex, cost, nextBalance);
    }

    const mySeat: SuperstarSeatUser = {
      userId: currentUser.id,
      name: currentUser.name,
      avatar: currentUser.avatar,
      countryCode: currentUser.countryCode,
      countryFlag: currentUser.countryFlag,
      vipTier: currentUser.vipTier,
      frame: tier === 1 ? 'gold-crown' : currentUser.frame,
      isCurrentUser: true,
    };

    setSuperstarStage((prev) => {
      const cleanedTier1 = prev.tier1?.userId === currentUser.id ? null : prev.tier1;
      const cleanedTier2 = prev.tier2.map((s) =>
        s?.userId === currentUser.id ? null : s
      );
      const cleanedTier3 = prev.tier3.map((s) =>
        s?.userId === currentUser.id ? null : s
      );

      if (tier === 1) {
        return {
          tier1: mySeat,
          tier2: cleanedTier2,
          tier3: cleanedTier3,
        };
      }
      if (tier === 2) {
        const nextTier2 = [...cleanedTier2];
        nextTier2[slotIndex] = mySeat;
        return {
          tier1: cleanedTier1,
          tier2: nextTier2,
          tier3: cleanedTier3,
        };
      }
      const nextTier3 = [...cleanedTier3];
      nextTier3[slotIndex] = mySeat;
      return {
        tier1: cleanedTier1,
        tier2: cleanedTier2,
        tier3: nextTier3,
      };
    });

    showToast('مبارك! تم حجز مقعدك في منصة سوبر ستار بنجاح ⭐');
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

  const handleReportSubmission = (reportedUser: UserProfile, reason: string) => {
    if (!effectiveCurrentUser) return;
    if (authMode === 'firebase') {
      void submitReportInFirestore(effectiveCurrentUser, reportedUser, reason);
    } else {
      const newRep: UserReport = {
        id: `rep-${Date.now()}`,
        reporterId: effectiveCurrentUser.id,
        reporterName: effectiveCurrentUser.name,
        reportedUserId: reportedUser.id,
        reportedUserName: reportedUser.name,
        reason,
        status: 'new',
        timestamp: 'الآن',
        createdAtMs: Date.now(),
      };
      setDemoReports((prev) => [newRep, ...prev]);
    }
    showToast(`تم إرسال البلاغ عن ${reportedUser.name}`);
  };

  if (authMode === 'loading') {
    return (
      <div className="min-h-dvh w-full bg-neutral-100 dark:bg-[#0A0A0A] flex justify-center">
        <div className="w-full max-w-[430px] min-h-dvh bg-gradient-to-b from-[#FF6B8B] to-[#FF8DA6] flex flex-col items-center justify-center text-white gap-4 shadow-2xl">
          <div className="w-20 h-20 rounded-3xl bg-white shadow-lg flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none">
              <path
                d="M14 20C14 14.477 18.477 10 24 10H40C45.523 10 50 14.477 50 20V34C50 39.523 45.523 44 40 44H29L18 53V44C15.791 42.343 14 38.4 14 34V20Z"
                fill="#FF6B8B"
              />
              <circle cx="25" cy="27" r="3" fill="#FFFFFF" />
              <circle cx="32" cy="27" r="3" fill="#FFFFFF" />
              <circle cx="39" cy="27" r="3" fill="#FFFFFF" />
            </svg>
          </div>
          <Loader2 className="w-6 h-6 animate-spin text-white" />
          <p className="text-sm font-bold">جاري تحميل حسابك...</p>
        </div>
      </div>
    );
  }

  if (!effectiveCurrentUser) {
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
        dir="rtl"
        className="min-h-dvh w-full bg-neutral-100 dark:bg-[#0A0A0A] flex justify-center"
      >
        <div className="w-full max-w-[430px] min-h-dvh bg-white dark:bg-[#121212] flex flex-col items-center justify-center p-6 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/40 text-[#FF4D4F] flex items-center justify-center">
            <Ban className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white">
            تم حظر الحساب نهائياً
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-[290px]">
            تم تقييد دخول هذا الحساب من قِبل إدارة تطبيق بزنس لمخالفة شروط الاستخدام وسياسات المجتمع.
          </p>
          <button
            type="button"
            onClick={async () => {
              if (authMode === 'firebase' && currentUser) {
                await setUserPresenceInFirestore(currentUser.id, false);
                await signOutFirebase();
              }
              activePresenceUidRef.current = null;
              setAuthMode(null);
              setCurrentUser(null);
              setAdminOpen(false);
            }}
            className="w-full max-w-[260px] py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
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
  const resolvedSelectedProfileUser = selectedProfileUser
    ? selectedProfileUser.id === effectiveCurrentUser.id
      ? effectiveCurrentUser
      : realUsers.find((u) => u.id === selectedProfileUser.id) ||
        adminRealUsers.find((u) => u.id === selectedProfileUser.id) ||
        selectedProfileUser
    : null;
  const friendUsers = users.filter(
    (u) =>
      (friendIds.includes(u.id) || realUserIds.has(u.id)) &&
      !blockedIds.includes(u.id)
  );
  const blockedUsers = users.filter((u) => blockedIds.includes(u.id));

  // Bottom Navigation Items ordered strictly Right to Left
  const navItems: {
    id: MainTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'nearby', label: 'قريب', icon: <MapPin className="w-5 h-5" /> },
    {
      id: 'chat',
      label: 'دردشة',
      icon: <MessageCircle className="w-5 h-5" />,
      badge: totalUnreadCount,
    },
    { id: 'discover', label: 'اكتشاف', icon: <Globe className="w-5 h-5" /> },
    { id: 'contacts', label: 'الاتصالات', icon: <Users className="w-5 h-5" /> },
    { id: 'me', label: 'أنا', icon: <IdCard className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-dvh w-full bg-neutral-200/70 dark:bg-[#080808] flex justify-center">
      {/* Mobile Capacitor Viewport Frame: max-w-[430px] centered on desktop, 100vw/100dvh on mobile */}
      <div className="relative w-full max-w-[430px] h-[100dvh] bg-white dark:bg-[#121212] shadow-2xl overflow-hidden flex flex-col">
        {/* Active Screen Viewport */}
        <main className="flex-1 overflow-hidden relative">
          {activeTab === 'nearby' && (
            <NearbyScreen
              users={users}
              groups={groups}
              blockedIds={blockedIds}
              currentUserTier={effectiveCurrentUser.vipTier}
              onSelectUser={(u) => setSelectedProfileUser(u)}
              onCreateGroup={handleCreateGroup}
              onJoinGroup={handleJoinGroup}
              onOpenVipCarousel={() => {
                setActiveTab('me');
                setVipCarouselExternal(true);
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
              onSetActiveThreadId={handleSelectThread}
              onSendMessage={handleSendMessage}
              onSendGift={handleSendGift}
              onCloseGiftModalExternal={() => setGiftModalUser(null)}
              onOpenWalletTopUp={() => {
                setActiveTab('me');
                setWalletModalExternal(true);
              }}
              onSelectUser={(u) => setSelectedProfileUser(u)}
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
                const nextBlocked = blockedIds.includes(id)
                  ? blockedIds
                  : [...blockedIds, id];
                setBlockedIds(nextBlocked);
                if (authMode === 'firebase') {
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    blockedIds: nextBlocked,
                  });
                }
                showToast('تم حظر المستخدم وإخفاء رسائله');
              }}
              onReportUser={(u, reason) => {
                handleReportSubmission(u, reason);
              }}
              onRequestCameraMic={ensureCameraMicPermission}
              onStartCall={handleStartCall}
              onOpenLeaderboard={() => setLeaderboardOpen(true)}
              isActiveRealChat={isActiveRealChat}
              onTypingChange={handleTypingChange}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverScreen
              currentUser={effectiveCurrentUser}
              users={users.filter((u) => !blockedIds.includes(u.id))}
              bottles={bottles}
              visitors={[]}
              onThrowBottle={(msg) => {
                const nb: DriftBottle = {
                  id: `b-${Date.now()}`,
                  authorName: effectiveCurrentUser.name,
                  authorFlag: effectiveCurrentUser.countryFlag,
                  authorAvatar: effectiveCurrentUser.avatar,
                  authorId: effectiveCurrentUser.id,
                  message: msg,
                  timestamp: 'الآن',
                  city: effectiveCurrentUser.city,
                };
                setBottles((prev) => [nb, ...prev]);
                showToast('تم إلقاء زجاجتك في البحر بنجاح!');
              }}
              onSelectUser={(u) => setSelectedProfileUser(u)}
              onStartChat={handleOpenChatWithUser}
              onRequestCameraMic={ensureCameraMicPermission}
              onStartCall={handleStartCall}
            />
          )}

          {activeTab === 'contacts' && (
            <ContactsScreen
              friends={friendUsers}
              groups={groups}
              blockedUsers={blockedUsers}
              onSelectUser={(u) => setSelectedProfileUser(u)}
              onStartChat={handleOpenChatWithUser}
              onJoinGroup={handleJoinGroup}
              onInviteFriends={() => setPendingPermissionModal('contacts')}
              onUnblockUser={(id) => {
                const nextBlocked = blockedIds.filter((x) => x !== id);
                setBlockedIds(nextBlocked);
                if (authMode === 'firebase') {
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    blockedIds: nextBlocked,
                  });
                }
                showToast('تم إلغاء الحظر');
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
              monthlyChatPackActive={monthlyChatPackActive}
              vipCarouselOpenExternal={vipCarouselExternal}
              walletModalOpenExternal={walletModalExternal}
              editInfoOpenExternal={editInfoExternal}
              onCloseVipCarouselExternal={() => setVipCarouselExternal(false)}
              onCloseWalletModalExternal={() => setWalletModalExternal(false)}
              onCloseEditInfoExternal={() => setEditInfoExternal(false)}
              onUpdateProfile={(updated) => {
                setCurrentUser(updated);
                if (authMode === 'firebase') {
                  void updateUserProfileInFirestore(
                    effectiveCurrentUser.id,
                    updated,
                    pointsBalance
                  );
                }
                showToast('تم تحديث ملفك الشخصي بنجاح');
              }}
              onBuyOrEquipFrame={(frame, cost, label) => {
                const isOwned =
                  frame === 'none' ||
                  ownedFrames.includes(frame) ||
                  effectiveCurrentUser.vipTier === 'ultimate';
                if (isOwned) {
                  setCurrentUser((u) => (u ? { ...u, frame } : u));
                  if (authMode === 'firebase') {
                    void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, { frame });
                  }
                  showToast(
                    frame === 'none' ? 'تمت إزالة الإطار' : `تم تفعيل ${label}`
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
                setCurrentUser((u) => (u ? { ...u, frame } : u));
                if (authMode === 'firebase') {
                  void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                    pointsBalance: nextBalance,
                    frame,
                  });
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    ownedFrames: nextFrames,
                  });
                }
                showToast(`تم شراء وتفعيل ${label}!`);
              }}
              onPurchaseVip={handlePurchaseVip}
              onPurchaseMonthlyChatPack={() => {
                if (monthlyChatPackActive) {
                  showToast('باقة الدردشة الشهرية مفعّلة لديك بالفعل');
                  return;
                }
                setMonthlyChatPackActive(true);
                if (authMode === 'firebase') {
                  void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                    monthlyChatPackActive: true,
                  });
                }
                showToast('تم تفعيل باقة الدردشة الشهرية (HOT!) بنجاح');
              }}
              onClaimTask={(taskId, points, label) => {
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
              onTopUpPoints={(amount) => {
                const nextBalance = pointsBalance + amount;
                setPointsBalance(nextBalance);
                if (authMode === 'firebase') {
                  void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                    pointsBalance: nextBalance,
                  });
                }
                showToast(`تم شحن +${amount}P إلى محفظتك بنجاح!`);
              }}
              onBoostRank={() => {
                if (pointsBalance >= 50) {
                  const nextBalance = pointsBalance - 50;
                  setPointsBalance(nextBalance);
                  if (authMode === 'firebase') {
                    void updateUserOwnFieldsInFirestore(effectiveCurrentUser.id, {
                      pointsBalance: nextBalance,
                    });
                  }
                  showToast('تم رفع ترتيبك في قائمة القريبين لمدة 24 ساعة!');
                } else {
                  showToast('تحتاج 50P لرفع الترتيب. اشحن النقاط أو ادعُ أصدقاء (+50P)');
                }
              }}
              onBookSuperstarSeat={handleBookSuperstarSeat}
              onOpenLeaderboard={() => setLeaderboardOpen(true)}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onSelectUserById={(uid) => {
                const found = allKnownUsers.find((u) => u.id === uid);
                if (found) setSelectedProfileUser(found);
                else showToast('ملف هذا العضو خاص');
              }}
              onLogout={async () => {
                if (authMode === 'firebase' && effectiveCurrentUser) {
                  await setUserPresenceInFirestore(effectiveCurrentUser.id, false);
                  await signOutFirebase();
                }
                activePresenceUidRef.current = null;
                setAdminOpen(false);
                setAuthMode(null);
                setCurrentUser(null);
                setActiveThreadId(null);
              }}
              onDeleteAccount={() => {
                if (authMode === 'firebase') {
                  void deleteFirebaseAccountCompletely(effectiveCurrentUser.id).catch(() => {
                    showToast('يرجى إعادة تسجيل الدخول أولاً قبل حذف الحساب');
                  });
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
              onOpenAdminDashboard={() => setAdminOpen(true)}
            />
          )}
        </main>

        {/* Bottom 5-Tab Navigation Bar (Hidden during full-screen inside-chat) */}
        {!activeThreadId && (
          <nav
            className="mb-[70px] bg-white/95 dark:bg-[#1E1E1E]/95 backdrop-blur-md border-t border-b border-neutral-200 dark:border-neutral-800 pb-safe shrink-0 z-30"
            aria-label="التنقل الرئيسي"
          >
            <div className="grid grid-cols-5 h-[62px]">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                const isJustTapped = navAnimState.tab === item.id && navAnimState.seq > 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setNavAnimState((prev) => ({ tab: item.id, seq: prev.seq + 1 }));
                    }}
                    className={`group relative flex flex-col items-center justify-center gap-1 select-none transition-colors duration-300 ease-out active:scale-90 ${
                      isActive
                        ? 'text-[#FF6B8B]'
                        : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300'
                    }`}
                  >
                    {/* Smooth active top indicator line */}
                    <span
                      className={`absolute top-0 h-[2.5px] rounded-full bg-[#FF6B8B] transition-all duration-300 ease-out ${
                        isActive ? 'w-7 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'
                      }`}
                    />

                    <div className="relative flex items-center justify-center w-9 h-7">
                      {/* Soft progressive background glow for active tab */}
                      <span
                        className={`absolute inset-0 rounded-xl bg-[#FF6B8B]/12 dark:bg-[#FF6B8B]/18 transition-all duration-300 ease-out ${
                          isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                        }`}
                      />

                      {/* Tap ripple halo burst */}
                      {isJustTapped && (
                        <span
                          key={`halo-${item.id}-${navAnimState.seq}`}
                          className="absolute inset-0 rounded-xl bg-[#FF6B8B]/25 pointer-events-none animate-nav-halo"
                        />
                      )}

                      {/* Icon with spring pop on tap + smooth scale/elevation */}
                      <span
                        key={isJustTapped ? `icon-${item.id}-${navAnimState.seq}` : `icon-${item.id}`}
                        className={`relative z-10 flex items-center justify-center transition-all duration-300 ease-out group-active:scale-90 ${
                          isJustTapped
                            ? 'animate-nav-pop'
                            : isActive
                            ? 'scale-105 -translate-y-0.5'
                            : 'scale-100 translate-y-0'
                        }`}
                      >
                        {item.icon}
                      </span>

                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="absolute -top-1 -left-2 z-20 min-w-[19px] h-[17px] px-1 rounded-full bg-[#FF4D4F] text-white text-[10px] font-extrabold flex items-center justify-center border border-white dark:border-[#1E1E1E] tabular-nums transition-transform duration-300 ease-out">
                          {item.badge}
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[11px] whitespace-nowrap transition-all duration-300 ease-out ${
                        isActive ? 'font-extrabold tracking-tight' : 'font-semibold'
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
            currentUserCountryCode={effectiveCurrentUser.countryCode}
            currentUserCountryFlag={effectiveCurrentUser.countryFlag}
            currentUserCountryNameAr={effectiveCurrentUser.countryNameAr}
            leaderboardGlobal={leaderboardGlobal}
            onBack={() => setLeaderboardOpen(false)}
            onSelectUserById={(uid) => {
              const found = allKnownUsers.find((u) => u.id === uid);
              if (found) setSelectedProfileUser(found);
              else showToast('ملف هذا العضو خاص');
            }}
          />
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
          onClose={() => setSelectedProfileUser(null)}
          onStartChat={handleOpenChatWithUser}
          onOpenGift={(u) => {
            handleOpenChatWithUser(u);
            setGiftModalUser(u);
          }}
          onToggleFriend={(uid) => {
            setFriendIds((prev) =>
              prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
            );
          }}
          onToggleLike={(uid) => handleToggleLike(uid, 'like')}
          onToggleBlock={(uid) => {
            const nextBlocked = blockedIds.includes(uid)
              ? blockedIds.filter((x) => x !== uid)
              : [...blockedIds, uid];
            setBlockedIds(nextBlocked);
            if (authMode === 'firebase') {
              void updateUserPrivateInFirestore(effectiveCurrentUser.id, {
                blockedIds: nextBlocked,
              });
            }
            setSelectedProfileUser(null);
            showToast('تم تحديث قائمة الحظر');
          }}
          onReport={(u, reason) => {
            handleReportSubmission(u, reason);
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
            reports={authMode === 'firebase' ? realReports : demoReports}
            announcements={
              authMode === 'firebase' ? realSupportAnnouncements : demoSupportAnnouncements
            }
            isDemoMode={authMode === 'demo'}
            onBack={() => setAdminOpen(false)}
            onAdjustUserPoints={(user, delta) => {
              const nextBalance = Math.max(0, (user.pointsBalance || 0) + delta);
              if (authMode === 'firebase') {
                void adminUpdateUserInFirestore(user.id, { pointsBalance: nextBalance });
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
            onSetUserVip={(user, tier) => {
              const nextFrame: FrameId =
                tier === 'ultimate'
                  ? 'gold-crown'
                  : tier === 'svip'
                  ? 'flame-vip'
                  : tier === 'vip'
                  ? 'pink-rose'
                  : 'none';
              if (authMode === 'firebase') {
                void adminUpdateUserInFirestore(user.id, { vipTier: tier, frame: nextFrame });
              } else if (user.id === effectiveCurrentUser.id) {
                setCurrentUser((prev) =>
                  prev ? { ...prev, vipTier: tier, frame: nextFrame } : prev
                );
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) =>
                    x.id === user.id ? { ...x, vipTier: tier, frame: nextFrame } : x
                  )
                );
              }
              showToast(
                tier === 'none'
                  ? `تم إلغاء باقة VIP عن ${user.name}`
                  : `تم تفعيل باقة ${tier.toUpperCase()} لـ ${user.name}`
              );
            }}
            onToggleUserVerified={(user) => {
              const nextVerified = !user.photoVerified;
              if (authMode === 'firebase') {
                void adminUpdateUserInFirestore(user.id, { photoVerified: nextVerified });
              } else if (user.id === effectiveCurrentUser.id) {
                setCurrentUser((prev) =>
                  prev ? { ...prev, photoVerified: nextVerified } : prev
                );
              } else {
                setDemoUsersState((prev) =>
                  prev.map((x) =>
                    x.id === user.id ? { ...x, photoVerified: nextVerified } : x
                  )
                );
              }
              showToast(
                nextVerified
                  ? `تم منح شارة التوثيق لـ ${user.name}`
                  : `تمت إزالة التوثيق عن ${user.name}`
              );
            }}
            onToggleUserBan={(user) => {
              const nextBanned = !user.isBanned;
              if (authMode === 'firebase') {
                void adminUpdateUserInFirestore(user.id, { isBanned: nextBanned });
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
            onBanFromReport={(rep) => {
              if (authMode === 'firebase') {
                const target = adminRealUsers.find((u) => u.id === rep.reportedUserId);
                if (target) {
                  void adminUpdateUserInFirestore(target.id, { isBanned: true });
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
          />
        )}

        {/* Incoming Real-Time Call Ringing Popup */}
        <IncomingCallModal
          call={incomingCall}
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
  );
}
