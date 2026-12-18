export type VipTierId = 'none' | 'vip' | 'svip' | 'ultimate';

export type Gender = 'male' | 'female';

export type MainTab = 'nearby' | 'chat' | 'discover' | 'contacts' | 'me';

export type FrameId =
  | 'none'
  | 'gold-crown'
  | 'pink-rose'
  | 'royal-diamond'
  | 'emerald-glow'
  | 'flame-vip'
  | 'royal-galaxy'
  | 'vip-wings'
  | 'svip-wings'
  | 'ultimate-wings';

export interface CountryItem {
  code: string;
  nameAr: string;
  nameEn: string;
  flag: string;
  dialCode: string;
  cities: string[];
}

export interface SocialLink {
  platform: 'instagram' | 'snapchat' | 'tiktok' | 'x';
  handle: string;
}

export interface UserProfile {
  id: string;
  numericId: string;
  name: string;
  avatar: string;
  frame: FrameId;
  gender: Gender;
  age: number;
  countryCode: string;
  countryFlag: string;
  countryNameAr: string;
  city: string;
  latitude?: number;
  longitude?: number;
  locationUpdatedAtMs?: number | null;
  isCustomLocation?: boolean;
  lastCustomLocationAtMs?: number | null;
  distanceKm: number;
  distanceLabel: string;
  online: boolean;
  isOnline?: boolean;
  lastActiveMinutes: number;
  lastActiveLabel: string;
  lastSeenLabel?: string;
  lastSeenMs?: number | null;
  lastActiveMs?: number | null;
  bio: string;
  vipTier: VipTierId;
  hasCustomStoreFrame?: boolean;
  subscriptionCount?: number;
  lastSubscribedAtMs?: number | null;
  photoVerified: boolean;
  emailVerified?: boolean;
  socialLinks: SocialLink[];
  zodiac: string;
  heightCm: number;
  relationship: string;
  interests: string[];
  isOfficialSupport?: boolean;
  isBanned?: boolean;
  chatBanUntilMs?: number | null;
  chatBanReason?: string;
  pointsBalance?: number;
  inviteCode?: string;
  invitesCount?: number;
  invitedBy?: string;
  usedInviteCode?: string;
  createdAtMs?: number | null;
  lastDailySpinAtMs?: number | null;
  charismaScore?: number;
  receivedGiftsCount?: number;
  rankScore?: number;
  // Extended Edit Info fields
  photos?: string[];
  interestedIn?: 'ذكر' | 'أنثى' | 'لا أفضلية' | '';
  privacySettings?: {
    showOnline: boolean;
    showDistance: boolean;
    showAge: boolean;
  };
  statusText?: string;
  voiceIntroUrl?: string | null;
  voiceIntroSec?: number | null;
  school?: string;
  schoolVerified?: boolean;
  birthDate?: string;
  heightRange?: string;
  annualIncome?: string;
  jobTitle?: string;
  companyName?: string;
  bodyType?: string;
  appearance?: string;
  hairColor?: string;
  eyeColor?: string;
  bloodType?: string;
  childrenStatus?: string;
  smoking?: string;
  drinking?: string;
  diet?: string;
  education?: string;
  personalityType?: string;
  personalityTraits?: string[];
  styleType?: string;
  linkedAccounts?: {
    phone?: boolean;
    phoneNumber?: string;
    email?: boolean;
    verifiedEmail?: string;
    google?: boolean;
    facebook?: boolean;
    facebookHandle?: string;
    x?: boolean;
    tiktok?: boolean;
    tiktokHandle?: string;
    voiceIntroUrl?: string | null;
    voiceIntroSec?: number | null;
  };
  receivedGifts?: { id: string; giftId: string; nameAr: string; fromName: string; count: number }[];
  myClips?: { id: string; title: string; duration: string; views: number }[];
}

export interface NearbyGroup {
  id: string;
  name: string;
  avatar: string;
  regionHeader: string;
  distanceKm: number;
  memberCount: number;
  maxMembers: number;
  description: string;
  creatorId?: string;
  isPublic?: boolean;
  adminIds?: string[];
  memberIds?: string[];
  bannedIds?: string[];
  joined?: boolean;
}

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface MessageReplyTo {
  id: string;
  senderId: string;
  senderName: string;
  type: ChatMessage['type'];
  text?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  type: 'text' | 'voice' | 'image' | 'video' | 'gift' | 'ai-song' | 'system';
  text?: string;
  voiceDurationSec?: number;
  voiceUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  songTitle?: string;
  timestamp: string;
  status?: MessageStatus;
  reactions?: Record<string, string[]>;
  replyTo?: MessageReplyTo;
  deletedFor?: string[];
}

export interface ChatThread {
  id: string;
  userId: string;
  user: UserProfile;
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageType: 'text' | 'voice' | 'gift' | 'image' | 'video';
  lastSenderId?: string;
  lastMessageStatus?: MessageStatus;
  lastTimestamp: string;
  updatedAtMs?: number;
  isPinned?: boolean;
  isPartnerTyping?: boolean;
  messages: ChatMessage[];
}

export interface VirtualGift {
  id: string;
  nameAr: string;
  cost: number;
  category: 'gift' | 'ai-song' | 'frame';
  accentColor: string;
  frameId?: FrameId;
  songDuration?: string;
  songMood?: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  frame: FrameId;
  countryCode: string;
  countryFlag: string;
  vipTier: VipTierId;
  subscriptionCount?: number;
  totalPoints: number;
}

