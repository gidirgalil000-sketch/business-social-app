import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  ChatMessage,
  ChatThread,
  MessageReplyTo,
  MessageStatus,
  UserProfile,
  VirtualGift,
} from '../types/app';
import { VIRTUAL_GIFTS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { GiftIllustration } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import { RealTimeCallModal } from './RealTimeCallModal';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import { useI18n } from '../i18n';
import {
  translateChatSystemText,
  translateGiftName,
  translateLocationLabel,
} from '../i18n/profileValues';
import {
  formatSmartLastSeen,
  isOnlineStatusHidden,
  isUserActivelyOnline,
  subscribeToChatDocumentTyping,
  uploadChatImageToCloudinary,
  uploadChatVideoToStorage,
  uploadVoiceMessageAudio,
  VideoUploadCancelledError,
} from '../services/firebaseService';
import {
  Search,
  Heart,
  RotateCcw,
  Trash2,
  Eye,
  AlertTriangle,
  Phone,
  Video,
  Gift,
  MoreVertical,
  ArrowRight,
  Mic,
  Send,
  Play,
  Pause,
  X,
  Music,
  Sparkles,
  Flag,
  Ban,
  Check,
  CheckCheck,
  Loader2,
  Reply,
  Copy,
  MoreHorizontal,
  Eraser,
  Camera,
  ImagePlus,
  AlertCircle,
  UserPlus,
  UserCheck,
  Plus,
  Film,
  Crown,
  Zap,
  UserRound,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { sortChatThreadsByPriority } from '../utils/vipPriority';

const QUICK_REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🙏'];

const MessageStatusTicks: React.FC<{ status?: MessageStatus; onDark?: boolean }> = ({
  status = 'sent',
  onDark = false,
}) => {
  const { t } = useI18n();
  if (status === 'read') {
    return (
      <CheckCheck
        className={`w-3.5 h-3.5 shrink-0 ${onDark ? 'text-sky-200' : 'text-sky-500'}`}
        aria-label={t('chatStatusRead')}
      />
    );
  }
  if (status === 'delivered') {
    return (
      <CheckCheck
        className={`w-3.5 h-3.5 shrink-0 ${onDark ? 'text-white/75' : 'text-neutral-400'}`}
        aria-label={t('chatStatusDelivered')}
      />
    );
  }
  return (
    <Check
      className={`w-3.5 h-3.5 shrink-0 ${onDark ? 'text-white/75' : 'text-neutral-400'}`}
      aria-label={t('chatStatusSent')}
    />
  );
};

function pickSupportedAudioMimeType(): string | undefined {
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
}

function blobToAudioDataUrl(blob: Blob, readErrorMsg = 'Failed to read audio file'): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(readErrorMsg));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

interface ChatScreenProps {
  currentUser: UserProfile;
  threads: ChatThread[];
  forYouDeck: UserProfile[];
  matches: UserProfile[];
  activeThreadId: string | null;
  pointsBalance: number;
  blockedIds: string[];
  giftModalOpenForUser: UserProfile | null;
  onSetActiveThreadId: (id: string | null) => void;
  onSendMessage: (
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
  ) => void | Promise<void>;
  onToggleReaction?: (threadId: string, messageId: string, emoji: string) => void;
  onDeleteMessage?: (threadId: string, messageId: string) => void;
  onClearChatHistory?: (threadId: string) => void;
  onDeleteChat?: (threadId: string) => void;
  onToast?: (msg: string) => void;
  onSendGift: (targetUser: UserProfile, gift: VirtualGift) => boolean;
  onCloseGiftModalExternal: () => void;
  onOpenWalletTopUp: () => void;
  onSelectUser: (user: UserProfile) => void;
  onLikeFromDeck: (user: UserProfile) => void;
  onRejectFromDeck: (user: UserProfile) => void;
  onUndoDeck: () => void;
  canUndoDeck: boolean;
  onBlockUser: (userId: string) => void;
  onUnblockUser?: (userId: string) => void;
  onReportUser: (user: UserProfile, reason: string) => void;
  onRequestCameraMic: (onAllowed?: () => void) => boolean;
  onStartCall?: (user: UserProfile, mode: 'voice' | 'video') => void;
  isActiveRealChat?: boolean;
  onTypingChange?: (threadId: string, isTyping: boolean) => void;
  friendIds?: string[];
  onToggleFriend?: (user: UserProfile) => void;
  activeSubTab?: 'messages' | 'foryou';
  onSubTabChange?: (tab: 'messages' | 'foryou') => void;
  isSupportLocked?: boolean;
  isTempBanned?: boolean;
  onOpenTempBanNotice?: () => void;
  onDismissAllUnread?: () => Promise<void> | void;
  hasMoreOlderMessages?: boolean;
  loadingOlderMessages?: boolean;
  onLoadOlderMessages?: () => void;
}

export const ChatScreen: React.FC<ChatScreenProps> = ({
  currentUser,
  threads,
  forYouDeck,
  matches,
  activeThreadId,
  pointsBalance,
  blockedIds,
  giftModalOpenForUser,
  onSetActiveThreadId,
  onSendMessage,
  onToggleReaction,
  onDeleteMessage,
  onClearChatHistory,
  onDeleteChat,
  onToast,
  onSendGift,
  onCloseGiftModalExternal,
  onOpenWalletTopUp,
  onSelectUser,
  onLikeFromDeck,
  onRejectFromDeck,
  onUndoDeck,
  canUndoDeck,
  onBlockUser,
  onUnblockUser,
  onReportUser,
  onRequestCameraMic,
  onStartCall,
  isActiveRealChat = false,
  onTypingChange,
  friendIds = [],
  onToggleFriend,
  activeSubTab,
  onSubTabChange,
  isSupportLocked = false,
  isTempBanned = false,
  onOpenTempBanNotice,
  onDismissAllUnread,
  hasMoreOlderMessages = false,
  loadingOlderMessages = false,
  onLoadOlderMessages,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<'messages' | 'foryou'>('messages');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: 'messages' | 'foryou') => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMatchesModal, setShowMatchesModal] = useState(false);

  // Inside chat states
  const [msgInput, setMsgInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [optimisticVoiceMsgs, setOptimisticVoiceMsgs] = useState<
    Record<string, (ChatMessage & { isSending?: boolean })[]>
  >({});
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const playingMsgIdRef = useRef<string | null>(null);
  playingMsgIdRef.current = playingMsgId;
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [voiceElapsedSec, setVoiceElapsedSec] = useState(0);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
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
  const [lightboxMedia, setLightboxMedia] = useState<{
    type: 'image' | 'video';
    url: string;
  } | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const lightboxMediaRef = useRef<{ type: 'image' | 'video'; url: string } | null>(null);
  lightboxMediaRef.current = lightboxMedia;
  const chatGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const chatCameraInputRef = useRef<HTMLInputElement | null>(null);
  const chatVideoInputRef = useRef<HTMLInputElement | null>(null);
  const videoCancelMapRef = useRef<Record<string, () => void>>({});
  const plusMenuRef = useRef<HTMLDivElement | null>(null);

  // Message quick actions, quoted reply & clear/delete confirmation states
  const [actionMenuMsgId, setActionMenuMsgId] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<MessageReplyTo | null>(null);
  const replyTargetRef = useRef<MessageReplyTo | null>(null);
  replyTargetRef.current = replyTarget;
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    mode: 'clear' | 'delete';
    threadId: string;
    partnerName: string;
  } | null>(null);

  const msgNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressMediaTapRef = useRef<boolean>(false);
  const suppressMenuCloseClickRef = useRef<boolean>(false);
  const threadLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressThreadClickRef = useRef<boolean>(false);

  // Fallback local call modal if external signaling handler isn't supplied
  const [callState, setCallState] = useState<{
    mode: 'voice' | 'video';
    user: UserProfile;
  } | null>(null);

  // Send Gift Modal state
  const [localGiftTarget, setLocalGiftTarget] = useState<UserProfile | null>(null);

  const { t, dir, isRtl, language } = useI18n();
  const [chatDragOffsetPx, setChatDragOffsetPx] = useState(0);
  const [isDraggingChatTab, setIsDraggingChatTab] = useState(false);
  const chatSwipeRef = useRef<{
    startX: number;
    startY: number;
    locked: 'horizontal' | 'vertical' | null;
    handledInner: boolean;
  } | null>(null);
  const [docIsPartnerTyping, setDocIsPartnerTyping] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const unreadPullRef = useRef<{
    startX: number;
    startY: number;
    locked: 'pull' | 'ignore' | null;
  } | null>(null);
  const [unreadPullDistancePx, setUnreadPullDistancePx] = useState(0);
  const [dismissUnreadModalOpen, setDismissUnreadModalOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatFeedContainerRef = useRef<HTMLDivElement | null>(null);
  const chatTopSentinelRef = useRef<HTMLDivElement | null>(null);
  const chatScrollReadyThreadRef = useRef<string | null>(null);
  const pendingPrependRestoreRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(
    null
  );
  const lastScrollSnapshotRef = useRef<{ scrollHeight: number; scrollTop: number }>({
    scrollHeight: 0,
    scrollTop: 0,
  });
  const prevChatScrollStateRef = useRef<{
    threadId: string | null;
    firstId: string | null;
    lastId: string | null;
    len: number;
    pendingCount: number;
    typing: boolean;
  }>({
    threadId: null,
    firstId: null,
    lastId: null,
    len: 0,
    pendingCount: 0,
    typing: false,
  });
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<{ threadId: string; active: boolean }>({
    threadId: '',
    active: false,
  });

  // Real voice recording & playback refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const voiceCancelledRef = useRef<boolean>(false);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activeThreadRef = useRef(activeThread);
  activeThreadRef.current = activeThread;
  const isActiveRealChatRef = useRef(isActiveRealChat);
  isActiveRealChatRef.current = isActiveRealChat;

  const effectiveGiftTarget = giftModalOpenForUser || localGiftTarget;
  const partnerIsTyping = Boolean(activeThread?.isPartnerTyping || docIsPartnerTyping);
  const isActivePartnerBlocked = Boolean(
    activeThread && !activeThread.user.isOfficialSupport && blockedIds.includes(activeThread.userId)
  );
  const isTempBannedForActiveThread = Boolean(
    isTempBanned && activeThread && !activeThread.user.isOfficialSupport
  );
  const isComposerLocked = Boolean(
    (activeThread?.user.isOfficialSupport && isSupportLocked) ||
      isActivePartnerBlocked ||
      isTempBannedForActiveThread
  );
  const lockNoticeText = isActivePartnerBlocked
    ? t('chatBlockedNotice')
    : isTempBannedForActiveThread
    ? 'حسابك مقيد مؤقتاً من إرسال الرسائل في الدردشة الخاصة'
    : t('supportSpamLockNotice');
  const isComposerLockedRef = useRef(isComposerLocked);
  isComposerLockedRef.current = isComposerLocked;
  const isTempBannedForActiveThreadRef = useRef(isTempBannedForActiveThread);
  isTempBannedForActiveThreadRef.current = isTempBannedForActiveThread;
  const lockNoticeTextRef = useRef(lockNoticeText);
  lockNoticeTextRef.current = lockNoticeText;

  useEffect(() => {
    if (!isComposerLocked) return;
    setShowPlusMenu(false);
    setReplyTarget(null);
    if (isRecording) {
      voiceCancelledRef.current = true;
      setIsRecording(false);
      setRecordSeconds(0);
    }
  }, [isComposerLocked, isRecording]);

  // Android Back Button handlers in strict priority order
  useRegisterBackHandler(
    lightboxMedia !== null,
    () => {
      setLightboxMedia(null);
      setLightboxZoom(1);
    },
    73
  );
  useRegisterBackHandler(confirmDialog !== null, () => setConfirmDialog(null), 72);
  useRegisterBackHandler(callState !== null, () => setCallState(null), 71);
  useRegisterBackHandler(
    Boolean(effectiveGiftTarget),
    () => {
      setLocalGiftTarget(null);
      onCloseGiftModalExternal();
    },
    70
  );
  useRegisterBackHandler(dismissUnreadModalOpen, () => setDismissUnreadModalOpen(false), 71);
  useRegisterBackHandler(showMatchesModal, () => setShowMatchesModal(false), 69);
  useRegisterBackHandler(
    showChatMenu || showPlusMenu || actionMenuMsgId !== null,
    () => {
      setShowChatMenu(false);
      setShowPlusMenu(false);
      setActionMenuMsgId(null);
    },
    68
  );
  useRegisterBackHandler(
    activeThread !== null,
    () => onSetActiveThreadId(null),
    60
  );

  // Close bottom-left (+) menu automatically when tapping/clicking anywhere outside it
  useEffect(() => {
    if (!showPlusMenu) return;
    const handleOutsidePointerDown = (ev: PointerEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(ev.target as Node)) {
        setShowPlusMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [showPlusMenu]);

  // Listen directly to `isTyping` on the active real-time Firestore chat document
  useEffect(() => {
    if (!isActiveRealChat || !activeThread) {
      setDocIsPartnerTyping(false);
      return;
    }
    const unsub = subscribeToChatDocumentTyping(
      activeThread.id,
      activeThread.userId,
      setDocIsPartnerTyping
    );
    return () => unsub();
  }, [isActiveRealChat, activeThread?.id, activeThread?.userId]);

  // Clear typing indicator, audio playback & recorder when switching or closing active chat
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      if (lastTypingSentRef.current.active && lastTypingSentRef.current.threadId) {
        onTypingChange?.(lastTypingSentRef.current.threadId, false);
        lastTypingSentRef.current = { threadId: '', active: false };
      }
      voiceCancelledRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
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
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
      }
      Object.values(videoCancelMapRef.current).forEach((cancelFn) => {
        try {
          cancelFn();
        } catch {
          // ignore
        }
      });
      videoCancelMapRef.current = {};
      setIsRecording(false);
      setRecordSeconds(0);
      setPlayingMsgId(null);
      setVoiceProgress(0);
      setVoiceElapsedSec(0);
      setVoiceError(null);
      setActionMenuMsgId(null);
      setReplyTarget(null);
      setShowChatMenu(false);
      setShowPlusMenu(false);
      setImageUploadError(null);
      setVideoUploadError(null);
      setOptimisticVideos({});
      setLightboxMedia(null);
      setLightboxZoom(1);
    };
  }, [activeThreadId, onTypingChange]);

  const pendingVoiceCount = activeThread ? (optimisticVoiceMsgs[activeThread.id]?.length || 0) : 0;
  const pendingVideoCount = activeThread ? (optimisticVideos[activeThread.id]?.length || 0) : 0;

  useLayoutEffect(() => {
    const container = chatFeedContainerRef.current;
    if (!activeThread || !container) {
      chatScrollReadyThreadRef.current = null;
      pendingPrependRestoreRef.current = null;
      prevChatScrollStateRef.current = {
        threadId: null,
        firstId: null,
        lastId: null,
        len: 0,
        pendingCount: 0,
        typing: false,
      };
      return;
    }

    const msgs = activeThread.messages;
    const len = msgs.length;
    const firstId = len > 0 ? msgs[0].id : null;
    const lastId = len > 0 ? msgs[len - 1].id : null;
    const pendingCount = pendingVoiceCount + pendingVideoCount;
    const prev = prevChatScrollStateRef.current;

    const isThreadSwitch = prev.threadId !== activeThread.id;
    const isInitialFill = !isThreadSwitch && prev.len === 0 && len > 0;
    const isOlderPrepended =
      !isThreadSwitch &&
      prev.len > 0 &&
      len > prev.len &&
      firstId !== prev.firstId &&
      lastId === prev.lastId;

    if (isThreadSwitch || isInitialFill) {
      chatScrollReadyThreadRef.current = null;
      pendingPrependRestoreRef.current = null;
      container.scrollTop = container.scrollHeight;
      lastScrollSnapshotRef.current = {
        scrollHeight: container.scrollHeight,
        scrollTop: container.scrollTop,
      };
      if (len > 0) {
        const currentId = activeThread.id;
        window.requestAnimationFrame(() => {
          chatScrollReadyThreadRef.current = currentId;
        });
      }
    } else if (isOlderPrepended) {
      const base = pendingPrependRestoreRef.current || lastScrollSnapshotRef.current;
      const addedHeight = container.scrollHeight - base.scrollHeight;
      if (addedHeight > 0) {
        container.scrollTop = base.scrollTop + addedHeight;
      }
      pendingPrependRestoreRef.current = null;
    } else {
      const isNewTail =
        lastId !== prev.lastId ||
        pendingCount > prev.pendingCount ||
        (partnerIsTyping && !prev.typing);
      if (isNewTail) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }

    lastScrollSnapshotRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
    };
    prevChatScrollStateRef.current = {
      threadId: activeThread.id,
      firstId,
      lastId,
      len,
      pendingCount,
      typing: partnerIsTyping,
    };
  }, [
    activeThread,
    activeThread?.messages,
    activeThread?.messages.length,
    pendingVoiceCount,
    pendingVideoCount,
    activeThreadId,
    partnerIsTyping,
  ]);

  useEffect(() => {
    if (!activeThreadId || !hasMoreOlderMessages || loadingOlderMessages || !onLoadOlderMessages) {
      return;
    }
    const sentinel = chatTopSentinelRef.current;
    const rootEl = chatFeedContainerRef.current;
    if (!sentinel || !rootEl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          chatScrollReadyThreadRef.current === activeThreadId &&
          rootEl.scrollHeight > rootEl.clientHeight + 20 &&
          entries.some((e) => e.isIntersecting)
        ) {
          pendingPrependRestoreRef.current = {
            scrollHeight: rootEl.scrollHeight,
            scrollTop: rootEl.scrollTop,
          };
          onLoadOlderMessages();
        }
      },
      { root: rootEl, rootMargin: '80px 0px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeThreadId, hasMoreOlderMessages, loadingOlderMessages, onLoadOlderMessages]);

  useEffect(() => {
    if (!isRecording) return;
    const t = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const visibleThreads = sortChatThreadsByPriority(
    threads.filter((tItem) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        tItem.user.name.toLowerCase().includes(q) ||
        tItem.lastMessagePreview.toLowerCase().includes(q) ||
        translateChatSystemText(tItem.lastMessagePreview, t).toLowerCase().includes(q)
      );
    })
  );

  const currentCard = forYouDeck[0] || null;

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleInputChange = (val: string) => {
    setMsgInput(val);
    if (!activeThread || !onTypingChange) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    const hasText = val.trim().length > 0;
    if (hasText) {
      if (
        !lastTypingSentRef.current.active ||
        lastTypingSentRef.current.threadId !== activeThread.id
      ) {
        lastTypingSentRef.current = { threadId: activeThread.id, active: true };
        onTypingChange(activeThread.id, true);
      }
      typingTimeoutRef.current = setTimeout(() => {
        if (lastTypingSentRef.current.active) {
          lastTypingSentRef.current = { threadId: activeThread.id, active: false };
          onTypingChange(activeThread.id, false);
        }
      }, 2500);
    } else if (lastTypingSentRef.current.active) {
      lastTypingSentRef.current = { threadId: activeThread.id, active: false };
      onTypingChange(activeThread.id, false);
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    if (isComposerLockedRef.current) {
      if (isTempBannedForActiveThreadRef.current) {
        onOpenTempBanNotice?.();
      } else {
        onToast?.(lockNoticeTextRef.current);
      }
      return;
    }
    if (!msgInput.trim()) return;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (lastTypingSentRef.current.active) {
      lastTypingSentRef.current = { threadId: activeThread.id, active: false };
      onTypingChange?.(activeThread.id, false);
    }
    onSendMessage(activeThread.id, {
      type: 'text',
      text: msgInput.trim(),
      replyTo: replyTarget || undefined,
    });
    setMsgInput('');
    setReplyTarget(null);
  };

  const getMessageSnippet = (m: ChatMessage): string => {
    if (m.type === 'voice') return t('chatVoicePreview');
    if (m.type === 'image') return t('chatImagePreview');
    if (m.type === 'video') return t('chatVideoPreview');
    if (m.type === 'gift')
      return `🎁 ${
        m.giftId || m.giftName
          ? translateGiftName(m.giftId || m.giftName, t, m.giftName)
          : t('chatGiftFallback')
      }`;
    if (m.type === 'ai-song')
      return `🎵 ${
        m.giftId || m.songTitle
          ? translateGiftName(m.giftId || m.songTitle, t, m.songTitle)
          : t('chatAiSongFallback')
      }`;
    return m.text || '';
  };

  const buildReplyPayload = (m: ChatMessage, partnerName: string): MessageReplyTo => ({
    id: m.id,
    senderId: m.senderId,
    senderName: m.senderId === currentUser.id ? currentUser.name : partnerName,
    type: m.type,
    text: getMessageSnippet(m).slice(0, 180),
  });

  const handleCopyMessageText = (m: ChatMessage) => {
    const content = getMessageSnippet(m);
    if (!content) return;
    navigator.clipboard?.writeText(content).catch(() => {});
    onToast?.(t('chatCopiedToast'));
  };

  const scrollToOriginalMessage = (targetId: string) => {
    const node = msgNodeRefs.current[targetId];
    if (!node) {
      onToast?.(t('chatOriginalMsgMissing'));
      return;
    }
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(targetId);
    setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === targetId ? null : prev));
    }, 1600);
  };

  const startRealVoiceRecording = async () => {
    const thread = activeThreadRef.current;
    if (!thread) return;
    setVoiceError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError(t('chatVoiceUnsupported'));
      return;
    }

    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      setPlayingMsgId(null);
      setVoiceProgress(0);
      setVoiceElapsedSec(0);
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
        const targetThread = activeThreadRef.current;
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

        if (voiceCancelledRef.current || !targetThread || chunks.length === 0) {
          return;
        }

        const audioBlob = new Blob(chunks, { type: recordedMime });
        if (audioBlob.size < 100) return;

        // Optimistic instant voice render (< 0.1s) with immediate local audio URL
        const localUrl = URL.createObjectURL(audioBlob);
        const tempId = `opt-voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const replySnapshot = replyTargetRef.current || undefined;

        setOptimisticVoiceMsgs((prev) => ({
          ...prev,
          [targetThread.id]: [
            ...(prev[targetThread.id] || []),
            {
              id: tempId,
              senderId: currentUser.id,
              type: 'voice',
              voiceDurationSec: elapsedSec,
              voiceUrl: localUrl,
              replyTo: replySnapshot,
              status: 'sent',
              timestamp: t('chatJustNow'),
              isSending: true,
            },
          ],
        }));
        setReplyTarget(null);

        // Background encode / upload & Firestore write without blocking input bar
        void (async () => {
          try {
            const isRealTargetChat =
              isActiveRealChatRef.current ||
              (!targetThread.user.isOfficialSupport &&
                !/^u\d+$/.test(targetThread.userId) &&
                !/^c-/.test(targetThread.id));
            const voiceUrl = isRealTargetChat
              ? await uploadVoiceMessageAudio(targetThread.id, currentUser.id, audioBlob)
              : await blobToAudioDataUrl(audioBlob, t('chatAudioReadErr'));

            await onSendMessage(targetThread.id, {
              type: 'voice',
              voiceDurationSec: elapsedSec,
              voiceUrl,
              replyTo: replySnapshot,
            });

            setTimeout(() => {
              setOptimisticVoiceMsgs((prev) => ({
                ...prev,
                [targetThread.id]: (prev[targetThread.id] || []).filter(
                  (item) => item.id !== tempId
                ),
              }));
              if (playingMsgIdRef.current !== tempId) {
                URL.revokeObjectURL(localUrl);
              }
            }, 450);
          } catch {
            setOptimisticVoiceMsgs((prev) => ({
              ...prev,
              [targetThread.id]: (prev[targetThread.id] || []).filter(
                (item) => item.id !== tempId
              ),
            }));
            if (playingMsgIdRef.current !== tempId) {
              URL.revokeObjectURL(localUrl);
            }
            setVoiceError(t('chatVoiceSendErr'));
          }
        })();
      };

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      recorder.start(250);
      setRecordSeconds(0);
      setIsRecording(true);
    } catch {
      setVoiceError(t('chatMicPermissionErr'));
    }
  };

  const handleChatImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetThread = activeThreadRef.current;
    if (!file || !targetThread) return;
    if (isComposerLockedRef.current) {
      if (isTempBannedForActiveThreadRef.current) {
        onOpenTempBanNotice?.();
      } else {
        onToast?.(lockNoticeTextRef.current);
      }
      return;
    }

    const replySnapshot = replyTargetRef.current || undefined;
    const isLikelyDemoThread =
      !isActiveRealChatRef.current &&
      (targetThread.userId === 'support-official' || /^u\d+$/.test(targetThread.userId));

    setUploadingImage(true);
    setImageUploadError(null);
    try {
      const uploadedUrl = await uploadChatImageToCloudinary(
        targetThread.id,
        currentUser.id || null,
        file,
        isLikelyDemoThread
      );
      await onSendMessage(targetThread.id, {
        type: 'image',
        imageUrl: uploadedUrl,
        replyTo: replySnapshot,
      });
      setReplyTarget(null);
      setShowPlusMenu(false);
    } catch (err) {
      const reason =
        err instanceof Error && err.message.trim()
          ? err.message
          : t('chatImageSendErr');
      setImageUploadError(reason);
      onToast?.(reason);
    } finally {
      setUploadingImage(false);
    }
  };

  const cancelOptimisticVideo = (threadId: string, tempId: string, localUrl?: string) => {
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
      [threadId]: (prev[threadId] || []).filter((item) => item.id !== tempId),
    }));
    if (localUrl && lightboxMediaRef.current?.url !== localUrl) {
      try {
        URL.revokeObjectURL(localUrl);
      } catch {
        // ignore
      }
    }
  };

  const handleChatVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target?.files?.[0];
    try {
      e.target.value = '';
    } catch {
      // ignore input reset error
    }
    const targetThread = activeThreadRef.current;
    if (!file || !targetThread) return;
    if (isComposerLockedRef.current) {
      if (isTempBannedForActiveThreadRef.current) {
        onOpenTempBanNotice?.();
      } else {
        onToast?.(lockNoticeTextRef.current);
      }
      return;
    }

    const safeType = typeof file.type === 'string' ? file.type : '';
    const safeName = typeof file.name === 'string' ? file.name : '';
    const isVideoMime = safeType.startsWith('video/');
    const hasVideoExt = /\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i.test(safeName);
    if (!isVideoMime && !hasVideoExt) {
      const msg = t('chatVideoFormatErr');
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }
    if (!Number.isFinite(file.size) || file.size <= 0) {
      const msg = t('chatVideoEmptyErr');
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      const msg = t('chatVideoSizeErr');
      setVideoUploadError(msg);
      onToast?.(msg);
      return;
    }

    const threadId = targetThread.id;
    const replySnapshot = replyTargetRef.current || undefined;
    const isLikelyDemoThread =
      !isActiveRealChatRef.current &&
      (targetThread.userId === 'support-official' || /^u\d+$/.test(targetThread.userId));

    const localUrl = URL.createObjectURL(file);
    const tempId = `opt-video-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    setVideoUploadError(null);
    setShowPlusMenu(false);
    setReplyTarget(null);
    setOptimisticVideos((prev) => ({
      ...prev,
      [threadId]: [
        ...(prev[threadId] || []),
        {
          id: tempId,
          localUrl,
          progress: 2,
          replyTo: replySnapshot,
          timestamp: t('chatJustNow'),
        },
      ],
    }));

    void (async () => {
      try {
        const uploadedUrl = await uploadChatVideoToStorage(
          threadId,
          isLikelyDemoThread ? null : currentUser.id || null,
          file,
          {
            onProgress: (pct) => {
              setOptimisticVideos((prev) => ({
                ...prev,
                [threadId]: (prev[threadId] || []).map((item) =>
                  item.id === tempId ? { ...item, progress: Math.max(2, pct) } : item
                ),
              }));
            },
            onTaskCreated: (cancel) => {
              videoCancelMapRef.current[tempId] = cancel;
            },
          }
        );

        await onSendMessage(threadId, {
          type: 'video',
          videoUrl: uploadedUrl,
          replyTo: replySnapshot,
        });

        if (lightboxMediaRef.current?.url === localUrl) {
          setLightboxMedia({ type: 'video', url: uploadedUrl });
        }

        window.setTimeout(() => {
          delete videoCancelMapRef.current[tempId];
          setOptimisticVideos((prev) => ({
            ...prev,
            [threadId]: (prev[threadId] || []).filter((item) => item.id !== tempId),
          }));
          if (lightboxMediaRef.current?.url !== localUrl) {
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
          [threadId]: (prev[threadId] || []).filter((item) => item.id !== tempId),
        }));
        if (lightboxMediaRef.current?.url === localUrl) {
          setLightboxMedia(null);
          setLightboxZoom(1);
        }
        try {
          URL.revokeObjectURL(localUrl);
        } catch {
          // ignore
        }

        if (err instanceof VideoUploadCancelledError) {
          onToast?.(t('chatVideoUploadCancelled'));
        } else {
          const reason =
            err instanceof Error && err.message.trim()
              ? err.message
              : t('chatVideoSendErr');
          console.error('ChatScreen video upload error:', err);
          setVideoUploadError(reason);
          onToast?.(reason);
        }
      }
    })();
  };

  const finishVoiceRecording = (cancel = false) => {
    voiceCancelledRef.current = cancel;
    setIsRecording(false);
    setRecordSeconds(0);
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    } else if (recordStreamRef.current) {
      recordStreamRef.current.getTracks().forEach((t) => t.stop());
      recordStreamRef.current = null;
    }
  };

  const handleVoiceToggle = () => {
    if (!activeThread) return;
    if (isComposerLockedRef.current) {
      if (isTempBannedForActiveThreadRef.current) {
        onOpenTempBanNotice?.();
      } else {
        onToast?.(lockNoticeTextRef.current);
      }
      return;
    }
    if (!isRecording) {
      onRequestCameraMic(() => {
        void startRealVoiceRecording();
      });
    } else {
      finishVoiceRecording(false);
    }
  };

  const handleTogglePlayVoice = (msg: ChatMessage) => {
    const audioEl = voiceAudioRef.current;
    if (!audioEl) return;

    if (playingMsgId === msg.id) {
      audioEl.pause();
      setPlayingMsgId(null);
      return;
    }

    if (!msg.voiceUrl) {
      setVoiceError(t('chatVoicePlayMissing'));
      return;
    }

    setVoiceError(null);
    try {
      audioEl.pause();
      audioEl.src = msg.voiceUrl;
      audioEl.currentTime = 0;
      setPlayingMsgId(msg.id);
      setVoiceProgress(0);
      setVoiceElapsedSec(0);
      void audioEl.play().catch(() => {
        setPlayingMsgId(null);
        setVoiceError(t('chatVoicePlayErr'));
      });
    } catch {
      setPlayingMsgId(null);
    }
  };

  const handleTriggerCall = (mode: 'voice' | 'video') => {
    if (!activeThread) return;
    if (isTempBannedForActiveThreadRef.current) {
      onOpenTempBanNotice?.();
      return;
    }
    const targetUser = activeThread.user;
    onRequestCameraMic(() => {
      if (onStartCall) {
        onStartCall(targetUser, mode);
      } else {
        setCallState({
          mode,
          user: targetUser,
        });
      }
    });
  };

  const handleGiftPurchase = (gift: VirtualGift) => {
    if (!effectiveGiftTarget) return;
    if (pointsBalance < gift.cost) {
      onOpenWalletTopUp();
      return;
    }
    const ok = onSendGift(effectiveGiftTarget, gift);
    if (ok) {
      setLocalGiftTarget(null);
      onCloseGiftModalExternal();
    }
  };

  // INSIDE ACTIVE CHAT VIEW
  if (activeThread) {
    const partner = activeThread.user;
    const partnerHideOnline = isOnlineStatusHidden(partner);
    const partnerActiveTs = partner.lastActiveMs ?? partner.lastSeenMs;
    const partnerVisibleOnline = Boolean(
      partner.isOfficialSupport || isUserActivelyOnline(partner, presenceNowMs)
    );
    const threadOptimisticVoices = optimisticVoiceMsgs[activeThread.id] || [];
    const threadOptimisticVideos: (ChatMessage & {
      isSending?: boolean;
      uploadProgress?: number;
    })[] = (optimisticVideos[activeThread.id] || []).map((v) => ({
      id: v.id,
      senderId: currentUser.id,
      type: 'video',
      videoUrl: v.localUrl,
      replyTo: v.replyTo,
      status: 'sent',
      timestamp: v.timestamp,
      isSending: true,
      uploadProgress: v.progress,
    }));
    const displayedMessages = [
      ...activeThread.messages,
      ...threadOptimisticVoices,
      ...threadOptimisticVideos,
    ].filter((m) => !m.deletedFor?.includes(currentUser.id));
    return (
      <div dir={dir} className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
        {/* Brand Gradient Chat Top Bar */}
        <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 shadow-sm shrink-0">
          <div className="h-[56px] px-3 flex items-center justify-between relative">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => onSetActiveThreadId(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20 shrink-0"
                aria-label={t('back')}
              >
                <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
              </button>
              <button
                onClick={() => onSelectUser(partner)}
                className={`flex items-center gap-2.5 min-w-0 ${isRtl ? 'text-right' : 'text-left'}`}
              >
                <AvatarWithFrame
                  src={partner.avatar}
                  name={partner.name}
                  frame={partner.frame}
                  vipTier={partner.vipTier}
                  hasCustomStoreFrame={partner.hasCustomStoreFrame}
                  size="xs"
                  online={partnerVisibleOnline}
                  showOfflineDot={!partner.isOfficialSupport}
                  isOfficialSupport={partner.isOfficialSupport}
                />
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate max-w-[215px]">
                    {partner.name}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/90 flex items-center gap-1.5">
                    <CountryFlag code={partner.countryCode} flag={partner.countryFlag} size="xs" />
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        partnerIsTyping || partnerVisibleOnline
                          ? 'bg-emerald-300'
                          : 'bg-neutral-300/80'
                      }`}
                    />
                    <span>
                      {partnerIsTyping
                        ? '...'
                        : partnerVisibleOnline
                        ? t('nearbyOnlineNow')
                        : formatSmartLastSeen(
                            partner.isOnline,
                            partnerActiveTs,
                            partnerHideOnline,
                            presenceNowMs,
                            language
                          )}
                    </span>
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center shrink-0">
              <button
                onClick={() => setShowChatMenu((v) => !v)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20"
                aria-label={t('contactsOptionsAria')}
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {showChatMenu && (
              <div className={`absolute ${isRtl ? 'left-3' : 'right-3'} top-14 w-56 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-50 text-neutral-800 dark:text-neutral-100`}>
                {!partner.isOfficialSupport && (
                  <>
                    <button
                      onClick={() => {
                        setShowChatMenu(false);
                        onToggleFriend?.(partner);
                      }}
                      className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'} ${
                        friendIds.includes(partner.id)
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ''
                      }`}
                    >
                      {friendIds.includes(partner.id) ? (
                        <>
                          <UserCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>{t('chatRemoveFriend')}</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>{t('chatAddFriend')}</span>
                        </>
                      )}
                    </button>
                    <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                  </>
                )}
                <button
                  onClick={() => {
                    setShowChatMenu(false);
                    setConfirmDialog({
                      mode: 'clear',
                      threadId: activeThread.id,
                      partnerName: partner.name,
                    });
                  }}
                  className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                >
                  <Eraser className="w-4 h-4 text-neutral-500 shrink-0" />
                  <span>{t('chatClearHistory')}</span>
                </button>
                {!partner.isOfficialSupport && (
                  <button
                    onClick={() => {
                      setShowChatMenu(false);
                      setConfirmDialog({
                        mode: 'delete',
                        threadId: activeThread.id,
                        partnerName: partner.name,
                      });
                    }}
                    className={`w-full px-4 py-2.5 text-xs font-bold text-[#FF4D4F] flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>{t('chatDeleteChat')}</span>
                  </button>
                )}
                <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
                <button
                  onClick={() => {
                    setShowChatMenu(false);
                    onReportUser(partner, t('chatReportAbuseReason'));
                  }}
                  className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                >
                  <Flag className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{t('chatReportUser')}</span>
                </button>
                {!partner.isOfficialSupport && (
                  isActivePartnerBlocked ? (
                    <button
                      onClick={() => {
                        setShowChatMenu(false);
                        onUnblockUser?.(partner.id);
                      }}
                      className={`w-full px-4 py-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                    >
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{t('chatUnblockUser')}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setShowChatMenu(false);
                        onBlockUser(partner.id);
                      }}
                      className={`w-full px-4 py-2.5 text-xs font-bold text-[#FF4D4F] flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                    >
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{t('chatBlockUser')}</span>
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </header>

        {/* Messages Feed */}
        <div
          ref={chatFeedContainerRef}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
          onScroll={(e) => {
            const el = e.currentTarget;
            lastScrollSnapshotRef.current = {
              scrollHeight: el.scrollHeight,
              scrollTop: el.scrollTop,
            };
            if (
              activeThread &&
              chatScrollReadyThreadRef.current === activeThread.id &&
              el.scrollTop <= 60 &&
              el.scrollHeight > el.clientHeight + 20 &&
              hasMoreOlderMessages &&
              !loadingOlderMessages &&
              onLoadOlderMessages
            ) {
              pendingPrependRestoreRef.current = {
                scrollHeight: el.scrollHeight,
                scrollTop: el.scrollTop,
              };
              onLoadOlderMessages();
            }
          }}
          onClick={() => {
            if (suppressMenuCloseClickRef.current) {
              suppressMenuCloseClickRef.current = false;
              return;
            }
            if (actionMenuMsgId) setActionMenuMsgId(null);
            if (showChatMenu) setShowChatMenu(false);
          }}
        >
          {(hasMoreOlderMessages || loadingOlderMessages) && (
            <div
              ref={chatTopSentinelRef}
              aria-hidden="true"
              className="py-2 flex items-center justify-center min-h-[24px]"
            >
              {loadingOlderMessages && (
                <Loader2 className="w-4 h-4 animate-spin text-[#FB176C]" />
              )}
            </div>
          )}
          {displayedMessages.map((m) => {
            const isMine = m.senderId === currentUser.id;
            const isSendingVoice = Boolean((m as { isSending?: boolean }).isSending);
            const uploadProgress = (m as { uploadProgress?: number }).uploadProgress;
            const isMenuOpen = actionMenuMsgId === m.id;
            const isHighlighted = highlightedMsgId === m.id;
            const reactionEntries = m.reactions
              ? Object.entries(m.reactions).filter(([, uids]) => uids.length > 0)
              : [];

            const clearMsgLongPress = () => {
              if (longPressTimerRef.current) {
                clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
              }
              longPressOriginRef.current = null;
              if (suppressMediaTapRef.current || suppressMenuCloseClickRef.current) {
                window.setTimeout(() => {
                  suppressMediaTapRef.current = false;
                  suppressMenuCloseClickRef.current = false;
                }, 320);
              }
            };

            const startMsgLongPress = (e: React.PointerEvent) => {
              if (longPressTimerRef.current) {
                clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
              }
              suppressMediaTapRef.current = false;
              suppressMenuCloseClickRef.current = false;
              longPressOriginRef.current = { x: e.clientX, y: e.clientY };
              longPressTimerRef.current = setTimeout(() => {
                suppressMediaTapRef.current = true;
                suppressMenuCloseClickRef.current = true;
                setActionMenuMsgId(m.id);
                longPressOriginRef.current = null;
              }, 420);
            };

            const handleMsgPointerMove = (e: React.PointerEvent) => {
              const origin = longPressOriginRef.current;
              if (!origin) return;
              if (
                Math.abs(e.clientX - origin.x) > 12 ||
                Math.abs(e.clientY - origin.y) > 12
              ) {
                clearMsgLongPress();
              }
            };

            return (
              <div
                key={m.id}
                ref={(el) => {
                  msgNodeRefs.current[m.id] = el;
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setActionMenuMsgId(m.id);
                }}
                onPointerDown={startMsgLongPress}
                onPointerUp={clearMsgLongPress}
                onPointerCancel={clearMsgLongPress}
                onPointerMove={handleMsgPointerMove}
                className={`relative flex flex-col transition-colors duration-500 rounded-2xl ${
                  isMine ? 'items-start' : 'items-end'
                } ${isHighlighted ? 'bg-[#FB176C]/15 p-1.5 -mx-1.5' : ''}`}
              >
                {/* Quick Action Bar Popup (Emojis + Reply + Copy + Delete) */}
                {isMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`mb-1.5 z-40 bg-white dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-xl p-2 w-max max-w-[95%] animate-in fade-in zoom-in-95 duration-150 ${
                      isMine ? 'self-start' : 'self-end'
                    }`}
                  >
                    <div className="flex items-center gap-1 pb-2 border-b border-neutral-100 dark:border-neutral-700">
                      {QUICK_REACTIONS.map((emoji) => {
                        const already = Boolean(m.reactions?.[emoji]?.includes(currentUser.id));
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              onToggleReaction?.(activeThread.id, m.id, emoji);
                              setActionMenuMsgId(null);
                            }}
                            className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition-transform hover:scale-110 active:scale-95 ${
                              already
                                ? 'bg-[#FB176C]/20 ring-1 ring-[#FB176C]'
                                : 'hover:bg-neutral-100 dark:hover:bg-neutral-700'
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget(buildReplyPayload(m, partner.name));
                          setActionMenuMsgId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[11px] font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Reply className="w-3.5 h-3.5 text-[#FB176C]" />
                        <span>{t('chatReplyBtn')}</span>
                      </button>
                      {getMessageSnippet(m) && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCopyMessageText(m);
                            setActionMenuMsgId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[11px] font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5 text-sky-500" />
                          <span>{t('chatCopyTextBtn')}</span>
                        </button>
                      )}
                      {!isSendingVoice && onDeleteMessage && !partner.isOfficialSupport && activeThread.id !== 'c-support' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteMessage(activeThread.id, m.id);
                            setActionMenuMsgId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/70 border border-red-200 dark:border-red-800/70 text-[11px] font-extrabold text-red-600 dark:text-red-400 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                          <span>{t('chatDeleteMsgBtn')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className={`group flex items-end gap-1.5 max-w-[88%] ${
                    isMine ? 'flex-row' : 'flex-row-reverse'
                  }`}
                >
                  <div className="min-w-0">
                    {m.type === 'gift' ? (
                      <div className="p-3 rounded-2xl bg-gradient-to-l from-[#FB176C]/15 to-amber-500/15 border border-[#FB176C]/30 flex items-center gap-3">
                        <GiftIllustration giftId={m.giftId || 'gift-heart'} className="w-11 h-11 shrink-0" />
                        <div>
                          <div className="text-xs font-extrabold text-[#FB176C]">
                            {isMine ? t('chatSentGiftTitle') : t('chatReceivedGiftTitle')}
                          </div>
                          <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                            {translateGiftName(m.giftId || m.giftName, t, m.giftName)} ({m.giftCost} P)
                          </div>
                          <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                            {t('chatCharismaGiftMeta', { cost: m.giftCost || 0 })}
                          </div>
                        </div>
                      </div>
                    ) : m.type === 'ai-song' ? (
                      <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500 text-white flex items-center justify-center shrink-0">
                          <Music className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-purple-600 dark:text-purple-300">
                            {t('chatAiSongBadge')}
                          </div>
                          <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                            {translateGiftName(m.giftId || m.songTitle, t, m.songTitle)}
                          </div>
                          <div className="text-[10px] font-bold text-purple-500 dark:text-purple-300 mt-0.5">
                            {t('chatAiSongMeta')}
                          </div>
                        </div>
                      </div>
                    ) : m.type === 'voice' ? (
                      (() => {
                        const isPlayingThis = playingMsgId === m.id;
                        const waveBars = [35, 70, 48, 95, 62, 88, 42, 76, 58, 90, 50, 68];
                        const totalSecs = m.voiceDurationSec || 1;
                        return (
                          <div
                            className={`rounded-2xl shadow-xs overflow-hidden ${
                              isMine
                                ? 'bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white rounded-br-xs'
                                : 'bg-white dark:bg-[#1E1E1E] text-neutral-800 dark:text-white border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                            }`}
                          >
                            {m.replyTo && (
                              <button
                                type="button"
                                onClick={() => scrollToOriginalMessage(m.replyTo!.id)}
                                className={`w-full px-3 pt-2 pb-1 text-right border-r-2 text-[11px] block ${
                                  isMine
                                    ? 'bg-black/15 border-white/80 text-white/95'
                                    : 'bg-neutral-100 dark:bg-neutral-800 border-[#FB176C] text-neutral-700 dark:text-neutral-200'
                                }`}
                              >
                                <div className="font-extrabold truncate">{m.replyTo.senderName}</div>
                                <div className="truncate opacity-85">{m.replyTo.text}</div>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleTogglePlayVoice(m)}
                              className="px-3.5 py-2.5 flex items-center gap-3 min-w-[195px] w-full transition-all"
                            >
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                  isMine ? 'bg-white/25' : 'bg-[#FB176C]/15 text-[#FB176C]'
                                }`}
                              >
                                {isPlayingThis ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <div className="flex-1 flex items-center gap-0.5 h-5">
                                {waveBars.map((h, i) => {
                                  const threshold = (i + 1) / waveBars.length;
                                  const isActiveBar =
                                    isPlayingThis && threshold <= Math.max(0.08, voiceProgress);
                                  const isPulseHead =
                                    isPlayingThis &&
                                    Math.abs(i / waveBars.length - voiceProgress) < 0.14;
                                  const barHeight = isPulseHead ? Math.min(100, h + 18) : h;
                                  return (
                                    <span
                                      key={i}
                                      style={{ height: `${barHeight}%` }}
                                      className={`w-1 rounded-full transition-all duration-150 ${
                                        isMine
                                          ? isActiveBar
                                            ? 'bg-white'
                                            : 'bg-white/45'
                                          : isActiveBar
                                          ? 'bg-[#FB176C]'
                                          : 'bg-[#FB176C]/30'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                              <span className="text-[11px] font-bold tabular-nums shrink-0">
                                {formatTimer(isPlayingThis ? voiceElapsedSec : totalSecs)}
                              </span>
                            </button>
                          </div>
                        );
                      })()
                    ) : m.type === 'image' && m.imageUrl ? (
                      <div className="rounded-2xl overflow-hidden max-w-[210px] border border-neutral-200 dark:border-neutral-700 shadow-xs bg-white dark:bg-[#1E1E1E]">
                        {m.replyTo && (
                          <button
                            type="button"
                            onClick={() => scrollToOriginalMessage(m.replyTo!.id)}
                            className="w-full px-2.5 py-1.5 text-right border-r-2 border-[#FB176C] bg-neutral-50 dark:bg-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-200 block"
                          >
                            <div className="font-extrabold truncate">{m.replyTo.senderName}</div>
                            <div className="truncate opacity-80">{m.replyTo.text}</div>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (suppressMediaTapRef.current) {
                              suppressMediaTapRef.current = false;
                              return;
                            }
                            setLightboxZoom(1);
                            setLightboxMedia({
                              type: 'image',
                              url: optimizeCloudinaryImageUrl(m.imageUrl!),
                            });
                          }}
                          className="block w-full focus:outline-none cursor-zoom-in group relative"
                          aria-label={t('chatImageAlt')}
                        >
                          <img
                            src={optimizeCloudinaryImageUrl(m.imageUrl)}
                            alt={t('chatImageAlt')}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-200 select-none"
                          />
                        </button>
                      </div>
                    ) : m.type === 'video' && m.videoUrl ? (
                      <div className="rounded-2xl overflow-hidden max-w-[210px] border border-neutral-200 dark:border-neutral-700 shadow-xs bg-white dark:bg-[#1E1E1E]">
                        {m.replyTo && (
                          <button
                            type="button"
                            onClick={() => scrollToOriginalMessage(m.replyTo!.id)}
                            className="w-full px-2.5 py-1.5 text-right border-r-2 border-[#FB176C] bg-neutral-50 dark:bg-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-200 block"
                          >
                            <div className="font-extrabold truncate">{m.replyTo.senderName}</div>
                            <div className="truncate opacity-80">{m.replyTo.text}</div>
                          </button>
                        )}
                        <div className="relative w-[150px] h-[200px] bg-black">
                          <button
                            type="button"
                            onClick={() => {
                              if (suppressMediaTapRef.current) {
                                suppressMediaTapRef.current = false;
                                return;
                              }
                              try {
                                if (voiceAudioRef.current) {
                                  voiceAudioRef.current.pause();
                                  setPlayingMsgId(null);
                                }
                              } catch {
                                // ignore
                              }
                              if (m.videoUrl) {
                                setLightboxZoom(1);
                                setLightboxMedia({ type: 'video', url: m.videoUrl });
                              }
                            }}
                            className="relative block w-full h-full group focus:outline-none"
                            aria-label={t('chatPlayFullscreenAria')}
                          >
                            <video
                              src={m.videoUrl}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover pointer-events-none block"
                            />
                            <span className="absolute inset-0 bg-black/20 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                              <span className="w-10 h-10 rounded-full bg-white/90 text-[#FB176C] flex items-center justify-center shadow-md">
                                <Play className="w-5 h-5 fill-current" />
                              </span>
                            </span>
                          </button>

                          {isSendingVoice && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cancelOptimisticVideo(activeThread.id, m.id, m.videoUrl);
                                }}
                                aria-label={t('chatCancelVideoAria')}
                                className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/70 hover:bg-black/85 text-white text-[10px] font-extrabold flex items-center gap-1 backdrop-blur-xs transition-colors"
                              >
                                <X className="w-3 h-3" />
                                <span>{t('cancel')}</span>
                              </button>
                              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold tabular-nums backdrop-blur-xs">
                                {Math.min(99, Math.max(1, uploadProgress ?? 0))}%
                              </span>
                              <div className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
                                <div
                                  className="h-full bg-gradient-to-r from-[#FB176C] to-[#FEA804] transition-all duration-200"
                                  style={{
                                    width: `${Math.min(100, Math.max(4, uploadProgress ?? 0))}%`,
                                  }}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed shadow-xs ${
                          isMine
                            ? 'bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white rounded-br-xs'
                            : 'bg-white dark:bg-[#1E1E1E] text-neutral-800 dark:text-neutral-100 border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                        }`}
                      >
                        {m.replyTo && (
                          <button
                            type="button"
                            onClick={() => scrollToOriginalMessage(m.replyTo!.id)}
                            className={`w-full mb-1.5 px-2.5 py-1.5 rounded-xl text-right border-r-2 text-[11px] block ${
                              isMine
                                ? 'bg-black/15 border-white/85 text-white/95'
                                : 'bg-neutral-100 dark:bg-neutral-800 border-[#FB176C] text-neutral-700 dark:text-neutral-200'
                            }`}
                          >
                            <div className="font-extrabold truncate">{m.replyTo.senderName}</div>
                            <div className="truncate opacity-85">{m.replyTo.text}</div>
                          </button>
                        )}
                        <span className="whitespace-pre-wrap break-words">{m.text}</span>
                      </div>
                    )}
                  </div>

                  {/* Subtle Quick Options Trigger Icon next to bubble */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActionMenuMsgId((curr) => (curr === m.id ? null : m.id));
                    }}
                    className="w-6 h-6 rounded-full text-neutral-400 hover:text-[#FB176C] hover:bg-neutral-200/60 dark:hover:bg-neutral-800 flex items-center justify-center shrink-0 opacity-75 group-hover:opacity-100 transition-opacity"
                    aria-label={t('chatMsgOptionsAria')}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Reaction Badges */}
                {reactionEntries.length > 0 && (
                  <div className="mt-1 flex items-center gap-1 flex-wrap px-1">
                    {reactionEntries.map(([emoji, uids]) => {
                      const reactedByMe = uids.includes(currentUser.id);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleReaction?.(activeThread.id, m.id, emoji);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 border shadow-2xs transition-transform active:scale-95 ${
                            reactedByMe
                              ? 'bg-[#FB176C]/15 border-[#FB176C] text-[#FB176C]'
                              : 'bg-white dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                          }`}
                        >
                          <span>{emoji}</span>
                          {uids.length > 1 && <span className="tabular-nums">{uids.length}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-1 mt-1 px-1">
                  {isSendingVoice ? (
                    m.type === 'video' ? (
                      <span className="text-[10px] font-semibold text-[#FB176C] tabular-nums">
                        {t('chatSendingPct', { pct: Math.min(99, Math.max(1, uploadProgress ?? 0)) })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FB176C]">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        <span>{t('chatSending')}</span>
                      </span>
                    )
                  ) : (
                    <>
                      <span className="text-[10px] text-neutral-400">
                        {translateChatSystemText(m.timestamp, t)}
                      </span>
                      {isMine && <MessageStatusTicks status={m.status} />}
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {partnerIsTyping && (
            <div className="flex flex-col items-end">
              <div className="px-3.5 py-2 rounded-2xl rounded-bl-xs bg-white/90 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 shadow-2xs flex items-center gap-2">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FB176C] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FB4E36] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FEA804] animate-bounce" />
                </span>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  {t('chatTypingIndicator')}
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Hidden Device Album & Camera Inputs */}
        <input
          ref={chatGalleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleChatImageFileChange}
        />
        <input
          ref={chatCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleChatImageFileChange}
        />
        <input
          ref={chatVideoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={handleChatVideoFileChange}
        />

        {/* Image Upload Status / Error Banner */}
        {(uploadingImage || imageUploadError) && (
          <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
            {uploadingImage ? (
              <div className="flex items-center gap-2 text-xs font-bold text-[#FB176C]">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{t('chatSendingImage')}</span>
              </div>
            ) : (
              <div
                role="alert"
                className="flex-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#FF4D4F]"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{imageUploadError}</span>
              </div>
            )}
            {!uploadingImage && (
              <button
                type="button"
                onClick={() => setImageUploadError(null)}
                aria-label={t('close')}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Video Upload Error Banner */}
        {videoUploadError && (
          <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-2">
              <div
                role="alert"
                className="flex-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#FF4D4F]"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{videoUploadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setVideoUploadError(null)}
                aria-label={t('close')}
                className="text-neutral-400 hover:text-neutral-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Hidden HTML5 Audio Player for Voice Messages */}
        <audio
          ref={voiceAudioRef}
          playsInline
          className="hidden"
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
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

        {/* Inline Voice Recording / Playback Notice */}
        {voiceError && (
          <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs font-bold text-[#FF4D4F]">
            <span>{voiceError}</span>
            <button type="button" onClick={() => setVoiceError(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quoted Reply Bar above Input */}
        {replyTarget && (
          <div className="px-4 py-2 bg-neutral-50 dark:bg-[#191919] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 border-r-3 border-[#FB176C] pr-2.5">
              <div className="text-[11px] font-extrabold text-[#FB176C] truncate">
                {t('chatReplyingTo', { name: replyTarget.senderName })}
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 truncate">
                {replyTarget.text}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="w-7 h-7 rounded-full bg-neutral-200/70 dark:bg-neutral-800 flex items-center justify-center shrink-0"
              aria-label={t('chatCancelReplyAria')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Official Support Anti-Spam Lock or Blocked User Notice */}
        {isComposerLocked && (
          <div
            role="status"
            className={`px-4 py-2.5 border-t flex items-center justify-between gap-2 text-xs font-bold ${
              isActivePartnerBlocked
                ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70 text-[#FF4D4F] dark:text-rose-200'
                : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isActivePartnerBlocked ? (
                <Ban className="w-4 h-4 text-[#FF4D4F] dark:text-rose-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="leading-relaxed">{lockNoticeText}</span>
            </div>
            {isActivePartnerBlocked && onUnblockUser ? (
              <button
                type="button"
                onClick={() => onUnblockUser(partner.id)}
                className="px-2.5 py-1 rounded-xl bg-[#FF4D4F] hover:bg-rose-600 text-white text-[11px] font-extrabold shrink-0 transition-colors"
              >
                {t('chatUnblockUser')}
              </button>
            ) : isTempBannedForActiveThread && onOpenTempBanNotice ? (
              <button
                type="button"
                onClick={onOpenTempBanNotice}
                className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold shrink-0 transition-colors"
              >
                عرض التفاصيل
              </button>
            ) : null}
          </div>
        )}

        {/* Bottom Chat Input Bar */}
        <form
          onSubmit={(e) => {
            if (isComposerLocked) {
              e.preventDefault();
              if (isTempBannedForActiveThread) {
                onOpenTempBanNotice?.();
              } else {
                onToast?.(lockNoticeText);
              }
              return;
            }
            if (isRecording) {
              e.preventDefault();
              finishVoiceRecording(false);
              return;
            }
            handleSendText(e);
          }}
          className="relative px-3 py-2.5 pb-safe bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2 shrink-0"
        >
          <button
            type="submit"
            disabled={isComposerLocked || (!isRecording && !msgInput.trim())}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-all shadow-sm"
            aria-label={isRecording ? t('chatSendVoiceAria') : t('send')}
          >
            <Send className="w-4 h-4" />
          </button>

          {isRecording ? (
            <div className="flex-1 px-3 py-2 rounded-full bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#FF4D4F] animate-ping shrink-0" />
                <span className="truncate">...</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="tabular-nums">{formatTimer(recordSeconds)}</span>
                <button
                  type="button"
                  onClick={() => finishVoiceRecording(true)}
                  className="w-6 h-6 rounded-full bg-white/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center"
                  aria-label={t('cancel')}
                  title={t('cancel')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <input
              type="text"
              value={msgInput}
              disabled={isComposerLocked}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={
                isComposerLocked
                  ? lockNoticeText
                  : t('chatComposerPlaceholder')
              }
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-neutral-100 dark:bg-[#121212] text-sm text-neutral-900 dark:text-white focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
            />
          )}

          <button
            type="button"
            disabled={isComposerLocked}
            onClick={handleVoiceToggle}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              isRecording
                ? 'bg-[#FF4D4F] text-white animate-pulse'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-[#FB176C]'
            }`}
            aria-label={t('chatSendVoiceAria')}
          >
            <Mic className="w-4 h-4" />
          </button>

          {/* (+) Action Menu Trigger & Popover */}
          <div ref={plusMenuRef} className="relative shrink-0">
            {showPlusMenu && (
              <div
                className={`absolute ${isRtl ? 'left-0 origin-bottom-left' : 'right-0 origin-bottom-right'} bottom-full mb-3 w-56 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-2xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-50 text-neutral-800 dark:text-neutral-100`}
                role="menu"
              >
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    setShowPlusMenu(false);
                    setImageUploadError(null);
                    chatCameraInputRef.current?.click();
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </span>
                  <span>{t('chatSendImageAria')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    handleTriggerCall('voice');
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <span>{t('chatVoiceCallAria')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    handleTriggerCall('video');
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </span>
                  <span>{t('chatVideoCallAria')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    setLocalGiftTarget(partner);
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4" />
                  </span>
                  <span>{t('chatSendGiftAria')}</span>
                </button>

                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    setShowPlusMenu(false);
                    setImageUploadError(null);
                    setVideoUploadError(null);
                    chatGalleryInputRef.current?.click();
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-purple-500/12 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                  <span>{t('chatSendImageAria')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    setVideoUploadError(null);
                    setImageUploadError(null);
                    chatVideoInputRef.current?.click();
                  }}
                  className={`w-full px-4 py-2.5 min-h-[44px] text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 ${isRtl ? 'text-right' : 'text-left'}`}
                  role="menuitem"
                >
                  <span className="w-7 h-7 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Film className="w-4 h-4" />
                  </span>
                  <span>{t('chatSendVideoAria')}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isComposerLocked || isRecording || uploadingImage}
              onClick={() => {
                if (isComposerLocked) {
                  onToast?.(lockNoticeText);
                  return;
                }
                setImageUploadError(null);
                setVideoUploadError(null);
                setShowPlusMenu((v) => !v);
              }}
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                showPlusMenu
                  ? 'bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-sm shadow-[#FB176C]/30'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-[#FB176C]/12 hover:text-[#FB176C]'
              }`}
              aria-label={t('chatMoreOptionsAria')}
              aria-expanded={showPlusMenu}
            >
              {uploadingImage ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FB176C]" />
              ) : (
                <Plus
                  className={`w-5 h-5 transition-transform duration-200 ${
                    showPlusMenu ? 'rotate-45' : ''
                  }`}
                />
              )}
            </button>
          </div>
        </form>

        {/* Fallback Local Real-Time Audio & Video Call Screen */}
        <RealTimeCallModal
          open={Boolean(callState)}
          mode={callState?.mode || 'voice'}
          remoteUser={callState?.user || null}
          localUserId={currentUser.id}
          localUserName={currentUser.name}
          callStatus="accepted"
          onEndCall={() => setCallState(null)}
        />

        {/* Send Gift Modal (from inside chat or profile) */}
        {effectiveGiftTarget && (
          <SendGiftModal
            targetUser={effectiveGiftTarget}
            pointsBalance={pointsBalance}
            onSelectGift={handleGiftPurchase}
            onOpenWalletTopUp={onOpenWalletTopUp}
            onClose={() => {
              setLocalGiftTarget(null);
              onCloseGiftModalExternal();
            }}
          />
        )}

        {/* Clear History / Delete Entire Chat Confirmation Dialog */}
        {confirmDialog && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setConfirmDialog(null)}
          >
            <div
              className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {confirmDialog.mode === 'clear'
                  ? t('chatClearConfirmTitle')
                  : t('chatDeleteConfirmTitle')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                {confirmDialog.mode === 'clear'
                  ? t('chatClearConfirmDesc', { name: confirmDialog.partnerName })
                  : t('chatDeleteConfirmDesc', { name: confirmDialog.partnerName })}
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmDialog;
                    setConfirmDialog(null);
                    if (target.mode === 'clear') {
                      onClearChatHistory?.(target.threadId);
                    } else {
                      onDeleteChat?.(target.threadId);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#FF4D4F] text-white text-xs font-bold leading-snug"
                >
                  {confirmDialog.mode === 'clear' ? t('chatClearBtn') : t('chatDeletePermanentBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="flex-1 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold leading-snug"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fullscreen Image & Video Media Viewer with Zoom */}
        {lightboxMedia && (
          <div
            className="fixed inset-0 z-[70] bg-black/95 flex flex-col select-none"
            onClick={() => {
              setLightboxMedia(null);
              setLightboxZoom(1);
            }}
          >
            {/* Top Toolbar with Close + Zoom Controls */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="pt-safe-3 px-4 pb-3 flex items-center justify-between gap-3 bg-gradient-to-b from-black/85 via-black/50 to-transparent shrink-0 z-20"
            >
              <button
                type="button"
                onClick={() => {
                  setLightboxMedia(null);
                  setLightboxZoom(1);
                }}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-xs transition-colors"
                aria-label={t('chatCloseVideoAria')}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5 bg-white/12 backdrop-blur-xs rounded-full px-2 py-1 border border-white/15">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))
                  }
                  disabled={lightboxZoom <= 1}
                  className="w-8 h-8 rounded-full hover:bg-white/15 disabled:opacity-40 text-white flex items-center justify-center transition-colors"
                  aria-label="تصغير"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-extrabold text-white min-w-[38px] text-center tabular-nums">
                  {Math.round(lightboxZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))
                  }
                  disabled={lightboxZoom >= 3}
                  className="w-8 h-8 rounded-full hover:bg-white/15 disabled:opacity-40 text-white flex items-center justify-center transition-colors"
                  aria-label="تكبير"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {lightboxZoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setLightboxZoom(1)}
                    className="w-8 h-8 rounded-full hover:bg-white/15 text-white flex items-center justify-center transition-colors"
                    aria-label="إعادة ضبط الحجم"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Media Canvas */}
            <div className="flex-1 overflow-auto flex items-center justify-center p-3">
              {lightboxMedia.type === 'image' ? (
                <img
                  src={lightboxMedia.url}
                  alt={t('chatImageAlt')}
                  referrerPolicy="no-referrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxZoom((z) => (z > 1 ? 1 : 2));
                  }}
                  style={{
                    transform: `scale(${lightboxZoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="max-w-full max-h-[82dvh] object-contain rounded-xl transition-transform duration-200 cursor-zoom-in"
                />
              ) : (
                <video
                  src={lightboxMedia.url}
                  controls
                  autoPlay
                  playsInline
                  style={{
                    transform: `scale(${lightboxZoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="max-w-full max-h-[82dvh] rounded-2xl bg-black transition-transform duration-200"
                  onClick={(e) => e.stopPropagation()}
                />
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Brand Gradient Top Header */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 sticky top-0 z-30 shadow-sm">
        <div className="min-h-[54px] py-1.5 px-3 flex items-center justify-between gap-2">
          {/* Messages & For You Tabs */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              onClick={() => setSubTab('messages')}
              className={`min-h-[40px] py-1.5 px-4 rounded-xl text-xs font-extrabold transition-all leading-snug text-center ${
                subTab === 'messages'
                  ? 'bg-white text-[#FB176C] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              {t('chatMessagesTab')}
            </button>
            <button
              onClick={() => setSubTab('foryou')}
              className={`relative min-h-[40px] py-1.5 px-4 rounded-xl text-xs font-extrabold transition-all leading-snug text-center ${
                subTab === 'foryou'
                  ? 'bg-white text-[#FB176C] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              <span>{t('chatForYouTab')}</span>
              {forYouDeck.length > 0 && (
                <span className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-[#FF4D4F] border border-white" />
              )}
            </button>
          </div>

          {/* Action Icons */}
          <div className="flex items-center gap-1 shrink-0">
            {subTab === 'foryou' && (
              <button
                onClick={() => setShowMatchesModal(true)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 relative"
                aria-label={t('chatMatchesAria')}
              >
                <div className="relative flex items-center">
                  <Heart className="w-4 h-4 fill-white" />
                  <Heart className="w-3 h-3 -mr-1.5 fill-white/80" />
                </div>
                {matches.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 px-1 min-w-[14px] h-[14px] rounded-full bg-[#FF4D4F] text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {matches.length}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20"
              aria-label={t('search')}
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('chatSearchPlaceholder')}
            className="flex-1 text-xs py-1 bg-transparent text-neutral-900 dark:text-white focus:outline-none"
          />
          <button
            onClick={() => {
              setSearchQuery('');
              setSearchOpen(false);
            }}
            aria-label={t('close')}
          >
            <X className="w-4 h-4 text-neutral-400" />
          </button>
        </div>
      )}

      {/* Tab Content — Smooth Horizontal Sliding Track */}
      <div
        dir="ltr"
        className="flex-1 overflow-hidden relative"
        style={{ touchAction: 'pan-y' }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1 || showMatchesModal || confirmDialog || effectiveGiftTarget) {
            chatSwipeRef.current = null;
            return;
          }
          const targetEl = e.target as HTMLElement | null;
          if (targetEl?.closest('input, textarea, select, [data-no-tab-swipe="true"]')) {
            chatSwipeRef.current = null;
            return;
          }
          const touch = e.touches[0];
          chatSwipeRef.current = {
            startX: touch.clientX,
            startY: touch.clientY,
            locked: null,
            handledInner: false,
          };
        }}
        onTouchMove={(e) => {
          const swipe = chatSwipeRef.current;
          if (!swipe || e.touches.length !== 1) return;
          const touch = e.touches[0];
          const dx = touch.clientX - swipe.startX;
          const dy = touch.clientY - swipe.startY;
          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);

          if (!swipe.locked) {
            if (absDx < 12 && absDy < 12) return;
            if (absDy >= absDx * 0.85) {
              swipe.locked = 'vertical';
              return;
            }
            if (absDx >= 16 && absDx > absDy * 1.4) {
              swipe.locked = 'horizontal';
              if (threadLongPressTimerRef.current) {
                clearTimeout(threadLongPressTimerRef.current);
                threadLongPressTimerRef.current = null;
              }
            } else {
              return;
            }
          }

          if (swipe.locked !== 'horizontal') return;

          const wantsForward = isRtl ? dx > 0 : dx < 0;
          const wantsBackward = isRtl ? dx < 0 : dx > 0;
          const isInnerDirection =
            (subTab === 'messages' && wantsForward) ||
            (subTab === 'foryou' && wantsBackward);

          if (isInnerDirection) {
            swipe.handledInner = true;
            suppressThreadClickRef.current = true;
            setIsDraggingChatTab(true);
            const maxDrag = 340;
            const clampedDx =
              dx >= 0 ? Math.min(maxDrag, dx) : Math.max(-maxDrag, dx);
            setChatDragOffsetPx(clampedDx);
            e.stopPropagation();
          } else if (swipe.handledInner) {
            swipe.handledInner = false;
            setIsDraggingChatTab(false);
            setChatDragOffsetPx(0);
          }
        }}
        onTouchEnd={(e) => {
          const swipe = chatSwipeRef.current;
          chatSwipeRef.current = null;
          setIsDraggingChatTab(false);
          setChatDragOffsetPx(0);

          if (!swipe || swipe.locked !== 'horizontal') {
            return;
          }

          const touch = e.changedTouches[0];
          if (!touch) return;
          const dx = touch.clientX - swipe.startX;
          const dy = touch.clientY - swipe.startY;
          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);
          const wantsForward = isRtl ? dx > 0 : dx < 0;
          const wantsBackward = isRtl ? dx < 0 : dx > 0;
          const isInnerDirection =
            (subTab === 'messages' && wantsForward) ||
            (subTab === 'foryou' && wantsBackward);

          if (isInnerDirection || swipe.handledInner) {
            e.stopPropagation();
            if (absDx >= 50 && absDx > absDy * 1.2) {
              if (subTab === 'messages' && wantsForward) {
                setSubTab('foryou');
              } else if (subTab === 'foryou' && wantsBackward) {
                setSubTab('messages');
              }
            }
            window.setTimeout(() => {
              suppressThreadClickRef.current = false;
            }, 60);
          }
        }}
        onTouchCancel={() => {
          chatSwipeRef.current = null;
          setIsDraggingChatTab(false);
          setChatDragOffsetPx(0);
          suppressThreadClickRef.current = false;
        }}
      >
        {(() => {
          const trackBasePercent = isRtl
            ? subTab === 'foryou'
              ? 0
              : -50
            : subTab === 'messages'
            ? 0
            : -50;

          const messagesPane = (
            <div
              key="messages-pane"
              ref={messagesScrollRef}
              dir={dir}
              className="w-1/2 h-full overflow-y-auto overscroll-y-contain pb-20"
              onTouchStart={(e) => {
                if (e.touches.length !== 1 || dismissUnreadModalOpen || confirmDialog) {
                  unreadPullRef.current = null;
                  return;
                }
                const scrollEl = messagesScrollRef.current;
                if (!scrollEl || scrollEl.scrollTop > 2) {
                  unreadPullRef.current = null;
                  return;
                }
                const touch = e.touches[0];
                unreadPullRef.current = {
                  startX: touch.clientX,
                  startY: touch.clientY,
                  locked: null,
                };
              }}
              onTouchMove={(e) => {
                const pull = unreadPullRef.current;
                if (!pull || e.touches.length !== 1) return;
                const scrollEl = messagesScrollRef.current;
                if (!scrollEl || scrollEl.scrollTop > 2) {
                  pull.locked = 'ignore';
                  setUnreadPullDistancePx(0);
                  return;
                }
                const touch = e.touches[0];
                const dx = touch.clientX - pull.startX;
                const dy = touch.clientY - pull.startY;
                if (!pull.locked) {
                  if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
                  if (dy > 8 && dy > Math.abs(dx) * 1.15) {
                    pull.locked = 'pull';
                    if (threadLongPressTimerRef.current) {
                      clearTimeout(threadLongPressTimerRef.current);
                      threadLongPressTimerRef.current = null;
                    }
                  } else {
                    pull.locked = 'ignore';
                    return;
                  }
                }
                if (pull.locked !== 'pull') return;
                if (dy <= 0) {
                  setUnreadPullDistancePx(0);
                  return;
                }
                setUnreadPullDistancePx(Math.min(82, Math.round(dy * 0.48)));
              }}
              onTouchEnd={() => {
                const pull = unreadPullRef.current;
                unreadPullRef.current = null;
                if (pull?.locked === 'pull' && unreadPullDistancePx >= 48) {
                  setUnreadPullDistancePx(0);
                  setDismissUnreadModalOpen(true);
                  return;
                }
                setUnreadPullDistancePx(0);
              }}
              onTouchCancel={() => {
                unreadPullRef.current = null;
                setUnreadPullDistancePx(0);
              }}
            >
              {unreadPullDistancePx > 0 && (
                <div
                  className="flex items-center justify-center overflow-hidden bg-[#FAFAFA] dark:bg-[#121212] transition-[height,opacity] duration-150"
                  style={{
                    height: `${unreadPullDistancePx}px`,
                    opacity: Math.min(1, unreadPullDistancePx / 34),
                  }}
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#FB176C]">
                    <CheckCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {unreadPullDistancePx >= 48
                        ? 'اتركه لتجاهل الرسائل غير المقروءة'
                        : 'اسحب للأسفل لتجاهل الرسائل غير المقروءة'}
                    </span>
                  </div>
                </div>
              )}
              <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
                {visibleThreads.map((thread) => {
                  const clearThreadLongPress = () => {
                    if (threadLongPressTimerRef.current) {
                      clearTimeout(threadLongPressTimerRef.current);
                      threadLongPressTimerRef.current = null;
                    }
                  };

                  const startThreadLongPress = () => {
                    clearThreadLongPress();
                    suppressThreadClickRef.current = false;
                    threadLongPressTimerRef.current = setTimeout(() => {
                      suppressThreadClickRef.current = true;
                      if (thread.user.isOfficialSupport) {
                        onToast?.(t('chatCannotDeleteSupport'));
                        return;
                      }
                      setConfirmDialog({
                        mode: 'delete',
                        threadId: thread.id,
                        partnerName: thread.user.name,
                      });
                    }, 480);
                  };

                  const isUltimatePriority =
                    !thread.user.isOfficialSupport && thread.user.vipTier === 'ultimate';
                  const isSvipPriority =
                    !thread.user.isOfficialSupport && thread.user.vipTier === 'svip';
                  const priorityRowClasses = isUltimatePriority
                    ? `${
                        isRtl ? 'bg-gradient-to-l' : 'bg-gradient-to-r'
                      } from-amber-50/80 via-amber-50/25 to-transparent dark:from-amber-500/12 dark:via-amber-500/4 dark:to-transparent hover:from-amber-100/80 dark:hover:from-amber-500/18 border-s-2 border-amber-400/80 dark:border-amber-400/70`
                    : isSvipPriority
                    ? `${
                        isRtl ? 'bg-gradient-to-l' : 'bg-gradient-to-r'
                      } from-rose-50/80 via-rose-50/25 to-transparent dark:from-rose-500/12 dark:via-rose-500/4 dark:to-transparent hover:from-rose-100/80 dark:hover:from-rose-500/18 border-s-2 border-rose-400/80 dark:border-rose-400/70`
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40';

                  return (
                    <div
                      key={thread.id}
                      role="button"
                      tabIndex={0}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (thread.user.isOfficialSupport) {
                          onToast?.(t('chatCannotDeleteSupport'));
                          return;
                        }
                        setConfirmDialog({
                          mode: 'delete',
                          threadId: thread.id,
                          partnerName: thread.user.name,
                        });
                      }}
                      onPointerDown={startThreadLongPress}
                      onPointerUp={clearThreadLongPress}
                      onPointerCancel={clearThreadLongPress}
                      onPointerMove={clearThreadLongPress}
                      onClick={() => {
                        if (suppressThreadClickRef.current) {
                          suppressThreadClickRef.current = false;
                          return;
                        }
                        onSetActiveThreadId(thread.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSetActiveThreadId(thread.id);
                        }
                      }}
                      className={`w-full px-5 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer select-none ${priorityRowClasses} ${isRtl ? 'text-right' : 'text-left'}`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectUser(thread.user);
                        }}
                        className="relative shrink-0 rounded-full focus:outline-none hover:scale-105 transition-transform"
                        aria-label={t('chatViewProfileAria', { name: thread.user.name })}
                        title={t('chatViewProfileTitle')}
                      >
                        <AvatarWithFrame
                          src={thread.user.avatar}
                          name={thread.user.name}
                          frame={thread.user.frame}
                          vipTier={thread.user.vipTier}
                          hasCustomStoreFrame={thread.user.hasCustomStoreFrame}
                          size="md"
                          online={Boolean(
                            thread.user.isOfficialSupport ||
                              isUserActivelyOnline(thread.user, presenceNowMs)
                          )}
                          showOfflineDot={!thread.user.isOfficialSupport}
                          isOfficialSupport={thread.user.isOfficialSupport}
                        />
                        {thread.unreadCount > 0 && (
                          <span className="absolute -top-1.5 -left-1.5 z-30 min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF4D4F] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white dark:border-[#1E1E1E] shadow-md tabular-nums pointer-events-none">
                            {thread.unreadCount}
                          </span>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                              {thread.user.name}
                            </span>
                            {isUltimatePriority && (
                              <Crown
                                className="w-3.5 h-3.5 text-amber-500 fill-amber-400/35 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {isSvipPriority && (
                              <Zap
                                className="w-3.5 h-3.5 text-rose-500 fill-rose-400/35 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {!thread.user.isOfficialSupport && (
                              <VipBadge
                                tier={thread.user.vipTier}
                                subscriptionCount={thread.user.subscriptionCount}
                                compact
                              />
                            )}
                            {thread.user.isOfficialSupport && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-bold shrink-0 leading-snug">
                                {t('contactsOfficialBadge')}
                              </span>
                            )}
                            {!thread.user.isOfficialSupport && blockedIds.includes(thread.userId) && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-[#FF4D4F] text-[10px] font-extrabold shrink-0 leading-snug">
                                {t('chatBlockedBadge')}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-400 whitespace-nowrap shrink-0 tabular-nums">
                            {translateChatSystemText(thread.lastTimestamp, t)}
                          </span>
                        </div>

                        {!thread.user.isOfficialSupport && (
                          <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <CountryFlag code={thread.user.countryCode} flag={thread.user.countryFlag} size="xs" />
                            <AgeGenderBadge gender={thread.user.gender} age={thread.user.age} />
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <div className="flex items-center gap-1 min-w-0">
                            {!thread.isPartnerTyping &&
                              thread.lastSenderId === currentUser.id &&
                              thread.lastMessageStatus && (
                                <MessageStatusTicks status={thread.lastMessageStatus} />
                              )}
                            <p
                              className={`text-xs truncate ${
                                thread.isPartnerTyping
                                  ? 'font-bold text-[#FB176C]'
                                  : thread.unreadCount > 0
                                  ? 'font-bold text-neutral-800 dark:text-neutral-200'
                                  : 'text-neutral-500 dark:text-neutral-400'
                              }`}
                            >
                              {thread.isPartnerTyping
                                ? t('chatTypingIndicator')
                                : thread.lastMessageType === 'voice'
                                ? t('chatVoicePreview')
                                : thread.lastMessageType === 'video'
                                ? t('chatVideoPreview')
                                : thread.lastMessageType === 'image'
                                ? t('chatImagePreview')
                                : translateChatSystemText(thread.lastMessagePreview, t)}
                            </p>
                          </div>
                          {!thread.user.isOfficialSupport && (() => {
                            const hideOnline = isOnlineStatusHidden(thread.user);
                            const activeTs = thread.user.lastActiveMs ?? thread.user.lastSeenMs;
                            const visibleOnline = isUserActivelyOnline(thread.user, presenceNowMs);
                            return (
                              <span
                                className={`text-[10px] shrink-0 font-semibold ${
                                  visibleOnline
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-neutral-400'
                                }`}
                              >
                                {formatSmartLastSeen(thread.user.isOnline, activeTs, hideOnline, presenceNowMs, language)}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );

          const forYouPane = (
            <div key="foryou-pane" dir={dir} className="w-1/2 h-full overflow-y-auto overscroll-y-contain pb-20">
              {/* "لك" (For You) Swipe/Match Cards */}
              <div className="p-4 flex flex-col items-center justify-center min-h-[calc(100dvh-185px)]">
                {currentCard ? (
                  <div className="w-full max-w-[360px]">
                    <div className="relative rounded-3xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 aspect-[3/4] shadow-xl">
                      {currentCard.avatar &&
                      (currentCard.avatar.startsWith('/') ||
                        currentCard.avatar.startsWith('http') ||
                        currentCard.avatar.startsWith('data:')) ? (
                        <img
                          src={optimizeCloudinaryImageUrl(currentCard.avatar)}
                          alt={currentCard.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-b from-slate-100 via-neutral-200 to-slate-300 dark:from-neutral-700 dark:to-neutral-800 flex items-center justify-center">
                          <div className="w-24 h-24 rounded-full bg-white/75 dark:bg-neutral-900/50 flex items-center justify-center text-slate-500 dark:text-neutral-300 shadow-inner">
                            <UserRound className="w-12 h-12" strokeWidth={1.7} />
                          </div>
                        </div>
                      )}
                      {/* Scrim */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                      {/* Report ! Button */}
                      <button
                        onClick={() => onReportUser(currentCard, t('chatReportSwipeReason'))}
                        className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/40 backdrop-blur-xs text-white flex items-center justify-center font-extrabold text-sm"
                        aria-label={t('reportAction')}
                      >
                        <AlertTriangle className="w-4 h-4" />
                      </button>

                      {/* I ❤️ U Badge */}
                      <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white text-xs font-extrabold shadow-md">
                        I ❤️ U
                      </div>

                      {/* Card Info */}
                      <div className="absolute bottom-5 inset-x-5 text-white">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-xl font-extrabold truncate">{currentCard.name}</h3>
                          <VipBadge
                            tier={currentCard.vipTier}
                            subscriptionCount={currentCard.subscriptionCount}
                            compact
                          />
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <CountryFlag code={currentCard.countryCode} flag={currentCard.countryFlag} size="md" />
                          <AgeGenderBadge gender={currentCard.gender} age={currentCard.age} />
                        </div>
                        <p className="text-xs text-white/85 mt-1">
                          {translateLocationLabel(currentCard.city, t, language)} · {translateLocationLabel(currentCard.distanceLabel, t, language)}
                        </p>
                        <p className="text-xs text-white/95 mt-1.5 line-clamp-2">{currentCard.bio}</p>
                      </div>
                    </div>

                    {/* 4 Circular Action Buttons: Undo, Trash/Reject, Heart/Like, View Profile */}
                    <div className="mt-5 flex items-center justify-center gap-4">
                      <button
                        onClick={onUndoDeck}
                        disabled={!canUndoDeck}
                        className="w-12 h-12 rounded-full bg-white dark:bg-[#1E1E1E] shadow-md border border-neutral-100 dark:border-neutral-800 text-amber-500 disabled:opacity-35 flex items-center justify-center active:scale-95 transition-transform"
                        aria-label={t('chatUndoAria')}
                      >
                        <RotateCcw className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => onRejectFromDeck(currentCard)}
                        className="w-14 h-14 rounded-full bg-white dark:bg-[#1E1E1E] shadow-md border border-neutral-100 dark:border-neutral-800 text-neutral-500 hover:text-[#FF4D4F] flex items-center justify-center active:scale-95 transition-transform"
                        aria-label={t('chatSkipAria')}
                      >
                        <Trash2 className="w-6 h-6" />
                      </button>
                      <button
                        onClick={() => onLikeFromDeck(currentCard)}
                        className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] shadow-lg shadow-[#FB176C]/35 text-white flex items-center justify-center active:scale-95 transition-transform"
                        aria-label={t('chatLikeAria')}
                      >
                        <Heart className="w-7 h-7 fill-white" />
                      </button>
                      <button
                        onClick={() => onSelectUser(currentCard)}
                        className="w-12 h-12 rounded-full bg-white dark:bg-[#1E1E1E] shadow-md border border-neutral-100 dark:border-neutral-800 text-sky-500 flex items-center justify-center active:scale-95 transition-transform"
                        aria-label={t('chatViewProfileTitle')}
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 px-6">
                    <Sparkles className="w-12 h-12 text-[#FB176C] mx-auto mb-3" />
                    <h3 className="text-base font-extrabold text-neutral-900 dark:text-white leading-snug">
                      {t('chatEmptyForYou')}
                    </h3>
                    {canUndoDeck && (
                      <button
                        onClick={onUndoDeck}
                        className="mt-4 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-bold leading-snug shadow-sm"
                      >
                        {t('chatUndo')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );

          return (
            <div
              dir="ltr"
              className={`absolute inset-y-0 left-0 w-[200%] flex ${
                isDraggingChatTab
                  ? 'transition-none'
                  : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
              }`}
              style={{
                transform: `translate3d(calc(${trackBasePercent}% + ${chatDragOffsetPx}px), 0, 0)`,
              }}
            >
              {isRtl ? [forYouPane, messagesPane] : [messagesPane, forYouPane]}
            </div>
          );
        })()}
      </div>

      {/* Matches Modal */}
      {showMatchesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowMatchesModal(false)}
        >
          <div
            className="w-full max-w-[370px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {t('chatMatchesTitle', { count: matches.length })}
              </h3>
              <button
                onClick={() => setShowMatchesModal(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-3 space-y-2 max-h-[60dvh] overflow-y-auto">
              {matches.length === 0 ? (
                <p className="text-xs text-center text-neutral-500 py-6">
                  {t('chatEmptyForYou')}
                </p>
              ) : (
                matches.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setShowMatchesModal(false);
                      onSelectUser(u);
                    }}
                    className={`w-full p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center justify-between ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <div className="flex items-center gap-3">
                      <AvatarWithFrame
                        src={u.avatar}
                        name={u.name}
                        frame={u.frame}
                        vipTier={u.vipTier}
                        hasCustomStoreFrame={u.hasCustomStoreFrame}
                        size="sm"
                        online={isUserActivelyOnline(u, presenceNowMs)}
                      />
                      <div className={isRtl ? 'text-right' : 'text-left'}>
                        <div className="text-xs font-bold text-neutral-900 dark:text-white">
                          {u.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <CountryFlag code={u.countryCode} flag={u.countryFlag} size="xs" />
                          <AgeGenderBadge gender={u.gender} age={u.age} />
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {translateLocationLabel(u.city, t, language)}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#FB176C]">{t('chatOpenProfileBtn')}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* External Send Gift Modal */}
      {effectiveGiftTarget && (
        <SendGiftModal
          targetUser={effectiveGiftTarget}
          pointsBalance={pointsBalance}
          onSelectGift={handleGiftPurchase}
          onOpenWalletTopUp={onOpenWalletTopUp}
          onClose={() => {
            setLocalGiftTarget(null);
            onCloseGiftModalExternal();
          }}
        />
      )}

      {/* Long-Press Delete Chat Thread Confirmation Modal from Main List */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
              {t('chatDeleteChat')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
              {confirmDialog.partnerName}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = confirmDialog;
                  setConfirmDialog(null);
                  onDeleteChat?.(target.threadId);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#FF4D4F] text-white text-xs font-bold leading-snug"
              >
                {t('delete')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold leading-snug"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pull-to-Dismiss Unread Messages Confirmation Modal */}
      {dismissUnreadModalOpen && (
        <div
          dir={dir}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setDismissUnreadModalOpen(false)}
        >
          <div
            className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 text-center shadow-2xl border border-neutral-100 dark:border-neutral-800 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center">
              <CheckCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                تجاهل الرسائل غير المقروءة
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                هل تريد تعيين جميع الرسائل كمقروءة وإخفاء إشعارات الرسائل غير المقروءة؟
              </p>
            </div>
            <div className="pt-1 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDismissUnreadModalOpen(false);
                  void onDismissAllUnread?.();
                }}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all"
              >
                نعم
              </button>
              <button
                type="button"
                onClick={() => setDismissUnreadModalOpen(false)}
                className="flex-1 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-colors"
              >
                لا
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SendGiftModalProps {
  targetUser: UserProfile;
  pointsBalance: number;
  onSelectGift: (gift: VirtualGift) => void;
  onOpenWalletTopUp: () => void;
  onClose: () => void;
}

const SendGiftModal: React.FC<SendGiftModalProps> = ({
  targetUser,
  pointsBalance,
  onSelectGift,
  onOpenWalletTopUp,
  onClose,
}) => {
  const { t, dir } = useI18n();
  const filteredGifts = VIRTUAL_GIFTS.filter((g) => g.category === 'gift');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        dir={dir}
        className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[82dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Gradient Top Bar with Gift Tab */}
        <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 pt-3.5 pb-2.5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-sm font-extrabold leading-snug">
              {t('giftModalTitle', { name: targetUser.name })}
            </h3>
            <button
              onClick={onClose}
              aria-label={t('close')}
              className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1 bg-white/15 p-1 rounded-xl">
            <div className="py-1.5 text-xs font-bold rounded-lg bg-white text-[#FB176C] text-center leading-snug">
              {t('giftTabLabel')}
            </div>
          </div>
        </div>

        {/* 4-column Gift Grid */}
        <div className="p-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-4 gap-2.5">
            {filteredGifts.map((gift) => (
              <button
                key={gift.id}
                onClick={() => onSelectGift(gift)}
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

        {/* Wallet Footer */}
        <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 bg-neutral-50 dark:bg-[#161616]">
          <div className="text-xs font-bold text-neutral-700 dark:text-neutral-200 tabular-nums leading-snug">
            {t('giftCurrentBalance')}{' '}
            <span className="text-[#FB176C] font-extrabold">{pointsBalance} P</span>
          </div>
          <button
            onClick={onOpenWalletTopUp}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-bold leading-snug shadow-xs"
          >
            {t('giftTopUpBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
