import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FrameId,
  UserProfile,
  VipTierId,
  VirtualGift,
  VoiceChatRoom,
  VoiceRoomMessage,
} from '../types/app';
import { OFFICIAL_SUPPORT_USER, VIRTUAL_GIFTS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { GiftIllustration } from './GiftArt';
import { VipBadge } from './SharedModals';
import { compareUsersByVipPriority } from '../utils/vipPriority';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import { fetchUserProfile, subscribeToVoiceRoomMessages } from '../services/firebaseService';
import {
  extractAudioTitleFromUrl,
  INITIAL_MUSIC_PLAYER_STATE,
  MUSIC_CATEGORIES,
  MusicCategoryId,
  MusicPlayerState,
  PRESET_MUSIC_TRACKS,
  validateDirectAudioUrl,
  VoiceRoomMusicEngine,
} from '../utils/voiceRoomMusic';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';
import { translateGiftName } from '../i18n/profileValues';
import type { IncomingGiftCelebrationPayload } from './GiftCelebrationOverlay';
import {
  Check,
  Coins,
  Crown,
  FolderOpen,
  Gift,
  Heart,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Music,
  Pause,
  Pencil,
  Play,
  Radio,
  Send,
  Share2,
  ShieldAlert,
  Unlock,
  User,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export interface VoiceRoomSeatToggleOptions {
  emptyOwnerlessCost?: number;
}

export interface VoiceRoomGiftMeta {
  type: 'gift' | 'system';
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  recipientId?: string;
  recipientName?: string;
}

interface VoiceRoomModalProps {
  room: VoiceChatRoom | null;
  currentUser: UserProfile;
  pointsBalance: number;
  users: UserProfile[];
  isFirebaseMode: boolean;
  demoMessages: VoiceRoomMessage[];
  voiceAudioState: 'idle' | 'connecting' | 'connected' | 'error';
  voiceAudioMicError: string | null;
  isUserSpeaking: (userId?: string | null) => boolean;
  onStartMusicBroadcast?: (stream: MediaStream) => Promise<boolean>;
  onStopMusicBroadcast?: () => void;
  onClose: () => void;
  onToggleSeat: (
    roomId: string,
    seatIndex: number,
    options?: VoiceRoomSeatToggleOptions
  ) => Promise<boolean> | boolean;
  onToggleSeatLock: (roomId: string, seatIndex: number) => Promise<void> | void;
  onKickUser?: (roomId: string, targetUserId: string) => Promise<boolean> | boolean;
  onToggleMute: (roomId: string) => void;
  onUpdateRoomName: (roomId: string, newName: string) => Promise<void> | void;
  onToggleFollow: (roomId: string) => Promise<void> | void;
  onSendMessage: (
    roomId: string,
    text: string,
    replyTo?: { sender: string; text: string },
    giftMeta?: VoiceRoomGiftMeta
  ) => Promise<void> | void;
  onSendGift: (targetUser: UserProfile, gift: VirtualGift) => boolean;
  onIncomingGiftCelebration?: (payload: IncomingGiftCelebrationPayload) => void;
  onSelectUserById: (userId: string) => void;
  onRequestCameraMic: (onAllowed?: () => void) => boolean;
  onOpenStore: () => void;
  onToast: (msg: string) => void;
  isTempVoiceBanned?: boolean;
  onOpenTempBanNotice?: () => void;
}

const EMPTY_ROOM_MIC_COST = 50;

const SmallChatAvatar: React.FC<{ src?: string | null; name: string }> = ({ src, name }) => {
  const [failed, setFailed] = useState(false);
  const cleanSrc = src || '';
  const isImg =
    !failed &&
    (cleanSrc.startsWith('/') || cleanSrc.startsWith('http') || cleanSrc.startsWith('data:'));

  useEffect(() => {
    setFailed(false);
  }, [cleanSrc]);

  if (isImg) {
    return (
      <img
        src={optimizeCloudinaryImageUrl(cleanSrc)}
        alt={name}
        onError={() => setFailed(true)}
        className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
      />
    );
  }

  return (
    <span
      aria-label={name}
      className="w-7 h-7 rounded-full bg-gradient-to-b from-slate-100 via-neutral-200 to-slate-300 dark:from-neutral-700 dark:to-neutral-800 border border-white/15 text-slate-500 dark:text-neutral-300 flex items-center justify-center shrink-0 select-none"
    >
      <User className="w-4 h-4" strokeWidth={1.85} />
    </span>
  );
};

export const VoiceRoomModal: React.FC<VoiceRoomModalProps> = ({
  room,
  currentUser,
  pointsBalance,
  users,
  isFirebaseMode,
  demoMessages,
  voiceAudioState,
  voiceAudioMicError,
  isUserSpeaking,
  onStartMusicBroadcast,
  onStopMusicBroadcast,
  onClose,
  onToggleSeat,
  onToggleSeatLock,
  onKickUser,
  onToggleMute,
  onUpdateRoomName,
  onToggleFollow,
  onSendMessage,
  onSendGift,
  onIncomingGiftCelebration,
  onSelectUserById,
  onRequestCameraMic,
  onOpenStore,
  onToast,
  isTempVoiceBanned = false,
  onOpenTempBanNotice,
}) => {
  const { t, dir } = useI18n();
  const [firestoreMessages, setFirestoreMessages] = useState<VoiceRoomMessage[]>([]);
  const onIncomingGiftRef = useRef(onIncomingGiftCelebration);
  onIncomingGiftRef.current = onIncomingGiftCelebration;
  const currentUserIdRef = useRef(currentUser.id);
  currentUserIdRef.current = currentUser.id;
  const currentUserNameRef = useRef(currentUser.name);
  currentUserNameRef.current = currentUser.name;
  const [roomInput, setRoomInput] = useState('');
  const [roomReplyTarget, setRoomReplyTarget] = useState<{ sender: string; text: string } | null>(
    null
  );
  const msgLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Modals inside Voice Room
  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [editNameValue, setEditNameValue] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [pendingCostSeatIndex, setPendingCostSeatIndex] = useState<number | null>(null);
  const [payingSeatCost, setPayingSeatCost] = useState(false);

  const [showGiftRecipientModal, setShowGiftRecipientModal] = useState(false);
  const [giftRecipientUser, setGiftRecipientUser] = useState<UserProfile | null>(null);

  const [showMusicModal, setShowMusicModal] = useState(false);
  const [musicState, setMusicState] = useState<MusicPlayerState>(INITIAL_MUSIC_PLAYER_STATE);
  const [draftMusicCategory, setDraftMusicCategory] = useState<MusicCategoryId>('dynamic');
  const [draftTrackId, setDraftTrackId] = useState<string | null>(PRESET_MUSIC_TRACKS[0].id);
  const [localTracks, setLocalTracks] = useState<
    Array<{ id: string; title: string; url: string; durationLabel?: string }>
  >([]);
  const [draftLocalTrackId, setDraftLocalTrackId] = useState<string | null>(null);
  const [draftLocalUrl, setDraftLocalUrl] = useState<string | null>(null);
  const [draftLocalTitle, setDraftLocalTitle] = useState<string>('');
  const [draftCustomUrl, setDraftCustomUrl] = useState<string>('');
  const [draftSourceType, setDraftSourceType] = useState<'preset' | 'local' | 'url' | null>(
    'preset'
  );
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [musicVolume, setMusicVolume] = useState(70);

  const musicEngineRef = useRef<VoiceRoomMusicEngine | null>(null);
  const activeBlobUrlsRef = useRef<string[]>([]);
  const localPlaylistEndRef = useRef<HTMLDivElement>(null);

  const [resolvedProfiles, setResolvedProfiles] = useState<Record<string, UserProfile>>({});
  const [showParticipantsModal, setShowParticipantsModal] = useState(false);
  const [hostTargetSeatUser, setHostTargetSeatUser] = useState<{
    userId: string;
    userName: string;
    avatar: string | null;
  } | null>(null);
  const [kickingUserId, setKickingUserId] = useState<string | null>(null);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(true);

  const stopAndCleanupMusic = () => {
    musicEngineRef.current?.stop();
    onStopMusicBroadcast?.();
    setMusicState(INITIAL_MUSIC_PLAYER_STATE);
  };

  const handleMusicVolumeChange = (nextPct: number) => {
    const safePct = Math.min(100, Math.max(0, Math.round(nextPct)));
    setMusicVolume(safePct);
    musicEngineRef.current?.setVolume(safePct);
  };

  const handleExitRoom = () => {
    stopAndCleanupMusic();
    onClose();
  };

  useRegisterBackHandler(
    Boolean(room) && showMusicModal,
    () => setShowMusicModal(false),
    58
  );
  useRegisterBackHandler(
    Boolean(room) && Boolean(giftRecipientUser),
    () => setGiftRecipientUser(null),
    57
  );
  useRegisterBackHandler(
    Boolean(room) && showGiftRecipientModal,
    () => setShowGiftRecipientModal(false),
    56
  );
  useRegisterBackHandler(
    Boolean(room) && showParticipantsModal,
    () => setShowParticipantsModal(false),
    56
  );
  useRegisterBackHandler(
    Boolean(room) && Boolean(hostTargetSeatUser),
    () => setHostTargetSeatUser(null),
    56
  );
  useRegisterBackHandler(
    Boolean(room) && pendingCostSeatIndex !== null,
    () => setPendingCostSeatIndex(null),
    56
  );
  useRegisterBackHandler(
    Boolean(room) && showEditNameModal,
    () => setShowEditNameModal(false),
    56
  );
  useRegisterBackHandler(
    Boolean(room) && roomReplyTarget !== null,
    () => setRoomReplyTarget(null),
    55
  );
  useRegisterBackHandler(Boolean(room), handleExitRoom, 52);

  // Subscribe to Firestore messages when in Firebase mode
  useEffect(() => {
    if (!room || !isFirebaseMode) {
      setFirestoreMessages([]);
      return;
    }
    let isInitialSnapshot = true;
    const knownMsgIds = new Set<string>();
    const unsub = subscribeToVoiceRoomMessages(room.id, (msgs) => {
      setFirestoreMessages(msgs);
      if (isInitialSnapshot) {
        msgs.forEach((m) => knownMsgIds.add(m.id));
        isInitialSnapshot = false;
        return;
      }
      msgs.forEach((m) => {
        if (knownMsgIds.has(m.id)) return;
        knownMsgIds.add(m.id);
        const myId = currentUserIdRef.current;
        if (m.type === 'gift' && m.recipientId === myId && m.senderId !== myId) {
          onIncomingGiftRef.current?.({
            eventId: `vr-gift:${room.id}:${m.id}`,
            giftId: m.giftId || m.giftName || '',
            giftName: m.giftName || m.text || '',
            giftCost: m.giftCost || 0,
            senderId: m.senderId || '',
            senderName: m.sender,
            receiverId: m.recipientId || myId,
            receiverName: m.recipientName || currentUserNameRef.current,
          });
        }
      });
    });
    return () => unsub();
  }, [room?.id, isFirebaseMode]);

  // Reset UI states when room changes or closes
  useEffect(() => {
    setRoomReplyTarget(null);
    setShowEditNameModal(false);
    setPendingCostSeatIndex(null);
    setShowGiftRecipientModal(false);
    setGiftRecipientUser(null);
    setShowParticipantsModal(false);
    setHostTargetSeatUser(null);
    setKickingUserId(null);
    setShowMusicModal(false);
    stopAndCleanupMusic();
  }, [room?.id]);

  // Show welcome banner briefly upon entering a room, then auto-hide
  useEffect(() => {
    if (!room?.id) return;
    setShowWelcomeBanner(true);
    const timer = window.setTimeout(() => {
      setShowWelcomeBanner(false);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [room?.id]);

  // Dispose audio engine & local blob URLs on unmount
  useEffect(() => {
    return () => {
      musicEngineRef.current?.stop();
      activeBlobUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      activeBlobUrlsRef.current = [];
    };
  }, []);

  const seats = useMemo(() => {
    const raw = room?.seats || [];
    return Array.from({ length: 10 }, (_, idx) => {
      const match = raw.find((s) => s.seatIndex === idx) || raw[idx];
      if (match) return { ...match, seatIndex: idx };
      return {
        seatIndex: idx,
        userId: null,
        userName: null,
        avatar: null,
        isMuted: false,
        isSpeaking: false,
        isLocked: false,
      };
    });
  }, [room?.seats]);

  const messages = isFirebaseMode ? firestoreMessages : demoMessages;

  // Derived seat status (safe when room is null)
  const isSeatedNow = Boolean(
    room &&
      seats.some(
        (s) =>
          Boolean(s.userName) &&
          ((s.userId && s.userId === currentUser.id) || s.userName === currentUser.name)
      )
  );

  // Stop music automatically if the user leaves or loses their seat while music is loaded
  useEffect(() => {
    if (!room) return;
    if (!isSeatedNow && musicState.hasTrack) {
      stopAndCleanupMusic();
      setShowMusicModal(false);
      onToast(t('vrMusicToastLeftSeatStopped'));
    }
  }, [room, isSeatedNow, musicState.hasTrack]);

  useEffect(() => {
    if (!room) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.id, messages.length]);

  // Resolve any seated, participant, or message-sender user IDs missing from known users list
  useEffect(() => {
    if (!room || !isFirebaseMode) return;
    const candidateIds = new Set<string>();
    if (room.hostId) candidateIds.add(room.hostId);
    seats.forEach((s) => {
      if (s.userId) candidateIds.add(s.userId);
    });
    (room.participantIds || []).forEach((uid) => {
      if (uid) candidateIds.add(uid);
    });
    messages.forEach((m) => {
      if (m.senderId) candidateIds.add(m.senderId);
    });
    const missing = Array.from(candidateIds).filter(
      (id) =>
        id !== currentUser.id &&
        !users.some((u) => u.id === id) &&
        !resolvedProfiles[id]
    );
    if (missing.length === 0) return;

    let cancelled = false;
    void Promise.all(
      missing.map(async (uid) => {
        try {
          const res = await fetchUserProfile(uid);
          return res?.user || null;
        } catch {
          return null;
        }
      })
    ).then((resList) => {
      if (cancelled) return;
      const updates: Record<string, UserProfile> = {};
      resList.forEach((u) => {
        if (u) updates[u.id] = u;
      });
      if (Object.keys(updates).length > 0) {
        setResolvedProfiles((prev) => ({ ...prev, ...updates }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    room?.id,
    room?.participantIds,
    seats,
    messages.length,
    isFirebaseMode,
    currentUser.id,
    users,
    resolvedProfiles,
  ]);

  const giftRecipientCandidates = useMemo(() => {
    if (!room) return [];
    const map = new Map<string, UserProfile>();

    const registerUser = (uid?: string | null, fallbackName?: string | null, fallbackAvatar?: string | null) => {
      if (!uid || uid === currentUser.id || map.has(uid)) return;
      const known = users.find((u) => u.id === uid) || resolvedProfiles[uid];
      if (known) {
        map.set(uid, known);
        return;
      }
      map.set(uid, {
        ...OFFICIAL_SUPPORT_USER,
        id: uid,
        numericId: uid.slice(0, 6),
        name: fallbackName || t('vrRoomMemberFallback'),
        avatar: fallbackAvatar || room.avatar,
        countryCode: room.countryCode,
        countryFlag: room.countryFlag,
        countryNameAr: room.regionTitle,
        isOfficialSupport: false,
        bio: '',
        online: true,
        isOnline: true,
      });
    };

    seats.forEach((s) => {
      if (s.userName && s.userId && s.userId !== currentUser.id) {
        registerUser(s.userId, s.userName, s.avatar);
      }
    });
    if (room.hostId && room.hostId !== currentUser.id) {
      registerUser(room.hostId, room.hostName, room.avatar);
    }
    return Array.from(map.values());
  }, [room, seats, currentUser.id, users, resolvedProfiles]);

  const roomParticipants = useMemo(() => {
    if (!room) return [];
    const byId = new Map<
      string,
      {
        userId: string;
        name: string;
        avatar: string;
        frame: FrameId;
        vipTier: VipTierId;
        hasCustomStoreFrame?: boolean;
        subscriptionCount?: number;
        lastSubscribedAtMs?: number | null;
        isOnline?: boolean;
        online?: boolean;
        lastSeenMs?: number | null;
        lastActiveMs?: number | null;
        privacySettings?: UserProfile['privacySettings'];
        isHost: boolean;
        seatIndex: number | null;
      }
    >();

    const upsertParticipant = (
      uid: string,
      fallbackName?: string | null,
      fallbackAvatar?: string | null,
      seatIndex: number | null = null
    ) => {
      if (!uid) return;
      const profile =
        uid === currentUser.id
          ? currentUser
          : users.find((u) => u.id === uid) || resolvedProfiles[uid];
      const existing = byId.get(uid);
      byId.set(uid, {
        userId: uid,
        name: profile?.name || fallbackName || existing?.name || t('vrRoomMemberFallback'),
        avatar: profile?.avatar || fallbackAvatar || existing?.avatar || room.avatar,
        frame: profile?.frame || existing?.frame || 'none',
        vipTier: profile?.vipTier || existing?.vipTier || 'none',
        hasCustomStoreFrame: profile?.hasCustomStoreFrame ?? existing?.hasCustomStoreFrame,
        subscriptionCount: profile?.subscriptionCount ?? existing?.subscriptionCount,
        lastSubscribedAtMs: profile?.lastSubscribedAtMs ?? existing?.lastSubscribedAtMs ?? null,
        isOnline: profile?.isOnline,
        online: profile?.online,
        lastSeenMs: profile?.lastSeenMs ?? null,
        lastActiveMs: profile?.lastActiveMs ?? profile?.lastSeenMs ?? null,
        privacySettings: profile?.privacySettings,
        isHost: Boolean(room.hostId && room.hostId === uid),
        seatIndex: seatIndex !== null ? seatIndex : existing?.seatIndex ?? null,
      });
    };

    if (!room.kickedUserIds?.includes(currentUser.id)) {
      upsertParticipant(currentUser.id, currentUser.name, currentUser.avatar);
    }
    (room.participantIds || []).forEach((uid) => {
      if (room.kickedUserIds?.includes(uid)) return;
      if (uid === room.hostId) {
        upsertParticipant(uid, room.hostName, room.avatar);
      } else {
        upsertParticipant(uid);
      }
    });
    seats.forEach((s) => {
      if (s.userId && s.userName && !room.kickedUserIds?.includes(s.userId)) {
        upsertParticipant(s.userId, s.userName, s.avatar, s.seatIndex);
      }
    });

    return Array.from(byId.values()).sort((a, b) => {
      const vipDiff = compareUsersByVipPriority(a, b);
      if (vipDiff !== 0) return vipDiff;
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if ((a.seatIndex !== null) !== (b.seatIndex !== null)) {
        return a.seatIndex !== null ? -1 : 1;
      }
      return 0;
    });
  }, [room, seats, currentUser, users, resolvedProfiles]);

  if (!room) return null;

  const isHost = Boolean(room.hostId && room.hostId === currentUser.id);
  const isHostPresent =
    isHost ||
    Boolean(
      room.hostId &&
        (room.participantIds?.includes(room.hostId) ||
          seats.some((s) => s.userId === room.hostId))
    );
  const isSubscriber =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';
  const mySeatedSeat =
    seats.find(
      (s) => (s.userId && s.userId === currentUser.id) || s.userName === currentUser.name
    ) || null;
  const occupiedCount = seats.filter((s) => Boolean(s.userName)).length;
  const displayActiveCount = Math.max(
    occupiedCount,
    roomParticipants.length,
    room.activeCount || 0
  );
  const isFollowing = Boolean(room.followerIds?.includes(currentUser.id));
  const followerCount = room.followerIds?.length || 0;

  // Seat claiming fee rule:
  // - Host inside room -> FREE for everyone
  // - Host NOT inside room -> FREE for VIP / SVIP / ultimate VIP subscribers; 50P confirmation for regular users
  const requiresPaidMicConfirmation = !isHost && !isHostPresent && !isSubscriber;

  const attemptTakeEmptySeat = (seatIdx: number) => {
    if (isTempVoiceBanned) {
      onOpenTempBanNotice?.();
      return;
    }
    const seat = seats.find((s) => s.seatIndex === seatIdx);
    if (!seat) return;
    if (seat.isLocked) {
      onToast(t('vrMusicToastSeatLocked'));
      return;
    }
    if (requiresPaidMicConfirmation) {
      setPendingCostSeatIndex(seatIdx);
      return;
    }
    onRequestCameraMic(() => {
      void onToggleSeat(room.id, seatIdx);
    });
  };

  const handleSeatPress = (seatIdx: number) => {
    const seat = seats.find((s) => s.seatIndex === seatIdx);
    if (!seat) return;

    const isMine =
      Boolean(seat.userName) &&
      ((seat.userId && seat.userId === currentUser.id) || seat.userName === currentUser.name);

    if (isMine) {
      void onToggleSeat(room.id, seatIdx);
      return;
    }

    if (seat.isLocked) {
      onToast(t('vrMusicToastSeatLocked'));
      return;
    }

    if (seat.userName) {
      if (seat.userId) {
        if (isHost && seat.userId !== currentUser.id) {
          setHostTargetSeatUser({
            userId: seat.userId,
            userName: seat.userName,
            avatar: seat.avatar,
          });
        } else {
          onSelectUserById(seat.userId);
        }
      }
      return;
    }

    attemptTakeEmptySeat(seatIdx);
  };

  const handleQuickMicPress = () => {
    if (isTempVoiceBanned) {
      onOpenTempBanNotice?.();
      return;
    }
    if (mySeatedSeat) {
      onToggleMute(room.id);
      return;
    }
    const firstUnlockedEmpty = seats.find((s) => !s.userName && !s.isLocked);
    if (!firstUnlockedEmpty) {
      onToast(t('vrMusicToastAllSeatsFull'));
      return;
    }
    attemptTakeEmptySeat(firstUnlockedEmpty.seatIndex);
  };

  const handleConfirmEmptyRoomSeatCost = async () => {
    if (pendingCostSeatIndex === null || payingSeatCost) return;
    if (pointsBalance < EMPTY_ROOM_MIC_COST) {
      onToast(
        t('vrMusicToastNeedPoints', {
          cost: EMPTY_ROOM_MIC_COST,
          balance: pointsBalance,
        })
      );
      return;
    }
    const targetIdx = pendingCostSeatIndex;
    setPayingSeatCost(true);
    try {
      const allowed = onRequestCameraMic(() => {
        void (async () => {
          const ok = await onToggleSeat(room.id, targetIdx, {
            emptyOwnerlessCost: EMPTY_ROOM_MIC_COST,
          });
          if (ok !== false) {
            setPendingCostSeatIndex(null);
            onToast(t('vrMusicToastPaidMicSuccess', { cost: EMPTY_ROOM_MIC_COST }));
          }
        })();
      });
      if (!allowed) {
        setPendingCostSeatIndex(null);
      }
    } finally {
      setPayingSeatCost(false);
    }
  };

  const handleKickParticipant = async (targetUserId: string) => {
    if (!isHost || !onKickUser || kickingUserId || targetUserId === currentUser.id) return;
    setKickingUserId(targetUserId);
    try {
      const ok = await onKickUser(room.id, targetUserId);
      if (ok) {
        setHostTargetSeatUser(null);
      }
    } finally {
      setKickingUserId(null);
    }
  };

  const handleOpenEditName = () => {
    if (!isHost) return;
    setEditNameValue(room.name);
    setShowEditNameModal(true);
  };

  const handleSaveRoomName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editNameValue.trim();
    if (!trimmed || savingName) return;
    setSavingName(true);
    try {
      await onUpdateRoomName(room.id, trimmed);
      setShowEditNameModal(false);
      onToast(t('vrRoomToastNameUpdated'));
    } finally {
      setSavingName(false);
    }
  };

  const handleShareRoom = async () => {
    const shareUrl = `${window.location.origin}/?voiceRoom=${encodeURIComponent(room.id)}`;
    const shareText = t('vrRoomShareInvite', { name: room.name });
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: room.name,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      onToast(t('vrRoomToastInviteCopied'));
    } catch {
      onToast(t('vrRoomToastInviteLink', { url: shareUrl }));
    }
  };

  const handleOpenGiftPicker = () => {
    if (giftRecipientCandidates.length === 0) {
      onToast(t('vrRoomToastNoRecipients'));
      return;
    }
    setShowGiftRecipientModal(true);
  };

  const handleSelectGiftToSend = async (gift: VirtualGift) => {
    if (!giftRecipientUser) return;
    const sent = onSendGift(giftRecipientUser, gift);
    if (!sent) return;
    await onSendMessage(
      room.id,
      t('vrRoomFeedSentGift', { gift: gift.nameAr, name: giftRecipientUser.name }),
      undefined,
      {
        type: 'gift',
        giftId: gift.id,
        giftName: gift.nameAr,
        giftCost: gift.cost,
        recipientId: giftRecipientUser.id,
        recipientName: giftRecipientUser.name,
      }
    );
    setGiftRecipientUser(null);
    setShowGiftRecipientModal(false);
  };

  const handleOpenMusicPicker = () => {
    if (!mySeatedSeat) {
      onToast(t('vrMusicToastNeedSeatFirst'));
      return;
    }
    setDraftMusicCategory(musicState.category || 'dynamic');
    setDraftSourceType(musicState.sourceType || 'preset');
    setDraftTrackId(
      musicState.trackId ||
        PRESET_MUSIC_TRACKS.find((tr) => tr.category === (musicState.category || 'dynamic'))?.id ||
        PRESET_MUSIC_TRACKS[0].id
    );
    if (musicState.sourceType === 'local' && musicState.audioUrl) {
      setDraftLocalUrl(musicState.audioUrl);
      setDraftLocalTitle(musicState.trackTitle);
      const matchedLocal = localTracks.find((tr) => tr.url === musicState.audioUrl);
      if (matchedLocal) setDraftLocalTrackId(matchedLocal.id);
    }
    if (musicState.sourceType === 'url' && musicState.audioUrl) {
      setDraftCustomUrl(musicState.audioUrl);
    }
    setShowMusicModal(true);
  };

  const handlePickLocalAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!mySeatedSeat) {
      setShowMusicModal(false);
      onToast(t('vrMusicToastNeedSeatFirst'));
      return;
    }
    const isAudioMime = file.type.startsWith('audio/');
    const isAudioExt = /\.(mp3|wav|m4a|aac|ogg|opus|flac|webm|3gp|amr)$/i.test(file.name);
    if (!isAudioMime && !isAudioExt) {
      onToast(t('vrMusicToastInvalidFile'));
      return;
    }

    const objUrl = URL.createObjectURL(file);
    activeBlobUrlsRef.current.push(objUrl);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').trim() || t('vrMusicPhoneFallback');
    const newId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    setLocalTracks((prev) => [{ id: newId, title: cleanTitle, url: objUrl }, ...prev]);
    setDraftLocalTrackId(newId);
    setDraftLocalUrl(objUrl);
    setDraftLocalTitle(cleanTitle);
    setDraftSourceType('local');
    setDraftTrackId(null);
    onToast(t('vrMusicToastAddedLocal', { title: cleanTitle }));

    // Probe audio duration asynchronously without blocking UI
    try {
      const probe = new Audio(objUrl);
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          const mins = Math.floor(probe.duration / 60);
          const secs = Math.floor(probe.duration % 60);
          const label = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
          setLocalTracks((prev) =>
            prev.map((item) => (item.id === newId ? { ...item, durationLabel: label } : item))
          );
        }
      };
    } catch {
      // ignore duration probe errors
    }

    setTimeout(() => {
      localPlaylistEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const handleConfirmMusicOk = async () => {
    if (!mySeatedSeat) {
      setShowMusicModal(false);
      onToast(t('vrMusicToastNeedSeatFirst'));
      return;
    }
    if (loadingAudio) return;
    if (!musicEngineRef.current) {
      musicEngineRef.current = new VoiceRoomMusicEngine();
    }

    const onPlaybackError = () => {
      stopAndCleanupMusic();
      onToast(t('vrMusicToastLoadFailed'));
    };

    setLoadingAudio(true);
    try {
      if (draftSourceType === 'url') {
        const validUrl = validateDirectAudioUrl(draftCustomUrl);
        if (!validUrl) {
          onToast(t('vrMusicToastInvalidUrl'));
          return;
        }
        const res = await musicEngineRef.current.playUrl(validUrl, {
          volume: musicVolume / 100,
          sourceType: 'url',
          onError: onPlaybackError,
        });
        if (!res.ok) {
          onToast(t('vrMusicToastUrlFailed'));
          return;
        }
        if (res.broadcastStream) {
          await onStartMusicBroadcast?.(res.broadcastStream);
        } else {
          onStopMusicBroadcast?.();
        }
        const title = extractAudioTitleFromUrl(validUrl, t('vrMusicLinkFallback'));
        setMusicState({
          hasTrack: true,
          isPlaying: true,
          sourceType: 'url',
          category: draftMusicCategory,
          trackId: null,
          trackTitle: title,
          audioUrl: validUrl,
        });
        setShowMusicModal(false);
        onToast(
          res.broadcastSupported
            ? t('vrMusicToastNowPlaying', { title })
            : `${t('vrMusicToastNowPlaying', { title })} (تشغيل محلي فقط)`
        );
        return;
      }

      if (draftSourceType === 'local' && draftLocalUrl) {
        const res = await musicEngineRef.current.playUrl(draftLocalUrl, {
          volume: musicVolume / 100,
          sourceType: 'local',
          onError: onPlaybackError,
        });
        if (!res.ok) {
          onToast(t('vrMusicToastPlayFileFailed'));
          return;
        }
        if (res.broadcastStream) {
          await onStartMusicBroadcast?.(res.broadcastStream);
        }
        const finalLocalTitle = draftLocalTitle || t('vrMusicPhoneFallback');
        setMusicState({
          hasTrack: true,
          isPlaying: true,
          sourceType: 'local',
          category: draftMusicCategory,
          trackId: null,
          trackTitle: finalLocalTitle,
          audioUrl: draftLocalUrl,
        });
        setShowMusicModal(false);
        onToast(t('vrMusicToastNowPlaying', { title: finalLocalTitle }));
        return;
      }

      const chosenTrack =
        PRESET_MUSIC_TRACKS.find((tr) => tr.id === draftTrackId) ||
        PRESET_MUSIC_TRACKS.find((tr) => tr.category === draftMusicCategory) ||
        PRESET_MUSIC_TRACKS[0];

      const res = await musicEngineRef.current.playUrl(chosenTrack.audioUrl, {
        volume: musicVolume / 100,
        sourceType: 'preset',
        presetCategory: chosenTrack.category,
        presetTrackId: chosenTrack.id,
        onError: onPlaybackError,
      });
      if (!res.ok) {
        onToast(t('vrMusicToastTrackError'));
        return;
      }
      if (res.broadcastStream) {
        await onStartMusicBroadcast?.(res.broadcastStream);
      }
      const localizedTitle = t(chosenTrack.titleKey);
      setMusicState({
        hasTrack: true,
        isPlaying: true,
        sourceType: 'preset',
        category: chosenTrack.category,
        trackId: chosenTrack.id,
        trackTitle: localizedTitle,
        audioUrl: chosenTrack.audioUrl,
      });
      setShowMusicModal(false);
      onToast(t('vrMusicToastNowPlaying', { title: localizedTitle }));
    } finally {
      setLoadingAudio(false);
    }
  };

  const handleTogglePlayPauseMusic = async () => {
    if (!musicState.hasTrack) return;
    if (musicState.isPlaying) {
      musicEngineRef.current?.pause();
      onStopMusicBroadcast?.();
      setMusicState((prev) => ({ ...prev, isPlaying: false }));
      return;
    }
    if (!mySeatedSeat) {
      stopAndCleanupMusic();
      onToast(t('vrMusicToastNeedSeatFirst'));
      return;
    }
    if (!musicEngineRef.current) {
      musicEngineRef.current = new VoiceRoomMusicEngine();
    }
    let resumed = await musicEngineRef.current.resume();
    let activeStream = resumed ? musicEngineRef.current.getBroadcastStream() : null;
    if (!resumed && musicState.audioUrl) {
      const replayRes = await musicEngineRef.current.playUrl(musicState.audioUrl, {
        volume: musicVolume / 100,
        sourceType: musicState.sourceType || 'preset',
        presetCategory: musicState.category,
        presetTrackId: musicState.trackId || undefined,
      });
      resumed = replayRes.ok;
      activeStream = replayRes.broadcastStream;
    }
    if (resumed) {
      if (activeStream) {
        await onStartMusicBroadcast?.(activeStream);
      }
      setMusicState((prev) => ({ ...prev, isPlaying: true }));
    } else {
      onToast(t('vrMusicToastResumeError'));
    }
  };

  const handleCloseMusicClick = () => {
    stopAndCleanupMusic();
    setDraftSourceType('preset');
    setDraftTrackId(
      PRESET_MUSIC_TRACKS.find((tr) => tr.category === draftMusicCategory)?.id ||
        PRESET_MUSIC_TRACKS[0].id
    );
    setDraftLocalUrl(null);
    setDraftLocalTitle('');
    setDraftCustomUrl('');
    setShowMusicModal(false);
    onToast(t('vrMusicToastClosed'));
  };

  const handleSendRoomText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTempVoiceBanned) {
      onOpenTempBanNotice?.();
      return;
    }
    const trimmed = roomInput.trim();
    if (!trimmed) return;
    const replySnapshot = roomReplyTarget || undefined;
    setRoomInput('');
    setRoomReplyTarget(null);
    await onSendMessage(room.id, trimmed, replySnapshot);
  };

  const giftItems = VIRTUAL_GIFTS.filter((g) => g.category === 'gift');
  const categoryTracks = PRESET_MUSIC_TRACKS.filter((tr) => tr.category === draftMusicCategory);
  const activePresetTrack =
    musicState.sourceType === 'preset' && musicState.trackId
      ? PRESET_MUSIC_TRACKS.find((tr) => tr.id === musicState.trackId)
      : undefined;
  const displayedMusicTitle = activePresetTrack
    ? t(activePresetTrack.titleKey)
    : musicState.trackTitle;

  return (
    <div dir={dir} className="fixed inset-0 z-50 bg-[#0F1117] text-white flex flex-col max-w-[430px] mx-auto">
      {/* Top Bar */}
      <div className="pt-safe-3 px-4 pb-2.5 bg-[#12151E] flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="text-[15px] font-bold text-white/95 truncate">{room.name}</h3>
            {isHost && (
              <button
                type="button"
                onClick={handleOpenEditName}
                className="w-7 h-7 rounded-xl text-neutral-400 hover:text-white hover:bg-white/[0.07] flex items-center justify-center shrink-0 transition-colors"
                aria-label={t('vrEditRoomNameAria')}
                title={t('vrEditRoomNameAria')}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-neutral-400 min-w-0">
            <span className="inline-flex items-center gap-1 truncate min-w-0">
              <MapPin className="w-3 h-3 text-[#FB176C]/85 shrink-0" />
              <span className="truncate">{room.regionTitle || room.topicTag}</span>
            </span>
            <span aria-hidden="true" className="text-neutral-600">·</span>
            <button
              type="button"
              onClick={() => setShowParticipantsModal(true)}
              className="inline-flex items-center gap-1 tabular-nums text-neutral-300 hover:text-[#FB4E36] font-semibold shrink-0 transition-colors"
              title={isHost ? t('vrParticipantsTooltipHost') : t('vrParticipantsTooltipMember')}
            >
              <Users className="w-3 h-3 text-[#FB176C]/85" />
              <span>{t('vrAttendeesCount', { count: displayActiveCount })}</span>
            </button>
            {voiceAudioState === 'connected' && (
              <>
                <span aria-hidden="true" className="text-neutral-600">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400/90 font-semibold shrink-0">
                  <Radio className="w-3 h-3" />
                  <span>{t('vrLiveBadge')}</span>
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExitRoom}
          className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/15 text-neutral-200 hover:text-rose-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
          aria-label={t('vrExitRoomAria')}
        >
          <LogOut className="w-3.5 h-3.5 text-[#FB176C]" />
          <span>{t('vrExitBtn')}</span>
        </button>
      </div>

      {/* 10 Seats Grid (2 Rows x 5 Columns) — separated gently with calm spacing */}
      <div className="px-4 pt-3.5 pb-5 bg-[#12151E] space-y-3 shrink-0">
        <div className="grid grid-cols-5 gap-x-2.5 gap-y-3.5">
          {seats.map((seat) => {
            const isOccupied = Boolean(seat.userName);
            const isLocked = Boolean(seat.isLocked);
            const isMine =
              isOccupied &&
              ((seat.userId && seat.userId === currentUser.id) ||
                seat.userName === currentUser.name);
            const isSpeakingNow =
              isOccupied &&
              !seat.isMuted &&
              (isUserSpeaking(seat.userId) ||
                (!seat.userId && seat.isSpeaking) ||
                (seat.userName === currentUser.name && isUserSpeaking(currentUser.id)));

            const seatProfile = seat.userId
              ? seat.userId === currentUser.id
                ? currentUser
                : users.find((u) => u.id === seat.userId) || resolvedProfiles[seat.userId]
              : seat.userName === currentUser.name
              ? currentUser
              : users.find((u) => u.name === seat.userName);
            const hasSeatFrame =
              !isLocked &&
              Boolean(
                (seatProfile?.frame && seatProfile.frame !== 'none') ||
                  (seatProfile?.vipTier && seatProfile.vipTier !== 'none')
              );

            return (
              <div key={seat.seatIndex} className="relative flex flex-col items-center">
                {/* Host lock/unlock corner control on every seat */}
                {isHost && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleSeatLock(room.id, seat.seatIndex);
                    }}
                    className={`absolute -top-1 left-0 z-20 w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
                      isLocked
                        ? 'bg-rose-500/90 text-white border-rose-300/40'
                        : 'bg-[#202534] text-neutral-400 hover:text-white border-white/15'
                    }`}
                    title={isLocked ? t('vrUnlockSeat') : t('vrLockSeat')}
                    aria-label={isLocked ? t('vrUnlockSeat') : t('vrLockSeat')}
                  >
                    {isLocked ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : (
                      <Unlock className="w-2.5 h-2.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSeatPress(seat.seatIndex)}
                  className="flex flex-col items-center gap-1.5 w-full group"
                >
                  <div
                    className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                      isLocked
                        ? 'border border-rose-500/30 bg-rose-950/25'
                        : isSpeakingNow
                        ? 'ring-2 ring-[#FB176C]/50 shadow-[0_0_12px_rgba(251,23,108,0.34)]'
                        : hasSeatFrame
                        ? 'bg-transparent'
                        : isMine
                        ? 'border border-emerald-400/70 ring-1 ring-emerald-400/30 bg-[#1C202E]'
                        : isOccupied
                        ? 'border border-white/15 bg-[#1C202E]'
                        : 'border border-white/[0.08] bg-white/[0.03] group-hover:border-[#FB176C]/45 group-hover:bg-[#FB176C]/[0.05]'
                    }`}
                  >
                    {isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-rose-400/80" />
                    ) : seat.userName && seat.avatar ? (
                      <AvatarWithFrame
                        src={seat.avatar}
                        name={seat.userName}
                        frame={seatProfile?.frame || 'none'}
                        vipTier={seatProfile?.vipTier || 'none'}
                        hasCustomStoreFrame={seatProfile?.hasCustomStoreFrame}
                        size="sm"
                      />
                    ) : (
                      <Mic className="w-4 h-4 text-neutral-500 group-hover:text-[#FF8CA4] transition-colors" />
                    )}

                    {isOccupied && seat.isMuted && (
                      <span className="absolute -bottom-0.5 -right-0.5 z-20 w-4 h-4 rounded-full bg-[#12151E] border border-white/15 flex items-center justify-center">
                        <MicOff className="w-2.5 h-2.5 text-rose-400" />
                      </span>
                    )}
                  </div>

                  <span
                    className={`text-[10.5px] font-medium truncate max-w-full px-0.5 ${
                      isLocked
                        ? 'text-rose-300/75'
                        : isMine
                        ? 'text-emerald-300/95'
                        : isOccupied
                        ? 'text-neutral-200'
                        : 'text-neutral-500'
                    }`}
                  >
                    {isLocked ? t('vrSeatLocked') : seat.userName || `${seat.seatIndex + 1}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Seat controls & mic feedback if seated */}
        {(voiceAudioMicError || mySeatedSeat) && (
          <div className="space-y-2 pt-0.5">
            {voiceAudioMicError && (
              <div className="px-3 py-1.5 rounded-xl bg-rose-500/12 border border-rose-400/25 text-rose-200 text-[11px] font-medium text-center">
                {voiceAudioMicError}
              </div>
            )}
            {mySeatedSeat && (
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleMute(room.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
                    mySeatedSeat.isMuted
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                  }`}
                >
                  {mySeatedSeat.isMuted ? (
                    <>
                      <MicOff className="w-3 h-3" />
                      <span>{t('vrTurnMicOn')}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3" />
                      <span>{t('vrMuteMic')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleSeat(room.id, mySeatedSeat.seatIndex)}
                  className="px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-neutral-200 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3 h-3 text-neutral-400" />
                  <span>{t('vrLeaveSeat')}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mini Music Control Bar (when active or paused) */}
      {musicState.hasTrack && (
        <div className="px-4 py-2 bg-[#141722] space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleOpenMusicPicker}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
            >
              <span
                className={`w-7 h-7 rounded-full bg-[#FB176C]/20 text-[#FB4E36] flex items-center justify-center shrink-0 ${
                  musicState.isPlaying ? 'ring-1 ring-[#FB176C]/45' : 'opacity-75'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] font-semibold text-white/95 truncate">
                  {displayedMusicTitle}
                </div>
                <div className="text-[10px] text-neutral-400">
                  {musicState.isPlaying ? t('vrNowPlaying') : t('vrPaused')}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleTogglePlayPauseMusic()}
                className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-neutral-200 flex items-center justify-center transition-colors"
                aria-label={musicState.isPlaying ? t('vrPause') : t('vrPlay')}
                title={musicState.isPlaying ? t('vrPause') : t('vrPlay')}
              >
                {musicState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={handleCloseMusicClick}
                className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-neutral-300 hover:text-rose-200 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                aria-label={t('vrCloseMusicAria')}
              >
                <X className="w-3 h-3" />
                <span>{t('vrCloseShort')}</span>
              </button>
            </div>
          </div>

          {/* Live Music Volume Slider (0% - 100%) */}
          <div className="flex items-center gap-2 px-1">
            {musicVolume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#FB4E36] shrink-0" />
            )}
            <input
              type="range"
              min={0}
              max={100}
              value={musicVolume}
              onChange={(e) => handleMusicVolumeChange(Number(e.target.value))}
              aria-label="مستوى صوت الموسيقى"
              className="flex-1 h-1.5 accent-[#FB176C] cursor-pointer"
            />
            <span className="text-[10px] font-bold text-neutral-400 w-8 text-end tabular-nums">
              {musicVolume}%
            </span>
          </div>
        </div>
      )}

      {/* Room Messages Feed — Bottom-aligned, borderless, quiet & clean */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-3 flex flex-col bg-[#0F1117]">
        {/* Temporary Compact Welcome Banner (auto-hides after a few seconds) */}
        {showWelcomeBanner && (
          <div className="mb-3 px-3 py-1.5 rounded-xl bg-white/[0.03] flex items-center gap-2 shrink-0">
            <ShieldAlert className="w-3 h-3 text-[#FB4E36]/85 shrink-0" />
            <p className="text-[10.5px] text-neutral-400 leading-snug">
              {t('vrWelcomeBanner', { room: room.name })}
            </p>
          </div>
        )}

        <div className="mt-auto flex flex-col gap-2.5">
          {messages.map((msg) => {
            const clearLongPress = () => {
              if (msgLongPressRef.current) {
                clearTimeout(msgLongPressRef.current);
                msgLongPressRef.current = null;
              }
            };
            const startLongPress = () => {
              clearLongPress();
              msgLongPressRef.current = setTimeout(() => {
                setRoomReplyTarget({ sender: msg.sender, text: msg.text });
              }, 420);
            };

            const senderProfile =
              msg.senderId === currentUser.id
                ? currentUser
                : msg.senderId
                ? users.find((u) => u.id === msg.senderId) || resolvedProfiles[msg.senderId]
                : undefined;
            const seatAvatar = msg.senderId
              ? seats.find((s) => s.userId === msg.senderId)?.avatar
              : seats.find((s) => s.userName === msg.sender)?.avatar;
            const senderAvatar = senderProfile?.avatar || seatAvatar || room.avatar;

            const handleOpenSenderProfile = () => {
              if (!msg.senderId) return;
              if (isHost && msg.senderId !== currentUser.id) {
                setHostTargetSeatUser({
                  userId: msg.senderId,
                  userName: senderProfile?.name || msg.sender,
                  avatar: senderAvatar || null,
                });
              } else {
                onSelectUserById(msg.senderId);
              }
            };

            if (msg.type === 'gift') {
              return (
                <div
                  key={msg.id}
                  className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-xl bg-[#FB176C]/[0.08]"
                >
                  <GiftIllustration giftId={msg.giftId || 'rose'} className="w-5 h-5 shrink-0" />
                  <div className="min-w-0 flex-1 text-[11px] leading-snug">
                    <span className="font-semibold text-[#FF8CA4]">{msg.sender}</span>{' '}
                    <span className="text-neutral-300">
                      {t('vrSentGiftFeed', {
                        gift: translateGiftName(
                          msg.giftId || msg.giftName,
                          t,
                          msg.giftName || msg.text
                        ),
                        recipient: msg.recipientName || t('vrRoomMemberFallback'),
                      })}
                    </span>
                    {typeof msg.giftCost === 'number' && msg.giftCost > 0 && (
                      <span className="mr-1.5 text-[10px] text-amber-300/90 tabular-nums">
                        ({msg.giftCost}P)
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                onPointerDown={startLongPress}
                onPointerUp={clearLongPress}
                onPointerCancel={clearLongPress}
                onPointerMove={clearLongPress}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setRoomReplyTarget({ sender: msg.sender, text: msg.text });
                }}
                className="flex items-start gap-2.5 py-0.5"
              >
                <button
                  type="button"
                  onClick={handleOpenSenderProfile}
                  className="shrink-0 mt-0.5 rounded-full focus:outline-none"
                  aria-label={msg.sender}
                >
                  <SmallChatAvatar src={senderAvatar} name={msg.sender} />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleOpenSenderProfile}
                      className="text-[11px] font-semibold text-[#FF8CA4]/95 hover:underline leading-tight truncate max-w-[160px]"
                    >
                      {msg.sender}
                    </button>
                    {(() => {
                      const senderProfile =
                        msg.senderId === currentUser.id
                          ? currentUser
                          : msg.senderId
                          ? users.find((u) => u.id === msg.senderId) ||
                            resolvedProfiles[msg.senderId]
                          : undefined;
                      return senderProfile ? (
                        <VipBadge
                          tier={senderProfile.vipTier}
                          subscriptionCount={senderProfile.subscriptionCount}
                          compact
                        />
                      ) : null;
                    })()}
                  </div>
                  {msg.replyTo && (
                    <div className="mt-0.5 text-[10px] text-neutral-500 truncate">
                      {t('vrReplyPrefix', { sender: msg.replyTo.sender })} {msg.replyTo.text}
                    </div>
                  )}
                  <p
                    onClick={() => setRoomReplyTarget({ sender: msg.sender, text: msg.text })}
                    className="mt-0.5 text-[12px] text-neutral-200/95 leading-snug break-words cursor-pointer"
                  >
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Reply Preview Banner */}
      {roomReplyTarget && (
        <div className="px-4 py-2 bg-[#12151E] flex items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0 flex-1 pr-1">
            <div className="text-[11px] font-semibold text-[#FF8CA4] truncate">
              {t('vrReplyingTo', { sender: roomReplyTarget.sender })}
            </div>
            <div className="text-[11px] text-neutral-400 truncate mt-0.5">
              {roomReplyTarget.text}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoomReplyTarget(null)}
            className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-neutral-300 flex items-center justify-center shrink-0 transition-colors"
            aria-label={t('vrCancelReplyAria')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Input + Quiet 5-Action Bar */}
      <div className="bg-[#12151E] pb-safe shrink-0">
        {isTempVoiceBanned && (
          <button
            type="button"
            onClick={() => onOpenTempBanNotice?.()}
            className="w-full px-4 py-2 bg-amber-500/15 border-t border-amber-400/30 flex items-center justify-between gap-2 text-[11px] font-bold text-amber-200 text-start"
          >
            <span className="truncate">
              حسابك مقيد مؤقتاً من التحدث والدردشة في الغرف الصوتية
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
              التفاصيل
            </span>
          </button>
        )}
        <form onSubmit={handleSendRoomText} className="px-4 pt-3 pb-2 flex items-center gap-2.5">
          <input
            type="text"
            value={roomInput}
            readOnly={isTempVoiceBanned}
            onClick={() => {
              if (isTempVoiceBanned) {
                onOpenTempBanNotice?.();
              }
            }}
            onChange={(e) => {
              if (isTempVoiceBanned) {
                onOpenTempBanNotice?.();
                return;
              }
              setRoomInput(e.target.value);
            }}
            placeholder={
              isTempVoiceBanned
                ? 'حسابك مقيد مؤقتاً من الدردشة والتحدث'
                : t('vrInputPlaceholder')
            }
            className="flex-1 px-4 py-2.5 rounded-2xl bg-white/[0.05] text-white placeholder-neutral-500 text-xs focus:outline-none focus:ring-1 focus:ring-[#FB176C]/55 transition-all"
          />
          <button
            type="submit"
            disabled={!isTempVoiceBanned && !roomInput.trim()}
            className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-35 text-white flex items-center justify-center shrink-0 transition-all shadow-sm"
            aria-label={t('send')}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Quick-Action Bar */}
        <div className="grid grid-cols-5 gap-1 px-3 pb-2.5 pt-1">
          <button
            type="button"
            onClick={handleOpenGiftPicker}
            className="py-1.5 rounded-xl hover:bg-white/[0.05] flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium text-neutral-300 transition-colors leading-snug"
          >
            <Gift className="w-4 h-4 text-[#FB4E36]" />
            <span>{t('vrActionGifts')}</span>
          </button>

          <button
            type="button"
            onClick={handleQuickMicPress}
            className={`py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors leading-snug ${
              mySeatedSeat
                ? mySeatedSeat.isMuted
                  ? 'bg-rose-500/12 text-rose-300'
                  : 'bg-emerald-500/12 text-emerald-300'
                : 'hover:bg-white/[0.05] text-neutral-300'
            }`}
          >
            {mySeatedSeat?.isMuted ? (
              <MicOff className="w-4 h-4 text-rose-400" />
            ) : (
              <Mic
                className={`w-4 h-4 ${mySeatedSeat ? 'text-emerald-400' : 'text-neutral-300'}`}
              />
            )}
            <span>
              {mySeatedSeat
                ? mySeatedSeat.isMuted
                  ? t('vrActionMuted')
                  : t('vrActionMic')
                : t('vrActionMicrophone')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenMusicPicker}
            className={`py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors leading-snug ${
              musicState.hasTrack
                ? 'bg-[#FB176C]/15 text-[#FB4E36]'
                : !mySeatedSeat
                ? 'opacity-60 hover:bg-white/[0.04] text-neutral-400'
                : 'hover:bg-white/[0.05] text-neutral-300'
            }`}
          >
            <Music
              className={`w-4 h-4 ${musicState.hasTrack ? 'text-[#FF8CA4]' : 'text-neutral-300'}`}
            />
            <span>{t('vrActionMusic')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareRoom()}
            className="py-1.5 rounded-xl hover:bg-white/[0.05] flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium text-neutral-300 transition-colors leading-snug"
          >
            <Share2 className="w-4 h-4 text-neutral-300" />
            <span>{t('vrActionShare')}</span>
          </button>

          <button
            type="button"
            onClick={() => void onToggleFollow(room.id)}
            className={`py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors leading-snug ${
              isFollowing ? 'bg-[#FB176C]/15 text-[#FB4E36]' : 'hover:bg-white/[0.05] text-neutral-300'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${
                isFollowing ? 'text-[#FB176C] fill-[#FB176C]' : 'text-neutral-300'
              }`}
            />
            <span>
              {isFollowing ? t('vrActionFollowing', { count: followerCount }) : t('vrActionFollow')}
            </span>
          </button>
        </div>
      </div>

      {/* Note: Audio file picker input is mounted directly inside the Music Modal button label */}

      {/* 1. Edit Room Name Modal (Host only) */}
      {showEditNameModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowEditNameModal(false)}
        >
          <form
            onSubmit={handleSaveRoomName}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1F2330] border border-white/15 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#FB176C]" />
                <span>{t('vrEditNameModalTitle')}</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowEditNameModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editNameValue}
              onChange={(e) => setEditNameValue(e.target.value)}
              maxLength={70}
              required
              autoFocus
              placeholder={t('vrEditNamePlaceholder')}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-black/35 border border-white/15 text-sm text-white focus:outline-none focus:border-[#FB176C]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEditNameModal(false)}
                className="flex-1 py-2.5 rounded-2xl bg-white/10 text-xs font-bold text-neutral-200"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={!editNameValue.trim() || savingName}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-xs font-extrabold text-white transition-all"
              >
                {savingName ? t('saving') : t('vrSaveNameBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Host-Absent Non-Subscriber 50P Confirmation Modal */}
      {pendingCostSeatIndex !== null && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingCostSeatIndex(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1F2330] border border-[#FB176C]/40 p-5 shadow-2xl space-y-4 text-center"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center">
              <Coins className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h4 className="text-base font-extrabold text-white">
                {t('vrMicCostModalTitle')}
              </h4>
              <p className="text-xs text-neutral-300 mt-1.5 leading-relaxed">
                {t('vrMicCostModalDescPrefix')}{' '}
                <span className="text-amber-300 font-extrabold">{t('vrMicCostPointsHighlight')}</span>{' '}
                {t('vrMicCostModalDescSuffix')}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-amber-200 tabular-nums">
                <span>{t('vrCurrentBalanceBadge', { points: pointsBalance })}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingCostSeatIndex(null)}
                className="flex-1 py-2.5 rounded-2xl bg-white/10 text-xs font-bold text-neutral-200"
              >
                {t('cancel')}
              </button>
              {pointsBalance >= EMPTY_ROOM_MIC_COST ? (
                <button
                  type="button"
                  disabled={payingSeatCost}
                  onClick={() => void handleConfirmEmptyRoomSeatCost()}
                  className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-xs font-extrabold text-white transition-all"
                >
                  {payingSeatCost ? t('vrActivating') : t('vrConfirmPayMic')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPendingCostSeatIndex(null);
                    handleExitRoom();
                    onOpenStore();
                  }}
                  className="flex-1 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-xs font-extrabold text-neutral-950"
                >
                  {t('vrTopUpVipBtn')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2B. Host Quick Seat Action Sheet (Profile or Kick) */}
      {hostTargetSeatUser && isHost && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setHostTargetSeatUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-[#1F2330] border border-white/15 p-4 shadow-2xl space-y-3 text-center"
          >
            <div className="flex flex-col items-center gap-2">
              {(() => {
                const targetProfile =
                  users.find((u) => u.id === hostTargetSeatUser.userId) ||
                  resolvedProfiles[hostTargetSeatUser.userId];
                return (
                  <AvatarWithFrame
                    src={hostTargetSeatUser.avatar || room.avatar}
                    name={hostTargetSeatUser.userName}
                    frame={targetProfile?.frame || 'none'}
                    vipTier={targetProfile?.vipTier || 'none'}
                    hasCustomStoreFrame={targetProfile?.hasCustomStoreFrame}
                    size="md"
                  />
                );
              })()}
              <h4 className="text-sm font-extrabold text-white truncate max-w-full">
                {hostTargetSeatUser.userName}
              </h4>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const uid = hostTargetSeatUser.userId;
                  setHostTargetSeatUser(null);
                  onSelectUserById(uid);
                }}
                className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#FB176C]" />
                <span>{t('vrViewProfileBtn')}</span>
              </button>
              <button
                type="button"
                disabled={kickingUserId === hostTargetSeatUser.userId}
                onClick={() => void handleKickParticipant(hostTargetSeatUser.userId)}
                className="w-full py-2.5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-extrabold text-rose-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>
                  {kickingUserId === hostTargetSeatUser.userId
                    ? t('vrKicking')
                    : t('vrKickFromRoomBtn')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setHostTargetSeatUser(null)}
                className="w-full py-2 rounded-2xl text-xs font-bold text-neutral-400 hover:text-white"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2C. Room Participants List Modal (with Host Kick Controls for any present user) */}
      {showParticipantsModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowParticipantsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl bg-[#1F2330] border border-white/10 p-4 shadow-2xl max-h-[78vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#FB176C]" />
                <h4 className="text-sm font-extrabold text-white">
                  {t('vrAttendeesModalTitle', { count: roomParticipants.length })}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowParticipantsModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 text-neutral-300 flex items-center justify-center"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {roomParticipants.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  {t('vrNoAttendees')}
                </div>
              ) : (
                roomParticipants.map((member) => (
                  <div
                    key={member.userId}
                    className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (member.userId !== currentUser.id) {
                          setShowParticipantsModal(false);
                          onSelectUserById(member.userId);
                        }
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
                    >
                      <AvatarWithFrame
                        src={member.avatar}
                        name={member.name}
                        frame={member.frame}
                        vipTier={member.vipTier}
                        hasCustomStoreFrame={member.hasCustomStoreFrame}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-white truncate">
                            {member.name}
                          </span>
                          <VipBadge
                            tier={member.vipTier}
                            subscriptionCount={member.subscriptionCount}
                            compact
                          />
                          {member.isHost && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#FB176C]/25 text-[#FB4E36] text-[9px] font-extrabold inline-flex items-center gap-0.5 shrink-0">
                              <Crown className="w-2.5 h-2.5" />
                              <span>{t('vrRoomHostBadge')}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-400 mt-0.5">
                          {member.seatIndex !== null
                            ? t('vrOnSeatIndex', { num: member.seatIndex + 1 })
                            : t('vrRoomListener')}
                        </p>
                      </div>
                    </button>

                    {isHost && member.userId !== currentUser.id && (
                      <button
                        type="button"
                        disabled={kickingUserId === member.userId}
                        onClick={() => void handleKickParticipant(member.userId)}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 disabled:opacity-50 transition-colors"
                      >
                        <UserX className="w-3 h-3" />
                        <span>{kickingUserId === member.userId ? '...' : t('vrKickBtn')}</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Gift Recipient Picker + Gift Grid Modal */}
      {showGiftRecipientModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => {
            setGiftRecipientUser(null);
            setShowGiftRecipientModal(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl bg-[#1F2330] border border-white/10 p-4 shadow-2xl max-h-[82vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#FB176C]" />
                <h4 className="text-sm font-extrabold text-white">
                  {giftRecipientUser
                    ? t('vrChooseGiftFor', { name: giftRecipientUser.name })
                    : t('vrChooseRecipientTitle')}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 text-[11px] font-extrabold tabular-nums">
                  {pointsBalance}P
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (giftRecipientUser) {
                      setGiftRecipientUser(null);
                    } else {
                      setShowGiftRecipientModal(false);
                    }
                  }}
                  className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!giftRecipientUser ? (
              <div className="flex-1 overflow-y-auto py-3 space-y-2">
                {giftRecipientCandidates.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setGiftRecipientUser(candidate)}
                    className="w-full p-3 rounded-2xl bg-white/6 hover:bg-white/12 border border-white/10 flex items-center justify-between gap-3 text-start transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarWithFrame
                        src={candidate.avatar}
                        name={candidate.name}
                        frame={candidate.frame}
                        vipTier={candidate.vipTier}
                        hasCustomStoreFrame={candidate.hasCustomStoreFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-white truncate">
                            {candidate.name}
                          </span>
                          <VipBadge
                            tier={candidate.vipTier}
                            subscriptionCount={candidate.subscriptionCount}
                            compact
                          />
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          {candidate.id === room.hostId ? t('vrHostRole') : t('vrOnSeatRole')}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white text-[11px] font-extrabold shrink-0">
                      {t('vrSelectBtn')}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto py-3 grid grid-cols-3 gap-2.5">
                {giftItems.map((gift) => (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => void handleSelectGiftToSend(gift)}
                    className="rounded-2xl bg-white/6 hover:bg-[#FB176C]/20 border border-white/10 hover:border-[#FB176C]/60 p-2.5 flex flex-col items-center gap-1.5 transition-all"
                  >
                    <GiftIllustration giftId={gift.id} className="w-11 h-11" />
                    <span className="text-[11px] font-extrabold text-white leading-snug line-clamp-2 max-w-full">
                      {translateGiftName(gift.id, t, gift.nameAr)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-extrabold tabular-nums">
                      {gift.cost}P
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Music / Audio Picker Modal */}
      {showMusicModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowMusicModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl bg-[#1F2330] border border-white/15 p-4 shadow-2xl max-h-[84vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#FB176C]/20 text-[#FB4E36] flex items-center justify-center">
                  <Music className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-extrabold text-white">{t('vrMusicModalTitle')}</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowMusicModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/30 mt-3">
              {MUSIC_CATEGORIES.map((cat) => {
                const active = draftMusicCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setDraftMusicCategory(cat.id);
                      const firstInCat = PRESET_MUSIC_TRACKS.find((tr) => tr.category === cat.id);
                      if (firstInCat) {
                        setDraftSourceType('preset');
                        setDraftTrackId(firstInCat.id);
                      }
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-extrabold transition-colors leading-snug ${
                      active
                        ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-xs'
                        : 'text-neutral-300 hover:bg-white/5'
                    }`}
                  >
                    {t(cat.labelKey)}
                  </button>
                );
              })}
            </div>

            {/* Track List + Direct Song Link + Local File */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
              {categoryTracks.map((track) => {
                const selected = draftSourceType === 'preset' && draftTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      setDraftSourceType('preset');
                      setDraftTrackId(track.id);
                    }}
                    className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-2 text-start transition-all ${
                      selected
                        ? 'bg-[#FB176C]/20 border-[#FB176C] text-white'
                        : 'bg-white/5 border-white/10 text-neutral-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold truncate">{t(track.titleKey)}</div>
                      <div className="text-[10px] text-neutral-400 mt-0.5 truncate">
                        {t(track.subtitleKey)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold text-neutral-400 tabular-nums">
                        {track.durationLabel}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          selected ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white' : 'bg-white/10 text-neutral-400'
                        }`}
                      >
                        {selected ? <Check className="w-3.5 h-3.5" /> : <Music className="w-3 h-3" />}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Direct Song Link Option */}
              <div
                onClick={() => setDraftSourceType('url')}
                className={`p-3 rounded-2xl border transition-all space-y-2 ${
                  draftSourceType === 'url'
                    ? 'bg-[#FB176C]/15 border-[#FB176C]'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Link2 className="w-4 h-4 text-[#FB176C] shrink-0" />
                    <span>{t('vrMusicAddUrlTitle')}</span>
                  </div>
                  {draftSourceType === 'url' && (
                    <span className="w-5 h-5 rounded-full bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    type="url"
                    dir="ltr"
                    value={draftCustomUrl}
                    onFocus={() => setDraftSourceType('url')}
                    onChange={(e) => {
                      setDraftCustomUrl(e.target.value);
                      setDraftSourceType('url');
                    }}
                    placeholder="https://example.com/song.mp3"
                    className="w-full px-3 py-2 pl-8 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FB176C]"
                  />
                  {draftCustomUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDraftCustomUrl('');
                      }}
                      className="absolute left-2 w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-neutral-300 flex items-center justify-center"
                      aria-label={t('vrMusicClearUrlAria')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-neutral-400 leading-relaxed">
                  {t('vrMusicUrlHint')}
                </p>
              </div>

              {/* Local Phone Playlist Tracks */}
              {localTracks.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div ref={localPlaylistEndRef} className="text-[10px] font-extrabold text-emerald-300 px-1">
                    {t('vrMusicPhoneSelected', { count: localTracks.length })}
                  </div>
                  {localTracks.map((item) => {
                    const selected =
                      draftSourceType === 'local' &&
                      (draftLocalTrackId === item.id || draftLocalUrl === item.url);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setDraftSourceType('local');
                          setDraftLocalTrackId(item.id);
                          setDraftLocalUrl(item.url);
                          setDraftLocalTitle(item.title);
                          setDraftTrackId(null);
                        }}
                        className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-2 text-start transition-all ${
                          selected
                            ? 'bg-emerald-500/20 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-200 hover:bg-white/10'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold truncate">{item.title}</div>
                          <div className="text-[10px] text-emerald-300/90 mt-0.5">
                            {t('vrMusicLocalSubtitle')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.durationLabel && (
                            <span className="text-[10px] font-bold text-neutral-400 tabular-nums">
                              {item.durationLabel}
                            </span>
                          )}
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center ${
                              selected
                                ? 'bg-emerald-400 text-neutral-950'
                                : 'bg-white/10 text-neutral-400'
                            }`}
                          >
                            {selected ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Music className="w-3 h-3" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <label className="w-full py-2.5 px-3 rounded-2xl bg-white/8 hover:bg-white/15 border border-dashed border-white/25 text-xs font-extrabold text-neutral-100 flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.99] transition-all">
                <input
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  onChange={handlePickLocalAudioFile}
                />
                <FolderOpen className="w-4 h-4 text-amber-300" />
                <span>{t('vrMusicPickFromPhone')}</span>
              </label>
            </div>

            {/* Volume Slider inside Music Modal */}
            <div className="pt-2.5 pb-1 border-t border-white/10 flex items-center gap-2.5">
              {musicVolume === 0 ? (
                <VolumeX className="w-4 h-4 text-neutral-400 shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#FB176C] shrink-0" />
              )}
              <span className="text-[11px] font-bold text-neutral-300 shrink-0">الصوت</span>
              <input
                type="range"
                min={0}
                max={100}
                value={musicVolume}
                onChange={(e) => handleMusicVolumeChange(Number(e.target.value))}
                aria-label="مستوى صوت الموسيقى"
                className="flex-1 h-1.5 accent-[#FB176C] cursor-pointer"
              />
              <span className="text-[11px] font-extrabold text-neutral-200 w-9 text-end tabular-nums">
                {musicVolume}%
              </span>
            </div>

            {/* Footer Controls */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleCloseMusicClick}
                className="flex-1 py-2.5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
              >
                <VolumeX className="w-4 h-4" />
                <span>{t('vrMusicCloseBtn')}</span>
              </button>
              <button
                type="button"
                disabled={loadingAudio}
                onClick={() => void handleConfirmMusicOk()}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5 transition-all"
              >
                {loadingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('vrMusicStarting')}</span>
                  </>
                ) : (
                  <span>OK</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
