import React, { useState, useEffect, useRef } from 'react';
import {
  ChatMessage,
  ChatThread,
  FrameId,
  UserProfile,
  VirtualGift,
} from '../types/app';
import { VIRTUAL_GIFTS, AVATARS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { VipBadge } from './SharedModals';
import { GiftIllustration } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import { RealTimeCallModal } from './RealTimeCallModal';
import {
  subscribeToChatDocumentTyping,
  uploadVoiceMessageAudio,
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
  Image as ImageIcon,
  Send,
  Play,
  Pause,
  X,
  Music,
  Sparkles,
  BadgeCheck,
  Flag,
  Ban,
  Check,
  Trophy,
  Loader2,
} from 'lucide-react';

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

function blobToAudioDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة الملف الصوتي'));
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
      type: 'text' | 'voice' | 'image';
      text?: string;
      voiceDurationSec?: number;
      voiceUrl?: string;
      imageUrl?: string;
    }
  ) => void;
  onSendGift: (targetUser: UserProfile, gift: VirtualGift) => boolean;
  onCloseGiftModalExternal: () => void;
  onOpenWalletTopUp: () => void;
  onSelectUser: (user: UserProfile) => void;
  onLikeFromDeck: (user: UserProfile) => void;
  onRejectFromDeck: (user: UserProfile) => void;
  onUndoDeck: () => void;
  canUndoDeck: boolean;
  onBlockUser: (userId: string) => void;
  onReportUser: (user: UserProfile, reason: string) => void;
  onRequestCameraMic: (onAllowed?: () => void) => boolean;
  onStartCall?: (user: UserProfile, mode: 'voice' | 'video') => void;
  onOpenLeaderboard: () => void;
  isActiveRealChat?: boolean;
  onTypingChange?: (threadId: string, isTyping: boolean) => void;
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
  onSendGift,
  onCloseGiftModalExternal,
  onOpenWalletTopUp,
  onSelectUser,
  onLikeFromDeck,
  onRejectFromDeck,
  onUndoDeck,
  canUndoDeck,
  onBlockUser,
  onReportUser,
  onRequestCameraMic,
  onStartCall,
  onOpenLeaderboard,
  isActiveRealChat = false,
  onTypingChange,
}) => {
  const [subTab, setSubTab] = useState<'messages' | 'foryou'>('messages');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showMatchesModal, setShowMatchesModal] = useState(false);

  // Inside chat states
  const [msgInput, setMsgInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [voiceElapsedSec, setVoiceElapsedSec] = useState(0);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showImagePicker, setShowImagePicker] = useState(false);

  // Fallback local call modal if external signaling handler isn't supplied
  const [callState, setCallState] = useState<{
    mode: 'voice' | 'video';
    user: UserProfile;
  } | null>(null);

  // Send Gift Modal state
  const [localGiftTarget, setLocalGiftTarget] = useState<UserProfile | null>(null);
  const [giftTab, setGiftTab] = useState<'gift' | 'ai-song' | 'frame'>('gift');
  const [giftOverlayAnim, setGiftOverlayAnim] = useState<VirtualGift | null>(null);

  const [docIsPartnerTyping, setDocIsPartnerTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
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
      setIsRecording(false);
      setRecordSeconds(0);
      setPlayingMsgId(null);
      setVoiceProgress(0);
      setVoiceElapsedSec(0);
      setVoiceError(null);
    };
  }, [activeThreadId, onTypingChange]);

  useEffect(() => {
    if (activeThread) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThread?.messages.length, activeThreadId, partnerIsTyping]);

  useEffect(() => {
    if (!isRecording) return;
    const t = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const visibleThreads = threads
    .filter((t) => !blockedIds.includes(t.userId))
    .filter((t) =>
      t.user.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      t.lastMessagePreview.toLowerCase().includes(searchQuery.trim().toLowerCase())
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
    if (!activeThread || !msgInput.trim()) return;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (lastTypingSentRef.current.active) {
      lastTypingSentRef.current = { threadId: activeThread.id, active: false };
      onTypingChange?.(activeThread.id, false);
    }
    onSendMessage(activeThread.id, { type: 'text', text: msgInput.trim() });
    setMsgInput('');
  };

  const startRealVoiceRecording = async () => {
    const thread = activeThreadRef.current;
    if (!thread) return;
    setVoiceError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('متصفحك الحالي لا يدعم تسجيل الرسائل الصوتية');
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

        setIsUploadingVoice(true);
        try {
          const voiceUrl = isActiveRealChatRef.current
            ? await uploadVoiceMessageAudio(targetThread.id, currentUser.id, audioBlob)
            : await blobToAudioDataUrl(audioBlob);

          onSendMessage(targetThread.id, {
            type: 'voice',
            voiceDurationSec: elapsedSec,
            voiceUrl,
          });
        } catch {
          setVoiceError('تعذر حفظ الرسالة الصوتية، حاول تسجيل مقطع أقصر');
        } finally {
          setIsUploadingVoice(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      recorder.start(250);
      setRecordSeconds(0);
      setIsRecording(true);
    } catch {
      setVoiceError('يرجى السماح بالوصول إلى الميكروفون لتسجيل رسالة صوتية');
    }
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
    if (!activeThread || isUploadingVoice) return;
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
      setVoiceError('المقطع الصوتي غير متاح للتشغيل');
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
        setVoiceError('تعذر تشغيل الصوت على هذا المتصفح');
      });
    } catch {
      setPlayingMsgId(null);
    }
  };

  const handleTriggerCall = (mode: 'voice' | 'video') => {
    if (!activeThread) return;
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
      setGiftOverlayAnim(gift);
      setTimeout(() => setGiftOverlayAnim(null), 2400);
    }
  };

  const framePreviewRing = (f?: FrameId) => {
    switch (f) {
      case 'pink-rose':
        return 'border-[#FF6B8B] bg-pink-50 dark:bg-pink-950/30';
      case 'emerald-glow':
        return 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30';
      case 'gold-crown':
        return 'border-amber-500 bg-amber-50 dark:bg-amber-950/30';
      default:
        return 'border-sky-400 bg-sky-50 dark:bg-sky-950/30';
    }
  };

  // INSIDE ACTIVE CHAT VIEW
  if (activeThread) {
    const partner = activeThread.user;
    return (
      <div className="fixed inset-0 z-40 bg-[#FAFAFA] dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
        {/* Pink Chat Top Bar */}
        <header className="bg-[#FF6B8B] text-white pt-safe shadow-sm shrink-0">
          <div className="h-[56px] px-3 flex items-center justify-between relative">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => onSetActiveThreadId(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20 shrink-0"
                aria-label="العودة للرسائل"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={() => onSelectUser(partner)}
                className="flex items-center gap-2.5 min-w-0 text-right"
              >
                <AvatarWithFrame
                  src={partner.avatar}
                  name={partner.name}
                  frame={partner.frame}
                  size="xs"
                  online={Boolean(partner.isOfficialSupport || partner.isOnline === true)}
                  showOfflineDot={!partner.isOfficialSupport}
                  isOfficialSupport={partner.isOfficialSupport}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-sm truncate max-w-[115px]">
                      {partner.name}
                    </span>
                    <CountryFlag code={partner.countryCode} flag={partner.countryFlag} size="xs" />
                  </div>
                  <div className="text-[10px] text-white/90 flex items-center gap-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        partnerIsTyping || partner.isOfficialSupport || partner.isOnline === true
                          ? 'bg-emerald-300'
                          : 'bg-neutral-300/80'
                      }`}
                    />
                    <span>
                      {partnerIsTyping
                        ? 'جاري الكتابة...'
                        : partner.isOfficialSupport || partner.isOnline === true
                        ? 'متصل الآن'
                        : partner.lastSeenLabel || 'غير متصل'}
                    </span>
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => handleTriggerCall('voice')}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20"
                aria-label="مكالمة صوتية"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleTriggerCall('video')}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20"
                aria-label="مكالمة فيديو"
              >
                <Video className="w-4 h-4" />
              </button>
              <button
                onClick={() => setLocalGiftTarget(partner)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20"
                aria-label="إرسال هدية"
              >
                <Gift className="w-4 h-4" />
              </button>
              <button
                onClick={onOpenLeaderboard}
                className="w-9 h-9 rounded-full bg-amber-400/25 border border-amber-200/75 text-amber-100 flex items-center justify-center hover:bg-amber-400/40 transition-colors"
                aria-label="ترتيب إرسال الهدايا"
                title="ترتيب إرسال الهدايا"
              >
                <Trophy className="w-4 h-4 text-amber-200 fill-amber-300/30" />
              </button>
              <button
                onClick={() => setShowChatMenu((v) => !v)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20"
                aria-label="خيارات المحادثة"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {showChatMenu && (
              <div className="absolute left-3 top-14 w-44 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-50 text-neutral-800 dark:text-neutral-100">
                <button
                  onClick={() => {
                    setShowChatMenu(false);
                    onReportUser(partner, 'إساءة في الدردشة');
                  }}
                  className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <Flag className="w-4 h-4 text-amber-500" />
                  <span>إبلاغ عن المستخدم</span>
                </button>
                {!partner.isOfficialSupport && (
                  <button
                    onClick={() => {
                      setShowChatMenu(false);
                      onBlockUser(partner.id);
                      onSetActiveThreadId(null);
                    }}
                    className="w-full px-4 py-2.5 text-xs font-bold text-[#FF4D4F] flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    <Ban className="w-4 h-4" />
                    <span>حظر المستخدم</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {activeThread.messages.map((m) => {
            const isMine = m.senderId === currentUser.id;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
              >
                {m.type === 'gift' ? (
                  <div className="p-3 rounded-2xl bg-gradient-to-l from-[#FF6B8B]/15 to-amber-500/15 border border-[#FF6B8B]/30 flex items-center gap-3 max-w-[82%]">
                    <GiftIllustration giftId={m.giftId || 'gift-heart'} className="w-11 h-11 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold text-[#FF6B8B]">
                        {isMine ? 'أرسلت هدية!' : 'أرسل لك هدية!'}
                      </div>
                      <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                        {m.giftName} ({m.giftCost} P)
                      </div>
                    </div>
                  </div>
                ) : m.type === 'ai-song' ? (
                  <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex items-center gap-3 max-w-[82%]">
                    <div className="w-10 h-10 rounded-xl bg-purple-500 text-white flex items-center justify-center shrink-0">
                      <Music className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-purple-600 dark:text-purple-300">
                        أغنية AI مهداة
                      </div>
                      <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                        {m.songTitle}
                      </div>
                    </div>
                  </div>
                ) : m.type === 'voice' ? (
                  (() => {
                    const isPlayingThis = playingMsgId === m.id;
                    const waveBars = [35, 70, 48, 95, 62, 88, 42, 76, 58, 90, 50, 68];
                    const totalSecs = m.voiceDurationSec || 1;
                    return (
                      <button
                        type="button"
                        onClick={() => handleTogglePlayVoice(m)}
                        className={`px-3.5 py-2.5 rounded-2xl flex items-center gap-3 min-w-[195px] shadow-xs transition-all ${
                          isMine
                            ? 'bg-[#FF6B8B] text-white rounded-br-xs'
                            : 'bg-white dark:bg-[#1E1E1E] text-neutral-800 dark:text-white border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isMine ? 'bg-white/25' : 'bg-[#FF6B8B]/15 text-[#FF6B8B]'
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
                                    ? 'bg-[#FF6B8B]'
                                    : 'bg-[#FF6B8B]/30'
                                }`}
                              />
                            );
                          })}
                        </div>
                        <span className="text-[11px] font-bold tabular-nums shrink-0">
                          {formatTimer(isPlayingThis ? voiceElapsedSec : totalSecs)}
                        </span>
                      </button>
                    );
                  })()
                ) : m.type === 'image' && m.imageUrl ? (
                  <div className="rounded-2xl overflow-hidden max-w-[210px] border border-neutral-200 dark:border-neutral-700 shadow-xs">
                    <img
                      src={m.imageUrl}
                      alt="مرفق صورة"
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className={`px-3.5 py-2.5 rounded-2xl text-sm max-w-[80%] leading-relaxed shadow-xs ${
                      isMine
                        ? 'bg-[#FF6B8B] text-white rounded-br-xs'
                        : 'bg-white dark:bg-[#1E1E1E] text-neutral-800 dark:text-neutral-100 border border-neutral-100 dark:border-neutral-800 rounded-bl-xs'
                    }`}
                  >
                    {m.text}
                  </div>
                )}
                <span className="text-[10px] text-neutral-400 mt-1 px-1">{m.timestamp}</span>
              </div>
            );
          })}
          {partnerIsTyping && (
            <div className="flex flex-col items-end">
              <div className="px-3.5 py-2 rounded-2xl rounded-bl-xs bg-white/90 dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 shadow-2xs flex items-center gap-2">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B8B] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B8B] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B8B] animate-bounce" />
                </span>
                <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  جاري الكتابة...
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Gift Celebration Floating Banner */}
        {giftOverlayAnim && (
          <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center">
            <div className="animate-gift-pop bg-white/95 dark:bg-[#1E1E1E]/95 backdrop-blur-md px-6 py-5 rounded-3xl shadow-2xl border-2 border-[#FF6B8B] flex flex-col items-center">
              <GiftIllustration giftId={giftOverlayAnim.id} className="w-20 h-20" />
              <div className="text-sm font-extrabold text-[#FF6B8B] mt-2">
                تم إرسال {giftOverlayAnim.nameAr}!
              </div>
              <div className="text-xs font-bold text-amber-500 tabular-nums mt-0.5">
                -{giftOverlayAnim.cost} P
              </div>
            </div>
          </div>
        )}

        {/* Image Attachment Picker Drawer */}
        {showImagePicker && (
          <div className="px-4 py-3 bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                اختر صورة لإرسالها
              </span>
              <button onClick={() => setShowImagePicker(false)}>
                <X className="w-4 h-4 text-neutral-400" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[AVATARS.leila, AVATARS.tariq, AVATARS.noor, AVATARS.reem].map((img, i) => (
                <button
                  key={i}
                  onClick={() => {
                    onSendMessage(activeThread.id, { type: 'image', imageUrl: img });
                    setShowImagePicker(false);
                  }}
                  className="aspect-square rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700"
                >
                  <img
                    src={img}
                    alt="صورة"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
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

        {/* Bottom Chat Input Bar */}
        <form
          onSubmit={(e) => {
            if (isRecording) {
              e.preventDefault();
              finishVoiceRecording(false);
              return;
            }
            handleSendText(e);
          }}
          className="px-3 py-2.5 pb-safe bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            disabled={isRecording || isUploadingVoice}
            onClick={() => setShowImagePicker((v) => !v)}
            className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-40 flex items-center justify-center shrink-0"
            aria-label="إرفاق صورة"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isUploadingVoice}
            onClick={handleVoiceToggle}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              isRecording
                ? 'bg-[#FF4D4F] text-white animate-pulse'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
            aria-label={isRecording ? 'إيقاف وإرسال التسجيل الصوتي' : 'تسجيل رسالة صوتية'}
          >
            {isUploadingVoice ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          {isRecording ? (
            <div className="flex-1 px-3 py-2 rounded-full bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#FF4D4F] animate-ping shrink-0" />
                <span className="truncate">جارٍ التسجيل...</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="tabular-nums">{formatTimer(recordSeconds)}</span>
                <button
                  type="button"
                  onClick={() => finishVoiceRecording(true)}
                  className="w-6 h-6 rounded-full bg-white/80 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center"
                  aria-label="إلغاء التسجيل"
                  title="إلغاء"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : isUploadingVoice ? (
            <div className="flex-1 px-4 py-2.5 rounded-full bg-neutral-100 dark:bg-[#121212] text-xs font-bold text-[#FF6B8B] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>جارٍ حفظ الرسالة الصوتية...</span>
            </div>
          ) : (
            <input
              type="text"
              value={msgInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="اكتب رسالتك..."
              className="flex-1 px-4 py-2.5 rounded-full bg-neutral-100 dark:bg-[#121212] text-sm text-neutral-900 dark:text-white focus:outline-none"
            />
          )}

          <button
            type="submit"
            disabled={isUploadingVoice || (!isRecording && !msgInput.trim())}
            className="w-10 h-10 rounded-full bg-[#FF6B8B] disabled:opacity-40 text-white flex items-center justify-center shrink-0"
            aria-label={isRecording ? 'إرسال التسجيل الصوتي' : 'إرسال'}
          >
            <Send className="w-4 h-4" />
          </button>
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
            giftTab={giftTab}
            onChangeTab={setGiftTab}
            onSelectGift={handleGiftPurchase}
            onOpenWalletTopUp={onOpenWalletTopUp}
            onClose={() => {
              setLocalGiftTarget(null);
              onCloseGiftModalExternal();
            }}
            framePreviewRing={framePreviewRing}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Pink Top Header (#FF6B8B) */}
      <header className="bg-[#FF6B8B] text-white pt-safe sticky top-0 z-30 shadow-sm">
        <div className="h-[54px] px-3 flex items-center justify-between">
          {/* Messages & For You Tabs */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSubTab('messages')}
              className={`h-10 px-4 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${
                subTab === 'messages'
                  ? 'bg-white text-[#FF6B8B] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              رسائل
            </button>
            <button
              onClick={() => setSubTab('foryou')}
              className={`relative h-10 px-4 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${
                subTab === 'foryou'
                  ? 'bg-white text-[#FF6B8B] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              <span>لك</span>
              {forYouDeck.length > 0 && (
                <span className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-[#FF4D4F] border border-white" />
              )}
            </button>
          </div>

          {/* Right/Left Action Icons */}
          <div className="flex items-center gap-1">
            {subTab === 'foryou' && (
              <button
                onClick={() => setShowMatchesModal(true)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 relative"
                aria-label="المطابقات"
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
              aria-label="بحث في الرسائل"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المحادثات..."
            className="flex-1 text-xs py-1 bg-transparent text-neutral-900 dark:text-white focus:outline-none"
          />
          <button
            onClick={() => {
              setSearchQuery('');
              setSearchOpen(false);
            }}
          >
            <X className="w-4 h-4 text-neutral-400" />
          </button>
        </div>
      )}

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto pb-20">
        {subTab === 'messages' ? (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {visibleThreads.map((thread) => (
              <div
                key={thread.id}
                role="button"
                tabIndex={0}
                onClick={() => onSetActiveThreadId(thread.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSetActiveThreadId(thread.id);
                  }
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors text-right cursor-pointer"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectUser(thread.user);
                  }}
                  className="relative shrink-0 rounded-full focus:outline-none hover:scale-105 transition-transform"
                  aria-label={`عرض الملف الشخصي لـ ${thread.user.name}`}
                  title="عرض البروفايل"
                >
                  <AvatarWithFrame
                    src={thread.user.avatar}
                    name={thread.user.name}
                    frame={thread.user.frame}
                    size="md"
                    online={Boolean(
                      thread.user.isOfficialSupport || thread.user.isOnline === true
                    )}
                    showOfflineDot={!thread.user.isOfficialSupport}
                    isOfficialSupport={thread.user.isOfficialSupport}
                  />
                  {thread.unreadCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[20px] h-5 px-1 rounded-full bg-[#FF4D4F] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white dark:border-[#1E1E1E] tabular-nums">
                      {thread.unreadCount}
                    </span>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-sm text-neutral-900 dark:text-white truncate max-w-[130px]">
                        {thread.user.name}
                      </span>
                      <CountryFlag code={thread.user.countryCode} flag={thread.user.countryFlag} size="sm" />
                      {thread.user.photoVerified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      )}
                      <VipBadge tier={thread.user.vipTier} compact />
                      {thread.user.isOfficialSupport && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-bold">
                          رسمي
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-neutral-400 whitespace-nowrap shrink-0 tabular-nums">
                      {thread.lastTimestamp}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p
                      className={`text-xs truncate ${
                        thread.isPartnerTyping
                          ? 'font-bold text-[#FF6B8B]'
                          : thread.unreadCount > 0
                          ? 'font-bold text-neutral-800 dark:text-neutral-200'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {thread.isPartnerTyping
                        ? 'جاري الكتابة...'
                        : thread.lastMessageType === 'voice'
                        ? '🎤 رسالة صوتية'
                        : thread.lastMessagePreview}
                    </p>
                    {!thread.user.isOfficialSupport && (
                      <span
                        className={`text-[10px] shrink-0 font-semibold ${
                          thread.user.isOnline === true
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-400'
                        }`}
                      >
                        {thread.user.isOnline === true ? 'متصل' : 'غير متصل'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* "لك" (For You) Swipe/Match Cards */
          <div className="p-4 flex flex-col items-center justify-center min-h-[calc(100dvh-160px)]">
            {currentCard ? (
              <div className="w-full max-w-[360px]">
                <div className="relative rounded-3xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 aspect-[3/4] shadow-xl">
                  <img
                    src={currentCard.avatar}
                    alt={currentCard.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {/* Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                  {/* Report ! Button */}
                  <button
                    onClick={() => onReportUser(currentCard, 'بلاغ من بطاقة المطابقة')}
                    className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/40 backdrop-blur-xs text-white flex items-center justify-center font-extrabold text-sm"
                    aria-label="إبلاغ"
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </button>

                  {/* I ❤️ U Badge */}
                  <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#FF6B8B] text-white text-xs font-extrabold shadow-md">
                    I ❤️ U
                  </div>

                  {/* Card Info */}
                  <div className="absolute bottom-5 inset-x-5 text-white">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl font-extrabold">{currentCard.name}</h3>
                      <CountryFlag code={currentCard.countryCode} flag={currentCard.countryFlag} size="md" />
                      <span className="text-sm font-bold tabular-nums">{currentCard.age}</span>
                      <VipBadge tier={currentCard.vipTier} compact />
                    </div>
                    <p className="text-xs text-white/85 mt-1">
                      {currentCard.city} · {currentCard.distanceLabel}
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
                    aria-label="تراجع"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => onRejectFromDeck(currentCard)}
                    className="w-14 h-14 rounded-full bg-white dark:bg-[#1E1E1E] shadow-md border border-neutral-100 dark:border-neutral-800 text-neutral-500 hover:text-[#FF4D4F] flex items-center justify-center active:scale-95 transition-transform"
                    aria-label="تخطي"
                  >
                    <Trash2 className="w-6 h-6" />
                  </button>
                  <button
                    onClick={() => onLikeFromDeck(currentCard)}
                    className="w-16 h-16 rounded-full bg-[#FF6B8B] shadow-lg shadow-[#FF6B8B]/35 text-white flex items-center justify-center active:scale-95 transition-transform"
                    aria-label="إعجاب"
                  >
                    <Heart className="w-7 h-7 fill-white" />
                  </button>
                  <button
                    onClick={() => onSelectUser(currentCard)}
                    className="w-12 h-12 rounded-full bg-white dark:bg-[#1E1E1E] shadow-md border border-neutral-100 dark:border-neutral-800 text-sky-500 flex items-center justify-center active:scale-95 transition-transform"
                    aria-label="عرض الملف الشخصي"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 px-6">
                <Sparkles className="w-12 h-12 text-[#FF6B8B] mx-auto mb-3" />
                <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                  تصفحت جميع البطاقات المقترحة!
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  يمكنك التراجع عن آخر بطاقة أو تصفح الأعضاء في قسم قريب.
                </p>
                {canUndoDeck && (
                  <button
                    onClick={onUndoDeck}
                    className="mt-4 px-5 py-2.5 rounded-2xl bg-[#FF6B8B] text-white text-xs font-bold"
                  >
                    تراجع عن آخر بطاقة
                  </button>
                )}
              </div>
            )}
          </div>
        )}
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
                المطابقات ({matches.length})
              </h3>
              <button
                onClick={() => setShowMatchesModal(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-3 space-y-2 max-h-[60dvh] overflow-y-auto">
              {matches.length === 0 ? (
                <p className="text-xs text-center text-neutral-500 py-6">
                  اضغط ❤️ على البطاقات في تبويب لك لتحصل على مطابقات!
                </p>
              ) : (
                matches.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setShowMatchesModal(false);
                      onSelectUser(u);
                    }}
                    className="w-full p-2.5 rounded-2xl hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center justify-between text-right"
                  >
                    <div className="flex items-center gap-3">
                      <AvatarWithFrame src={u.avatar} name={u.name} size="sm" online={u.online} />
                      <div>
                        <div className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                          <span>{u.name}</span>
                          <CountryFlag code={u.countryCode} flag={u.countryFlag} size="xs" />
                        </div>
                        <div className="text-[11px] text-neutral-500">{u.city}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#FF6B8B]">فتح الملف</span>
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
          giftTab={giftTab}
          onChangeTab={setGiftTab}
          onSelectGift={handleGiftPurchase}
          onOpenWalletTopUp={onOpenWalletTopUp}
          onClose={() => {
            setLocalGiftTarget(null);
            onCloseGiftModalExternal();
          }}
          framePreviewRing={framePreviewRing}
        />
      )}
    </div>
  );
};

interface SendGiftModalProps {
  targetUser: UserProfile;
  pointsBalance: number;
  giftTab: 'gift' | 'ai-song' | 'frame';
  onChangeTab: (tab: 'gift' | 'ai-song' | 'frame') => void;
  onSelectGift: (gift: VirtualGift) => void;
  onOpenWalletTopUp: () => void;
  onClose: () => void;
  framePreviewRing: (f?: FrameId) => string;
}

const SendGiftModal: React.FC<SendGiftModalProps> = ({
  targetUser,
  pointsBalance,
  giftTab,
  onChangeTab,
  onSelectGift,
  onOpenWalletTopUp,
  onClose,
  framePreviewRing,
}) => {
  const filteredGifts = VIRTUAL_GIFTS.filter((g) => g.category === giftTab);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[82dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pink Top Bar with 3 Tabs */}
        <div className="bg-[#FF6B8B] text-white px-4 pt-3.5 pb-2.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-sm font-extrabold">إرسال هدية إلى {targetUser.name}</h3>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-white/15 p-1 rounded-xl">
            <button
              onClick={() => onChangeTab('gift')}
              className={`py-1.5 text-xs font-bold rounded-lg transition-colors ${
                giftTab === 'gift' ? 'bg-white text-[#FF6B8B]' : 'text-white'
              }`}
            >
              هدية
            </button>
            <button
              onClick={() => onChangeTab('ai-song')}
              className={`py-1.5 text-xs font-bold rounded-lg transition-colors ${
                giftTab === 'ai-song' ? 'bg-white text-[#FF6B8B]' : 'text-white'
              }`}
            >
              أغنية AI
            </button>
            <button
              onClick={() => onChangeTab('frame')}
              className={`py-1.5 text-xs font-bold rounded-lg transition-colors ${
                giftTab === 'frame' ? 'bg-white text-[#FF6B8B]' : 'text-white'
              }`}
            >
              الإطارات
            </button>
          </div>
        </div>

        {/* 4-column Gift Grid */}
        <div className="p-4 overflow-y-auto flex-1">
          {giftTab === 'gift' ? (
            <div className="grid grid-cols-4 gap-2.5">
              {filteredGifts.map((gift) => (
                <button
                  key={gift.id}
                  onClick={() => onSelectGift(gift)}
                  className="p-2 rounded-2xl border border-neutral-100 dark:border-neutral-800 hover:border-[#FF6B8B] bg-neutral-50/70 dark:bg-[#121212] flex flex-col items-center text-center transition-all active:scale-95"
                >
                  <GiftIllustration giftId={gift.id} className="w-11 h-11" />
                  <span className="text-[11px] font-bold text-neutral-800 dark:text-neutral-100 mt-1.5 line-clamp-1">
                    {gift.nameAr}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#FF6B8B] mt-0.5 tabular-nums">
                    {gift.cost} P
                  </span>
                </button>
              ))}
            </div>
          ) : giftTab === 'ai-song' ? (
            <div className="grid grid-cols-2 gap-3">
              {filteredGifts.map((song) => (
                <button
                  key={song.id}
                  onClick={() => onSelectGift(song)}
                  className="p-3 rounded-2xl border border-neutral-100 dark:border-neutral-800 hover:border-[#FF6B8B] bg-neutral-50/70 dark:bg-[#121212] flex items-center gap-3 text-right"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: song.accentColor }}
                  >
                    <Music className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                      {song.nameAr}
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      {song.songMood} · {song.songDuration}
                    </div>
                    <div className="text-[11px] font-extrabold text-[#FF6B8B] tabular-nums mt-0.5">
                      {song.cost} P
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredGifts.map((frm) => (
                <button
                  key={frm.id}
                  onClick={() => onSelectGift(frm)}
                  className="p-3 rounded-2xl border border-neutral-100 dark:border-neutral-800 hover:border-[#FF6B8B] bg-neutral-50/70 dark:bg-[#121212] flex flex-col items-center text-center"
                >
                  <div
                    className={`w-12 h-12 rounded-full border-4 flex items-center justify-center ${framePreviewRing(
                      frm.frameId
                    )}`}
                  >
                    <Check className="w-4 h-4 text-neutral-500" />
                  </div>
                  <div className="text-xs font-bold text-neutral-900 dark:text-white mt-2">
                    {frm.nameAr}
                  </div>
                  <div className="text-[11px] font-extrabold text-[#FF6B8B] tabular-nums mt-0.5">
                    {frm.cost} P
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Wallet Footer */}
        <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-[#161616]">
          <div className="text-xs font-bold text-neutral-700 dark:text-neutral-200 tabular-nums">
            رصيدك الحالي: <span className="text-[#FF6B8B] font-extrabold">{pointsBalance} P</span>
          </div>
          <button
            onClick={onOpenWalletTopUp}
            className="px-4 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-xs font-bold"
          >
            شحن النقاط
          </button>
        </div>
      </div>
    </div>
  );
};
