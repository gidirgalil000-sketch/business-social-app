import React, { useState, useEffect, useRef } from 'react';
import {
  BottleChatMessage,
  BottleChatThread,
  BottleGenderPreference,
  BottleThemeId,
  BottleUserQuotaState,
  DriftBottle,
  ProfileVisitor,
  UserProfile,
  VoiceChatRoom,
  VoiceRoomMessage,
} from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { ActiveVoiceRoomsList } from './ActiveVoiceRoomsList';
import { SuperstarScreen, SuperstarStageState } from './SuperstarScreen';
import { WishBottleExperience } from './WishBottleExperience';
import {
  isOnlineStatusHidden,
  subscribeToVoiceRoomMessages,
} from '../services/firebaseService';
import { useVoiceRoomAudio } from '../hooks/useVoiceRoomAudio';
import { useRegisterBackHandler } from '../utils/backNavigation';
import {
  Mic,
  MicOff,
  Eye,
  X,
  Send,
  Users,
  MapPin,
  Reply,
  LogOut,
  Crown,
  Lock,
  Trophy,
  ChevronLeft,
} from 'lucide-react';

interface DiscoverScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  users: UserProfile[];
  blockedIds: string[];
  voiceRooms: VoiceChatRoom[];
  superstarStage: SuperstarStageState;
  floatingBottles: DriftBottle[];
  mySentBottles: DriftBottle[];
  bottleChats: BottleChatThread[];
  bottleQuotaState: BottleUserQuotaState;
  demoBottleMessagesByChatId: Record<string, BottleChatMessage[]>;
  visitors: ProfileVisitor[];
  isFirebaseMode?: boolean;
  onCreateVoiceRoom: (name: string, topicTag: string) => Promise<VoiceChatRoom | null>;
  onToggleVoiceSeat: (roomId: string, seatIndex: number) => void;
  onToggleVoiceMute?: (roomId: string) => void;
  onLeaveVoiceRoomSeats?: (roomId: string) => void;
  onSendVoiceRoomMessage: (
    roomId: string,
    text: string,
    replyTo?: { sender: string; text: string }
  ) => void;
  onUpdateBottleGenderPreference: (pref: BottleGenderPreference) => Promise<void>;
  onSendBottle: (message: string, themeColor: BottleThemeId) => Promise<void>;
  onCatchBottle: (bottle: DriftBottle) => Promise<void>;
  onTossBackBottle: (bottle: DriftBottle) => Promise<void>;
  onKeepBottle: (bottle: DriftBottle) => Promise<BottleChatThread | null>;
  onDeleteMySentBottle: (bottleId: string) => Promise<void>;
  onSendBottleChatMessage: (chatId: string, text: string) => Promise<void>;
  onRemoveBottleChat: (chatId: string, bottleId: string) => Promise<void>;
  onReportBottleUser: (targetUser: UserProfile, reason: string) => void;
  onBookSuperstarSeat: (tier: 1 | 2 | 3, slotIndex: number, cost: number) => Promise<boolean>;
  onCleanupExpiredSuperstarSeats?: (seatIds: string[]) => void;
  onSelectUser: (user: UserProfile) => void;
  onSelectUserById: (userId: string) => void;
  onRequestCameraMic: (onAllowed?: () => void) => boolean;
  onOpenVipCarousel?: () => void;
  onOpenStore: () => void;
  onToast: (msg: string) => void;
}

type ActiveModal = null | 'superstar' | 'chat-room' | 'create-room' | 'bottle' | 'visitors';

const ROOM_TOPICS = [
  'دردشة عامة',
  'أعمال وتقنية',
  'موسيقى وسهر',
  'ثقافة وكتب',
  'تحديات وألعاب',
];