export interface SearchFilters {
  gender: 'all' | Gender;
  minAge: number | null;
  maxAge: number | null;
  maxDistanceKm: number | null;
  lastActiveHours: number | null;
  photoVerifiedOnly: boolean;
  locationScope: 'all' | 'same-city' | 'same-country';
  countryCode: string;
  city: string;
  zodiac: string;
  minHeight: number | null;
  relationship: string;
  education: string;
  jobQuery: string;
}

export type BottleThemeId =
  | 'ocean-teal'
  | 'sunset-coral'
  | 'amber-sand'
  | 'lavender-twilight'
  | 'mint-breeze';

export type BottleGenderPreference = 'any' | 'male' | 'female';

export type BottleStatus = 'floating' | 'kept' | 'lost';

export interface DriftBottle {
  id: string;
  authorName: string;
  authorFlag: string;
  authorAvatar: string;
  authorId: string;
  authorFrame?: FrameId;
  authorGender?: Gender;
  authorAge?: number;
  authorCountryCode?: string;
  authorVipTier?: VipTierId;
  message: string;
  themeColor?: BottleThemeId;
  status?: BottleStatus;
  keptById?: string;
  keptByName?: string;
  keptByAvatar?: string;
  timestamp: string;
  createdAtMs?: number;
  keptAtMs?: number;
  city: string;
}

export interface BottleUserQuotaState {
  dayKey: string;
  sentCount: number;
  caughtCount: number;
  genderPreference: BottleGenderPreference;
  seenBottleIds: string[];
}

export interface BottleChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  createdAtMs: number;
}

export interface BottleChatThread {
  id: string;
  bottleId: string;
  bottleMessage: string;
  bottleThemeColor: BottleThemeId;
  bottleTimestamp: string;
  bottleCreatedAtMs: number;
  authorId: string;
  catcherId: string;
  partner: UserProfile;
  lastMessagePreview: string;
  lastSenderId: string;
  lastTimestamp: string;
  updatedAtMs: number;
  isRead?: boolean;
  readByIds?: string[];
}

export interface ProfileVisitor {
  id: string;
  user: UserProfile;
  visitedAt: string;
  visitedAtMs?: number;
}

export interface ChatRoomSeat {
  seatIndex: number;
  userId?: string | null;
  userName: string | null;
  avatar: string | null;
  isMuted: boolean;
  isSpeaking: boolean;
  isLocked?: boolean;
}

export interface VoiceRoomMessage {
  id: string;
  senderId?: string;
  sender: string;
  text: string;
  type?: 'text' | 'gift' | 'system';
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  recipientId?: string;
  recipientName?: string;
  replyTo?: {
    sender: string;
    text: string;
  };
}

export interface PermissionState {
  location: 'prompt' | 'granted' | 'denied';
  cameraMic: 'prompt' | 'granted' | 'denied';
  contacts: 'prompt' | 'granted' | 'denied';
}

export interface GooglePlayBillingProduct {
  sku: string;
  tierId: Exclude<VipTierId, 'none'>;
  title: string;
  subtitle: string;
  basePriceUsd: number;
  priceDisplay: string;
  periodLabel: string;
  isOfficialStorePrice?: boolean;
}

export interface VoiceChatRoom {
  id: string;
  hostId?: string;
  name: string;
  avatar: string;
  hostName: string;
  regionTitle: string;
  countryCode: string;
  countryFlag: string;
  activeCount: number;
  topicTag: string;
  isHot?: boolean;
  followerIds?: string[];
  participantIds?: string[];
  kickedUserIds?: string[];
  seats: ChatRoomSeat[];
  initialMessages: VoiceRoomMessage[];
}

export interface UserReport {
  id: string;
  reporterId: string;
  reporterName: string;
  reportedUserId: string;
  reportedUserName: string;
  reportedUserAvatar?: string;
  reportedUserPhotos?: string[];
  reason: string;
  details?: string;
  chatEvidence?: string;
  chatEvidenceCount?: number;
  status: 'new' | 'resolved' | 'dismissed';
  ticketType?: 'abuse' | 'support';
  supportThreadUid?: string;
  adminReply?: string;
  repliedAtMs?: number;
  timestamp: string;
  createdAtMs: number;
}

export interface SupportThreadState {
  uid: string;
  status: 'idle' | 'waiting_admin' | 'replied';
  lastUserMessageText?: string;
  lastUserMessageAtMs: number;
  lastAdminReplyText?: string;
  lastAdminReplyAtMs?: number;
  welcomeBonusMessage?: string;
  welcomeBonusAtMs?: number;
  unreadCount?: number;
  isRead?: boolean;
  userLastReadAtMs?: number;
  updatedAtMs: number;
}

export interface SupportChatMessage extends ChatMessage {
  senderRole: 'user' | 'admin';
  createdAtMs: number;
}

export interface SupportAnnouncement {
  id: string;
  title?: string;
  message: string;
  senderName: string;
  timestamp: string;
  createdAtMs: number;
}

export type CallStatus = 'ringing' | 'accepted' | 'rejected' | 'ended' | 'missed';

export interface CallSession {
  id: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  callerCountryCode: string;
  callerCountryFlag: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar: string;
  roomID: string;
  type: 'voice' | 'video';
  status: CallStatus;
  createdAtMs: number;
}

export interface SystemErrorLog {
  id: string;
  operation: string;
  errorMessage: string;
  userName?: string;
  userId?: string;
  source?: 'auth' | 'firestore' | 'cloudinary' | 'ui' | 'network' | 'runtime';
  timestamp: string;
  createdAtMs: number;
}

