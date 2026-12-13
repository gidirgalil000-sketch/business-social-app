import React, { useEffect, useState } from 'react';
import {
  BottleChatMessage,
  BottleChatThread,
  BottleGenderPreference,
  BottleThemeId,
  BottleUserQuotaState,
  DriftBottle,
  ProfileVisitor,
  UserProfile,
  VirtualGift,
  VoiceChatRoom,
} from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { ActiveVoiceRoomsList } from './ActiveVoiceRoomsList';
import { SuperstarScreen, SuperstarStageState } from './SuperstarScreen';
import { WishBottleExperience } from './WishBottleExperience';
import { DiscoverMiniGamesModal } from './DiscoverMiniGamesModal';
import {
  VoiceRoomGiftMeta,
  VoiceRoomModal,
  VoiceRoomSeatToggleOptions,
} from './VoiceRoomModal';
import type { IncomingGiftCelebrationPayload } from './GiftCelebrationOverlay';
import { isUserActivelyOnline } from '../services/firebaseService';
import { useVoiceRoomAudio } from '../hooks/useVoiceRoomAudio';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';
import {
  Mic,
  Eye,
  X,
  Crown,
  Lock,
  Trophy,
  ChevronLeft,
  Gift,
  BookOpen,
  MessageCircle,
  Coins,
  Dices,
  Brain,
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
  onJoinVoiceRoomPresence?: (
    roomId: string
  ) => Promise<{ ok: boolean; kicked?: boolean; reason?: string }>;
  onKickVoiceRoomUser?: (roomId: string, targetUserId: string) => Promise<boolean>;
  onToggleVoiceSeat: (
    roomId: string,
    seatIndex: number,
    options?: VoiceRoomSeatToggleOptions
  ) => Promise<boolean> | boolean;
  onToggleVoiceSeatLock: (roomId: string, seatIndex: number) => Promise<void> | void;
  onToggleVoiceMute?: (roomId: string) => void;
  onUpdateVoiceRoomName: (roomId: string, newName: string) => Promise<void> | void;
  onToggleVoiceRoomFollow: (roomId: string) => Promise<void> | void;
  onLeaveVoiceRoomSeats?: (roomId: string) => void;
  onSendVoiceRoomMessage: (
    roomId: string,
    text: string,
    replyTo?: { sender: string; text: string },
    giftMeta?: VoiceRoomGiftMeta
  ) => Promise<void> | void;
  onSendVoiceRoomGift: (targetUser: UserProfile, gift: VirtualGift) => boolean;
  onIncomingGiftCelebration?: (payload: IncomingGiftCelebrationPayload) => void;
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
  onOpenLeaderboard?: () => void;
  onToast: (msg: string) => void;
  isTempVoiceBanned?: boolean;
  onOpenTempBanNotice?: () => void;
  onApplyMiniGamePointsDelta?: (delta: number) => Promise<number>;
}

type ActiveModal =
  | null
  | 'superstar'
  | 'chat-room'
  | 'create-room'
  | 'bottle'
  | 'visitors'
  | 'guide'
  | 'dice'
  | 'quiz';

