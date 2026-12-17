import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageReplyTo,
  NearbyGroup,
  UserProfile,
  VirtualGift,
} from '../types/app';
import { OFFICIAL_SUPPORT_USER, VIRTUAL_GIFTS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { GiftIllustration } from './GiftArt';
import { VipBadge } from './SharedModals';
import { compareUsersByVipPriority } from '../utils/vipPriority';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import {
  fetchGroupMemberIdsFromFirestore,
  fetchUserProfile,
  GroupChatMessage,
  GroupMessagePayload,
  sendGroupMessageFirestore,
  subscribeToGroupMessages,
  uploadChatImageToCloudinary,
  uploadChatVideoToStorage,
  uploadVoiceMessageAudio,
  VideoUploadCancelledError,
} from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';
import { translateGiftName } from '../i18n/profileValues';
import type { IncomingGiftCelebrationPayload } from './GiftCelebrationOverlay';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Flag,
  Gift,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Maximize2,
  Mic,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserMinus,
  Users,
  Video,
  X,
} from 'lucide-react';

interface GroupRoomModalProps {
  group: NearbyGroup | null;
  currentUser: UserProfile;
  pointsBalance: number;
  allUsers: UserProfile[];
  isFirebaseMode: boolean;
  demoMessages: GroupChatMessage[];
  onClose: () => void;
  onJoinGroup: (group: NearbyGroup) => Promise<void> | void;
  onSendDemoMessage: (groupId: string, payload: GroupMessagePayload) => void;
  onToggleGroupPrivacy: (groupId: string, nextIsPublic: boolean) => Promise<void> | void;
  onToggleModerator: (
    groupId: string,
    targetUserId: string,
    makeModerator: boolean
  ) => Promise<void> | void;
  onKickMember: (groupId: string, targetUserId: string) => Promise<void> | void;
  onBanMember?: (groupId: string, targetUserId: string) => Promise<void> | void;
  onLeaveGroup: (groupId: string) => Promise<void> | void;
  onDeleteGroup: (groupId: string) => Promise<void> | void;
  onSendGiftToMember: (
    groupId: string,
    targetUser: UserProfile,
    gift: VirtualGift
  ) => Promise<boolean> | boolean;
  onIncomingGiftCelebration?: (payload: IncomingGiftCelebrationPayload) => void;
  onReportGroup: (group: NearbyGroup, creatorProfile: UserProfile, reason: string) => void;
  onSelectUserById?: (userId: string) => void;
  onRequestCameraMic?: (onAllowed?: () => void) => boolean;
  onOpenWalletTopUp?: () => void;
  onToast?: (msg: string) => void;
}

const GROUP_REPORT_REASONS = [
  'محتوى غير لائق أو مسيء داخل المجموعة',
  'رسائل مزعجة أو احتيال أو روابط مشبوهة',
  'انتحال شخصية أو مضايقة الأعضاء',
  'اسم أو وصف المجموعة مخالف للشروط',
];

function pickSupportedAudioMimeType(): string | undefined {
  try {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
      return undefined;
    }
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/aac',
      'audio/ogg;codecs=opus',
    ];
    return candidates.find((type) => {
      try {
        return MediaRecorder.isTypeSupported(type);
      } catch {
        return false;
      }
    });
  } catch {
    return undefined;
  }
}

function blobToAudioDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function formatTimer(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GroupRoomModal: React.FC<GroupRoomModalProps> = ({
  group,
  currentUser,
  pointsBalance,
  allUsers,
  isFirebaseMode,
  demoMessages,
  onClose,
  onJoinGroup,
  onSendDemoMessage,
  onToggleGroupPrivacy,
  onToggleModerator,
  onKickMember,
  onBanMember,
  onLeaveGroup,
  onDeleteGroup,
  onSendGiftToMember,
  onIncomingGiftCelebration,
  onReportGroup,
  onSelectUserById,
  onRequestCameraMic,
  onOpenWalletTopUp,
  onToast,
}) => {
  const { t, dir, isRtl } = useI18n();
  const [firestoreMessages, setFirestoreMessages] = useState<GroupChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [joining, setJoining] = useState(false);

  // Reply state (long-press + swipe-to-reply)
  const [replyTarget, setReplyTarget] = useState<MessageReplyTo | null>(null);
  const msgLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const msgSwipeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<{ id: string; x: number } | null>(null);

  // Menus & sub-modals
  const [showTopMenu, setShowTopMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showModeratorsModal, setShowModeratorsModal] = useState(false);
  const [showGiftRecipientModal, setShowGiftRecipientModal] = useState(false);
  const [giftTargetUser, setGiftTargetUser] = useState<UserProfile | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [lightboxVideoUrl, setLightboxVideoUrl] = useState<string | null>(null);

  // Member profile cache for IDs not yet in allUsers
  const [fetchedMemberIds, setFetchedMemberIds] = useState<string[]>([]);
  const [resolvedProfiles, setResolvedProfiles] = useState<Record<string, UserProfile>>({});

  // Media / Image / Video / Voice recording
  const [uploadingImage, setUploadingImage] = useState(false);
  const [optimisticVideos, setOptimisticVideos] = useState<
    Record<
      string,
      Array<{
        id: string;
        localUrl: string;
        progress: number;
        replyTo?: MessageReplyTo;
        timestamp: string;
      }>
    >
  >({});
  const [videoUploadError, setVideoUploadError] = useState<string | null>(null);
  const [moderationConfirm, setModerationConfirm] = useState<{
    mode: 'kick' | 'ban';
    member: UserProfile;
  } | null>(null);
  const [moderationBusy, setModerationBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [voiceElapsedSec, setVoiceElapsedSec] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const topMenuRef = useRef<HTMLDivElement>(null);
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoCancelMapRef = useRef<Record<string, () => void>>({});
  const lightboxVideoUrlRef = useRef<string | null>(null);
  lightboxVideoUrlRef.current = lightboxVideoUrl;
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const playingMsgDurationRef = useRef<number>(1);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const voiceCancelledRef = useRef<boolean>(false);

  const closeActiveOverlay = () => {
    if (moderationConfirm) {
      setModerationConfirm(null);
      return;
    }
    if (lightboxVideoUrl) {
      setLightboxVideoUrl(null);
      return;
    }
    if (lightboxImageUrl) {
      setLightboxImageUrl(null);
      return;
    }
    if (giftTargetUser) {
      setGiftTargetUser(null);
      return;
    }
    if (showGiftRecipientModal) {
      setShowGiftRecipientModal(false);
      return;
    }
    if (showMembersModal) {
      setShowMembersModal(false);
      return;
    }
    if (showModeratorsModal) {
      setShowModeratorsModal(false);
      return;
    }
    if (showReportModal) {
      setShowReportModal(false);
      return;
    }
    if (showLeaveConfirm) {
      setShowLeaveConfirm(false);
      return;
    }
    if (replyTarget) {
      setReplyTarget(null);
      return;
    }
    onClose();
  };

  useRegisterBackHandler(Boolean(group), closeActiveOverlay, 55);

  const isBanned = Boolean(group && group.bannedIds?.includes(currentUser.id));
  const isMember = Boolean(
    group &&
      !isBanned &&
      (group.joined ||
        group.creatorId === currentUser.id ||
        group.memberIds?.includes(currentUser.id))
  );
  const isCreator = Boolean(group && group.creatorId === currentUser.id);
  const adminIds = group?.adminIds || [];
  const isModerator = !isCreator && adminIds.includes(currentUser.id);
  const isGroupPublic = group ? group.isPublic !== false : true;
  const messages = isFirebaseMode ? firestoreMessages : demoMessages;
  const groupOptimisticVideos: (GroupChatMessage & {
    isSending?: boolean;
    uploadProgress?: number;
  })[] = group
    ? (optimisticVideos[group.id] || []).map((v) => ({
        id: v.id,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        type: 'video',
        text: '',
        videoUrl: v.localUrl,
        replyTo: v.replyTo,
        timestamp: v.timestamp,
        isSending: true,
        uploadProgress: v.progress,
      }))
    : [];
  const displayedMessages = [...messages, ...groupOptimisticVideos];

  // Automatically close group view if current user is banned from this group
  useEffect(() => {
    if (!group || !isBanned) return;
    onToast?.('تم حظرك من هذه المجموعة ولا يمكنك الوصول إليها.');
    onClose();
  }, [group?.id, isBanned, onClose, onToast]);

  // Reset transient state when switching groups
  useEffect(() => {
    Object.values(videoCancelMapRef.current).forEach((cancelFn) => {
      try {
        cancelFn();
      } catch {
        // ignore
      }
    });
    videoCancelMapRef.current = {};
    setOptimisticVideos({});
    setVideoUploadError(null);
    setModerationConfirm(null);
    setReplyTarget(null);
    setSwipeOffset(null);
    setShowTopMenu(false);
    setShowPlusMenu(false);
    setShowMembersModal(false);
    setShowModeratorsModal(false);
    setShowGiftRecipientModal(false);
    setGiftTargetUser(null);
    setShowReportModal(false);
    setShowLeaveConfirm(false);
    setLightboxImageUrl(null);
    setLightboxVideoUrl(null);
    setVoiceError(null);
    setPlayingMsgId(null);
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
    }
  }, [group?.id]);

  // Subscribe to messages when member
  useEffect(() => {
    if (!group || !isFirebaseMode || !isMember) {
      setFirestoreMessages([]);
      return;
    }
    let isInitialSnapshot = true;
    const knownMsgIds = new Set<string>();
    const unsub = subscribeToGroupMessages(group.id, (msgs) => {
      setFirestoreMessages(msgs);
      if (isInitialSnapshot) {
        msgs.forEach((m) => knownMsgIds.add(m.id));
        isInitialSnapshot = false;
        return;
      }
      msgs.forEach((m) => {
        if (knownMsgIds.has(m.id)) return;
        knownMsgIds.add(m.id);
        if (
          m.type === 'gift' &&
          m.recipientId === currentUser.id &&
          m.senderId !== currentUser.id
        ) {
          onIncomingGiftCelebration?.({
            eventId: `grp-gift:${group.id}:${m.id}`,
            giftId: m.giftId || m.giftName || '',
            giftName: m.giftName || m.text || '',
            giftCost: m.giftCost || 0,
            senderId: m.senderId,
            senderName: m.senderName,
            receiverId: m.recipientId || currentUser.id,
            receiverName: m.recipientName || currentUser.name,
          });
        }
      });
    });
    return () => unsub();
  }, [group?.id, isFirebaseMode, isMember, currentUser.id, currentUser.name, onIncomingGiftCelebration]);

  // Load member IDs fallback for legacy Firestore groups
  useEffect(() => {
    if (!group || !isFirebaseMode) {
      setFetchedMemberIds([]);
      return;
    }
    let cancelled = false;
    void fetchGroupMemberIdsFromFirestore(group.id).then((ids) => {
      if (!cancelled && ids.length > 0) {
        setFetchedMemberIds(ids);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [group?.id, group?.memberCount, isFirebaseMode]);

  const combinedMemberIds = useMemo(() => {
    if (!group) return [];
    const set = new Set<string>();
    if (group.creatorId) set.add(group.creatorId);
    group.memberIds?.forEach((id) => set.add(id));
    fetchedMemberIds.forEach((id) => set.add(id));
    if (isMember) set.add(currentUser.id);
    return Array.from(set);
  }, [group, fetchedMemberIds, isMember, currentUser.id]);

  // Resolve profiles for any member IDs missing from allUsers
  useEffect(() => {
    if (!group || !isFirebaseMode) return;
    const missing = combinedMemberIds.filter(
      (id) =>
        id !== currentUser.id &&
        !allUsers.some((u) => u.id === id) &&
        !resolvedProfiles[id]
    );
    if (missing.length === 0) return;

    let cancelled = false;
    void Promise.all(
      missing.slice(0, 20).map(async (uid) => {
        try {
          const res = await fetchUserProfile(uid);
          return res?.user || null;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, UserProfile> = {};
      results.forEach((u) => {
        if (u) next[u.id] = u;
      });
      if (Object.keys(next).length > 0) {
        setResolvedProfiles((prev) => ({ ...prev, ...next }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [group?.id, isFirebaseMode, combinedMemberIds, allUsers, currentUser.id, resolvedProfiles]);

  const memberProfiles = useMemo(() => {
    if (!group) return [];
    const list = combinedMemberIds.map((uid): UserProfile => {
      if (uid === currentUser.id) return currentUser;
      const known = allUsers.find((u) => u.id === uid) || resolvedProfiles[uid];
      if (known) return known;
      const msgMatch = messages.find((m) => m.senderId === uid);
      return {
        ...OFFICIAL_SUPPORT_USER,
        id: uid,
        numericId: uid.slice(0, 6),
        name: msgMatch?.senderName || (uid === group.creatorId ? 'منشئ المجموعة' : 'عضو'),
        avatar: msgMatch?.senderAvatar || group.avatar,
        isOfficialSupport: false,
        bio: '',
        online: false,
        isOnline: false,
      };
    });
    return list.sort((a, b) => {
      const aIsCreator = a.id === group.creatorId;
      const bIsCreator = b.id === group.creatorId;
      if (aIsCreator !== bIsCreator) return aIsCreator ? -1 : 1;
      return compareUsersByVipPriority(a, b);
    });
  }, [group, combinedMemberIds, currentUser, allUsers, resolvedProfiles, messages]);

  const memberById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    memberProfiles.forEach((m) => map.set(m.id, m));
    return map;
  }, [memberProfiles]);

  const giftRecipientCandidates = useMemo(
    () => memberProfiles.filter((m) => m.id !== currentUser.id),
    [memberProfiles, currentUser.id]
  );

  useEffect(() => {
    if (!group) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [group?.id, displayedMessages.length]);

  // Recording timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Outside click to close popups
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showTopMenu && topMenuRef.current && !topMenuRef.current.contains(target)) {
        setShowTopMenu(false);
      }
      if (showPlusMenu && plusMenuRef.current && !plusMenuRef.current.contains(target)) {
        setShowPlusMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showTopMenu, showPlusMenu]);

  // Stop active recording, video uploads, & playback on unmount
  useEffect(() => {
    return () => {
      Object.values(videoCancelMapRef.current).forEach((cancelFn) => {
        try {
          cancelFn();
        } catch {
          // ignore cancel errors
        }
      });
      videoCancelMapRef.current = {};
      try {
        if (voiceAudioRef.current) {
          voiceAudioRef.current.pause();
        }
      } catch {
        // ignore audio pause errors
      }
      try {
        if (recordStreamRef.current) {
          recordStreamRef.current.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
        }
      } catch {
        // ignore stream cleanup errors
      }
    };
  }, []);

  if (!group) return null;

  const dispatchMessage = async (payload: GroupMessagePayload) => {
    if (!isMember) return;
    if (!isFirebaseMode) {
      onSendDemoMessage(group.id, payload);
      return;
    }
    await sendGroupMessageFirestore(group.id, currentUser, payload);
  };

  const handleJoinClick = async () => {
    if (joining || isMember) return;
    setJoining(true);
    try {
      await onJoinGroup(group);
    } finally {
      setJoining(false);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      finishVoiceRecording(false);
      return;
    }
    const clean = messageInput.trim();
    if (!clean || !isMember || sending) return;
    const replyPayload = replyTarget || undefined;
    setMessageInput('');
    setReplyTarget(null);
    setSending(true);
    try {
      await dispatchMessage({
        type: 'text',
        text: clean,
        replyTo: replyPayload,
      });
    } finally {
      setSending(false);
    }
  };

  const getMessagePreviewLabel = (msg: GroupChatMessage): string => {
    if (msg.type === 'image') return '🖼️ صورة';
    if (msg.type === 'video') return '🎬 فيديو';
    if (msg.type === 'voice') return '🎤 رسالة صوتية';
    if (msg.type === 'gift')
      return `🎁 ${
        msg.giftId || msg.giftName
          ? translateGiftName(msg.giftId || msg.giftName, t, msg.giftName)
          : t('chatGiftFallback')
      }`;
    return msg.text || t('grpTextFallback');
  };

  const buildReplyPayload = (msg: GroupChatMessage): MessageReplyTo => ({
    id: msg.id,
    senderId: msg.senderId,
    senderName: msg.senderName,
    type:
      msg.type === 'image'
        ? 'image'
        : msg.type === 'video'
        ? 'video'
        : msg.type === 'voice'
        ? 'voice'
        : msg.type === 'gift'
        ? 'gift'
        : 'text',
    text: getMessagePreviewLabel(msg).slice(0, 120),
  });

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target?.files?.[0];
    try {
      e.target.value = '';
    } catch {
      // ignore input reset error
    }
    if (!file || !isMember) return;

    const replySnapshot = replyTarget || undefined;
    setUploadingImage(true);
    setShowPlusMenu(false);
    try {
      const imageUrl = await uploadChatImageToCloudinary(
        `group_${group.id}`,
        isFirebaseMode ? currentUser.id : null,
        file,
        !isFirebaseMode
      );
      await dispatchMessage({
        type: 'image',
        text: '',
        imageUrl,
        replyTo: replySnapshot,
      });
      setReplyTarget(null);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'تعذر إرسال الصورة، يرجى المحاولة مرة أخرى.';
      onToast?.(msg);
    } finally {
      setUploadingImage(false);
    }
  };

  const cancelOptimisticVideo = (groupId: string, tempId: string, localUrl?: string) => {
    const cancelFn = videoCancelMapRef.current[tempId];
    if (cancelFn) {
      try {
        cancelFn();
      } catch {
        // ignore
      }
      delete videoCancelMapRef.current[tempId];
    }
    setOptimisticVideos((prev) => ({
      ...prev,
      [groupId]: (prev[groupId] || []).filter((item) => item.id !== tempId),
    }));
    if (localUrl && lightboxVideoUrlRef.current !== localUrl) {
      try {
        URL.revokeObjectURL(localUrl);
      } catch {
        // ignore
      }
    }
  };

  const handleVideoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target?.files?.[0];
    try {
      e.target.value = '';
    } catch {
      // ignore input reset error
    }
    if (!file || !isMember || !group) return;

    const safeType = typeof file.type === 'string' ? file.type : '';
    const safeName = typeof file.name === 'string' ? file.name : '';
    const isVideoMime = safeType.startsWith('video/');
    const hasVideoExt = /\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i.test(safeName);
    if (!isVideoMime && !hasVideoExt) {
      const msg = 'صيغة الملف غير مدعومة. يرجى اختيار ملف فيديو صالح (MP4 أو WebM أو MOV).';
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }
    if (!Number.isFinite(file.size) || file.size <= 0) {
      const msg = 'ملف الفيديو فارغ أو تالف، يرجى اختيار ملف آخر.';
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      const msg = 'حجم الفيديو يتجاوز الحد الأقصى المسموح (50 ميغابايت).';
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }

    const groupId = group.id;
    const replySnapshot = replyTarget || undefined;
    const localUrl = URL.createObjectURL(file);
    const tempId = `opt-gvideo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    setVideoUploadError(null);
    setShowPlusMenu(false);
    setReplyTarget(null);
    setOptimisticVideos((prev) => ({
      ...prev,
      [groupId]: [
        ...(prev[groupId] || []),
        {
          id: tempId,
          localUrl,
          progress: 2,
          replyTo: replySnapshot,
          timestamp: 'الآن',
        },
      ],
    }));

    void (async () => {
      try {
        const videoUrl = await uploadChatVideoToStorage(
          `group_${groupId}`,
          isFirebaseMode ? currentUser.id : null,
          file,
          {
            onProgress: (pct) => {
              setOptimisticVideos((prev) => ({
                ...prev,
                [groupId]: (prev[groupId] || []).map((item) =>
                  item.id === tempId ? { ...item, progress: Math.max(2, pct) } : item
                ),
              }));
            },
            onTaskCreated: (cancel) => {
              videoCancelMapRef.current[tempId] = cancel;
            },
          }
        );

        await dispatchMessage({
          type: 'video',
          text: '',
          videoUrl,
          replyTo: replySnapshot,
        });

        if (lightboxVideoUrlRef.current === localUrl) {
          setLightboxVideoUrl(videoUrl);
        }

        window.setTimeout(() => {
          delete videoCancelMapRef.current[tempId];
          setOptimisticVideos((prev) => ({
            ...prev,
            [groupId]: (prev[groupId] || []).filter((item) => item.id !== tempId),
          }));
          if (lightboxVideoUrlRef.current !== localUrl) {
            try {
              URL.revokeObjectURL(localUrl);
            } catch {
              // ignore
            }
          }
        }, 250);
      } catch (err) {
        delete videoCancelMapRef.current[tempId];
        setOptimisticVideos((prev) => ({
          ...prev,
          [groupId]: (prev[groupId] || []).filter((item) => item.id !== tempId),
        }));
        if (lightboxVideoUrlRef.current === localUrl) {
          setLightboxVideoUrl(null);
        }
        try {
          URL.revokeObjectURL(localUrl);
        } catch {
          // ignore
        }

        if (err instanceof VideoUploadCancelledError) {
          onToast?.('تم إلغاء رفع الفيديو');
        } else {
          const msg =
            err instanceof Error && err.message.trim()
              ? err.message
              : 'تعذر إرسال الفيديو، يرجى المحاولة مرة أخرى.';
          console.error('GroupRoomModal video upload error:', err);
          setVideoUploadError(msg);
          onToast?.(msg);
        }
      }
    })();
  };

  const startVoiceRecording = async () => {
    setVoiceError(null);
    const hasMediaApis =
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';
    if (!hasMediaApis) {
      setVoiceError('متصفحك الحالي لا يدعم تسجيل الرسائل الصوتية');
      return;
    }

    try {
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
        setPlayingMsgId(null);
        setVoiceProgress(0);
        setVoiceElapsedSec(0);
      }
    } catch {
      // ignore audio pause errors
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      recordStreamRef.current = stream;
      recordChunksRef.current = [];
      voiceCancelledRef.current = false;

      const mimeType = pickSupportedAudioMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      } catch {
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const elapsedSec = Math.max(
          1,
          Math.round((Date.now() - recordStartMsRef.current) / 1000)
        );
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const chunks = recordChunksRef.current;
        recordChunksRef.current = [];

        if (recordStreamRef.current) {
          recordStreamRef.current.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
          recordStreamRef.current = null;
        }
        mediaRecorderRef.current = null;

        if (voiceCancelledRef.current) return;
        if (chunks.length === 0) {
          setVoiceError('التسجيل الصوتي قصير جداً، حاول التحدث لبضع ثوانٍ ثم أرسل');
          return;
        }
        const audioBlob = new Blob(chunks, { type: recordedMime });
        if (audioBlob.size < 100) {
          setVoiceError('التسجيل الصوتي قصير جداً، حاول التحدث لبضع ثوانٍ ثم أرسل');
          return;
        }

        const replySnapshot = replyTarget || undefined;
        setReplyTarget(null);
        setSending(true);
        try {
          const voiceUrl = isFirebaseMode
            ? await uploadVoiceMessageAudio(`group_${group.id}`, currentUser.id, audioBlob)
            : await blobToAudioDataUrl(audioBlob);
          await dispatchMessage({
            type: 'voice',
            text: '',
            voiceUrl,
            voiceDurationSec: elapsedSec,
            replyTo: replySnapshot,
          });
        } catch {
          setVoiceError('تعذر إرسال المقطع الصوتي، حاول تسجيل مقطع أقصر');
        } finally {
          setSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      recorder.start(250);
      setRecordSeconds(0);
      setIsRecording(true);
    } catch {
      const msg = 'يرجى السماح بالوصول إلى الميكروفون لتسجيل رسالة صوتية';
      setVoiceError(msg);
      onToast?.(msg);
    }
  };

  const finishVoiceRecording = (cancel = false) => {
    voiceCancelledRef.current = cancel;
    setIsRecording(false);
    setRecordSeconds(0);
    try {
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        rec.stop();
      } else if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        recordStreamRef.current = null;
      }
    } catch {
      // ignore stop errors
    }
  };

  const handleVoicePress = () => {
    if (!isMember) return;
    if (isRecording) {
      finishVoiceRecording(false);
      return;
    }
    if (onRequestCameraMic) {
      onRequestCameraMic(() => {
        void startVoiceRecording();
      });
    } else {
      void startVoiceRecording();
    }
  };

  const handleTogglePlayVoice = (msg: GroupChatMessage) => {
    const audioEl = voiceAudioRef.current;
    if (!audioEl) return;
    if (playingMsgId === msg.id) {
      audioEl.pause();
      setPlayingMsgId(null);
      return;
    }
    if (!msg.voiceUrl) {
      setVoiceError('المقطع الصوتي غير متاح للتشغيل');
      return;
    }
    setVoiceError(null);
    try {
      audioEl.pause();
      playingMsgDurationRef.current = Math.max(1, msg.voiceDurationSec || 1);
      audioEl.src = msg.voiceUrl;
      audioEl.currentTime = 0;
      setPlayingMsgId(msg.id);
      setVoiceProgress(0);
      setVoiceElapsedSec(0);
      void audioEl.play().catch(() => {
        setPlayingMsgId(null);
        setVoiceError('تعذر تشغيل المقطع الصوتي');
      });
    } catch {
      setPlayingMsgId(null);
    }
  };

  const handleOpenGiftFlow = () => {
    setShowPlusMenu(false);
    setShowGiftRecipientModal(true);
  };

  const handleSelectGiftForRecipient = async (gift: VirtualGift) => {
    if (!giftTargetUser) return;
    const ok = await onSendGiftToMember(group.id, giftTargetUser, gift);
    if (ok) {
      await dispatchMessage({
        type: 'gift',
        text: `أرسل ${gift.nameAr} إلى ${giftTargetUser.name}`,
        giftId: gift.id,
        giftName: gift.nameAr,
        giftCost: gift.cost,
        recipientId: giftTargetUser.id,
        recipientName: giftTargetUser.name,
      });
      setGiftTargetUser(null);
      setShowGiftRecipientModal(false);
    }
  };

  const filteredGifts = VIRTUAL_GIFTS.filter((g) => g.category === 'gift');
  const creatorProfile =
    memberProfiles.find((m) => m.id === group.creatorId) || memberProfiles[0] || currentUser;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto shadow-2xl"
    >
      {/* Hidden Gallery & Video Inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleImageSelected(e)}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => void handleVideoSelected(e)}
      />

      {/* Hidden Voice Player */}
      <audio
        ref={voiceAudioRef}
        className="hidden"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur =
            el.duration && Number.isFinite(el.duration) && el.duration > 0
              ? el.duration
              : playingMsgDurationRef.current;
          if (dur > 0) {
            setVoiceProgress(Math.min(1, Math.max(0, el.currentTime / dur)));
          }
          setVoiceElapsedSec(Math.floor(el.currentTime || 0));
        }}
        onEnded={() => {
          setPlayingMsgId(null);
          setVoiceProgress(0);
          setVoiceElapsedSec(0);
        }}
        onError={() => {
          setPlayingMsgId(null);
          setVoiceProgress(0);
          setVoiceElapsedSec(0);
        }}
      />

      {/* Unified Brand Gradient Group Top Bar */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 shadow-sm shrink-0 relative z-30">
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 shrink-0 transition-colors"
              aria-label={t('back')}
            >
              <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
            </button>
            <AvatarWithFrame src={group.avatar} name={group.name} size="xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-bold text-sm truncate">{group.name}</h2>
                {isCreator && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-300/25 text-amber-100 text-[10px] font-bold shrink-0">
                    المنشئ
                  </span>
                )}
                {isModerator && (
                  <span className="px-1.5 py-0.5 rounded bg-white/25 text-white text-[10px] font-bold shrink-0">
                    مشرف
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-white/90 min-w-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowMembersModal(true)}
                  className="hover:text-white inline-flex items-center gap-1 tabular-nums shrink-0 transition-colors"
                  aria-label="أعضاء المجموعة"
                >
                  <Users className="w-3 h-3 shrink-0" />
                  <span>
                    {group.memberCount}/{group.maxMembers} عضو
                  </span>
                </button>
                <span className="text-white/55">·</span>
                <span className="inline-flex items-center gap-0.5 shrink-0">
                  {isGroupPublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                  <span>{isGroupPublic ? 'عامة' : 'خاصة'}</span>
                </span>
                {group.regionHeader && (
                  <>
                    <span className="text-white/55">·</span>
                    <span className="inline-flex items-center gap-0.5 truncate max-w-[130px]">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{group.regionHeader}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div ref={topMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowTopMenu((v) => !v)}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
              aria-label="خيارات المجموعة"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {showTopMenu && (
              <div className="absolute left-0 top-10 w-56 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-2xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-50 text-neutral-800 dark:text-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowTopMenu(false);
                    setShowMembersModal(true);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                >
                  <Users className="w-4 h-4 text-[#FB176C]" />
                  <span>أعضاء المجموعة ({combinedMemberIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowTopMenu(false);
                    setShowModeratorsModal(true);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                >
                  <Shield className="w-4 h-4 text-amber-500" />
                  <span>قائمة المشرفين</span>
                </button>

                {isCreator && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTopMenu(false);
                      void onToggleGroupPrivacy(group.id, !isGroupPublic);
                    }}
                    className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                  >
                    {isGroupPublic ? (
                      <Lock className="w-4 h-4 text-neutral-600 dark:text-neutral-300" />
                    ) : (
                      <Globe className="w-4 h-4 text-emerald-500" />
                    )}
                    <span>
                      {isGroupPublic ? 'تحويل إلى مجموعة خاصة' : 'تحويل إلى مجموعة عامة'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowTopMenu(false);
                    setShowReportModal(true);
                  }}
                  className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                >
                  <Flag className="w-4 h-4 text-orange-500" />
                  <span>إبلاغ</span>
                </button>

                {isMember && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTopMenu(false);
                      setShowLeaveConfirm(true);
                    }}
                    className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-right"
                  >
                    {isCreator ? <Trash2 className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
                    <span>{isCreator ? 'مغادرة وحذف المجموعة' : 'مغادرة المجموعة'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {group.description?.trim() && (
          <p className="px-4 pb-2 text-[11px] text-white/85 truncate leading-snug">
            {group.description}
          </p>
        )}
      </header>

      {/* Group Chat Area */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3">
        {!isMember ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="w-14 h-14 rounded-2xl bg-[#FB176C]/10 text-[#FB176C] flex items-center justify-center mb-3">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
              {group.name}
            </h3>
            <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 max-w-[260px] leading-relaxed">
              انضم إلى المجموعة للمشاركة في الدردشة الجماعية والتواصل مع الأعضاء (
              {group.memberCount}/{group.maxMembers}).
            </p>
          </div>
        ) : displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10">
            <div className="w-12 h-12 rounded-2xl bg-[#FB176C]/10 text-[#FB176C] flex items-center justify-center mb-3">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-neutral-600 dark:text-neutral-300 max-w-[250px] leading-relaxed">
              مرحباً بكم في مجموعة «{group.name}»! ابدأ المحادثة بإرسال رسالة نصية أو صورة أو مقطع صوتي.
            </p>
          </div>
        ) : (
          displayedMessages.map((msg) => {
            const isMine = msg.senderId === currentUser.id;
            const isSendingVideo = Boolean((msg as { isSending?: boolean }).isSending);
            const uploadProgress = (msg as { uploadProgress?: number }).uploadProgress;
            const isMsgCreator = msg.senderId === group.creatorId;
            const isMsgAdmin = adminIds.includes(msg.senderId);
            const totalSecs = msg.voiceDurationSec || 1;
            const isPlayingThis = playingMsgId === msg.id;
            const isMediaBubble =
              (msg.type === 'image' && Boolean(msg.imageUrl)) ||
              (msg.type === 'video' && Boolean(msg.videoUrl));

            const clearLongPress = () => {
              if (msgLongPressRef.current) {
                clearTimeout(msgLongPressRef.current);
                msgLongPressRef.current = null;
              }
            };
            const handleMsgPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
              clearLongPress();
              msgSwipeRef.current = {
                id: msg.id,
                startX: e.clientX,
                startY: e.clientY,
                triggered: false,
              };
              msgLongPressRef.current = setTimeout(() => {
                setReplyTarget(buildReplyPayload(msg));
                msgSwipeRef.current = null;
                setSwipeOffset(null);
              }, 420);
            };
            const handleMsgPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
              const swipe = msgSwipeRef.current;
              if (!swipe || swipe.id !== msg.id) return;
              const dx = e.clientX - swipe.startX;
              const dy = e.clientY - swipe.startY;
              if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
                clearLongPress();
              }
              if (Math.abs(dx) > Math.abs(dy) * 1.25 && Math.abs(dx) > 10) {
                const clampedX = Math.max(-36, Math.min(36, dx));
                setSwipeOffset({ id: msg.id, x: clampedX });
                if (Math.abs(dx) >= 34 && !swipe.triggered) {
                  swipe.triggered = true;
                  setReplyTarget(buildReplyPayload(msg));
                }
              }
            };
            const handleMsgPointerEnd = () => {
              clearLongPress();
              msgSwipeRef.current = null;
              setSwipeOffset((prev) => (prev?.id === msg.id ? null : prev));
            };
            const dragX = swipeOffset?.id === msg.id ? swipeOffset.x : 0;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMine ? 'justify-start' : 'justify-end'}`}
              >
                {!isMine && (
                  <button
                    type="button"
                    onClick={() => onSelectUserById?.(msg.senderId)}
                    className="shrink-0 rounded-full focus:outline-none"
                    aria-label={`عرض ملف ${msg.senderName}`}
                  >
                    <AvatarWithFrame
                      src={msg.senderAvatar}
                      name={msg.senderName}
                      frame={memberById.get(msg.senderId)?.frame}
                      vipTier={memberById.get(msg.senderId)?.vipTier}
                      size="xs"
                    />
                  </button>
                )}

                <div
                  onPointerDown={handleMsgPointerDown}
                  onPointerMove={handleMsgPointerMove}
                  onPointerUp={handleMsgPointerEnd}
                  onPointerCancel={handleMsgPointerEnd}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setReplyTarget(buildReplyPayload(msg));
                  }}
                  style={dragX !== 0 ? { transform: `translateX(${dragX}px)` } : undefined}
                  className="max-w-[82%] touch-pan-y select-none transition-transform duration-150"
                >
                  <div
                    className={`min-w-0 ${
                      isMediaBubble
                        ? 'bg-transparent p-0'
                        : msg.type === 'gift'
                        ? 'rounded-2xl px-3.5 py-2 shadow-xs bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white'
                        : msg.type === 'voice'
                        ? isMine
                          ? 'rounded-2xl px-2.5 py-1.5 shadow-xs bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white rounded-br-xs'
                          : 'rounded-2xl px-2.5 py-1.5 shadow-xs bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-white border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                        : isMine
                        ? 'rounded-2xl px-3.5 py-2 shadow-xs bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white rounded-br-xs'
                        : 'rounded-2xl px-3.5 py-2 shadow-xs bg-white dark:bg-[#1E1E1E] text-neutral-900 dark:text-white border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                    }`}
                  >
                    {!isMine && (
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span
                          className={`text-[10px] font-extrabold ${
                            msg.type === 'gift' ? 'text-white' : 'text-[#FB176C]'
                          }`}
                        >
                          {msg.senderName}
                        </span>
                        {memberById.get(msg.senderId) && (
                          <VipBadge
                            tier={memberById.get(msg.senderId)!.vipTier}
                            subscriptionCount={memberById.get(msg.senderId)!.subscriptionCount}
                            compact
                          />
                        )}
                        {isMsgCreator && (
                          <span className="px-1 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[9px] font-bold">
                            المنشئ
                          </span>
                        )}
                        {!isMsgCreator && isMsgAdmin && (
                          <span className="px-1 py-0.2 rounded bg-[#FB176C]/12 text-[#FB176C] text-[9px] font-bold">
                            مشرف
                          </span>
                        )}
                      </div>
                    )}

                    {/* Quoted Original Message */}
                    {msg.replyTo && (
                      <div
                        className={`mb-1.5 px-2.5 py-1.5 rounded-xl border-r-2 text-[11px] ${
                          !isMediaBubble && (isMine || msg.type === 'gift')
                            ? 'bg-black/15 border-white/80 text-white'
                            : 'bg-neutral-100 dark:bg-[#1E1E1E] border-[#FB176C] text-neutral-700 dark:text-neutral-200'
                        }`}
                      >
                        <div className="font-extrabold truncate">{msg.replyTo.senderName}</div>
                        <div className="opacity-90 truncate">{msg.replyTo.text}</div>
                      </div>
                    )}

                    {/* Image Message */}
                    {msg.type === 'image' && msg.imageUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxImageUrl(msg.imageUrl || null)}
                        className="relative block w-[72px] h-[102px] rounded-2xl overflow-hidden bg-black/10 shadow-sm group focus:outline-none"
                        aria-label="معاينة الصورة"
                      >
                        <img
                          src={optimizeCloudinaryImageUrl(msg.imageUrl)}
                          alt="صورة مرسلة"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="absolute bottom-1 left-1 w-5 h-5 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs">
                          <Maximize2 className="w-2.5 h-2.5" />
                        </span>
                      </button>
                    ) : msg.type === 'video' && msg.videoUrl ? (
                      /* Video Message */
                      <div className="relative w-[84px] h-[116px] rounded-2xl overflow-hidden bg-black shadow-sm">
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              if (voiceAudioRef.current) {
                                voiceAudioRef.current.pause();
                                setPlayingMsgId(null);
                              }
                            } catch {
                              // ignore
                            }
                            setLightboxVideoUrl(msg.videoUrl || null);
                          }}
                          className="relative block w-full h-full group focus:outline-none"
                          aria-label="معاينة الفيديو بالحجم الكامل"
                        >
                          <video
                            src={msg.videoUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover pointer-events-none block"
                          />
                          <span className="absolute inset-0 bg-black/20 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                            <span className="w-7 h-7 rounded-full bg-white/90 text-[#FB176C] flex items-center justify-center shadow-sm">
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </span>
                          </span>
                        </button>

                        {isSendingVideo && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                cancelOptimisticVideo(group.id, msg.id, msg.videoUrl);
                              }}
                              aria-label="إلغاء إرسال الفيديو"
                              className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-xs transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                            <span className="absolute bottom-2 right-1.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-bold tabular-nums backdrop-blur-xs">
                              {Math.min(99, Math.max(1, uploadProgress ?? 0))}%
                            </span>
                            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
                              <div
                                className="h-full bg-[#FB176C] transition-all duration-200"
                                style={{
                                  width: `${Math.min(100, Math.max(4, uploadProgress ?? 0))}%`,
                                }}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    ) : msg.type === 'voice' ? (
                      /* Compact Single-Row Voice Message */
                      <div className="flex items-center gap-2 w-[154px]">
                        <button
                          type="button"
                          onClick={() => handleTogglePlayVoice(msg)}
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isMine
                              ? 'bg-white/25 hover:bg-white/35 text-white'
                              : 'bg-[#FB176C]/15 hover:bg-[#FB176C]/25 text-[#FB176C]'
                          }`}
                          aria-label={isPlayingThis ? 'إيقاف مؤقت' : 'تشغيل الرسالة الصوتية'}
                        >
                          {isPlayingThis ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </button>

                        <div className="flex items-center gap-[3px] h-3.5 flex-1 min-w-0">
                          {['h-1.5', 'h-2.5', 'h-2', 'h-3.5', 'h-2.5', 'h-3', 'h-2', 'h-2.5'].map(
                            (barHeightClass, idx, arr) => {
                              const filled =
                                isPlayingThis && idx / arr.length <= Math.max(0.1, voiceProgress);
                              return (
                                <span
                                  key={idx}
                                  className={`w-[2.5px] rounded-full transition-colors ${barHeightClass} ${
                                    isMine
                                      ? filled
                                        ? 'bg-white'
                                        : 'bg-white/45'
                                      : filled
                                      ? 'bg-[#FB176C]'
                                      : 'bg-neutral-300 dark:bg-neutral-600'
                                  }`}
                                />
                              );
                            }
                          )}
                        </div>

                        <span
                          className={`text-[10px] tabular-nums font-semibold shrink-0 ${
                            isMine ? 'text-white/90' : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {formatTimer(isPlayingThis ? voiceElapsedSec : totalSecs)}
                        </span>
                      </div>
                    ) : msg.type === 'gift' ? (
                      /* Gift Card Message */
                      <div className="flex items-center gap-2.5 py-0.5">
                        {msg.giftId && (
                          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                            <GiftIllustration giftId={msg.giftId} className="w-8 h-8" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold leading-snug">
                            🎁{' '}
                            {msg.recipientName && (msg.giftId || msg.giftName)
                              ? t('grpSentGiftTo', {
                                  gift: translateGiftName(
                                    msg.giftId || msg.giftName,
                                    t,
                                    msg.giftName
                                  ),
                                  recipient: msg.recipientName,
                                })
                              : msg.text ||
                                (msg.giftId || msg.giftName
                                  ? translateGiftName(
                                      msg.giftId || msg.giftName,
                                      t,
                                      msg.giftName
                                    )
                                  : t('chatGiftFallback'))}
                          </p>
                          {typeof msg.giftCost === 'number' && msg.giftCost > 0 && (
                            <span className="inline-block mt-0.5 text-[10px] font-bold text-amber-100 tabular-nums">
                              {t('grpGiftValue', { cost: msg.giftCost })}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* Standard Text Message */
                      <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                    )}

                    <div
                      className={`text-[10px] mt-1 tabular-nums ${
                        isSendingVideo
                          ? `text-[#FB176C] font-semibold ${isMine ? 'text-left' : 'text-right'}`
                          : isMediaBubble
                          ? `text-neutral-400 dark:text-neutral-500 ${
                              isMine ? 'text-left' : 'text-right'
                            }`
                          : isMine || msg.type === 'gift'
                          ? 'text-white/80 text-left'
                          : 'text-neutral-400 text-right'
                      }`}
                    >
                      {isSendingVideo
                        ? `جاري الإرسال ${Math.min(99, Math.max(1, uploadProgress ?? 0))}%`
                        : msg.timestamp}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Inline Voice Error Notice */}
      {voiceError && (
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs font-bold text-[#FF4D4F]">
          <span>{voiceError}</span>
          <button type="button" onClick={() => setVoiceError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Media Upload Status / Error Banner */}
      {(uploadingImage || videoUploadError) && (
        <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 space-y-1.5 shrink-0">
          {uploadingImage ? (
            <div className="flex items-center gap-2 text-xs font-bold text-[#FB176C]">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>جاري رفع الصورة...</span>
            </div>
          ) : (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#FF4D4F]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="break-words">{videoUploadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setVideoUploadError(null)}
                aria-label="إغلاق"
                className="text-neutral-400 hover:text-neutral-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quoted Reply Banner above Input */}
      {isMember && replyTarget && (
        <div className="px-4 py-2 bg-neutral-50 dark:bg-[#191919] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1 border-r-3 border-[#FB176C] pr-2.5">
            <div className="text-[11px] font-extrabold text-[#FB176C] truncate">
              الرد على {replyTarget.senderName}
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-300 truncate">
              {replyTarget.text}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReplyTarget(null)}
            className="w-7 h-7 rounded-full bg-neutral-200/70 dark:bg-neutral-800 flex items-center justify-center shrink-0"
            aria-label="إلغاء الرد"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Input Bar (Members) OR Join CTA (Non-Members) */}
      <div className="bg-white dark:bg-[#1E1E1E] border-t border-neutral-100 dark:border-neutral-800 px-3 py-2.5 pb-safe shrink-0 relative z-20">
        {isMember ? (
          <form onSubmit={(e) => void handleSendSubmit(e)} className="flex items-center gap-2">
            {/* + Attachment Menu Button */}
            <div ref={plusMenuRef} className="relative shrink-0">
              {showPlusMenu && (
                <div
                  className="absolute right-0 bottom-full mb-3 w-48 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-2xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-50 text-neutral-800 dark:text-neutral-100"
                  role="menu"
                  aria-label="خيارات الإرفاق في المجموعة"
                >
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => {
                      imageInputRef.current?.click();
                      setShowPlusMenu(false);
                    }}
                    className="w-full px-3.5 py-2.5 min-h-[42px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 text-right"
                    role="menuitem"
                  >
                    <span className="w-7 h-7 rounded-xl bg-purple-500/12 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                      <ImagePlus className="w-4 h-4" />
                    </span>
                    <span>إرسال صورة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      videoInputRef.current?.click();
                      setShowPlusMenu(false);
                    }}
                    className="w-full px-3.5 py-2.5 min-h-[42px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                    role="menuitem"
                  >
                    <span className="w-7 h-7 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4" />
                    </span>
                    <span>إرسال فيديو</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenGiftFlow}
                    className="w-full px-3.5 py-2.5 min-h-[42px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-right"
                    role="menuitem"
                  >
                    <span className="w-7 h-7 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4" />
                    </span>
                    <span>الهدايا</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={isRecording || uploadingImage}
                onClick={() => setShowPlusMenu((v) => !v)}
                className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-[#FB176C]/15 text-neutral-600 dark:text-neutral-300 hover:text-[#FB176C] disabled:opacity-45 flex items-center justify-center shrink-0 transition-colors"
                aria-label="المرفقات والهدايا"
              >
                {uploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FB176C]" />
                ) : (
                  <Plus className={`w-5 h-5 transition-transform ${showPlusMenu ? 'rotate-45 text-[#FB176C]' : ''}`} />
                )}
              </button>
            </div>

            {isRecording ? (
              <>
                <div className="flex-1 px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[#FF4D4F] text-xs font-bold flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#FF4D4F] animate-ping shrink-0" />
                    <span className="truncate">جارٍ التسجيل...</span>
                  </div>
                  <span className="tabular-nums shrink-0">{formatTimer(recordSeconds)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => finishVoiceRecording(true)}
                  className="px-3 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold shrink-0"
                >
                  إلغاء
                </button>

                <button
                  type="button"
                  onClick={() => finishVoiceRecording(false)}
                  className="w-10 h-10 rounded-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white flex items-center justify-center shrink-0 transition-all"
                  aria-label="إرسال المقطع الصوتي"
                >
                  <Send className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="اكتب رسالة للمجموعة..."
                  maxLength={500}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/30"
                />

                {messageInput.trim().length > 0 ? (
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-10 h-10 rounded-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-all"
                    aria-label="إرسال رسالة"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleVoicePress}
                    className="w-10 h-10 rounded-full bg-[#FB176C]/12 hover:bg-gradient-to-r hover:from-[#FB176C] hover:via-[#FB4E36] hover:to-[#FD7B13] text-[#FB176C] hover:text-white disabled:opacity-45 flex items-center justify-center shrink-0 transition-all"
                    aria-label="تسجيل رسالة صوتية"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </>
            )}
          </form>
        ) : (
          <button
            type="button"
            disabled={joining || group.memberCount >= group.maxMembers}
            onClick={() => void handleJoinClick()}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white text-xs font-extrabold transition-all"
          >
            {group.memberCount >= group.maxMembers
              ? 'المجموعة ممتلئة'
              : joining
              ? 'جاري الانضمام...'
              : 'انضمام إلى المجموعة'}
          </button>
        )}
      </div>

      {/* Group Members Modal (with Kick & Moderator Controls) */}
      {showMembersModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowMembersModal(false)}
        >
          <div
            className="w-full max-w-[410px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[82dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">
                  أعضاء المجموعة ({memberProfiles.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMembersModal(false)}
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-neutral-100 dark:divide-neutral-800 p-2">
              {memberProfiles.map((member) => {
                const memberIsCreator = member.id === group.creatorId;
                const memberIsAdmin = !memberIsCreator && adminIds.includes(member.id);
                const canCreatorModerate =
                  isCreator && member.id !== currentUser.id && !memberIsCreator;

                return (
                  <div
                    key={member.id}
                    className="px-2.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowMembersModal(false);
                        onSelectUserById?.(member.id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                    >
                      <AvatarWithFrame
                        src={member.avatar}
                        name={member.name}
                        frame={member.frame}
                        vipTier={member.vipTier}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                            {member.name}
                          </span>
                          <VipBadge
                            tier={member.vipTier}
                            subscriptionCount={member.subscriptionCount}
                            compact
                          />
                          {memberIsCreator && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold shrink-0">
                              المنشئ
                            </span>
                          )}
                          {memberIsAdmin && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FB176C]/15 text-[#FB176C] text-[10px] font-bold shrink-0">
                              مشرف
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-neutral-400 block truncate">
                          {member.city || member.countryNameAr || 'عضو في المجموعة'}
                        </span>
                      </div>
                    </button>

                    {canCreatorModerate && (
                      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleModerator(group.id, member.id, !memberIsAdmin)
                          }
                          title={memberIsAdmin ? 'إزالة إشراف' : 'تعيين مشرف'}
                          className={`px-2 py-1.5 rounded-xl text-[10.5px] font-bold flex items-center gap-1 transition-colors ${
                            memberIsAdmin
                              ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                              : 'bg-amber-500/12 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
                          }`}
                        >
                          {memberIsAdmin ? (
                            <>
                              <ShieldOff className="w-3 h-3" />
                              <span>إزالة إشراف</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3 h-3" />
                              <span>مشرف</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setModerationConfirm({ mode: 'kick', member })}
                          className="px-2 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-[10.5px] font-bold flex items-center gap-1 transition-colors"
                          title="طرد من المجموعة"
                        >
                          <UserMinus className="w-3 h-3" />
                          <span>طرد</span>
                        </button>

                        {onBanMember && (
                          <button
                            type="button"
                            onClick={() => setModerationConfirm({ mode: 'ban', member })}
                            className="px-2 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-[10.5px] font-bold flex items-center gap-1 transition-colors"
                            title="حظر من المجموعة"
                          >
                            <Ban className="w-3 h-3" />
                            <span>حظر</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Moderators Management Modal */}
      {showModeratorsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowModeratorsModal(false)}
        >
          <div
            className="w-full max-w-[410px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[82dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">قائمة المشرفين</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModeratorsModal(false)}
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Creator + Current Admins */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-neutral-500 dark:text-neutral-400">
                  المنشئ والمشرفون الحاليون
                </h4>
                {memberProfiles
                  .filter((m) => m.id === group.creatorId || adminIds.includes(m.id))
                  .map((mod) => {
                    const modIsCreator = mod.id === group.creatorId;
                    return (
                      <div
                        key={mod.id}
                        className="p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#141414] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AvatarWithFrame
                            src={mod.avatar}
                            name={mod.name}
                            frame={mod.frame}
                            vipTier={mod.vipTier}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                                {mod.name}
                              </span>
                              <VipBadge
                                tier={mod.vipTier}
                                subscriptionCount={mod.subscriptionCount}
                                compact
                              />
                            </div>
                            <span className="text-[10px] font-bold text-[#FB176C]">
                              {modIsCreator ? 'منشئ المجموعة' : 'مشرف المجموعة'}
                            </span>
                          </div>
                        </div>

                        {isCreator && !modIsCreator && (
                          <button
                            type="button"
                            onClick={() => void onToggleModerator(group.id, mod.id, false)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-[11px] font-bold"
                          >
                            إزالة
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>

              {/* Creator section to appoint regular members */}
              {isCreator && (
                <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <h4 className="text-xs font-extrabold text-neutral-500 dark:text-neutral-400">
                    ترقية عضو إلى مشرف
                  </h4>
                  {memberProfiles.filter(
                    (m) => m.id !== group.creatorId && !adminIds.includes(m.id)
                  ).length === 0 ? (
                    <p className="text-xs text-neutral-400 text-center py-3">
                      لا يوجد أعضاء آخرون متاحون للترقية حالياً.
                    </p>
                  ) : (
                    memberProfiles
                      .filter((m) => m.id !== group.creatorId && !adminIds.includes(m.id))
                      .map((mem) => (
                        <div
                          key={mem.id}
                          className="p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#141414] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarWithFrame
                              src={mem.avatar}
                              name={mem.name}
                              frame={mem.frame}
                              vipTier={mem.vipTier}
                              hasCustomStoreFrame={mem.hasCustomStoreFrame}
                              size="xs"
                            />
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                                {mem.name}
                              </span>
                              <VipBadge
                                tier={mem.vipTier}
                                subscriptionCount={mem.subscriptionCount}
                                compact
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onToggleModerator(group.id, mem.id, true)}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-[11px] font-bold"
                          >
                            تعيين مشرف
                          </button>
                        </div>
                      ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 1 Gift Modal: Pick Recipient Member */}
      {showGiftRecipientModal && !giftTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowGiftRecipientModal(false)}
        >
          <div
            className="w-full max-w-[410px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[75dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">اختر مستلم الهدية</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftRecipientModal(false)}
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
              {giftRecipientCandidates.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs font-bold text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  لا يوجد أعضاء آخرون داخل المجموعة لإرسال هدية إليهم حالياً.
                </div>
              ) : (
                giftRecipientCandidates.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setGiftTargetUser(candidate)}
                    className="w-full px-3 py-2.5 flex items-center justify-between gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 rounded-xl text-right transition-colors"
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
                          <span className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                            {candidate.name}
                          </span>
                          <VipBadge
                            tier={candidate.vipTier}
                            subscriptionCount={candidate.subscriptionCount}
                            compact
                          />
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {candidate.id === group.creatorId
                            ? 'منشئ المجموعة'
                            : adminIds.includes(candidate.id)
                            ? 'مشرف'
                            : 'عضو'}
                        </div>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-[#FB176C]/12 text-[#FB176C] text-[11px] font-extrabold shrink-0">
                      اختيار
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 2 Gift Modal: Pick Gift */}
      {giftTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setGiftTargetUser(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[82dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 pt-3.5 pb-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold truncate">
                  {t('giftModalTitle', { name: giftTargetUser.name })}
                </h3>
                <button
                  type="button"
                  onClick={() => setGiftTargetUser(null)}
                  aria-label={t('close')}
                  className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-4 gap-2.5">
                {filteredGifts.map((gift) => (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => void handleSelectGiftForRecipient(gift)}
                    className="p-2 rounded-2xl border border-neutral-100 dark:border-neutral-800 hover:border-[#FB176C] bg-neutral-50/70 dark:bg-[#121212] flex flex-col items-center text-center transition-all active:scale-95"
                  >
                    <GiftIllustration giftId={gift.id} className="w-11 h-11" />
                    <span className="text-[11px] font-bold text-neutral-800 dark:text-neutral-100 mt-1.5 line-clamp-2 leading-snug">
                      {translateGiftName(gift.id, t, gift.nameAr)}
                    </span>
                    <span className="text-[10px] font-extrabold text-[#FB176C] mt-0.5 tabular-nums">
                      {gift.cost} P
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-[#161616]">
              <div className="text-xs font-bold text-neutral-700 dark:text-neutral-200 tabular-nums">
                {t('giftCurrentBalance')}{' '}
                <span className="text-[#FB176C] font-extrabold">{pointsBalance} P</span>
              </div>
              {onOpenWalletTopUp && (
                <button
                  type="button"
                  onClick={() => {
                    setGiftTargetUser(null);
                    setShowGiftRecipientModal(false);
                    onClose();
                    onOpenWalletTopUp();
                  }}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold"
                >
                  شحن النقاط
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report Group Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-orange-500" />
                <span>إبلاغ عن المجموعة</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              اختر سبب البلاغ ليتم مراجعته من قِبل فريق الإدارة:
            </p>
            <div className="space-y-2">
              {GROUP_REPORT_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    onReportGroup(group, creatorProfile, `مجموعة "${group.name}": ${reason}`);
                    setShowReportModal(false);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#141414] hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-neutral-200/70 dark:border-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-100 text-right transition-colors"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Kick / Ban Member Confirmation Modal (Creator Only) */}
      {moderationConfirm && (
        <div
          className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !moderationBusy && setModerationConfirm(null)}
        >
          <div
            className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
                moderationConfirm.mode === 'ban'
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-500'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-500'
              }`}
            >
              {moderationConfirm.mode === 'ban' ? (
                <Ban className="w-6 h-6" />
              ) : (
                <UserMinus className="w-6 h-6" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {moderationConfirm.mode === 'ban' ? 'حظر من المجموعة' : 'طرد من المجموعة'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                {moderationConfirm.mode === 'ban'
                  ? `هل أنت متأكد من حظر «${moderationConfirm.member.name}»؟ سيتم إخراجه ومنعه من إعادة الانضمام أو عرض المجموعة.`
                  : `هل أنت متأكد من طرد «${moderationConfirm.member.name}» من المجموعة؟ يمكنه الانضمام مجدداً لاحقاً.`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={moderationBusy}
                onClick={() => setModerationConfirm(null)}
                className="py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={moderationBusy}
                onClick={async () => {
                  if (moderationBusy) return;
                  setModerationBusy(true);
                  try {
                    if (moderationConfirm.mode === 'ban' && onBanMember) {
                      await onBanMember(group.id, moderationConfirm.member.id);
                    } else {
                      await onKickMember(group.id, moderationConfirm.member.id);
                    }
                    setModerationConfirm(null);
                  } finally {
                    setModerationBusy(false);
                  }
                }}
                className={`py-2.5 rounded-xl text-white text-xs font-extrabold disabled:opacity-50 flex items-center justify-center gap-1.5 ${
                  moderationConfirm.mode === 'ban'
                    ? 'bg-rose-500 hover:bg-rose-600'
                    : 'bg-amber-500 hover:bg-amber-600'
                }`}
              >
                {moderationBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{moderationConfirm.mode === 'ban' ? 'تأكيد الحظر' : 'تأكيد الطرد'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave / Delete Group Confirmation Modal */}
      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowLeaveConfirm(false)}
        >
          <div
            className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
              {isCreator ? <Trash2 className="w-6 h-6" /> : <LogOut className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {isCreator ? 'مغادرة وحذف المجموعة' : 'مغادرة المجموعة'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                {isCreator
                  ? `أنت منشئ مجموعة «${group.name}». سيتم حذف المجموعة وإغلاقها لجميع الأعضاء.`
                  : `هل أنت متأكد من مغادرة مجموعة «${group.name}»؟`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLeaveConfirm(false);
                  if (isCreator) {
                    void onDeleteGroup(group.id);
                  } else {
                    void onLeaveGroup(group.id);
                  }
                }}
                className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold"
              >
                {isCreator ? 'حذف المجموعة' : 'مغادرة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxImageUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImageUrl(null)}
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
            aria-label="إغلاق الصورة"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={optimizeCloudinaryImageUrl(lightboxImageUrl)}
            alt="عرض الصورة"
            className="max-w-full max-h-[85dvh] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Fullscreen Video Lightbox */}
      {lightboxVideoUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxVideoUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxVideoUrl(null)}
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
            aria-label="إغلاق الفيديو"
          >
            <X className="w-5 h-5" />
          </button>
          <video
            src={lightboxVideoUrl}
            controls
            autoPlay
            playsInline
            className="max-w-full max-h-[82dvh] rounded-2xl bg-black"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