export const DiscoverScreen: React.FC<DiscoverScreenProps> = ({
  currentUser,
  pointsBalance,
  users,
  blockedIds,
  voiceRooms,
  superstarStage,
  floatingBottles,
  mySentBottles,
  bottleChats,
  bottleQuotaState,
  demoBottleMessagesByChatId,
  visitors,
  isFirebaseMode = false,
  onCreateVoiceRoom,
  onToggleVoiceSeat,
  onToggleVoiceMute,
  onLeaveVoiceRoomSeats,
  onSendVoiceRoomMessage,
  onUpdateBottleGenderPreference,
  onSendBottle,
  onCatchBottle,
  onTossBackBottle,
  onKeepBottle,
  onDeleteMySentBottle,
  onSendBottleChatMessage,
  onRemoveBottleChat,
  onReportBottleUser,
  onBookSuperstarSeat,
  onCleanupExpiredSuperstarSeats,
  onSelectUser,
  onSelectUserById,
  onRequestCameraMic,
  onOpenVipCarousel,
  onOpenStore,
  onToast,
}) => {
  const isVipSubscriber =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  // Active Voice Chat Rooms State (real Firestore or newly created)
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [localRoomSnapshot, setLocalRoomSnapshot] = useState<VoiceChatRoom | null>(null);
  const [roomMessages, setRoomMessages] = useState<VoiceRoomMessage[]>([]);
  const [roomInput, setRoomInput] = useState('');
  const [roomReplyTarget, setRoomReplyTarget] = useState<{ sender: string; text: string } | null>(
    null
  );
  const roomMsgLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Create Voice Room Modal State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState(ROOM_TOPICS[0]);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const activeRoom =
    (activeRoomId ? voiceRooms.find((r) => r.id === activeRoomId) : null) || localRoomSnapshot;

  const mySeatedSeat =
    activeRoom?.seats.find(
      (s) => (s.userId && s.userId === currentUser.id) || s.userName === currentUser.name
    ) || null;

  const {
    connectionState: voiceAudioState,
    micError: voiceAudioMicError,
    isUserSpeaking,
  } = useVoiceRoomAudio({
    active: activeModal === 'chat-room' && Boolean(activeRoom),
    roomId: activeRoom?.id,
    localUserId: currentUser.id,
    localUserName: currentUser.name,
    isSeated: Boolean(mySeatedSeat),
    isMuted: Boolean(mySeatedSeat?.isMuted),
  });

  const closeVoiceRoom = () => {
    if (activeRoom) {
      onLeaveVoiceRoomSeats?.(activeRoom.id);
    }
    setRoomReplyTarget(null);
    setActiveModal(null);
  };

  // Android Back Button handlers for Features modals
  useRegisterBackHandler(
    activeModal === 'chat-room' && roomReplyTarget !== null,
    () => setRoomReplyTarget(null),
    54
  );
  useRegisterBackHandler(
    activeModal !== null && activeModal !== 'bottle',
    () => {
      if (activeModal === 'chat-room') {
        closeVoiceRoom();
      } else {
        setActiveModal(null);
      }
    },
    50
  );

  useEffect(() => {
    if (activeModal !== 'chat-room' || !activeRoomId || !isFirebaseMode) return;
    const unsub = subscribeToVoiceRoomMessages(activeRoomId, setRoomMessages);
    return () => unsub();
  }, [activeModal, activeRoomId, isFirebaseMode]);

  const handleJoinVoiceRoom = (room: VoiceChatRoom) => {
    setActiveRoomId(room.id);
    setLocalRoomSnapshot(room);
    setRoomReplyTarget(null);
    if (!isFirebaseMode) {
      setRoomMessages([
        ...room.initialMessages,
        {
          id: `join-${Date.now()}`,
          sender: 'النظام',
          text: `انضم ${currentUser.name} إلى الغرفة الآن 👋`,
        },
      ]);
    }
    setActiveModal('chat-room');
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || creatingRoom) return;
    setCreatingRoom(true);
    try {
      const created = await onCreateVoiceRoom(newRoomName.trim(), newRoomTopic);
      setNewRoomName('');
      if (created) {
        handleJoinVoiceRoom(created);
      } else {
        setActiveModal(null);
      }
    } finally {
      setCreatingRoom(false);
    }
  };

  const applySeatToggle = (room: VoiceChatRoom, seatIdx: number) => {
    if (isFirebaseMode) {
      onToggleVoiceSeat(room.id, seatIdx);
      return;
    }
    onToggleVoiceSeat(room.id, seatIdx);
    setLocalRoomSnapshot((prev) =>
      prev
        ? {
            ...prev,
            seats: prev.seats.map((s) => {
              if (s.seatIndex === seatIdx) {
                if (!s.userName) {
                  return {
                    ...s,
                    userId: currentUser.id,
                    userName: currentUser.name,
                    avatar: currentUser.avatar,
                    isMuted: false,
                    isSpeaking: true,
                  };
                }
                if ((s.userId && s.userId === currentUser.id) || s.userName === currentUser.name) {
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
              }
              if ((s.userId && s.userId === currentUser.id) || s.userName === currentUser.name) {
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
            }),
          }
        : prev
    );
  };

  const handleToggleSeat = (seatIdx: number) => {
    if (!activeRoom) return;
    const targetSeat = activeRoom.seats.find((s) => s.seatIndex === seatIdx);
    if (!targetSeat) return;

    if (!targetSeat.userName) {
      onRequestCameraMic(() => {
        applySeatToggle(activeRoom, seatIdx);
      });
      return;
    }
    applySeatToggle(activeRoom, seatIdx);
  };

  const handleToggleMySeatMute = () => {
    if (!activeRoom || !mySeatedSeat) return;
    onToggleVoiceMute?.(activeRoom.id);
    if (!isFirebaseMode) {
      setLocalRoomSnapshot((prev) =>
        prev
          ? {
              ...prev,
              seats: prev.seats.map((s) =>
                (s.userId && s.userId === currentUser.id) || s.userName === currentUser.name
                  ? { ...s, isMuted: !s.isMuted, isSpeaking: s.isMuted }
                  : s
              ),
            }
          : prev
      );
    }
  };

  const handleSendRoomMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomInput.trim() || !activeRoom) return;
    const text = roomInput.trim();
    const replySnapshot = roomReplyTarget || undefined;
    if (isFirebaseMode) {
      onSendVoiceRoomMessage(activeRoom.id, text, replySnapshot);
    } else {
      setRoomMessages((prev) => [
        ...prev,
        {
          id: `rm-${Date.now()}`,
          senderId: currentUser.id,
          sender: currentUser.name,
          text,
          replyTo: replySnapshot,
        },
      ]);
    }
    setRoomInput('');
    setRoomReplyTarget(null);
  };

  const cards = [
    {
      id: 'visitors' as const,
      title: 'من زار صفحتي الشخصية',
      subtitle: isVipSubscriber
        ? visitors.length > 0
          ? `${visitors.length} زيارات حديثة`
          : 'لا توجد زيارات حديثة'
        : 'ميزة حصرية لمشتركي VIP',
      gradient: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)',
      icon: <Eye className="w-7 h-7 text-white" />,
      hasLock: !isVipSubscriber,
    },
    {
      id: 'bottle' as const,
      title: 'زجاجة',
      subtitle: 'ارمِ رسالة والتقط أخرى',
      gradient: 'linear-gradient(135deg, #2DD4BF 0%, #0E7490 100%)',
      icon: (
        <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none" aria-hidden="true">
          <rect x="20" y="6" width="8" height="6" rx="1.5" fill="#FDE68A" />
          <path
            d="M19 12H29L33 20V38C33 40.2 31.2 42 29 42H19C16.8 42 15 40.2 15 38V20L19 12Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <rect x="19" y="24" width="10" height="11" rx="2" fill="#2DD4BF" />
        </svg>
      ),
      hasLock: false,
    },
  ];

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Direct Clean Header */}
      <header className="pt-safe px-5 pt-4 pb-2.5 bg-white dark:bg-[#121212] border-b border-neutral-100 dark:border-neutral-800/70">
        <h1 className="text-xl font-extrabold text-neutral-900 dark:text-white">مزايا</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
          أدوات ومزايا تفاعلية مميزة
        </p>
      </header>

      {/* Featured Superstar Banner Card + Balanced 2-Column Cards Grid + Active Voice Chat Rooms List */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
        <div className="grid grid-cols-2 gap-3.5 items-stretch">
          {/* 1. First Card in List: Superstar */}
          <button
            type="button"
            onClick={() => setActiveModal('superstar')}
            style={{
              backgroundImage: 'linear-gradient(135deg, #FF6B8B 0%, #E8436E 58%, #F59E0B 100%)',
            }}
            className="col-span-2 relative rounded-3xl p-4 sm:p-5 text-white flex items-center justify-between gap-3.5 text-right shadow-md hover:opacity-95 active:scale-[0.985] transition-all overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -left-8 w-36 h-36 rounded-full bg-white/15"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 right-16 w-24 h-24 rounded-full bg-amber-200/20"
            />

            <div className="relative flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-xs">
                <Trophy className="w-8 h-8 text-amber-200" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold leading-snug">سوبر ستار</h2>
                <p className="text-[11px] text-white/90 mt-0.5 leading-relaxed">
                  منصة النجوم الذهبية · احجز مقعدك المميز لمدة 7 أيام
                </p>
              </div>
            </div>

            <div className="relative w-9 h-9 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <ChevronLeft className="w-5 h-5 text-white" />
            </div>
          </button>

          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveModal(card.id)}
              style={{ backgroundImage: card.gradient }}
              className="relative rounded-3xl p-4 min-h-[164px] text-white flex flex-col justify-between text-right shadow-md hover:opacity-95 active:scale-[0.98] transition-all overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 -left-6 w-24 h-24 rounded-full bg-white/15"
              />

              <div className="relative flex items-start justify-between gap-2 w-full">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
                  {card.icon}
                </div>
                {card.hasLock && (
                  <span
                    className="w-8 h-8 rounded-full bg-white/25 flex items-center justify-center shrink-0"
                    title="مخصصة لمشتركي VIP و SVIP و ultimate VIP"
                  >
                    <Lock className="w-4 h-4 text-white" />
                  </span>
                )}
              </div>

              <div className="relative pt-3">
                <h2 className="text-sm font-extrabold leading-snug">{card.title}</h2>
                <p className="text-[11px] text-white/90 mt-1 leading-relaxed">{card.subtitle}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Active Voice Chat Rooms List Component */}
        <ActiveVoiceRoomsList
          rooms={voiceRooms}
          onJoinRoom={handleJoinVoiceRoom}
          onCreateRoom={() => {
            setNewRoomName('');
            setNewRoomTopic(ROOM_TOPICS[0]);
            setActiveModal('create-room');
          }}
        />
      </div>

      {/* Create Voice Room Modal */}
      {activeModal === 'create-room' && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="text-base font-extrabold text-neutral-900 dark:text-white flex items-center gap-2">
                <Mic className="w-5 h-5 text-[#FF6B8B]" />
                <span>إنشاء غرفة صوتية جديدة</span>
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoomSubmit} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                  اسم الغرفة الصوتية
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="مثال: سهرة الأصدقاء أو نقاش المشاريع"
                  maxLength={70}
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                  تصنيف الغرفة
                </label>
                <div className="flex flex-wrap gap-2">
                  {ROOM_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setNewRoomTopic(topic)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                        newRoomTopic === topic
                          ? 'bg-[#FF6B8B] text-white border-[#FF6B8B]'
                          : 'bg-neutral-50 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={!newRoomName.trim() || creatingRoom}
                className="w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-50 text-white text-sm font-extrabold shadow-md transition-colors"
              >
                {creatingRoom ? 'جارٍ فتح الغرفة...' : 'بدء الغرفة الآن'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Voice Chat Room Modal */}
      {activeModal === 'chat-room' && activeRoom && (
        <div className="fixed inset-0 z-50 bg-neutral-900 text-white flex flex-col max-w-[430px] mx-auto">
          <div className="pt-safe px-4 py-3 bg-[#4A5568] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold truncate">{activeRoom.name}</h3>
                {voiceAudioState === 'connected' && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 text-[10px] font-bold shrink-0">
                    صوت مباشر
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-white/85">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#FF6B8B]" />
                  <span>{activeRoom.regionTitle}</span>
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="w-3 h-3 text-emerald-300" />
                  <span>{activeRoom.activeCount} متواجد</span>
                </span>
              </div>
            </div>
            <button
              onClick={closeVoiceRoom}
              className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0"
              aria-label="مغادرة الغرفة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 bg-neutral-800/70 space-y-3">
            <div className="grid grid-cols-3 gap-4">
              {activeRoom.seats.map((seat) => {
                const isOccupied = Boolean(seat.userName);
                const isSpeakingNow =
                  isOccupied &&
                  !seat.isMuted &&
                  (isUserSpeaking(seat.userId) ||
                    (!seat.userId && seat.isSpeaking) ||
                    (seat.userName === currentUser.name && isUserSpeaking(currentUser.id)));
                return (
                  <button
                    key={seat.seatIndex}
                    onClick={() => handleToggleSeat(seat.seatIndex)}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <div
                      className={`relative w-16 h-16 rounded-full flex items-center justify-center border-2 transition-all overflow-hidden ${
                        isSpeakingNow
                          ? 'border-[#FF6B8B] ring-3 ring-[#FF6B8B]/50 shadow-[0_0_16px_rgba(255,107,139,0.7)] animate-pulse'
                          : isOccupied
                          ? 'border-neutral-500 bg-neutral-700/60'
                          : 'border-neutral-600 bg-neutral-700/60'
                      }`}
                    >
                      {seat.userName && seat.avatar ? (
                        <AvatarWithFrame src={seat.avatar} name={seat.userName} size="md" />
                      ) : (
                        <Mic className="w-6 h-6 text-neutral-400" />
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-neutral-200 truncate max-w-[85px] flex items-center gap-1">
                      {seat.isMuted && <MicOff className="w-3 h-3 text-rose-400 shrink-0" />}
                      <span className="truncate">{seat.userName || `مقعد ${seat.seatIndex + 1}`}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {voiceAudioMicError && (
              <div className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-bold text-center">
                {voiceAudioMicError}
              </div>
            )}

            {mySeatedSeat && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleToggleMySeatMute}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                    mySeatedSeat.isMuted
                      ? 'bg-rose-500 text-white'
                      : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                  }`}
                >
                  {mySeatedSeat.isMuted ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>تشغيل المايك</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>كتم المايك</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSeat(mySeatedSeat.seatIndex)}
                  className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>النزول من المقعد</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-neutral-900">
            {roomMessages.map((msg) => {
              const clearLongPress = () => {
                if (roomMsgLongPressRef.current) {
                  clearTimeout(roomMsgLongPressRef.current);
                  roomMsgLongPressRef.current = null;
                }
              };
              const startLongPress = () => {
                clearLongPress();
                roomMsgLongPressRef.current = setTimeout(() => {
                  setRoomReplyTarget({ sender: msg.sender, text: msg.text });
                }, 420);
              };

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
                  className="group flex items-center gap-1.5 max-w-[92%]"
                >
                  <div className="text-xs bg-neutral-800/90 rounded-2xl px-3 py-2 flex-1 min-w-0">
                    {msg.replyTo && (
                      <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-black/30 border-r-2 border-[#FF6B8B] text-[11px]">
                        <div className="font-extrabold text-[#FF6B8B] truncate">
                          {msg.replyTo.sender}
                        </div>
                        <div className="text-neutral-300 truncate">{msg.replyTo.text}</div>
                      </div>
                    )}
                    <span className="font-bold text-[#FF6B8B] ml-1.5">{msg.sender}:</span>
                    <span className="text-neutral-100 break-words">{msg.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoomReplyTarget({ sender: msg.sender, text: msg.text })}
                    className="w-7 h-7 rounded-full bg-neutral-800/80 hover:bg-neutral-700 text-neutral-400 hover:text-[#FF6B8B] flex items-center justify-center shrink-0 transition-colors"
                    aria-label="الرد على الرسالة"
                    title="رد"
                  >
                    <Reply className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {roomReplyTarget && (
            <div className="px-3.5 py-2 bg-neutral-800/95 border-t border-neutral-700 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1 border-r-2 border-[#FF6B8B] pr-2">
                <div className="text-[11px] font-extrabold text-[#FF6B8B] truncate">
                  الرد على {roomReplyTarget.sender}
                </div>
                <div className="text-[11px] text-neutral-300 truncate">{roomReplyTarget.text}</div>
              </div>
              <button
                type="button"
                onClick={() => setRoomReplyTarget(null)}
                className="w-6 h-6 rounded-full bg-neutral-700 flex items-center justify-center shrink-0"
                aria-label="إلغاء الرد"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSendRoomMsg}
            className="p-3 pb-safe bg-neutral-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="اكتب رسالة للغرفة..."
              className="flex-1 px-4 py-2.5 rounded-full bg-neutral-700 text-white text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="w-10 h-10 rounded-full bg-[#FF6B8B] flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Superstar Stage Sub-screen */}
      {activeModal === 'superstar' && (
        <SuperstarScreen
          currentUser={currentUser}
          pointsBalance={pointsBalance}
          stageState={superstarStage}
          onBack={() => setActiveModal(null)}
          onOpenStore={() => {
            setActiveModal(null);
            onOpenStore();
          }}
          onSelectUserById={onSelectUserById}
          onBookSeat={onBookSuperstarSeat}
          onCleanupExpiredSeats={onCleanupExpiredSuperstarSeats}
        />
      )}

      {/* Interactive Wish Bottle Experience */}
      <WishBottleExperience
        open={activeModal === 'bottle'}
        currentUser={currentUser}
        users={users}
        blockedIds={blockedIds}
        isFirebaseMode={isFirebaseMode}
        quotaState={bottleQuotaState}
        floatingBottles={floatingBottles}
        mySentBottles={mySentBottles}
        bottleChats={bottleChats}
        demoBottleMessagesByChatId={demoBottleMessagesByChatId}
        onClose={() => setActiveModal(null)}
        onUpdateGenderPreference={onUpdateBottleGenderPreference}
        onSendBottle={onSendBottle}
        onCatchBottle={onCatchBottle}
        onTossBackBottle={onTossBackBottle}
        onKeepBottle={onKeepBottle}
        onDeleteMySentBottle={onDeleteMySentBottle}
        onSendBottleChatMessage={onSendBottleChatMessage}
        onRemoveBottleChat={onRemoveBottleChat}
        onReportBottleUser={onReportBottleUser}
        onSelectUser={(u) => {
          setActiveModal(null);
          onSelectUser(u);
        }}
        onOpenVipCarousel={() => {
          setActiveModal(null);
          onOpenVipCarousel?.();
        }}
        onToast={onToast}
      />

      {/* Profile Visitors Modal */}
      {activeModal === 'visitors' && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl p-5 max-h-[82dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-[#ED8936]" />
                <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                  من زار صفحتي الشخصية
                </h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 mt-2">
              {!isVipSubscriber ? (
                <div className="py-6 px-3 text-center space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-amber-400 via-orange-400 to-[#FF6B8B] text-white flex items-center justify-center shadow-lg">
                    <Crown className="w-8 h-8 fill-white/25" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      ميزة مخصصة لمشتركي VIP
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-[290px] mx-auto">
                      عرض قائمة من زار صفحتك الشخصية متاح فقط لمشتركي باقات VIP و SVIP و ultimate VIP.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        onOpenVipCarousel?.();
                      }}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-amber-500 hover:brightness-105 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                    >
                      <Crown className="w-4 h-4 fill-white/20" />
                      <span>فتح صفحة الاشتراكات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="w-full py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ) : visitors.length === 0 ? (
                <div className="py-12 text-center text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  لا توجد زيارات مسجلة لملفك حتى الآن
                </div>
              ) : (
                visitors.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setActiveModal(null);
                      onSelectUser(v.user);
                    }}
                    className="w-full py-3 flex items-center justify-between text-right"
                  >
                    <div className="flex items-center gap-3">
                      <AvatarWithFrame
                        src={v.user.avatar}
                        name={v.user.name}
                        frame={v.user.frame}
                        size="sm"
                        online={!isOnlineStatusHidden(v.user) && v.user.isOnline === true}
                        showOfflineDot
                      />
                      <div>
                        <div className="text-sm font-bold text-neutral-900 dark:text-white">
                          {v.user.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <CountryFlag code={v.user.countryCode} flag={v.user.countryFlag} size="xs" />
                          <AgeGenderBadge gender={v.user.gender} age={v.user.age} />
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          زار ملفك {v.visitedAt}
                          {v.user.distanceLabel ? ` · ${v.user.distanceLabel}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#FF6B8B]">عرض</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