const ROOM_TOPICS = [
  { value: 'دردشة عامة', labelKey: 'roomTopicGeneral' as const },
  { value: 'أعمال وتقنية', labelKey: 'roomTopicBizTech' as const },
  { value: 'موسيقى وسهر', labelKey: 'roomTopicMusic' as const },
  { value: 'ثقافة وكتب', labelKey: 'roomTopicCulture' as const },
  { value: 'تحديات وألعاب', labelKey: 'roomTopicGames' as const },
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
  onJoinVoiceRoomPresence,
  onKickVoiceRoomUser,
  onToggleVoiceSeat,
  onToggleVoiceSeatLock,
  onToggleVoiceMute,
  onUpdateVoiceRoomName,
  onToggleVoiceRoomFollow,
  onLeaveVoiceRoomSeats,
  onSendVoiceRoomMessage,
  onSendVoiceRoomGift,
  onIncomingGiftCelebration,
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
  onOpenLeaderboard,
  onToast,
  isTempVoiceBanned = false,
  onOpenTempBanNotice,
  onApplyMiniGamePointsDelta,
}) => {
  const { t, dir, isRtl } = useI18n();
  const isVipSubscriber =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [voiceRoomsModalOpen, setVoiceRoomsModalOpen] = useState(false);

  // Active Voice Chat Rooms State (real Firestore or newly created)
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [localRoomSnapshot, setLocalRoomSnapshot] = useState<VoiceChatRoom | null>(null);

  // Create Voice Room Modal State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState(ROOM_TOPICS[0].value);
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
    isSeated: Boolean(mySeatedSeat) && !isTempVoiceBanned,
    isMuted: Boolean(mySeatedSeat?.isMuted) || Boolean(isTempVoiceBanned),
  });

  const closeVoiceRoom = () => {
    if (activeRoom) {
      onLeaveVoiceRoomSeats?.(activeRoom.id);
    }
    setActiveModal(null);
    setActiveRoomId(null);
    setLocalRoomSnapshot(null);
  };

  useEffect(() => {
    if (
      activeModal === 'chat-room' &&
      activeRoom &&
      activeRoom.kickedUserIds?.includes(currentUser.id)
    ) {
      setActiveModal(null);
      setActiveRoomId(null);
      setLocalRoomSnapshot(null);
      onToast(t('discoverKickedToast'));
    }
  }, [activeModal, activeRoom, currentUser.id, onToast, t]);

  useEffect(() => {
    if (activeModal !== 'chat-room' || !activeRoom) return;
    const roomIdToLeave = activeRoom.id;
    const handleUnload = () => {
      onLeaveVoiceRoomSeats?.(roomIdToLeave);
    };
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [activeModal, activeRoom?.id, onLeaveVoiceRoomSeats]);

  // Android Back Button handlers for Discover modals & Voice Rooms list screen
  useRegisterBackHandler(
    voiceRoomsModalOpen && activeModal === null,
    () => setVoiceRoomsModalOpen(false),
    45
  );
  useRegisterBackHandler(
    activeModal !== null &&
      activeModal !== 'bottle' &&
      activeModal !== 'chat-room' &&
      activeModal !== 'dice' &&
      activeModal !== 'quiz',
    () => setActiveModal(null),
    50
  );

  const handleJoinVoiceRoom = (room: VoiceChatRoom) => {
    if (room.kickedUserIds?.includes(currentUser.id)) {
      onToast(t('discoverCannotEnterKicked'));
      return;
    }
    setActiveRoomId(room.id);
    setLocalRoomSnapshot(room);
    setActiveModal('chat-room');
    if (onJoinVoiceRoomPresence) {
      void onJoinVoiceRoomPresence(room.id).then((res) => {
        if (!res.ok && res.kicked) {
          setActiveModal(null);
          setActiveRoomId(null);
          setLocalRoomSnapshot(null);
          onToast(res.reason || t('discoverCannotEnterKicked'));
        }
      });
    }
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTempVoiceBanned) {
      onOpenTempBanNotice?.();
      return;
    }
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

  const squareFeatureCards: {
    id: string;
    title: string;
    subtitle: string;
    gradient: string;
    icon: React.ReactNode;
    hasLock?: boolean;
    badgeCount?: number;
    onClick: () => void;
  }[] = [
    {
      id: 'voice-rooms',
      title: t('discoverVoiceCardTitle'),
      subtitle:
        voiceRooms.length > 0
          ? t('discoverVoiceCardLiveSub', { count: voiceRooms.length })
          : t('discoverVoiceCardSub'),
      gradient: 'linear-gradient(135deg, #FF5E7E 0%, #9333EA 100%)',
      icon: <Mic className="w-8 h-8 text-white" />,
      badgeCount: voiceRooms.length,
      onClick: () => setVoiceRoomsModalOpen(true),
    },
    {
      id: 'superstar',
      title: t('superstarCardTitle'),
      subtitle: t('discoverSuperstarShortSub'),
      gradient: 'linear-gradient(135deg, #FF6B8B 0%, #E8436E 55%, #F59E0B 100%)',
      icon: <Trophy className="w-8 h-8 text-amber-200" />,
      onClick: () => setActiveModal('superstar'),
    },
    {
      id: 'visitors',
      title: t('visitorsCardTitle'),
      subtitle: isVipSubscriber
        ? visitors.length > 0
          ? t('visitorsRecentCount', { count: visitors.length })
          : t('visitorsNone')
        : t('visitorsVipOnly'),
      gradient: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)',
      icon: <Eye className="w-8 h-8 text-white" />,
      hasLock: !isVipSubscriber,
      onClick: () => setActiveModal('visitors'),
    },
    {
      id: 'bottle',
      title: t('bottleCardTitle'),
      subtitle: t('bottleCardSubtitle'),
      gradient: 'linear-gradient(135deg, #2DD4BF 0%, #0E7490 100%)',
      icon: (
        <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none" aria-hidden="true">
          <rect x="20" y="6" width="8" height="6" rx="1.5" fill="#FDE68A" />
          <path
            d="M19 12H29L33 20V38C33 40.2 31.2 42 29 42H19C16.8 42 15 40.2 15 38V20L19 12Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <rect x="19" y="24" width="10" height="11" rx="2" fill="#2DD4BF" />
        </svg>
      ),
      onClick: () => setActiveModal('bottle'),
    },
    {
      id: 'leaderboard',
      title: t('leaderboardCardTitle'),
      subtitle: t('discoverLeaderboardShortSub'),
      gradient: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)',
      icon: <Gift className="w-8 h-8 text-amber-200" />,
      onClick: () => onOpenLeaderboard?.(),
    },
    {
      id: 'guide',
      title: t('aboutAppGuideTitle'),
      subtitle: t('discoverGuideShortSub'),
      gradient: 'linear-gradient(135deg, #334155 0%, #1E293B 100%)',
      icon: <BookOpen className="w-8 h-8 text-sky-200" />,
      onClick: () => setActiveModal('guide'),
    },
    {
      id: 'dice',
      title: t('discoverDiceCardTitle'),
      subtitle: t('discoverDiceCardSub'),
      gradient: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 55%, #3730A3 100%)',
      icon: <Dices className="w-8 h-8 text-white" />,
      onClick: () => setActiveModal('dice'),
    },
    {
      id: 'quiz',
      title: t('discoverQuizCardTitle'),
      subtitle: t('discoverQuizCardSub'),
      gradient: 'linear-gradient(135deg, #10B981 0%, #059669 55%, #047857 100%)',
      icon: <Brain className="w-8 h-8 text-white" />,
      onClick: () => setActiveModal('quiz'),
    },
  ];

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Direct Clean Header */}
      <header className="pt-safe-4 px-5 pb-2.5 bg-white dark:bg-[#121212] border-b border-neutral-100 dark:border-neutral-800/70">
        <h1 className="text-xl font-extrabold text-neutral-900 dark:text-white leading-snug">{t('discoverTitle')}</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
          {t('discoverSubtitle')}
        </p>
      </header>

      {/* Uniform 2-Column × 4-Row Square Feature Grid */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
        <div className="grid grid-cols-2 gap-3.5 items-stretch">
          {squareFeatureCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              style={{ backgroundImage: card.gradient }}
              className="aspect-square w-full relative rounded-3xl p-3.5 text-white flex flex-col items-center justify-center text-center shadow-md hover:opacity-95 active:scale-[0.97] transition-all overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-8 -left-8 w-24 h-24 rounded-full bg-white/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -right-8 w-24 h-24 rounded-full bg-white/10"
              />

              {card.hasLock && (
                <span
                  className="absolute top-3 left-3 w-7 h-7 rounded-full bg-black/20 backdrop-blur-xs flex items-center justify-center"
                  title={t('visitorsVipOnly')}
                >
                  <Lock className="w-3.5 h-3.5 text-white" />
                </span>
              )}

              {typeof card.badgeCount === 'number' && card.badgeCount > 0 && (
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-white/25 backdrop-blur-xs text-[10px] font-black text-white tabular-nums leading-snug">
                  {card.badgeCount}
                </span>
              )}

              <div className="relative w-14 h-14 rounded-2xl bg-white/22 backdrop-blur-xs flex items-center justify-center shadow-xs mb-3 shrink-0">
                {card.icon}
              </div>

              <h2 className="relative text-sm font-extrabold leading-snug line-clamp-1 max-w-full px-0.5">
                {card.title}
              </h2>
              <p className="relative text-[11px] text-white/90 mt-1 leading-snug line-clamp-1 max-w-full px-0.5">
                {card.subtitle}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Dedicated Live Voice Chat Rooms Subscreen */}
      {voiceRoomsModalOpen && (
        <div
          dir={dir}
          className="fixed inset-0 z-40 max-w-[430px] mx-auto bg-[#FAFAFA] dark:bg-[#121212] flex flex-col"
        >
          <header className="bg-[#FF6B8B] text-white pt-safe-2 px-4 py-3 flex items-center justify-between gap-2 shadow-sm shrink-0">
            <button
              type="button"
              onClick={() => setVoiceRoomsModalOpen(false)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors shrink-0"
              aria-label={t('back')}
            >
              <ChevronLeft className={`w-5 h-5 text-white ${isRtl ? 'rotate-180' : ''}`} />
            </button>

            <h2 className="text-base font-extrabold text-white truncate px-2">
              {t('discoverVoiceCardTitle')}
            </h2>

            <button
              type="button"
              onClick={() => {
                if (isTempVoiceBanned) {
                  onOpenTempBanNotice?.();
                  return;
                }
                setNewRoomName('');
                setNewRoomTopic(ROOM_TOPICS[0].value);
                setActiveModal('create-room');
              }}
              className="px-3 py-2 rounded-xl bg-white text-[#FF6B8B] text-xs font-extrabold shadow-xs active:scale-95 transition-transform shrink-0 flex items-center gap-1 leading-snug"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>{t('createRoomShortBtn')}</span>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-24">
            <ActiveVoiceRoomsList
              rooms={voiceRooms}
              onJoinRoom={handleJoinVoiceRoom}
              onCreateRoom={() => {
                if (isTempVoiceBanned) {
                  onOpenTempBanNotice?.();
                  return;
                }
                setNewRoomName('');
                setNewRoomTopic(ROOM_TOPICS[0].value);
                setActiveModal('create-room');
              }}
            />
          </div>
        </div>
      )}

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
                <span>{t('createVoiceRoomTitle')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoomSubmit} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                  {t('voiceRoomNameLabel')}
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder={t('voiceRoomNamePlaceholder')}
                  maxLength={70}
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                  {t('voiceRoomTopicLabel')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {ROOM_TOPICS.map((topic) => (
                    <button
                      key={topic.value}
                      type="button"
                      onClick={() => setNewRoomTopic(topic.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors leading-snug ${
                        newRoomTopic === topic.value
                          ? 'bg-[#FF6B8B] text-white border-[#FF6B8B]'
                          : 'bg-neutral-50 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      {t(topic.labelKey)}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={!newRoomName.trim() || creatingRoom}
                className="w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-50 text-white text-sm font-extrabold shadow-md transition-colors leading-snug"
              >
                {creatingRoom ? t('creatingRoom') : t('createVoiceRoomBtn')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Voice Chat Room Modal */}
      {activeModal === 'chat-room' && activeRoom && (
        <VoiceRoomModal
          room={activeRoom}
          currentUser={currentUser}
          pointsBalance={pointsBalance}
          users={users}
          isFirebaseMode={isFirebaseMode}
          demoMessages={activeRoom.initialMessages}
          voiceAudioState={voiceAudioState}
          voiceAudioMicError={voiceAudioMicError}
          isUserSpeaking={isUserSpeaking}
          onClose={closeVoiceRoom}
          onToggleSeat={onToggleVoiceSeat}
          onToggleSeatLock={onToggleVoiceSeatLock}
          onKickUser={onKickVoiceRoomUser}
          onToggleMute={(roomId) => onToggleVoiceMute?.(roomId)}
          onUpdateRoomName={onUpdateVoiceRoomName}
          onToggleFollow={onToggleVoiceRoomFollow}
          onSendMessage={onSendVoiceRoomMessage}
          onSendGift={onSendVoiceRoomGift}
          onIncomingGiftCelebration={onIncomingGiftCelebration}
          onSelectUserById={onSelectUserById}
          onRequestCameraMic={onRequestCameraMic}
          onOpenStore={onOpenStore}
          onToast={onToast}
          isTempVoiceBanned={isTempVoiceBanned}
          onOpenTempBanNotice={onOpenTempBanNotice}
        />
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
                  {t('visitorsModalTitle')}
                </h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                aria-label={t('close')}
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
                    <h4 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                      {t('visitorsVipOnly')}
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed max-w-[290px] mx-auto">
                      {t('visitorsVipPromptDesc')}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        onOpenVipCarousel?.();
                      }}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-amber-500 hover:brightness-105 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98] leading-snug"
                    >
                      <Crown className="w-4 h-4 fill-white/20 shrink-0" />
                      <span>{t('subscribeVipNow')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="w-full py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold leading-snug"
                    >
                      {t('close')}
                    </button>
                  </div>
                </div>
              ) : visitors.length === 0 ? (
                <div className="py-12 text-center text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  {t('visitorsNone')}
                </div>
              ) : (
                visitors.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setActiveModal(null);
                      onSelectUser(v.user);
                    }}
                    className={`w-full py-3 flex items-center justify-between ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <div className="flex items-center gap-3">
                      <AvatarWithFrame
                        src={v.user.avatar}
                        name={v.user.name}
                        frame={v.user.frame}
                        vipTier={v.user.vipTier}
                        size="sm"
                        online={isUserActivelyOnline(v.user)}
                        showOfflineDot
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-neutral-900 dark:text-white">
                            {v.user.name}
                          </span>
                          <VipBadge
                            tier={v.user.vipTier}
                            subscriptionCount={v.user.subscriptionCount}
                            compact
                          />
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <CountryFlag code={v.user.countryCode} flag={v.user.countryFlag} size="xs" />
                          <AgeGenderBadge gender={v.user.gender} age={v.user.age} />
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5 leading-snug">
                          {t('visitorsVisitedAt', { time: v.visitedAt })}
                          {v.user.distanceLabel ? ` · ${v.user.distanceLabel}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#FF6B8B]">{t('viewBtn')}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* About App & User Guide Modal */}
      {activeModal === 'guide' && (
        <div
          dir={dir}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl p-5 max-h-[85dvh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5 text-slate-700 dark:text-sky-300" />
                </div>
                <h3 className="text-base font-extrabold text-neutral-900 dark:text-white leading-snug">
                  {t('aboutAppGuideTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto mt-3.5 space-y-3 pr-0.5">
              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed bg-neutral-50 dark:bg-neutral-800/50 rounded-2xl p-3.5 border border-neutral-100 dark:border-neutral-800">
                {t('aboutAppGuideIntro')}
              </p>

              <div className="rounded-2xl p-3.5 bg-violet-50/70 dark:bg-violet-950/25 border border-violet-100 dark:border-violet-900/40 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                  <Mic className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('guideVoiceRoomsTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                    {t('guideVoiceRoomsDesc')}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl p-3.5 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/40 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('guideFreeChatTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                    {t('guideFreeChatDesc')}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl p-3.5 bg-amber-50/70 dark:bg-amber-950/25 border border-amber-100 dark:border-amber-900/40 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('guidePointsGiftsTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                    {t('guidePointsGiftsDesc')}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl p-3.5 bg-rose-50/70 dark:bg-rose-950/25 border border-rose-100 dark:border-rose-900/40 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FF6B8B]/15 text-[#FF6B8B] flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('guideMembershipsTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                    {t('guideMembershipsDesc')}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="mt-4 w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white text-sm font-extrabold shadow-sm transition-colors leading-snug"
            >
              {t('legalUnderstoodBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Interactive Mini-Games: Dice Challenge & Trivia/Puzzles */}
      <DiscoverMiniGamesModal
        mode={activeModal === 'dice' ? 'dice' : activeModal === 'quiz' ? 'quiz' : null}
        currentUser={currentUser}
        pointsBalance={pointsBalance}
        users={users}
        onApplyPointsDelta={async (delta) =>
          onApplyMiniGamePointsDelta ? onApplyMiniGamePointsDelta(delta) : pointsBalance
        }
        onToast={onToast}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
};
