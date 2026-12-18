import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  deleteUser,
  RecaptchaVerifier,
  linkWithPhoneNumber,
  ConfirmationResult,
  sendEmailVerification,
  FacebookAuthProvider,
  linkWithPopup,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  sendPasswordResetEmail,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getCountFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  limitToLast,
  startAfter,
  endBefore,
  writeBatch,
  runTransaction,
  increment,
  serverTimestamp,
  arrayUnion,
  deleteField,
  Timestamp,
  Unsubscribe,
  DocumentData,
  QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  buildPhotoLikeDocId,
  buildScopedPhotoKey,
  getPhotoKey,
  normalizePhotoUrlForKey,
} from '../utils/photoKey';
import {
  auth,
  db,
  getRememberMePreference,
  setFirebaseAuthPersistenceMode,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type { AppLanguage } from '../i18n/types';
import {
  BottleChatMessage,
  BottleChatThread,
  BottleGenderPreference,
  BottleStatus,
  BottleThemeId,
  BottleUserQuotaState,
  CallSession,
  CallStatus,
  ChatMessage,
  ChatRoomSeat,
  DriftBottle,
  FrameId,
  Gender,
  LeaderboardEntry,
  MessageReplyTo,
  MessageStatus,
  NearbyGroup,
  SupportAnnouncement,
  SupportChatMessage,
  SupportThreadState,
  SystemErrorLog,
  UserProfile,
  UserReport,
  VipTierId,
  VirtualGift,
  VoiceChatRoom,
  VoiceRoomMessage,
} from '../types/app';
import {
  SUPERSTAR_BASE_COST,
  SUPERSTAR_OUTBID_STEP,
  SUPERSTAR_STAY_MS,
  SuperstarSeatUser,
  SuperstarStageState,
} from '../components/SuperstarScreen';
import { buildCallRoomId } from '../config/callsConfig';
import {
  CUSTOM_LOCATION_COOLDOWN_MS,
  isValidCoordinates,
  roundCoordinate,
} from '../utils/geolocation';
import { getNextSubscriptionCount } from '../utils/vipPriority';

export { CUSTOM_LOCATION_COOLDOWN_MS };

export const ADMIN_EMAIL = 'gidirgalil000@gmail.com';

export function isFirebaseAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export interface PrivateAccountData {
  uid: string;
  email?: string;
  ownedFrames: FrameId[];
  claimedTaskIds: string[];
  monthlyChatPackActive: boolean;
  blockedIds: string[];
  friendIds: string[];
  lastReadSupportAtMs?: number;
}

export function getFirebaseAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب مؤقتاً.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تتكون من 6 أحرف على الأقل.';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل في إعدادات Firebase Authentication.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'تم إغلاق نافذة تسجيل الدخول عبر Google قبل إتمام العملية.';
    case 'auth/popup-blocked':
      return 'المتصفح منع نافذة Google المنبثقة. يرجى السماح بالنوافذ المنبثقة.';
    case 'auth/network-request-failed':
      return 'تعذّر الاتصال بالشبكة. تحقق من اتصالك بالإنترنت.';
    case 'auth/too-many-requests':
      return 'محاولات متكررة كثيرة. يرجى الانتظار قليلاً ثم إعادة المحاولة.';
    case 'auth/requires-recent-login':
      return 'لأسباب أمنية، يرجى إعادة تسجيل الدخول ثم حذف الحساب.';
    default:
      return err instanceof Error ? err.message : 'حدث خطأ أثناء المصادقة، حاول مرة أخرى.';
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  rememberMe = getRememberMePreference()
): Promise<FirebaseUser> {
  await setFirebaseAuthPersistenceMode(rememberMe);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

const LOCAL_SYSTEM_ERRORS_KEY = 'biz_local_system_errors_v1';
const SYSTEM_ERRORS_CHANGE_EVENT = 'biz:system-errors-updated';

let systemErrorUserContext: { id?: string; numericId?: string; name?: string } | null = null;
let isLoggingSystemErrorNow = false;
const recentLoggedErrorTimestamps = new Map<string, number>();

export function setSystemErrorLoggerUser(
  user: { id?: string; numericId?: string; name?: string } | null
): void {
  systemErrorUserContext = user
    ? {
        id: typeof user.id === 'string' ? user.id : undefined,
        numericId: typeof user.numericId === 'string' ? user.numericId : undefined,
        name: typeof user.name === 'string' ? user.name : undefined,
      }
    : null;
}

function formatLocalTimestampLabel(ms: number): string {
  try {
    return new Date(ms).toLocaleString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

export function getLocalSystemErrorLogs(): SystemErrorLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_SYSTEM_ERRORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SystemErrorLog => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: String(item.id || ''),
        operation: String(item.operation || 'عملية غير معروفة'),
        errorMessage: String(item.errorMessage || ''),
        userName: typeof item.userName === 'string' ? item.userName : undefined,
        userId: typeof item.userId === 'string' ? item.userId : undefined,
        source: item.source || 'runtime',
        createdAtMs: typeof item.createdAtMs === 'number' ? item.createdAtMs : Date.now(),
        timestamp:
          typeof item.timestamp === 'string' && item.timestamp
            ? item.timestamp
            : formatLocalTimestampLabel(
                typeof item.createdAtMs === 'number' ? item.createdAtMs : Date.now()
              ),
      }))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

function saveLocalSystemErrorLog(entry: SystemErrorLog): void {
  try {
    const current = getLocalSystemErrorLogs().filter((x) => x.id !== entry.id);
    const next = [entry, ...current].slice(0, 50);
    localStorage.setItem(LOCAL_SYSTEM_ERRORS_KEY, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_ERRORS_CHANGE_EVENT));
    }
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

function removeLocalSystemErrorLog(errorId: string): void {
  try {
    const next = getLocalSystemErrorLogs().filter((x) => x.id !== errorId);
    localStorage.setItem(LOCAL_SYSTEM_ERRORS_KEY, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_ERRORS_CHANGE_EVENT));
    }
  } catch {
    // Ignore storage errors
  }
}

function clearLocalSystemErrorLogs(): void {
  try {
    localStorage.removeItem(LOCAL_SYSTEM_ERRORS_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYSTEM_ERRORS_CHANGE_EVENT));
    }
  } catch {
    // Ignore storage errors
  }
}

function extractErrorCodeAndText(error: unknown): { code: string; message: string } {
  let code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  let message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : String(error ?? '');

  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as { code?: unknown; error?: unknown };
      if (!code && typeof parsed.code === 'string') {
        code = parsed.code.toLowerCase();
      }
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        message = parsed.error;
      }
    } catch {
      // ignore JSON parse failure
    }
  }
  return { code, message: message.toLowerCase() };
}

export function isTransientNetworkError(error: unknown): boolean {
  const { code, message } = extractErrorCodeAndText(error);

  const nonRetryCodes = [
    'permission-denied',
    'unauthenticated',
    'invalid-argument',
    'already-exists',
    'not-found',
    'failed-precondition',
    'auth/wrong-password',
    'auth/invalid-credential',
    'auth/invalid-login-credentials',
    'auth/email-already-in-use',
    'auth/weak-password',
    'auth/user-not-found',
    'auth/invalid-email',
    'auth/popup-closed-by-user',
    'auth/popup-blocked',
  ];
  if (nonRetryCodes.some((c) => code.includes(c) || message.includes(c))) {
    return false;
  }
  if (message.includes('يُرجى انتظار رد فريق الدعم')) {
    return false;
  }

  const retryCodes = [
    'unavailable',
    'deadline-exceeded',
    'aborted',
    'internal',
    'resource-exhausted',
    'auth/network-request-failed',
    'auth/timeout',
  ];
  if (retryCodes.some((c) => code.includes(c) || message.includes(c))) {
    return true;
  }

  const networkMessageHints = [
    'network',
    'failed to fetch',
    'load failed',
    'networkerror',
    'offline',
    'timeout',
    'timed out',
    'econnreset',
    'etimedout',
    'connection',
    'unreachable',
    'غير متصل بالإنترنت',
    'انتهت مهلة',
    'تعذّر الاتصال بالشبكة',
    'client is offline',
  ];
  return networkMessageHints.some((hint) => message.includes(hint));
}

export async function withNetworkAutoRetry<T>(
  operationName: string,
  fn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 1000
): Promise<T> {
  let attempt = 0;
  // Total attempts: 1 initial + maxRetries (2) = 3 attempts with 1s interval
  while (true) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= maxRetries || !isTransientNetworkError(error)) {
        throw error;
      }
      attempt += 1;
      console.warn(
        `[Auto-Retry ${attempt}/${maxRetries}] Retrying "${operationName}" in ${delayMs}ms...`,
        error
      );
      await new Promise<void>((resolve) => {
        setTimeout(resolve, delayMs);
      });
    }
  }
}

export async function logSystemError(params: {
  operation: string;
  error: unknown;
  userId?: string;
  userName?: string;
  source?: SystemErrorLog['source'];
}): Promise<void> {
  if (isLoggingSystemErrorNow) return;

  const errorMessage = clampString(formatFirebaseErrorSummary(params.error), 1200, 'Unknown error');
  const operation = clampString(params.operation, 120, 'عملية غير محددة');
  const dedupeKey = `${operation}::${errorMessage.slice(0, 180)}`;
  const nowMs = Date.now();
  const prevTs = recentLoggedErrorTimestamps.get(dedupeKey) || 0;
  if (nowMs - prevTs < 3000) {
    return;
  }
  recentLoggedErrorTimestamps.set(dedupeKey, nowMs);
  if (recentLoggedErrorTimestamps.size > 50) {
    recentLoggedErrorTimestamps.clear();
  }

  const resolvedUserId = clampString(
    params.userId ||
      systemErrorUserContext?.numericId ||
      systemErrorUserContext?.id ||
      auth.currentUser?.uid ||
      '',
    128,
    ''
  );
  const resolvedUserName = clampString(
    params.userName ||
      systemErrorUserContext?.name ||
      auth.currentUser?.displayName ||
      auth.currentUser?.email ||
      '',
    80,
    ''
  );

  const errorDocRef = doc(collection(db, 'system_errors'));
  const localEntry: SystemErrorLog = {
    id: errorDocRef.id,
    operation,
    errorMessage,
    ...(resolvedUserName ? { userName: resolvedUserName } : {}),
    ...(resolvedUserId ? { userId: resolvedUserId } : {}),
    source: params.source || 'runtime',
    createdAtMs: nowMs,
    timestamp: formatLocalTimestampLabel(nowMs),
  };

  isLoggingSystemErrorNow = true;
  try {
    await setDoc(errorDocRef, {
      operation,
      errorMessage,
      userName: resolvedUserName || 'زائر',
      userId: resolvedUserId || 'anonymous',
      source: params.source || 'runtime',
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Fallback to local error buffer when offline, unauthenticated, or blocked by rules
    saveLocalSystemErrorLog(localEntry);
  } finally {
    isLoggingSystemErrorNow = false;
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  rememberMe = getRememberMePreference()
): Promise<FirebaseUser> {
  await setFirebaseAuthPersistenceMode(rememberMe);
  try {
    const cred = await withNetworkAutoRetry('إنشاء حساب بالبريد الإلكتروني', () =>
      createUserWithEmailAndPassword(auth, email.trim(), password)
    );
    return cred.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (
      code !== 'auth/email-already-in-use' &&
      code !== 'auth/weak-password' &&
      code !== 'auth/invalid-email'
    ) {
      void logSystemError({
        operation: 'التسجيل بالبريد الإلكتروني',
        error: err,
        userName: email.trim(),
        source: 'auth',
      });
    }
    throw err;
  }
}

export async function signInWithGooglePopup(
  rememberMe = getRememberMePreference()
): Promise<FirebaseUser> {
  await setFirebaseAuthPersistenceMode(rememberMe);
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function changeUserPasswordInFirestoreAuth(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const cleanCurrent = currentPassword;
  const cleanNew = newPassword;
  if (!cleanCurrent) {
    throw new Error('يرجى إدخال كلمة السر الحالية.');
  }
  if (cleanNew.length < 6) {
    throw new Error('يجب أن تتكون كلمة السر الجديدة من 6 أحرف على الأقل.');
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('يرجى تسجيل الدخول أولاً لتغيير كلمة السر.');
  }

  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  if (!hasPasswordProvider || !user.email) {
    throw new Error('حسابك مسجل عبر Google أو مزود خارجي ولا يستخدم كلمة سر تقليدية.');
  }

  try {
    const credential = EmailAuthProvider.credential(user.email, cleanCurrent);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, cleanNew);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/invalid-login-credentials'
    ) {
      throw new Error('كلمة السر الحالية غير صحيحة.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('كلمة السر الجديدة ضعيفة، يجب أن تتكون من 6 أحرف على الأقل.');
    }
    if (code === 'auth/requires-recent-login') {
      throw new Error('يرجى إعادة تسجيل الدخول ثم المحاولة مرة أخرى.');
    }
    throw new Error(getFirebaseAuthErrorMessage(err));
  }
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getCurrentAuthUserEmail(): string {
  return auth.currentUser?.email?.trim() || '';
}

export async function sendPasswordResetEmailInFirebaseAuth(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail || cleanEmail.length > 254 || !BASIC_EMAIL_REGEX.test(cleanEmail)) {
    throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
  }

  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (code === 'auth/invalid-email') {
      throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
    }
    if (code === 'auth/user-not-found') {
      throw new Error('لا يوجد حساب مسجل بهذا البريد الإلكتروني.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('تم إرسال طلبات كثيرة مؤخراً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('تعذّر الاتصال بالشبكة. تحقق من اتصالك بالإنترنت.');
    }
    throw new Error(getFirebaseAuthErrorMessage(err));
  }
}

export function getChatDocId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, maxLen);
}

function sanitizeStringArray(val: unknown, maxItems: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((s) => s.slice(0, 500))
    .slice(0, maxItems);
}

const ALLOWED_FRAMES: FrameId[] = [
  'none',
  'gold-crown',
  'pink-rose',
  'royal-diamond',
  'emerald-glow',
  'flame-vip',
  'royal-galaxy',
  'vip-wings',
  'svip-wings',
  'ultimate-wings',
];

const ALLOWED_VIPS: VipTierId[] = ['none', 'vip', 'svip', 'ultimate'];

function sanitizeUserPayload(uid: string, user: UserProfile, pointsBalance: number) {
  const safeNumericId = (user.numericId || '').replace(/\D/g, '').slice(0, 16);
  const numericId =
    safeNumericId.length >= 4
      ? safeNumericId
      : String(Math.floor(10000000 + Math.random() * 89999999));

  const frame: FrameId = ALLOWED_FRAMES.includes(user.frame) ? user.frame : 'none';
  const vipTier: VipTierId = ALLOWED_VIPS.includes(user.vipTier) ? user.vipTier : 'none';
  const gender: Gender = user.gender === 'female' ? 'female' : 'male';
  const age = Math.min(120, Math.max(18, Number(user.age) || 18));
  const numericPoints = Number(pointsBalance);
  const safePoints = Number.isFinite(numericPoints)
    ? Math.min(10000000, Math.max(0, Math.round(numericPoints)))
    : 0;
  const rawName = clampString(user.name, 60, 'عضو بزنس').trim();
  const safeName = rawName.length >= 1 ? rawName : 'عضو بزنس';
  const rawCountryCode = clampString(user.countryCode, 4, 'SA').trim();
  const safeCountryCode = rawCountryCode.length >= 2 ? rawCountryCode : 'SA';

  const rawInviteCode = (user.inviteCode || numericId)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  const inviteCode = rawInviteCode.length >= 4 ? rawInviteCode : numericId;

  const payload: Record<string, unknown> = {
    uid,
    numericId,
    inviteCode,
    name: safeName,
    avatar: clampString(user.avatar, 500, ''),
    frame,
    gender,
    age,
    countryCode: safeCountryCode,
    countryFlag: clampString(user.countryFlag, 16, '🇸🇦').trim() || '🇸🇦',
    countryNameAr: clampString(user.countryNameAr, 80, 'السعودية').trim() || 'السعودية',
    city: clampString(user.city, 80, ''),
    bio: clampString(user.bio, 400, ''),
    vipTier,
    hasCustomStoreFrame: Boolean(user.hasCustomStoreFrame),
    pointsBalance: safePoints,
    photoVerified: Boolean(user.photoVerified),
    online: user.isOnline ?? user.online ?? true,
    isOnline: user.isOnline ?? user.online ?? true,
    isDiscoverable: true,
    zodiac: clampString(user.zodiac, 30, 'الميزان'),
    heightCm:
      Number.isFinite(Number(user.heightCm)) && Number(user.heightCm) > 0
        ? Math.min(250, Math.max(0, Math.round(Number(user.heightCm))))
        : 0,
    relationship: clampString(user.relationship, 50, ''),
    interests: sanitizeStringArray(user.interests, 10),
    photos: sanitizeStringArray(user.photos, 9),
    lastActiveLabel: clampString(user.lastActiveLabel, 40, 'على الإنترنت'),
    interestedIn: clampString(user.interestedIn, 30, ''),
    statusText: clampString(user.statusText, 80, ''),
    school: clampString(user.school, 100, ''),
    schoolVerified: Boolean(user.schoolVerified),
    birthDate: clampString(user.birthDate, 20, ''),
    heightRange: clampString(user.heightRange, 30, ''),
    annualIncome: clampString(user.annualIncome, 40, ''),
    jobTitle: clampString(user.jobTitle, 80, ''),
    companyName: clampString(user.companyName, 80, ''),
    bodyType: clampString(user.bodyType, 50, ''),
    appearance: clampString(user.appearance, 50, ''),
    hairColor: clampString(user.hairColor, 40, ''),
    eyeColor: clampString(user.eyeColor, 40, ''),
    bloodType: clampString(user.bloodType, 10, ''),
    childrenStatus: clampString(user.childrenStatus, 50, ''),
    smoking: clampString(user.smoking, 40, ''),
    drinking: clampString(user.drinking, 40, ''),
    diet: clampString(user.diet, 50, ''),
    education: clampString(user.education, 50, ''),
    personalityType: clampString(user.personalityType, 20, ''),
    personalityTraits: sanitizeStringArray(user.personalityTraits, 10),
    styleType: clampString(user.styleType, 50, ''),
    privacySettings: {
      showOnline: user.privacySettings?.showOnline ?? true,
      showDistance: user.privacySettings?.showDistance ?? true,
      showAge: user.privacySettings?.showAge ?? true,
    },
    linkedAccounts: {
      phone: Boolean(user.linkedAccounts?.phone),
      phoneNumber: clampString(user.linkedAccounts?.phoneNumber, 32, ''),
      email: Boolean(user.linkedAccounts?.email),
      verifiedEmail: clampString(user.linkedAccounts?.verifiedEmail, 160, ''),
      google: Boolean(user.linkedAccounts?.google),
      facebook: Boolean(user.linkedAccounts?.facebook),
      facebookHandle: clampString(user.linkedAccounts?.facebookHandle, 120, ''),
      x: Boolean(user.linkedAccounts?.x),
      tiktok: Boolean(user.linkedAccounts?.tiktok),
      tiktokHandle: clampString(user.linkedAccounts?.tiktokHandle, 120, ''),
      ...((): { voiceIntroUrl?: string; voiceIntroSec?: number } => {
        const rawVoiceUrl =
          'voiceIntroUrl' in user ? user.voiceIntroUrl : user.linkedAccounts?.voiceIntroUrl;
        const cleanVoiceUrl =
          typeof rawVoiceUrl === 'string' && rawVoiceUrl.trim().length > 0
            ? rawVoiceUrl.trim().slice(0, 500)
            : '';
        const rawVoiceSec =
          'voiceIntroSec' in user ? user.voiceIntroSec : user.linkedAccounts?.voiceIntroSec;
        const cleanVoiceSec =
          typeof rawVoiceSec === 'number' && Number.isFinite(rawVoiceSec) && rawVoiceSec > 0
            ? Math.min(15, Math.max(1, Math.round(rawVoiceSec)))
            : null;
        return cleanVoiceUrl && cleanVoiceSec !== null
          ? { voiceIntroUrl: cleanVoiceUrl, voiceIntroSec: cleanVoiceSec }
          : {};
      })(),
    },
  };

  if (isValidCoordinates(user.latitude, user.longitude)) {
    payload.latitude = roundCoordinate(user.latitude!);
    payload.longitude = roundCoordinate(user.longitude!);
  }

  return payload;
}

export function mapFirestoreDocToUserProfile(
  uid: string,
  data: Record<string, unknown>,
  isCurrentUser = false
): { user: UserProfile; pointsBalance: number } {
  const photos = Array.isArray(data.photos)
    ? data.photos.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const avatar =
    typeof data.avatar === 'string' && data.avatar.trim().length > 0
      ? data.avatar
      : photos[0] || '';
  const vipTier: VipTierId = ALLOWED_VIPS.includes(data.vipTier as VipTierId)
    ? (data.vipTier as VipTierId)
    : 'none';
  const rawSubCount =
    typeof data.subscriptionCount === 'number' && !isNaN(data.subscriptionCount)
      ? Math.max(0, Math.round(data.subscriptionCount))
      : undefined;
  const subscriptionCount =
    rawSubCount !== undefined ? rawSubCount : vipTier !== 'none' ? 1 : 0;
  const lastSubscribedAtMs =
    data.lastSubscribedAt instanceof Timestamp ? data.lastSubscribedAt.toMillis() : null;
  const privacySettings =
    typeof data.privacySettings === 'object' && data.privacySettings !== null
      ? {
          showOnline: Boolean((data.privacySettings as { showOnline?: boolean }).showOnline ?? true),
          showDistance: Boolean((data.privacySettings as { showDistance?: boolean }).showDistance ?? true),
          showAge: Boolean((data.privacySettings as { showAge?: boolean }).showAge ?? true),
        }
      : { showOnline: true, showDistance: true, showAge: true };

  const rawSessionOpen = data.isOnline === true || data.online === true;
  const nowMs = Date.now();
  const pickValidActivityTs = (val: unknown): number | null => {
    if (!(val instanceof Timestamp)) return null;
    const ms = val.toMillis();
    return Number.isFinite(ms) && ms <= nowMs + 5 * 60 * 1000 ? ms : null;
  };
  const lastActiveTsMs = pickValidActivityTs(data.lastActive);
  const lastSeenTsMs = pickValidActivityTs(data.lastSeen);
  const updatedAtFallbackMs = pickValidActivityTs(data.updatedAt);
  const createdAtFallbackMs = pickValidActivityTs(data.createdAt);
  const activityCandidates = [lastActiveTsMs, lastSeenTsMs].filter(
    (v): v is number => v !== null
  );
  const rawLastSeenMs =
    activityCandidates.length > 0
      ? Math.max(...activityCandidates)
      : createdAtFallbackMs ?? updatedAtFallbackMs;

  const hideForViewer =
    !isCurrentUser && isOnlineStatusHidden({ vipTier, privacySettings });
  const withinActiveWindow =
    rawLastSeenMs !== null && nowMs - rawLastSeenMs <= ONLINE_ACTIVE_WINDOW_MS;
  const isOnline = hideForViewer ? false : rawSessionOpen && withinActiveWindow;
  const lastSeenMs = hideForViewer ? null : rawLastSeenMs;
  const lastActiveMs = hideForViewer ? null : rawLastSeenMs;
  const lastSeenLabel = formatSmartLastSeen(isOnline, lastSeenMs, hideForViewer, nowMs);
  const lastActiveMinutes = hideForViewer
    ? 9999
    : isOnline
    ? 0
    : lastSeenMs !== null
    ? Math.max(0, Math.floor(Math.max(0, nowMs - lastSeenMs) / 60000))
    : 9999;
  const pointsBalance =
    typeof data.pointsBalance === 'number' && !isNaN(data.pointsBalance)
      ? data.pointsBalance
      : 0;

  const rawLat = typeof data.latitude === 'number' ? data.latitude : undefined;
  const rawLng = typeof data.longitude === 'number' ? data.longitude : undefined;
  const hasValidCoords = isValidCoordinates(rawLat, rawLng);
  const locationUpdatedAtMs =
    data.locationUpdatedAt instanceof Timestamp ? data.locationUpdatedAt.toMillis() : null;
  const isCustomLocation = Boolean(data.isCustomLocation);
  const lastCustomLocationAtMs =
    data.lastCustomLocationAt instanceof Timestamp ? data.lastCustomLocationAt.toMillis() : null;

  const numericId = typeof data.numericId === 'string' ? data.numericId : '100000';
  const inviteCode =
    typeof data.inviteCode === 'string' && data.inviteCode.trim().length >= 4
      ? data.inviteCode.trim()
      : numericId;
  const invitesCount =
    typeof data.invitesCount === 'number' && !isNaN(data.invitesCount)
      ? Math.max(0, Math.round(data.invitesCount))
      : 0;
  const invitedBy =
    typeof data.invitedBy === 'string' && data.invitedBy.trim().length > 0
      ? data.invitedBy.trim()
      : undefined;
  const usedInviteCode =
    typeof data.usedInviteCode === 'string' && data.usedInviteCode.trim().length > 0
      ? data.usedInviteCode.trim()
      : undefined;
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null;
  const lastDailySpinAtMs =
    data.lastDailySpinAt instanceof Timestamp ? data.lastDailySpinAt.toMillis() : null;

  const cityName = typeof data.city === 'string' ? data.city : '';
  const countryNameAr = typeof data.countryNameAr === 'string' ? data.countryNameAr : 'السعودية';

  const user: UserProfile = {
    id: uid,
    numericId,
    inviteCode,
    invitesCount,
    invitedBy,
    usedInviteCode,
    createdAtMs,
    lastDailySpinAtMs,
    name: typeof data.name === 'string' ? data.name : 'عضو بزنس',
    avatar,
    frame: ALLOWED_FRAMES.includes(data.frame as FrameId) ? (data.frame as FrameId) : 'none',
    gender: data.gender === 'female' ? 'female' : 'male',
    age: typeof data.age === 'number' ? data.age : 20,
    countryCode: typeof data.countryCode === 'string' ? data.countryCode : 'SA',
    countryFlag: typeof data.countryFlag === 'string' ? data.countryFlag : '🇸🇦',
    countryNameAr,
    city: cityName,
    latitude: hasValidCoords ? rawLat : undefined,
    longitude: hasValidCoords ? rawLng : undefined,
    locationUpdatedAtMs,
    isCustomLocation,
    lastCustomLocationAtMs,
    distanceKm: isCurrentUser ? 0 : 1,
    distanceLabel: isCurrentUser ? '0km' : cityName.trim() || countryNameAr || 'غير محدد',
    online: isOnline,
    isOnline,
    lastActiveMinutes,
    lastSeenMs,
    lastActiveMs,
    lastSeenLabel,
    lastActiveLabel: lastSeenLabel,
    bio: typeof data.bio === 'string' ? data.bio : '',
    vipTier,
    hasCustomStoreFrame: Boolean(data.hasCustomStoreFrame),
    subscriptionCount,
    lastSubscribedAtMs,
    photoVerified: Boolean(data.photoVerified),
    emailVerified: Boolean((data.linkedAccounts as { email?: boolean } | undefined)?.email),
    socialLinks: [],
    zodiac: typeof data.zodiac === 'string' ? data.zodiac : 'الميزان',
    heightCm: typeof data.heightCm === 'number' && data.heightCm > 0 ? data.heightCm : 0,
    relationship: typeof data.relationship === 'string' ? data.relationship : '',
    interests: Array.isArray(data.interests)
      ? data.interests.filter((x): x is string => typeof x === 'string')
      : [],
    photos: photos.length > 0 ? photos : avatar ? [avatar] : [],
    interestedIn:
      data.interestedIn === 'ذكر' ||
      data.interestedIn === 'أنثى' ||
      data.interestedIn === 'لا أفضلية'
        ? data.interestedIn
        : '',
    privacySettings,
    statusText: typeof data.statusText === 'string' ? data.statusText : '',
    voiceIntroUrl: (() => {
      const linked =
        typeof data.linkedAccounts === 'object' && data.linkedAccounts !== null
          ? (data.linkedAccounts as Record<string, unknown>)
          : null;
      const raw =
        typeof data.voiceIntroUrl === 'string'
          ? data.voiceIntroUrl
          : typeof linked?.voiceIntroUrl === 'string'
          ? linked.voiceIntroUrl
          : '';
      return raw.trim() || null;
    })(),
    voiceIntroSec: (() => {
      const linked =
        typeof data.linkedAccounts === 'object' && data.linkedAccounts !== null
          ? (data.linkedAccounts as Record<string, unknown>)
          : null;
      const raw =
        typeof data.voiceIntroSec === 'number' && Number.isFinite(data.voiceIntroSec)
          ? data.voiceIntroSec
          : typeof linked?.voiceIntroSec === 'number' && Number.isFinite(linked.voiceIntroSec)
          ? linked.voiceIntroSec
          : null;
      return raw && raw > 0 ? Math.min(15, Math.max(1, Math.round(raw))) : null;
    })(),
    school: typeof data.school === 'string' ? data.school : '',
    schoolVerified: Boolean(data.schoolVerified),
    birthDate: typeof data.birthDate === 'string' ? data.birthDate : undefined,
    heightRange: typeof data.heightRange === 'string' ? data.heightRange : undefined,
    annualIncome: typeof data.annualIncome === 'string' ? data.annualIncome : undefined,
    jobTitle: typeof data.jobTitle === 'string' ? data.jobTitle : undefined,
    companyName: typeof data.companyName === 'string' ? data.companyName : undefined,
    bodyType: typeof data.bodyType === 'string' ? data.bodyType : undefined,
    appearance: typeof data.appearance === 'string' ? data.appearance : undefined,
    hairColor: typeof data.hairColor === 'string' ? data.hairColor : undefined,
    eyeColor: typeof data.eyeColor === 'string' ? data.eyeColor : undefined,
    bloodType: typeof data.bloodType === 'string' ? data.bloodType : undefined,
    childrenStatus: typeof data.childrenStatus === 'string' ? data.childrenStatus : undefined,
    smoking: typeof data.smoking === 'string' ? data.smoking : undefined,
    drinking: typeof data.drinking === 'string' ? data.drinking : undefined,
    diet: typeof data.diet === 'string' ? data.diet : undefined,
    education: typeof data.education === 'string' ? data.education : undefined,
    personalityType: typeof data.personalityType === 'string' ? data.personalityType : undefined,
    personalityTraits: Array.isArray(data.personalityTraits)
      ? data.personalityTraits.filter((x): x is string => typeof x === 'string')
      : undefined,
    styleType: typeof data.styleType === 'string' ? data.styleType : undefined,
    linkedAccounts:
      typeof data.linkedAccounts === 'object' && data.linkedAccounts !== null
        ? {
            phone: Boolean((data.linkedAccounts as Record<string, unknown>).phone),
            phoneNumber:
              typeof (data.linkedAccounts as Record<string, unknown>).phoneNumber === 'string'
                ? String((data.linkedAccounts as Record<string, unknown>).phoneNumber)
                : '',
            email: Boolean((data.linkedAccounts as Record<string, unknown>).email),
            verifiedEmail:
              typeof (data.linkedAccounts as Record<string, unknown>).verifiedEmail === 'string'
                ? String((data.linkedAccounts as Record<string, unknown>).verifiedEmail)
                : '',
            google: Boolean((data.linkedAccounts as Record<string, unknown>).google),
            facebook: Boolean((data.linkedAccounts as Record<string, unknown>).facebook),
            facebookHandle:
              typeof (data.linkedAccounts as Record<string, unknown>).facebookHandle === 'string'
                ? String((data.linkedAccounts as Record<string, unknown>).facebookHandle)
                : '',
            x: Boolean((data.linkedAccounts as Record<string, unknown>).x),
            tiktok: Boolean((data.linkedAccounts as Record<string, unknown>).tiktok),
            tiktokHandle:
              typeof (data.linkedAccounts as Record<string, unknown>).tiktokHandle === 'string'
                ? String((data.linkedAccounts as Record<string, unknown>).tiktokHandle)
                : '',
            voiceIntroUrl:
              typeof (data.linkedAccounts as Record<string, unknown>).voiceIntroUrl === 'string'
                ? String((data.linkedAccounts as Record<string, unknown>).voiceIntroUrl).trim() || null
                : null,
            voiceIntroSec:
              typeof (data.linkedAccounts as Record<string, unknown>).voiceIntroSec === 'number' &&
              Number.isFinite((data.linkedAccounts as Record<string, unknown>).voiceIntroSec)
                ? Math.min(
                    15,
                    Math.max(
                      1,
                      Math.round(Number((data.linkedAccounts as Record<string, unknown>).voiceIntroSec))
                    )
                  )
                : null,
          }
        : {
            phone: false,
            phoneNumber: '',
            email: false,
            verifiedEmail: '',
            google: false,
            facebook: false,
            facebookHandle: '',
            x: false,
            tiktok: false,
            tiktokHandle: '',
            voiceIntroUrl: null,
            voiceIntroSec: null,
          },
    isBanned: Boolean(data.isBanned),
    chatBanUntilMs:
      data.chatBanUntil instanceof Timestamp
        ? data.chatBanUntil.toMillis()
        : typeof data.chatBanUntil === 'number' && Number.isFinite(data.chatBanUntil)
        ? data.chatBanUntil
        : null,
    chatBanReason: typeof data.chatBanReason === 'string' ? data.chatBanReason : '',
    pointsBalance,
    rankScore: 100 + Math.round(pointsBalance / 10),
  };

  return { user, pointsBalance };
}

export async function fetchUserProfile(
  uid: string
): Promise<{ user: UserProfile; pointsBalance: number } | null> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;
    const rawData = snap.data() as Record<string, unknown>;
    const mapped = mapFirestoreDocToUserProfile(uid, rawData, true);
    if (
      typeof rawData.inviteCode !== 'string' ||
      rawData.inviteCode.trim().length < 4
    ) {
      const backfillPatch: Record<string, unknown> = {
        inviteCode: mapped.user.inviteCode || mapped.user.numericId,
        updatedAt: serverTimestamp(),
      };
      if (typeof rawData.invitesCount !== 'number') {
        backfillPatch.invitesCount = 0;
      }
      void updateDoc(userRef, backfillPatch).catch(() => {});
    }
    return mapped;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export const NEW_USER_WELCOME_POINTS = 100;
export const WELCOME_BONUS_TASK_ID = 'welcome-bonus-100p';
export const WELCOME_SUPPORT_BONUS_MESSAGE =
  'أهلاً بك في تطبيق بزنس! لقد حصلت على 100 نقطة مجانية كهدية ترحيبية لاستكشاف التطبيق وإرسال الهدايا. يمكنك كسب المزيد مجاناً يومياً عبر عجلة الحظ أو مشاهدة الإعلانات من صفحة مزايا';

export async function createUserProfileInFirestore(
  uid: string,
  email: string,
  user: UserProfile
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/account`;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  const userPayload = sanitizeUserPayload(uid, user, 0);
  const resolvedInviteCode = String(userPayload.inviteCode || userPayload.numericId);

  const newUserDoc: Record<string, unknown> = {
    ...userPayload,
    inviteCode: resolvedInviteCode,
    invitesCount: 0,
    online: true,
    isOnline: true,
    lastActiveLabel: 'على الإنترنت الآن',
    lastActive: serverTimestamp(),
    lastSeen: serverTimestamp(),
    pointsBalance: 0,
    subscriptionCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const privateDoc: Record<string, unknown> = {
    uid,
    email: clampString(email, 200),
    ownedFrames: ['none'],
    claimedTaskIds: [WELCOME_BONUS_TASK_ID],
    monthlyChatPackActive: false,
    blockedIds: [],
    friendIds: [],
    updatedAt: serverTimestamp(),
  };

  const sendSupportWelcomeMessage = async () => {
    await setDoc(
      doc(db, 'supportThreads', uid),
      {
        uid,
        userName: clampString(user.name, 60, 'عضو'),
        userAvatar: clampString(user.avatar, 500, ''),
        status: 'replied',
        welcomeBonusMessage: WELCOME_SUPPORT_BONUS_MESSAGE,
        welcomeBonusAt: serverTimestamp(),
        lastAdminReplyText: WELCOME_SUPPORT_BONUS_MESSAGE,
        lastAdminReplyAt: serverTimestamp(),
        unreadCount: 1,
        isRead: false,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch((supportErr) => {
      console.warn('[createUserProfileInFirestore] Support welcome message skipped:', supportErr);
    });
  };

  try {
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      const mismatchErr = new Error('unauthenticated: جلسة المصادقة غير مطابقة لمعرّف المستخدم.');
      (mismatchErr as Error & { code?: string }).code = 'unauthenticated';
      throw mismatchErr;
    }

    return await withNetworkAutoRetry('إنشاء الحساب وحفظ البيانات', async () => {
      await auth.currentUser!.getIdToken().catch(() => {});

      const [existingUserSnap, existingPrivSnap] = await Promise.all([
        getDoc(userRef).catch(() => null),
        getDoc(privateRef).catch(() => null),
      ]);

      let finalPointsBalance = NEW_USER_WELCOME_POINTS;

      if (!existingUserSnap?.exists() && !existingPrivSnap?.exists()) {
        const batch = writeBatch(db);
        batch.set(userRef, newUserDoc);
        batch.set(privateRef, privateDoc);
        await batch.commit();

        // New user creation rules cap initial pointsBalance at 50; grant the 100P welcome bonus via owner patch
        await updateDoc(userRef, {
          pointsBalance: NEW_USER_WELCOME_POINTS,
          updatedAt: serverTimestamp(),
        });
        await sendSupportWelcomeMessage();
      } else {
        const existingData = existingUserSnap?.exists()
          ? (existingUserSnap.data() as Record<string, unknown>)
          : null;
        const existingPoints =
          existingData && typeof existingData.pointsBalance === 'number' && !isNaN(existingData.pointsBalance)
            ? existingData.pointsBalance
            : 0;
        const existingClaimed = existingPrivSnap?.exists()
          ? sanitizeStringArray((existingPrivSnap.data() as Record<string, unknown>).claimedTaskIds, 50)
          : [];
        const shouldGrantWelcomeBonus =
          !existingUserSnap?.exists() ||
          (!existingClaimed.includes(WELCOME_BONUS_TASK_ID) && existingPoints === 0);

        if (existingUserSnap?.exists()) {
          finalPointsBalance = shouldGrantWelcomeBonus ? NEW_USER_WELCOME_POINTS : existingPoints;
          await updateUserProfileInFirestore(uid, user, finalPointsBalance);
        } else {
          await setDoc(userRef, newUserDoc);
          await updateDoc(userRef, {
            pointsBalance: NEW_USER_WELCOME_POINTS,
            updatedAt: serverTimestamp(),
          });
        }

        if (!existingPrivSnap?.exists()) {
          await setDoc(privateRef, privateDoc);
        } else {
          await updateUserPrivateInFirestore(uid, {
            email: clampString(email, 200),
            ...(shouldGrantWelcomeBonus
              ? { claimedTaskIds: [...existingClaimed, WELCOME_BONUS_TASK_ID] }
              : {}),
          });
        }

        if (shouldGrantWelcomeBonus) {
          await sendSupportWelcomeMessage();
        }
      }

      return {
        ...user,
        id: uid,
        pointsBalance: finalPointsBalance,
        inviteCode: resolvedInviteCode,
        invitesCount: 0,
        createdAtMs: Date.now(),
      };
    });
  } catch (error) {
    const rawCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : 'unknown';
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error('[createUserProfileInFirestore] Failed:', {
      code: rawCode,
      message: rawMessage,
      uid,
      authUid: auth.currentUser?.uid ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      error,
    });
    void logSystemError({
      operation: 'التسجيل وإنشاء الحساب',
      error,
      userId: user.numericId || uid,
      userName: user.name || email,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.CREATE, `${userPath} & ${privatePath}`);
  }
}

const REQUIRED_USER_DOC_KEYS = [
  'uid', 'numericId', 'name', 'avatar', 'frame', 'gender', 'age',
  'countryCode', 'countryFlag', 'countryNameAr', 'city', 'bio',
  'vipTier', 'pointsBalance', 'photoVerified', 'online', 'isDiscoverable',
  'createdAt', 'updatedAt',
];

const ALLOWED_USER_DOC_KEYS = new Set([
  ...REQUIRED_USER_DOC_KEYS,
  'hasCustomStoreFrame',
  'isOnline', 'lastActive', 'lastSeen', 'isBanned', 'chatBanUntil', 'chatBanReason', 'zodiac', 'heightCm', 'relationship',
  'interests', 'photos', 'lastActiveLabel', 'interestedIn', 'statusText',
  'school', 'schoolVerified', 'birthDate', 'heightRange', 'annualIncome',
  'jobTitle', 'companyName', 'bodyType', 'appearance', 'hairColor', 'eyeColor',
  'bloodType', 'childrenStatus', 'smoking', 'drinking', 'diet', 'education',
  'personalityType', 'personalityTraits', 'styleType', 'privacySettings',
  'linkedAccounts', 'inviteCode', 'invitesCount', 'invitedBy', 'usedInviteCode',
  'subscriptionCount', 'lastSubscribedAt',
  'lastDailySpinAt', 'latitude', 'longitude', 'locationUpdatedAt',
  'isCustomLocation', 'lastCustomLocationAt',
]);

export async function updateUserProfileInFirestore(
  uid: string,
  user: UserProfile,
  pointsBalance: number
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const payload = sanitizeUserPayload(uid, user, pointsBalance);

  try {
    return await withNetworkAutoRetry('حفظ الملف الشخصي', async () => {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ...payload,
        pointsBalance: 0,
        lastActive: serverTimestamp(),
        lastSeen: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingData = snap.data() as Record<string, unknown>;
    if (
      payload.latitude === undefined &&
      isValidCoordinates(
        typeof existingData.latitude === 'number' ? existingData.latitude : undefined,
        typeof existingData.longitude === 'number' ? existingData.longitude : undefined
      )
    ) {
      payload.latitude = roundCoordinate(existingData.latitude as number);
      payload.longitude = roundCoordinate(existingData.longitude as number);
    }

    const hasAllRequired = REQUIRED_USER_DOC_KEYS.every((k) => k in existingData);
    const hasUnknownKeys = Object.keys(existingData).some((k) => !ALLOWED_USER_DOC_KEYS.has(k));
    const hasValidUid = existingData.uid === uid;
    const hasValidNumericId =
      typeof existingData.numericId === 'string' &&
      /^[0-9]{4,16}$/.test(existingData.numericId);
    const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;
    const hasValidInviteCode =
      !('inviteCode' in existingData) ||
      (typeof existingData.inviteCode === 'string' &&
        existingData.inviteCode.length >= 4 &&
        existingData.inviteCode.length <= 32);
    const hasValidInvitesCount =
      !('invitesCount' in existingData) ||
      (typeof existingData.invitesCount === 'number' &&
        Number.isFinite(existingData.invitesCount) &&
        existingData.invitesCount >= 0 &&
        existingData.invitesCount <= 1000000);
    const hasValidInvitedBy =
      !('invitedBy' in existingData) ||
      (typeof existingData.invitedBy === 'string' &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(existingData.invitedBy));
    const hasValidUsedInviteCode =
      !('usedInviteCode' in existingData) ||
      (typeof existingData.usedInviteCode === 'string' &&
        existingData.usedInviteCode.length <= 32);
    const hasValidVipTier = ALLOWED_VIPS.includes(existingData.vipTier as VipTierId);
    const hasValidPointsBalance =
      typeof existingData.pointsBalance === 'number' &&
      Number.isFinite(existingData.pointsBalance) &&
      existingData.pointsBalance >= 0 &&
      existingData.pointsBalance <= 10000000;
    const hasValidPhotoVerified = typeof existingData.photoVerified === 'boolean';
    const hasValidHasCustomStoreFrame =
      !('hasCustomStoreFrame' in existingData) ||
      typeof existingData.hasCustomStoreFrame === 'boolean';
    const hasValidSubscriptionCount =
      !('subscriptionCount' in existingData) ||
      (typeof existingData.subscriptionCount === 'number' &&
        Number.isFinite(existingData.subscriptionCount) &&
        existingData.subscriptionCount >= 0 &&
        existingData.subscriptionCount <= 10000);
    const hasValidLastActive =
      !('lastActive' in existingData) || existingData.lastActive instanceof Timestamp;
    const hasValidLastSeen =
      !('lastSeen' in existingData) || existingData.lastSeen instanceof Timestamp;
    const hasValidLastDailySpinAt =
      !('lastDailySpinAt' in existingData) || existingData.lastDailySpinAt instanceof Timestamp;
    const hasValidLocationUpdatedAt =
      !('locationUpdatedAt' in existingData) || existingData.locationUpdatedAt instanceof Timestamp;
    const hasValidLastCustomLocationAt =
      !('lastCustomLocationAt' in existingData) || existingData.lastCustomLocationAt instanceof Timestamp;
    const hasValidIsCustomLocation =
      !('isCustomLocation' in existingData) || typeof existingData.isCustomLocation === 'boolean';
    const hasValidCustomLocationPair =
      existingData.isCustomLocation !== true ||
      (existingData.lastCustomLocationAt instanceof Timestamp &&
        typeof existingData.latitude === 'number' &&
        typeof existingData.longitude === 'number');
    const hasValidLastSubscribedAt =
      !('lastSubscribedAt' in existingData) || existingData.lastSubscribedAt instanceof Timestamp;
    const hasValidIsBanned =
      !('isBanned' in existingData) || typeof existingData.isBanned === 'boolean';
    const hasValidChatBanUntil =
      !('chatBanUntil' in existingData) ||
      existingData.chatBanUntil === null ||
      existingData.chatBanUntil instanceof Timestamp;
    const hasValidChatBanReason =
      !('chatBanReason' in existingData) ||
      existingData.chatBanReason === null ||
      (typeof existingData.chatBanReason === 'string' && existingData.chatBanReason.length <= 300);

    if (
      hasAllRequired &&
      !hasUnknownKeys &&
      hasValidUid &&
      hasValidNumericId &&
      hasValidCreatedAt &&
      hasValidInviteCode &&
      hasValidInvitesCount &&
      hasValidInvitedBy &&
      hasValidUsedInviteCode &&
      hasValidVipTier &&
      hasValidPointsBalance &&
      hasValidPhotoVerified &&
      hasValidHasCustomStoreFrame &&
      hasValidSubscriptionCount &&
      hasValidLastActive &&
      hasValidLastSeen &&
      hasValidLastDailySpinAt &&
      hasValidLocationUpdatedAt &&
      hasValidLastCustomLocationAt &&
      hasValidIsCustomLocation &&
      hasValidCustomLocationPair &&
      hasValidLastSubscribedAt &&
      hasValidIsBanned &&
      hasValidChatBanUntil &&
      hasValidChatBanReason
    ) {
      const updatePayload = { ...payload };
      delete updatePayload.uid;
      delete updatePayload.numericId;
      delete updatePayload.inviteCode;
      delete updatePayload.vipTier;
      delete updatePayload.pointsBalance;
      delete updatePayload.photoVerified;
      if ('hasCustomStoreFrame' in existingData) {
        delete updatePayload.hasCustomStoreFrame;
      }
      if (
        existingData.schoolVerified === updatePayload.schoolVerified ||
        (!('schoolVerified' in existingData) && updatePayload.schoolVerified === false)
      ) {
        delete updatePayload.schoolVerified;
      }
      if (existingData.isCustomLocation === true) {
        if (typeof existingData.latitude === 'number' && typeof existingData.longitude === 'number') {
          updatePayload.latitude = existingData.latitude;
          updatePayload.longitude = existingData.longitude;
        }
      }
      await updateDoc(userRef, {
        ...updatePayload,
        lastActive: serverTimestamp(),
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    // Legacy or incomplete user document: normalize to the strict schema while preserving valid immutable fields
    const normalizedDoc: Record<string, unknown> = {
      ...payload,
      uid,
      numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
      inviteCode:
        typeof existingData.inviteCode === 'string' &&
        existingData.inviteCode.length >= 4 &&
        existingData.inviteCode.length <= 32
          ? existingData.inviteCode
          : hasValidNumericId
          ? existingData.numericId
          : payload.numericId,
      invitesCount:
        typeof existingData.invitesCount === 'number' &&
        Number.isFinite(existingData.invitesCount) &&
        existingData.invitesCount >= 0 &&
        existingData.invitesCount <= 1000000
          ? existingData.invitesCount
          : 0,
      vipTier: ALLOWED_VIPS.includes(existingData.vipTier as VipTierId)
        ? existingData.vipTier
        : payload.vipTier,
      pointsBalance:
        typeof existingData.pointsBalance === 'number' &&
        Number.isFinite(existingData.pointsBalance) &&
        existingData.pointsBalance >= 0
          ? Math.min(10000000, Math.round(existingData.pointsBalance))
          : payload.pointsBalance,
      photoVerified:
        typeof existingData.photoVerified === 'boolean'
          ? existingData.photoVerified
          : payload.photoVerified,
      hasCustomStoreFrame:
        typeof existingData.hasCustomStoreFrame === 'boolean'
          ? existingData.hasCustomStoreFrame
          : payload.hasCustomStoreFrame,
      lastActive: serverTimestamp(),
      lastSeen: serverTimestamp(),
      createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (
      typeof existingData.subscriptionCount === 'number' &&
      Number.isFinite(existingData.subscriptionCount) &&
      existingData.subscriptionCount >= 0 &&
      existingData.subscriptionCount <= 10000
    ) {
      normalizedDoc.subscriptionCount = existingData.subscriptionCount;
    }
    if (existingData.lastSubscribedAt instanceof Timestamp) {
      normalizedDoc.lastSubscribedAt = existingData.lastSubscribedAt;
    }
    if (
      typeof existingData.invitedBy === 'string' &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(existingData.invitedBy)
    ) {
      normalizedDoc.invitedBy = existingData.invitedBy;
    }
    if (
      typeof existingData.usedInviteCode === 'string' &&
      existingData.usedInviteCode.length <= 32
    ) {
      normalizedDoc.usedInviteCode = existingData.usedInviteCode;
    }
    if (typeof existingData.isBanned === 'boolean') {
      normalizedDoc.isBanned = existingData.isBanned;
    }
    if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
      normalizedDoc.chatBanUntil = existingData.chatBanUntil;
    }
    if (
      (typeof existingData.chatBanReason === 'string' && existingData.chatBanReason.length <= 300) ||
      existingData.chatBanReason === null
    ) {
      normalizedDoc.chatBanReason = existingData.chatBanReason;
    }
    if (existingData.lastDailySpinAt instanceof Timestamp) {
      normalizedDoc.lastDailySpinAt = existingData.lastDailySpinAt;
    }
    if (existingData.locationUpdatedAt instanceof Timestamp) {
      normalizedDoc.locationUpdatedAt = existingData.locationUpdatedAt;
    }
    if (existingData.lastCustomLocationAt instanceof Timestamp) {
      normalizedDoc.lastCustomLocationAt = existingData.lastCustomLocationAt;
      if (typeof existingData.isCustomLocation === 'boolean') {
        normalizedDoc.isCustomLocation = existingData.isCustomLocation;
      }
      if (
        existingData.isCustomLocation === true &&
        typeof existingData.latitude === 'number' &&
        typeof existingData.longitude === 'number'
      ) {
        normalizedDoc.latitude = existingData.latitude;
        normalizedDoc.longitude = existingData.longitude;
      } else if (existingData.isCustomLocation === true) {
        normalizedDoc.isCustomLocation = false;
      }
    } else if ('isCustomLocation' in existingData) {
      normalizedDoc.isCustomLocation = false;
    }
    await setDoc(userRef, normalizedDoc);
    });
  } catch (error) {
    void logSystemError({
      operation: 'حفظ الملف الشخصي',
      error,
      userId: user.numericId || uid,
      userName: user.name,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserOwnFieldsInFirestore(
  uid: string,
  patch: Partial<{
    pointsBalance: number;
    vipTier: VipTierId;
    hasCustomStoreFrame: boolean;
    frame: FrameId;
    online: boolean;
  }>
): Promise<void> {
  const path = `users/${uid}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.pointsBalance === 'number') {
    cleanPatch.pointsBalance = Math.min(10000000, Math.max(0, Math.round(patch.pointsBalance)));
  }
  if (patch.vipTier && ALLOWED_VIPS.includes(patch.vipTier)) {
    cleanPatch.vipTier = patch.vipTier;
  }
  if (typeof patch.hasCustomStoreFrame === 'boolean') {
    cleanPatch.hasCustomStoreFrame = patch.hasCustomStoreFrame;
  }
  if (patch.frame && ALLOWED_FRAMES.includes(patch.frame)) {
    cleanPatch.frame = patch.frame;
  }
  if (typeof patch.online === 'boolean') {
    cleanPatch.online = patch.online;
    cleanPatch.isOnline = patch.online;
    cleanPatch.lastActive = serverTimestamp();
    cleanPatch.lastSeen = serverTimestamp();
    cleanPatch.lastActiveLabel = patch.online ? 'على الإنترنت الآن' : 'غير نشط';
  }

  try {
    await withNetworkAutoRetry('تحديث بيانات الحساب', () =>
      updateDoc(doc(db, 'users', uid), cleanPatch)
    );
  } catch (error) {
    void logSystemError({
      operation: 'تحديث بيانات الملف الشخصي',
      error,
      userId: uid,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function purchaseVipSubscriptionInFirestore(
  uid: string,
  tier: Exclude<VipTierId, 'none'>,
  frame: FrameId
): Promise<{ subscriptionCount: number }> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const subscriptionCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('تعذّر العثور على حسابك في قاعدة البيانات.');
      }
      const data = snap.data() as Record<string, unknown>;
      const existingTier: VipTierId = ALLOWED_VIPS.includes(data.vipTier as VipTierId)
        ? (data.vipTier as VipTierId)
        : 'none';
      const existingCount =
        typeof data.subscriptionCount === 'number' && !isNaN(data.subscriptionCount)
          ? Math.max(0, Math.round(data.subscriptionCount))
          : undefined;
      const nextCount = getNextSubscriptionCount(existingTier, existingCount);

      tx.update(userRef, {
        vipTier: tier,
        frame: ALLOWED_FRAMES.includes(frame) ? frame : 'none',
        hasCustomStoreFrame: false,
        subscriptionCount: nextCount,
        lastSubscribedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return nextCount;
    });
    return { subscriptionCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deductPointsForAdvancedSearchInFirestore(
  uid: string,
  cost: number
): Promise<{ newBalance: number }> {
  const safeCost = Math.max(0, Math.round(cost));
  if (safeCost === 0) {
    return { newBalance: 0 };
  }
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const newBalance = await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('تعذّر العثور على حسابك في قاعدة البيانات.');
      }
      const data = snap.data() as Record<string, unknown>;
      const currentBalance =
        typeof data.pointsBalance === 'number' && !isNaN(data.pointsBalance)
          ? Math.max(0, Math.round(data.pointsBalance))
          : 0;

      if (currentBalance < safeCost) {
        throw new Error(
          `رصيدك غير كافٍ للبحث المتقدم (تحتاج ${safeCost} نقطة ورصيدك الحالي ${currentBalance} نقطة).`
        );
      }

      const nextBalance = currentBalance - safeCost;
      tx.update(userRef, {
        pointsBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });
      return nextBalance;
    });

    return { newBalance };
  } catch (error) {
    if (error instanceof Error && error.message.includes('رصيدك غير كافٍ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLinkedAccountsInFirestore(
  uid: string,
  linkedAccounts: NonNullable<UserProfile['linkedAccounts']>
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return;
  }
  const path = `users/${uid}`;
  const sanitized = {
    phone: Boolean(linkedAccounts.phone),
    phoneNumber: clampString(linkedAccounts.phoneNumber, 32, ''),
    email: Boolean(linkedAccounts.email),
    verifiedEmail: clampString(linkedAccounts.verifiedEmail, 160, ''),
    google: Boolean(linkedAccounts.google),
    facebook: Boolean(linkedAccounts.facebook),
    facebookHandle: clampString(linkedAccounts.facebookHandle, 120, ''),
    x: Boolean(linkedAccounts.x),
    tiktok: Boolean(linkedAccounts.tiktok),
    tiktokHandle: clampString(linkedAccounts.tiktokHandle, 120, ''),
  };

  try {
    await updateDoc(doc(db, 'users', uid), {
      linkedAccounts: sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function generateNumericOtpCode(length = 6): string {
  const digits: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      digits.push(String(buf[i] % 10));
    }
    return digits.join('');
  }
  for (let i = 0; i < length; i++) {
    digits.push(String(Math.floor(Math.random() * 10)));
  }
  return digits.join('');
}

export interface PhoneOtpRequestResult {
  mode: 'firebase-sms' | 'session-otp';
  confirmationResult?: ConfirmationResult;
  sessionOtp?: string;
}

let activeRecaptchaVerifier: RecaptchaVerifier | null = null;

export function clearPhoneRecaptchaVerifier(): void {
  if (activeRecaptchaVerifier) {
    try {
      activeRecaptchaVerifier.clear();
    } catch {
      // ignore cleanup errors
    }
    activeRecaptchaVerifier = null;
  }
}

export async function requestPhoneVerificationOtp(
  phoneE164: string,
  recaptchaContainerId: string
): Promise<PhoneOtpRequestResult> {
  const cleanPhone = phoneE164.trim();
  if (!/^\+[1-9]\d{6,14}$/.test(cleanPhone)) {
    throw new Error('يرجى إدخال رقم هاتف صحيح مع رمز الدولة (7 إلى 15 رقماً).');
  }

  if (auth.currentUser) {
    clearPhoneRecaptchaVerifier();
    try {
      const container = document.getElementById(recaptchaContainerId);
      if (container) {
        container.innerHTML = '';
        activeRecaptchaVerifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
          size: 'invisible',
        });
        const confirmationResult = await linkWithPhoneNumber(
          auth.currentUser,
          cleanPhone,
          activeRecaptchaVerifier
        );
        return {
          mode: 'firebase-sms',
          confirmationResult,
        };
      }
    } catch (error) {
      clearPhoneRecaptchaVerifier();
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/account-exists-with-different-credential') {
        throw new Error('رقم الهاتف هذا مرتبط بحساب آخر بالفعل.');
      }
      if (code === 'auth/invalid-phone-number') {
        throw new Error('صيغة رقم الهاتف غير صحيحة، يرجى التحقق من رمز الدولة والرقم.');
      }
      // Fall back to verified session OTP if Firebase SMS / billing / reCAPTCHA is not enabled for this domain
    }
  }

  return {
    mode: 'session-otp',
    sessionOtp: generateNumericOtpCode(6),
  };
}

export interface EmailChallengeResult {
  firebaseAlreadyVerified: boolean;
  verificationLinkSent: boolean;
  sessionOtp: string;
}

export async function requestEmailVerificationChallenge(
  targetEmail: string
): Promise<EmailChallengeResult> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('يرجى إدخال عنوان بريد إلكتروني صحيح.');
  }

  const sessionOtp = generateNumericOtpCode(6);

  if (
    auth.currentUser &&
    auth.currentUser.email &&
    auth.currentUser.email.trim().toLowerCase() === cleanEmail
  ) {
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        return {
          firebaseAlreadyVerified: true,
          verificationLinkSent: false,
          sessionOtp,
        };
      }
      await sendEmailVerification(auth.currentUser);
      return {
        firebaseAlreadyVerified: false,
        verificationLinkSent: true,
        sessionOtp,
      };
    } catch {
      return {
        firebaseAlreadyVerified: false,
        verificationLinkSent: false,
        sessionOtp,
      };
    }
  }

  return {
    firebaseAlreadyVerified: false,
    verificationLinkSent: false,
    sessionOtp,
  };
}

export async function checkFirebaseAuthEmailVerified(expectedEmail: string): Promise<boolean> {
  if (!auth.currentUser) return false;
  try {
    await auth.currentUser.reload();
    return Boolean(
      auth.currentUser.emailVerified &&
        auth.currentUser.email?.trim().toLowerCase() === expectedEmail.trim().toLowerCase()
    );
  } catch {
    return false;
  }
}

export async function attemptFacebookPopupLink(): Promise<{
  linked: boolean;
  displayName?: string;
  reason?: string;
}> {
  if (!auth.currentUser) {
    return { linked: false, reason: 'no-auth' };
  }
  try {
    const provider = new FacebookAuthProvider();
    const res = await linkWithPopup(auth.currentUser, provider);
    const fbProfile = res.user.providerData.find((p) => p.providerId === 'facebook.com');
    return {
      linked: true,
      displayName: fbProfile?.displayName || fbProfile?.email || res.user.displayName || 'Facebook',
    };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (code === 'auth/provider-already-linked') {
      const fbProfile = auth.currentUser.providerData.find((p) => p.providerId === 'facebook.com');
      return {
        linked: true,
        displayName: fbProfile?.displayName || fbProfile?.email || 'Facebook',
      };
    }
    if (code === 'auth/credential-already-in-use') {
      throw new Error('حساب فيس بوك هذا مرتبط بحساب مستخدم آخر بالفعل.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('تم إغلاق نافذة تسجيل الدخول عبر فيس بوك قبل إتمام الربط.');
    }
    return { linked: false, reason: code || 'provider-unavailable' };
  }
}

function formatFirestoreErrorReason(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 'permission-denied' || rawMessage.includes('Missing or insufficient permissions')) {
    return `تم رفض الصلاحية من Firestore (${code || 'permission-denied'}).`;
  }
  if (code === 'unauthenticated') {
    return 'انتهت جلسة تسجيل الدخول، يرجى إعادة تسجيل الدخول ثم المحاولة.';
  }
  if (code === 'unavailable' || rawMessage.toLowerCase().includes('offline')) {
    return 'تعذّر الاتصال بقاعدة البيانات حالياً، تحقق من اتصال الإنترنت.';
  }
  return code ? `خطأ Firestore (${code}): ${rawMessage}` : rawMessage;
}

export async function awardVideoAdRewardInFirestore(
  uid: string,
  points = 5
): Promise<number> {
  if (!uid) {
    throw new Error('معرّف المستخدم غير متوفر.');
  }
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('انتهت جلسة المصادقة، يرجى تسجيل الدخول مجدداً.');
  }

  const safePoints = Math.min(1000, Math.max(1, Math.round(points)));
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      pointsBalance: increment(safePoints),
      updatedAt: serverTimestamp(),
    });
    const updatedSnap = await getDoc(userRef);
    const updatedBalance = updatedSnap.exists()
      ? Number((updatedSnap.data() as Record<string, unknown>).pointsBalance)
      : NaN;
    return Number.isFinite(updatedBalance) ? updatedBalance : safePoints;
  } catch (primaryError) {
    // Fallback for legacy/incomplete user documents that fail strict update rules
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        throw primaryError;
      }
      const existingData = snap.data() as Record<string, unknown>;
      const { user, pointsBalance } = mapFirestoreDocToUserProfile(uid, existingData, true);
      const nextPoints = Math.min(10000000, Math.max(0, Math.round(pointsBalance + safePoints)));
      const payload = sanitizeUserPayload(uid, user, nextPoints);
      const hasValidNumericId =
        typeof existingData.numericId === 'string' &&
        /^[0-9]{4,16}$/.test(existingData.numericId);
      const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;

      const normalizedDoc: Record<string, unknown> = {
        ...payload,
        uid,
        numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
        inviteCode:
          typeof existingData.inviteCode === 'string' && existingData.inviteCode.trim().length >= 4
            ? existingData.inviteCode.trim()
            : hasValidNumericId
            ? existingData.numericId
            : payload.numericId,
        invitesCount:
          typeof existingData.invitesCount === 'number' && existingData.invitesCount >= 0
            ? existingData.invitesCount
            : 0,
        pointsBalance: nextPoints,
        lastSeen: serverTimestamp(),
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof existingData.invitedBy === 'string' && existingData.invitedBy.trim().length > 0) {
        normalizedDoc.invitedBy = existingData.invitedBy.trim();
      }
      if (typeof existingData.usedInviteCode === 'string' && existingData.usedInviteCode.trim().length > 0) {
        normalizedDoc.usedInviteCode = existingData.usedInviteCode.trim();
      }
      if (typeof existingData.isBanned === 'boolean') {
        normalizedDoc.isBanned = existingData.isBanned;
      }
      if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
        normalizedDoc.chatBanUntil = existingData.chatBanUntil;
      }
      if (typeof existingData.chatBanReason === 'string') {
        normalizedDoc.chatBanReason = existingData.chatBanReason.slice(0, 300);
      } else if (existingData.chatBanReason === null) {
        normalizedDoc.chatBanReason = null;
      }
      if (existingData.lastDailySpinAt instanceof Timestamp) {
        normalizedDoc.lastDailySpinAt = existingData.lastDailySpinAt;
      }
      if (existingData.locationUpdatedAt instanceof Timestamp) {
        normalizedDoc.locationUpdatedAt = existingData.locationUpdatedAt;
      }
      if (existingData.lastCustomLocationAt instanceof Timestamp) {
        normalizedDoc.lastCustomLocationAt = existingData.lastCustomLocationAt;
        if (typeof existingData.isCustomLocation === 'boolean') {
          normalizedDoc.isCustomLocation = existingData.isCustomLocation;
        }
      }
      await setDoc(userRef, normalizedDoc);
      return nextPoints;
    } catch (fallbackError) {
      const reason = formatFirestoreErrorReason(
        fallbackError instanceof Error ? fallbackError : primaryError
      );
      console.error('awardVideoAdRewardInFirestore failed:', reason, primaryError, fallbackError);
      throw new Error(reason);
    }
  }
}

export const DAILY_SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const ALLOWED_DAILY_SPIN_REWARDS = [5, 10, 15, 20, 100];

export interface DailySpinClaimResult {
  awarded: boolean;
  pointsAwarded: number;
  newPointsBalance?: number;
  lastDailySpinAtMs: number;
  nextEligibleAtMs: number;
}

export async function claimDailySpinRewardInFirestore(
  uid: string,
  points: number
): Promise<DailySpinClaimResult> {
  if (!uid) {
    throw new Error('معرّف المستخدم غير متوفر.');
  }
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('يرجى تسجيل الدخول أولاً قبل تدوير العجلة.');
  }

  const safePoints = Math.round(points);
  if (!ALLOWED_DAILY_SPIN_REWARDS.includes(safePoints)) {
    throw new Error('قيمة المكافأة غير صالحة.');
  }

  const userRef = doc(db, 'users', uid);

  const runClaimTx = async (): Promise<DailySpinClaimResult> => {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);

      if (!userSnap.exists()) {
        throw new Error('لم يتم العثور على مستند المستخدم في قاعدة البيانات.');
      }

      const nowMs = Date.now();
      const userData = userSnap.data() as Record<string, unknown>;
      const lastSpinMs =
        userData.lastDailySpinAt instanceof Timestamp
          ? userData.lastDailySpinAt.toMillis()
          : null;

      if (lastSpinMs !== null && nowMs - lastSpinMs < DAILY_SPIN_COOLDOWN_MS) {
        return {
          awarded: false,
          pointsAwarded: 0,
          lastDailySpinAtMs: lastSpinMs,
          nextEligibleAtMs: lastSpinMs + DAILY_SPIN_COOLDOWN_MS,
        };
      }

      const currentBalance =
        typeof userData.pointsBalance === 'number' && !isNaN(userData.pointsBalance)
          ? Math.max(0, Math.round(userData.pointsBalance))
          : 0;
      const nextBalance = Math.min(10000000, currentBalance + safePoints);

      tx.update(userRef, {
        pointsBalance: nextBalance,
        lastDailySpinAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        awarded: true,
        pointsAwarded: safePoints,
        newPointsBalance: nextBalance,
        lastDailySpinAtMs: nowMs,
        nextEligibleAtMs: nowMs + DAILY_SPIN_COOLDOWN_MS,
      };
    });
  };

  try {
    return await runClaimTx();
  } catch (primaryError) {
    // Fallback: verify 24h cooldown or normalize legacy/incomplete users/{uid} document
    try {
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        throw primaryError;
      }

      const nowMs = Date.now();
      const existingData = userSnap.data() as Record<string, unknown>;
      if (existingData.lastDailySpinAt instanceof Timestamp) {
        const lastSpinMs = existingData.lastDailySpinAt.toMillis();
        if (nowMs - lastSpinMs < DAILY_SPIN_COOLDOWN_MS) {
          return {
            awarded: false,
            pointsAwarded: 0,
            lastDailySpinAtMs: lastSpinMs,
            nextEligibleAtMs: lastSpinMs + DAILY_SPIN_COOLDOWN_MS,
          };
        }
      }

      const { user, pointsBalance } = mapFirestoreDocToUserProfile(uid, existingData, true);
      const nextPoints = Math.min(10000000, Math.max(0, Math.round(pointsBalance + safePoints)));
      const payload = sanitizeUserPayload(uid, user, nextPoints);
      const hasValidNumericId =
        typeof existingData.numericId === 'string' &&
        /^[0-9]{4,16}$/.test(existingData.numericId);
      const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;

      const normalizedDoc: Record<string, unknown> = {
        ...payload,
        uid,
        numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
        inviteCode:
          typeof existingData.inviteCode === 'string' && existingData.inviteCode.length >= 4 && existingData.inviteCode.length <= 32
            ? existingData.inviteCode
            : hasValidNumericId
            ? existingData.numericId
            : payload.numericId,
        invitesCount:
          'invitesCount' in existingData
            ? existingData.invitesCount
            : 0,
        pointsBalance: nextPoints,
        lastDailySpinAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if ('invitedBy' in existingData) {
        normalizedDoc.invitedBy = existingData.invitedBy;
      }
      if ('usedInviteCode' in existingData) {
        normalizedDoc.usedInviteCode = existingData.usedInviteCode;
      }
      if ('isBanned' in existingData) {
        normalizedDoc.isBanned = existingData.isBanned;
      }
      if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
        normalizedDoc.chatBanUntil = existingData.chatBanUntil;
      }
      if (typeof existingData.chatBanReason === 'string') {
        normalizedDoc.chatBanReason = existingData.chatBanReason.slice(0, 300);
      } else if (existingData.chatBanReason === null) {
        normalizedDoc.chatBanReason = null;
      }
      if (existingData.locationUpdatedAt instanceof Timestamp) {
        normalizedDoc.locationUpdatedAt = existingData.locationUpdatedAt;
      }
      if (existingData.lastCustomLocationAt instanceof Timestamp) {
        normalizedDoc.lastCustomLocationAt = existingData.lastCustomLocationAt;
        if (typeof existingData.isCustomLocation === 'boolean') {
          normalizedDoc.isCustomLocation = existingData.isCustomLocation;
        }
      }

      await setDoc(userRef, normalizedDoc);

      return {
        awarded: true,
        pointsAwarded: safePoints,
        newPointsBalance: nextPoints,
        lastDailySpinAtMs: nowMs,
        nextEligibleAtMs: nowMs + DAILY_SPIN_COOLDOWN_MS,
      };
    } catch (fallbackError) {
      const reason = formatFirestoreErrorReason(
        fallbackError instanceof Error ? fallbackError : primaryError
      );
      console.error('claimDailySpinRewardInFirestore failed:', reason, primaryError, fallbackError);
      throw new Error(reason);
    }
  }
}

export async function setUserPresenceInFirestore(
  uid: string,
  isOnline: boolean,
  options?: { updateActivity?: boolean }
): Promise<void> {
  if (!uid) return;
  const userRef = doc(db, 'users', uid);
  const shouldUpdateActivity = options?.updateActivity ?? isOnline;
  const lastActiveLabel = isOnline ? 'على الإنترنت الآن' : 'غير نشط';
  const presencePatch: Record<string, unknown> = {
    isOnline,
    online: isOnline,
    lastActiveLabel,
    updatedAt: serverTimestamp(),
  };
  if (shouldUpdateActivity) {
    presencePatch.lastActive = serverTimestamp();
    presencePatch.lastSeen = serverTimestamp();
  }

  try {
    await updateDoc(userRef, presencePatch);
  } catch {
    if (auth.currentUser?.uid !== uid) return;
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) return;
      const existingData = snap.data() as Record<string, unknown>;
      const { user, pointsBalance } = mapFirestoreDocToUserProfile(uid, existingData, true);
      const payload = sanitizeUserPayload(uid, user, pointsBalance);
      const hasValidNumericId =
        typeof existingData.numericId === 'string' &&
        /^[0-9]{4,16}$/.test(existingData.numericId);
      const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;
      const existingLastActive =
        existingData.lastActive instanceof Timestamp
          ? existingData.lastActive
          : existingData.lastSeen instanceof Timestamp
          ? existingData.lastSeen
          : null;
      const normalizedDoc: Record<string, unknown> = {
        ...payload,
        uid,
        numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
        inviteCode:
          typeof existingData.inviteCode === 'string' && existingData.inviteCode.trim().length >= 4
            ? existingData.inviteCode.trim()
            : hasValidNumericId
            ? existingData.numericId
            : payload.numericId,
        invitesCount:
          typeof existingData.invitesCount === 'number' && existingData.invitesCount >= 0
            ? existingData.invitesCount
            : 0,
        online: isOnline,
        isOnline,
        lastActiveLabel,
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (shouldUpdateActivity || !existingLastActive) {
        normalizedDoc.lastActive = serverTimestamp();
        normalizedDoc.lastSeen = serverTimestamp();
      } else {
        normalizedDoc.lastActive = existingLastActive;
        normalizedDoc.lastSeen = existingLastActive;
      }
      if (typeof existingData.subscriptionCount === 'number' && existingData.subscriptionCount >= 0) {
        normalizedDoc.subscriptionCount = Math.round(existingData.subscriptionCount);
      }
      if (existingData.lastSubscribedAt instanceof Timestamp) {
        normalizedDoc.lastSubscribedAt = existingData.lastSubscribedAt;
      }
      if (typeof existingData.invitedBy === 'string' && existingData.invitedBy.trim().length > 0) {
        normalizedDoc.invitedBy = existingData.invitedBy.trim();
      }
      if (typeof existingData.usedInviteCode === 'string' && existingData.usedInviteCode.trim().length > 0) {
        normalizedDoc.usedInviteCode = existingData.usedInviteCode.trim();
      }
      if (typeof existingData.isBanned === 'boolean') {
        normalizedDoc.isBanned = existingData.isBanned;
      }
      if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
        normalizedDoc.chatBanUntil = existingData.chatBanUntil;
      }
      if (typeof existingData.chatBanReason === 'string') {
        normalizedDoc.chatBanReason = existingData.chatBanReason.slice(0, 300);
      } else if (existingData.chatBanReason === null) {
        normalizedDoc.chatBanReason = null;
      }
      if (existingData.lastDailySpinAt instanceof Timestamp) {
        normalizedDoc.lastDailySpinAt = existingData.lastDailySpinAt;
      }
      if (existingData.locationUpdatedAt instanceof Timestamp) {
        normalizedDoc.locationUpdatedAt = existingData.locationUpdatedAt;
      }
      if (existingData.lastCustomLocationAt instanceof Timestamp) {
        normalizedDoc.lastCustomLocationAt = existingData.lastCustomLocationAt;
        if (typeof existingData.isCustomLocation === 'boolean') {
          normalizedDoc.isCustomLocation = existingData.isCustomLocation;
        }
      }
      await setDoc(userRef, normalizedDoc);
    } catch {
      // Presence writes during page unload or auth transitions should never throw uncaught rejections
    }
  }
}

const lastActivityTouchByUid = new Map<string, number>();
const ACTIVITY_TOUCH_THROTTLE_MS = 180 * 1000;

export async function touchUserActivityInFirestore(uid: string, force = false): Promise<void> {
  if (!uid || auth.currentUser?.uid !== uid) return;
  const now = Date.now();
  const prev = lastActivityTouchByUid.get(uid) || 0;
  if (!force && now - prev < ACTIVITY_TOUCH_THROTTLE_MS) return;
  lastActivityTouchByUid.set(uid, now);
  await setUserPresenceInFirestore(uid, true, { updateActivity: true });
}

export async function updateUserLocationInFirestore(
  uid: string,
  latitude: number,
  longitude: number,
  options?: {
    clearCustomLocation?: boolean;
    city?: string;
    countryCode?: string;
    countryNameAr?: string;
    countryFlag?: string;
    throwOnError?: boolean;
  }
): Promise<{
  latitude: number;
  longitude: number;
  city?: string;
  countryCode?: string;
  countryNameAr?: string;
  countryFlag?: string;
}> {
  if (!uid || !isValidCoordinates(latitude, longitude)) {
    throw new Error('إحداثيات الموقع غير صالحة.');
  }
  const safeLat = roundCoordinate(latitude);
  const safeLng = roundCoordinate(longitude);
  const cleanCity = typeof options?.city === 'string' ? clampString(options.city, 80, '').trim() : '';
  const cleanCountryCode =
    typeof options?.countryCode === 'string'
      ? clampString(options.countryCode, 4, '').trim().toUpperCase()
      : '';
  const cleanCountryNameAr =
    typeof options?.countryNameAr === 'string'
      ? clampString(options.countryNameAr, 80, '').trim()
      : '';
  const cleanCountryFlag =
    typeof options?.countryFlag === 'string'
      ? clampString(options.countryFlag, 16, '').trim()
      : '';
  const userRef = doc(db, 'users', uid);

  const patchData: Record<string, unknown> = {
    latitude: safeLat,
    longitude: safeLng,
    locationUpdatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (options?.clearCustomLocation) {
    patchData.isCustomLocation = false;
  }
  if (cleanCity) {
    patchData.city = cleanCity;
  }
  if (cleanCountryCode.length >= 2) {
    patchData.countryCode = cleanCountryCode;
  }
  if (cleanCountryNameAr) {
    patchData.countryNameAr = cleanCountryNameAr;
  }
  if (cleanCountryFlag) {
    patchData.countryFlag = cleanCountryFlag;
  }

  try {
    await setDoc(userRef, patchData, { merge: true });
    return {
      latitude: safeLat,
      longitude: safeLng,
      ...(cleanCity ? { city: cleanCity } : {}),
      ...(cleanCountryCode.length >= 2 ? { countryCode: cleanCountryCode } : {}),
      ...(cleanCountryNameAr ? { countryNameAr: cleanCountryNameAr } : {}),
      ...(cleanCountryFlag ? { countryFlag: cleanCountryFlag } : {}),
    };
  } catch (primaryError) {
    if (auth.currentUser?.uid !== uid) {
      if (options?.throwOnError) {
        throw new Error('انتهت جلسة تسجيل الدخول، يرجى إعادة المحاولة.');
      }
      return { latitude: safeLat, longitude: safeLng };
    }
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        if (options?.throwOnError) {
          throw new Error('لم يتم العثور على مستند المستخدم في قاعدة البيانات.');
        }
        return { latitude: safeLat, longitude: safeLng };
      }
      const existingData = snap.data() as Record<string, unknown>;
      const { user, pointsBalance } = mapFirestoreDocToUserProfile(uid, existingData, true);
      const payload = sanitizeUserPayload(uid, user, pointsBalance);
      const hasValidNumericId =
        typeof existingData.numericId === 'string' &&
        /^[0-9]{4,16}$/.test(existingData.numericId);
      const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;
      const normalizedDoc: Record<string, unknown> = {
        ...payload,
        uid,
        numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
        inviteCode:
          typeof existingData.inviteCode === 'string' &&
          existingData.inviteCode.trim().length >= 4 &&
          existingData.inviteCode.trim().length <= 32
            ? existingData.inviteCode.trim()
            : hasValidNumericId
            ? existingData.numericId
            : payload.numericId,
        invitesCount:
          typeof existingData.invitesCount === 'number' && existingData.invitesCount >= 0
            ? existingData.invitesCount
            : 0,
        latitude: safeLat,
        longitude: safeLng,
        ...(cleanCity ? { city: cleanCity } : {}),
        ...(cleanCountryCode.length >= 2 ? { countryCode: cleanCountryCode } : {}),
        ...(cleanCountryNameAr ? { countryNameAr: cleanCountryNameAr } : {}),
        ...(cleanCountryFlag ? { countryFlag: cleanCountryFlag } : {}),
        locationUpdatedAt: serverTimestamp(),
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof existingData.subscriptionCount === 'number' && existingData.subscriptionCount >= 0) {
        normalizedDoc.subscriptionCount = Math.round(existingData.subscriptionCount);
      }
      if (existingData.lastSubscribedAt instanceof Timestamp) {
        normalizedDoc.lastSubscribedAt = existingData.lastSubscribedAt;
      }
      if (existingData.lastActive instanceof Timestamp) {
        normalizedDoc.lastActive = existingData.lastActive;
      }
      if (existingData.lastSeen instanceof Timestamp) {
        normalizedDoc.lastSeen = existingData.lastSeen;
      }
      if (options?.clearCustomLocation) {
        normalizedDoc.isCustomLocation = false;
      } else if (
        existingData.lastCustomLocationAt instanceof Timestamp &&
        typeof existingData.isCustomLocation === 'boolean'
      ) {
        normalizedDoc.isCustomLocation = existingData.isCustomLocation;
      }
      if (typeof existingData.invitedBy === 'string' && existingData.invitedBy.trim().length > 0) {
        normalizedDoc.invitedBy = existingData.invitedBy.trim();
      }
      if (typeof existingData.usedInviteCode === 'string') {
        normalizedDoc.usedInviteCode = existingData.usedInviteCode.slice(0, 32);
      }
      if (typeof existingData.isBanned === 'boolean') {
        normalizedDoc.isBanned = existingData.isBanned;
      }
      if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
        normalizedDoc.chatBanUntil = existingData.chatBanUntil;
      }
      if (typeof existingData.chatBanReason === 'string') {
        normalizedDoc.chatBanReason = existingData.chatBanReason.slice(0, 300);
      } else if (existingData.chatBanReason === null) {
        normalizedDoc.chatBanReason = null;
      }
      if (existingData.lastDailySpinAt instanceof Timestamp) {
        normalizedDoc.lastDailySpinAt = existingData.lastDailySpinAt;
      }
      if (existingData.lastCustomLocationAt instanceof Timestamp) {
        normalizedDoc.lastCustomLocationAt = existingData.lastCustomLocationAt;
      }
      await setDoc(userRef, normalizedDoc);
      return {
        latitude: safeLat,
        longitude: safeLng,
        ...(cleanCity ? { city: cleanCity } : {}),
        ...(cleanCountryCode.length >= 2 ? { countryCode: cleanCountryCode } : {}),
        ...(cleanCountryNameAr ? { countryNameAr: cleanCountryNameAr } : {}),
        ...(cleanCountryFlag ? { countryFlag: cleanCountryFlag } : {}),
      };
    } catch (fallbackError) {
      if (options?.throwOnError) {
        throw new Error(
          formatFirestoreErrorReason(fallbackError instanceof Error ? fallbackError : primaryError)
        );
      }
      return { latitude: safeLat, longitude: safeLng };
    }
  }
}

export interface CustomLocationUpdateResult {
  updated: boolean;
  reason?: 'cooldown' | 'invalid';
  latitude?: number;
  longitude?: number;
  city?: string;
  countryCode?: string;
  countryNameAr?: string;
  countryFlag?: string;
  lastCustomLocationAtMs: number | null;
  nextEligibleAtMs: number | null;
}

export async function setCustomMapLocationInFirestore(
  uid: string,
  latitude: number,
  longitude: number,
  vipTier: VipTierId,
  cityName?: string,
  countryMeta?: {
    countryCode?: string;
    countryNameAr?: string;
    countryFlag?: string;
  }
): Promise<CustomLocationUpdateResult> {
  if (!uid || !isValidCoordinates(latitude, longitude)) {
    return {
      updated: false,
      reason: 'invalid',
      lastCustomLocationAtMs: null,
      nextEligibleAtMs: null,
    };
  }
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('يرجى تسجيل الدخول أولاً قبل تغيير الموقع.');
  }

  const safeLat = roundCoordinate(latitude);
  const safeLng = roundCoordinate(longitude);
  const cleanCity = typeof cityName === 'string' ? clampString(cityName, 80, '').trim() : '';
  const cleanCountryCode =
    typeof countryMeta?.countryCode === 'string'
      ? clampString(countryMeta.countryCode, 4, '').trim().toUpperCase()
      : '';
  const cleanCountryNameAr =
    typeof countryMeta?.countryNameAr === 'string'
      ? clampString(countryMeta.countryNameAr, 80, '').trim()
      : '';
  const cleanCountryFlag =
    typeof countryMeta?.countryFlag === 'string'
      ? clampString(countryMeta.countryFlag, 16, '').trim()
      : '';
  const userRef = doc(db, 'users', uid);

  const runCustomLocationTx = async (): Promise<CustomLocationUpdateResult> => {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('لم يتم العثور على مستند المستخدم.');
      }

      const nowMs = Date.now();
      const userData = snap.data() as Record<string, unknown>;
      const storedTier = ALLOWED_VIPS.includes(userData.vipTier as VipTierId)
        ? (userData.vipTier as VipTierId)
        : vipTier;
      const isPaidVip =
        storedTier === 'vip' || storedTier === 'svip' || storedTier === 'ultimate';
      const lastChangeMs =
        userData.lastCustomLocationAt instanceof Timestamp
          ? userData.lastCustomLocationAt.toMillis()
          : null;

      if (
        !isPaidVip &&
        lastChangeMs !== null &&
        nowMs - lastChangeMs < CUSTOM_LOCATION_COOLDOWN_MS
      ) {
        return {
          updated: false,
          reason: 'cooldown',
          lastCustomLocationAtMs: lastChangeMs,
          nextEligibleAtMs: lastChangeMs + CUSTOM_LOCATION_COOLDOWN_MS,
        };
      }

      const patch: Record<string, unknown> = {
        latitude: safeLat,
        longitude: safeLng,
        isCustomLocation: true,
        lastCustomLocationAt: serverTimestamp(),
        locationUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanCity) {
        patch.city = cleanCity;
      }
      if (cleanCountryCode.length >= 2) {
        patch.countryCode = cleanCountryCode;
      }
      if (cleanCountryNameAr) {
        patch.countryNameAr = cleanCountryNameAr;
      }
      if (cleanCountryFlag) {
        patch.countryFlag = cleanCountryFlag;
      }

      tx.update(userRef, patch);

      return {
        updated: true,
        latitude: safeLat,
        longitude: safeLng,
        city: cleanCity || undefined,
        countryCode: cleanCountryCode.length >= 2 ? cleanCountryCode : undefined,
        countryNameAr: cleanCountryNameAr || undefined,
        countryFlag: cleanCountryFlag || undefined,
        lastCustomLocationAtMs: nowMs,
        nextEligibleAtMs: isPaidVip ? null : nowMs + CUSTOM_LOCATION_COOLDOWN_MS,
      };
    });
  };

  try {
    return await runCustomLocationTx();
  } catch (primaryError) {
    // Fallback for legacy/incomplete user documents or transient tx contention
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        throw primaryError;
      }
      const nowMs = Date.now();
      const existingData = snap.data() as Record<string, unknown>;
      const storedTier = ALLOWED_VIPS.includes(existingData.vipTier as VipTierId)
        ? (existingData.vipTier as VipTierId)
        : vipTier;
      const isPaidVip =
        storedTier === 'vip' || storedTier === 'svip' || storedTier === 'ultimate';
      const lastChangeMs =
        existingData.lastCustomLocationAt instanceof Timestamp
          ? existingData.lastCustomLocationAt.toMillis()
          : null;

      if (
        !isPaidVip &&
        lastChangeMs !== null &&
        nowMs - lastChangeMs < CUSTOM_LOCATION_COOLDOWN_MS
      ) {
        return {
          updated: false,
          reason: 'cooldown',
          lastCustomLocationAtMs: lastChangeMs,
          nextEligibleAtMs: lastChangeMs + CUSTOM_LOCATION_COOLDOWN_MS,
        };
      }

      const { user, pointsBalance } = mapFirestoreDocToUserProfile(uid, existingData, true);
      const payload = sanitizeUserPayload(uid, user, pointsBalance);
      const hasValidNumericId =
        typeof existingData.numericId === 'string' &&
        /^[0-9]{4,16}$/.test(existingData.numericId);
      const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;

      const normalizedDoc: Record<string, unknown> = {
        ...payload,
        uid,
        numericId: hasValidNumericId ? existingData.numericId : payload.numericId,
        inviteCode:
          typeof existingData.inviteCode === 'string' &&
          existingData.inviteCode.trim().length >= 4 &&
          existingData.inviteCode.trim().length <= 32
            ? existingData.inviteCode.trim()
            : hasValidNumericId
            ? existingData.numericId
            : payload.numericId,
        invitesCount:
          typeof existingData.invitesCount === 'number' && existingData.invitesCount >= 0
            ? existingData.invitesCount
            : 0,
        latitude: safeLat,
        longitude: safeLng,
        ...(cleanCity ? { city: cleanCity } : {}),
        ...(cleanCountryCode.length >= 2 ? { countryCode: cleanCountryCode } : {}),
        ...(cleanCountryNameAr ? { countryNameAr: cleanCountryNameAr } : {}),
        ...(cleanCountryFlag ? { countryFlag: cleanCountryFlag } : {}),
        isCustomLocation: true,
        lastCustomLocationAt: serverTimestamp(),
        locationUpdatedAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof existingData.subscriptionCount === 'number' && existingData.subscriptionCount >= 0) {
        normalizedDoc.subscriptionCount = Math.round(existingData.subscriptionCount);
      }
      if (existingData.lastSubscribedAt instanceof Timestamp) {
        normalizedDoc.lastSubscribedAt = existingData.lastSubscribedAt;
      }
      if (existingData.lastActive instanceof Timestamp) {
        normalizedDoc.lastActive = existingData.lastActive;
      } else {
        normalizedDoc.lastActive = serverTimestamp();
      }
      if (typeof existingData.invitedBy === 'string' && existingData.invitedBy.trim().length > 0) {
        normalizedDoc.invitedBy = existingData.invitedBy.trim();
      }
      if (typeof existingData.usedInviteCode === 'string') {
        normalizedDoc.usedInviteCode = existingData.usedInviteCode.slice(0, 32);
      }
      if (typeof existingData.isBanned === 'boolean') {
        normalizedDoc.isBanned = existingData.isBanned;
      }
      if (existingData.chatBanUntil instanceof Timestamp || existingData.chatBanUntil === null) {
        normalizedDoc.chatBanUntil = existingData.chatBanUntil;
      }
      if (typeof existingData.chatBanReason === 'string') {
        normalizedDoc.chatBanReason = existingData.chatBanReason.slice(0, 300);
      } else if (existingData.chatBanReason === null) {
        normalizedDoc.chatBanReason = null;
      }
      if (existingData.lastDailySpinAt instanceof Timestamp) {
        normalizedDoc.lastDailySpinAt = existingData.lastDailySpinAt;
      }

      await setDoc(userRef, normalizedDoc);
      return {
        updated: true,
        latitude: safeLat,
        longitude: safeLng,
        city: cleanCity || undefined,
        countryCode: cleanCountryCode.length >= 2 ? cleanCountryCode : undefined,
        countryNameAr: cleanCountryNameAr || undefined,
        countryFlag: cleanCountryFlag || undefined,
        lastCustomLocationAtMs: nowMs,
        nextEligibleAtMs: isPaidVip ? null : nowMs + CUSTOM_LOCATION_COOLDOWN_MS,
      };
    } catch (fallbackError) {
      const reason = formatFirestoreErrorReason(
        fallbackError instanceof Error ? fallbackError : primaryError
      );
      throw new Error(reason);
    }
  }
}

export async function updateUserPrivateInFirestore(
  uid: string,
  patch: Partial<Omit<PrivateAccountData, 'uid'>>
): Promise<void> {
  const path = `users/${uid}/private/account`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.email === 'string') cleanPatch.email = clampString(patch.email, 200);
  if (Array.isArray(patch.ownedFrames)) {
    cleanPatch.ownedFrames = sanitizeStringArray(patch.ownedFrames, 20);
  }
  if (Array.isArray(patch.claimedTaskIds)) {
    cleanPatch.claimedTaskIds = sanitizeStringArray(patch.claimedTaskIds, 50);
  }
  if (typeof patch.monthlyChatPackActive === 'boolean') {
    cleanPatch.monthlyChatPackActive = patch.monthlyChatPackActive;
  }
  if (Array.isArray(patch.blockedIds)) {
    cleanPatch.blockedIds = Array.from(new Set(sanitizeStringArray(patch.blockedIds, 200)));
  }
  if (Array.isArray(patch.friendIds)) {
    cleanPatch.friendIds = Array.from(new Set(sanitizeStringArray(patch.friendIds, 500)));
  }
  if (typeof patch.lastReadSupportAtMs === 'number') {
    cleanPatch.lastReadSupportAt = serverTimestamp();
    if (Number.isFinite(patch.lastReadSupportAtMs) && patch.lastReadSupportAtMs > 0) {
      cleanPatch.lastReadSupportAckMs = Math.floor(patch.lastReadSupportAtMs);
    }
  }

  try {
    const ref = doc(db, 'users', uid, 'private', 'account');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        ownedFrames: ['none'],
        claimedTaskIds: [],
        monthlyChatPackActive: false,
        blockedIds: [],
        friendIds: [],
        ...cleanPatch,
      });
    } else {
      await updateDoc(ref, cleanPatch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCurrentUser(
  uid: string,
  onUpdate: (data: { user: UserProfile; pointsBalance: number }) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(mapFirestoreDocToUserProfile(uid, snap.data() as Record<string, unknown>, true));
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeToUserPrivate(
  uid: string,
  onUpdate: (data: PrivateAccountData) => void
): Unsubscribe {
  const path = `users/${uid}/private/account`;
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'account'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      onUpdate({
        uid,
        email: typeof d.email === 'string' ? d.email : undefined,
        ownedFrames: Array.isArray(d.ownedFrames)
          ? (d.ownedFrames.filter((f): f is FrameId =>
              ALLOWED_FRAMES.includes(f as FrameId)
            ) as FrameId[])
          : ['none'],
        claimedTaskIds: Array.isArray(d.claimedTaskIds)
          ? d.claimedTaskIds.filter((x): x is string => typeof x === 'string')
          : [],
        monthlyChatPackActive: Boolean(d.monthlyChatPackActive),
        blockedIds: Array.isArray(d.blockedIds)
          ? Array.from(new Set(d.blockedIds.filter((x): x is string => typeof x === 'string')))
          : [],
        friendIds: Array.isArray(d.friendIds)
          ? Array.from(new Set(d.friendIds.filter((x): x is string => typeof x === 'string')))
          : [],
        lastReadSupportAtMs: Math.max(
          d.lastReadSupportAt instanceof Timestamp ? d.lastReadSupportAt.toMillis() : 0,
          typeof d.lastReadSupportAckMs === 'number' && Number.isFinite(d.lastReadSupportAckMs)
            ? d.lastReadSupportAckMs
            : 0
        ),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export const DISCOVERABLE_USERS_PAGE_SIZE = 30;
export type FirestoreDocCursor = QueryDocumentSnapshot<DocumentData> | null;

export function subscribeToDiscoverableUsers(
  currentUid: string,
  onUsers: (users: UserProfile[]) => void,
  onPageMeta?: (meta: { lastDoc: FirestoreDocCursor; hasMore: boolean }) => void
): Unsubscribe {
  const path = 'users';
  const q = query(
    collection(db, 'users'),
    where('isDiscoverable', '==', true),
    limit(DISCOVERABLE_USERS_PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = [];
      snap.forEach((docSnap) => {
        if (docSnap.id === currentUid) return;
        const { user } = mapFirestoreDocToUserProfile(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          false
        );
        list.push(user);
      });
      onUsers(list);
      onPageMeta?.({
        lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
        hasMore: snap.docs.length >= DISCOVERABLE_USERS_PAGE_SIZE,
      });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchDiscoverableUsersPage(
  currentUid: string,
  cursorDoc: FirestoreDocCursor = null,
  pageSize = DISCOVERABLE_USERS_PAGE_SIZE
): Promise<{
  users: UserProfile[];
  lastDoc: FirestoreDocCursor;
  hasMore: boolean;
}> {
  const q = cursorDoc
    ? query(
        collection(db, 'users'),
        where('isDiscoverable', '==', true),
        startAfter(cursorDoc),
        limit(pageSize)
      )
    : query(collection(db, 'users'), where('isDiscoverable', '==', true), limit(pageSize));
  const snap = await getDocs(q);
  const list: UserProfile[] = [];
  snap.forEach((docSnap) => {
    if (docSnap.id === currentUid) return;
    const { user } = mapFirestoreDocToUserProfile(
      docSnap.id,
      docSnap.data() as Record<string, unknown>,
      false
    );
    list.push(user);
  });
  return {
    users: list,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : cursorDoc,
    hasMore: snap.docs.length >= pageSize,
  };
}

export async function fetchDiscoverableUsersOnce(currentUid: string): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const res = await fetchDiscoverableUsersPage(currentUid, null, DISCOVERABLE_USERS_PAGE_SIZE);
    return res.users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export const ONLINE_ACTIVE_WINDOW_MS = 4 * 60 * 1000; // 4 minutes active window

export function isOnlineStatusHidden(
  user?: {
    vipTier?: VipTierId;
    privacySettings?: { showOnline?: boolean };
    isOfficialSupport?: boolean;
  } | null
): boolean {
  if (!user || user.isOfficialSupport) return false;
  const isSubscriber =
    user.vipTier === 'vip' || user.vipTier === 'svip' || user.vipTier === 'ultimate';
  return isSubscriber && user.privacySettings?.showOnline === false;
}

export function isUserActivelyOnline(
  user?: {
    isOnline?: boolean;
    online?: boolean;
    lastSeenMs?: number | null;
    lastActiveMs?: number | null;
    vipTier?: VipTierId;
    privacySettings?: { showOnline?: boolean };
    isOfficialSupport?: boolean;
  } | null,
  nowMs = Date.now()
): boolean {
  if (!user) return false;
  if (user.isOfficialSupport) return true;
  if (isOnlineStatusHidden(user)) return false;
  const sessionOpen = user.isOnline === true || user.online === true;
  if (!sessionOpen) return false;
  const ts =
    typeof user.lastActiveMs === 'number' && Number.isFinite(user.lastActiveMs)
      ? user.lastActiveMs
      : typeof user.lastSeenMs === 'number' && Number.isFinite(user.lastSeenMs)
      ? user.lastSeenMs
      : null;
  if (ts === null) return false;
  if (ts > nowMs + 5 * 60 * 1000) return false;
  return nowMs - ts <= ONLINE_ACTIVE_WINDOW_MS;
}

const SMART_LAST_SEEN_COPY: Record<
  AppLanguage,
  {
    offline: string;
    onlineNow: string;
    momentsAgo: string;
    minuteOne: string;
    minutes: (n: number) => string;
    hourOne: string;
    hours: (n: number) => string;
    yesterday: string;
    days: (n: number) => string;
    longAgo: string;
  }
> = {
  ar: {
    offline: 'غير متصل',
    onlineNow: 'على الإنترنت الآن',
    momentsAgo: 'قبل لحظات',
    minuteOne: 'قبل دقيقة',
    minutes: (n) => (n === 2 ? 'قبل دقيقتين' : n <= 10 ? `قبل ${n} دقائق` : `قبل ${n} دقيقة`),
    hourOne: 'قبل ساعة',
    hours: (n) => (n === 2 ? 'قبل ساعتين' : n <= 10 ? `قبل ${n} ساعات` : `قبل ${n} ساعة`),
    yesterday: 'منذ الأمس',
    days: (n) => (n === 2 ? 'منذ يومين' : n <= 10 ? `منذ ${n} أيام` : `منذ ${n} يوماً`),
    longAgo: 'منذ فترة طويلة',
  },
  en: {
    offline: 'Offline',
    onlineNow: 'Online now',
    momentsAgo: 'Just now',
    minuteOne: '1m ago',
    minutes: (n) => `${n}m ago`,
    hourOne: '1h ago',
    hours: (n) => `${n}h ago`,
    yesterday: 'Yesterday',
    days: (n) => `${n}d ago`,
    longAgo: 'A while ago',
  },
  tr: {
    offline: 'Çevrimdışı',
    onlineNow: 'Şu an çevrimiçi',
    momentsAgo: 'Az önce',
    minuteOne: '1 dk önce',
    minutes: (n) => `${n} dk önce`,
    hourOne: '1 sa önce',
    hours: (n) => `${n} sa önce`,
    yesterday: 'Dün',
    days: (n) => `${n} gün önce`,
    longAgo: 'Uzun zaman önce',
  },
  fr: {
    offline: 'Hors ligne',
    onlineNow: 'En ligne',
    momentsAgo: 'À l’instant',
    minuteOne: 'Il y a 1 min',
    minutes: (n) => `Il y a ${n} min`,
    hourOne: 'Il y a 1 h',
    hours: (n) => `Il y a ${n} h`,
    yesterday: 'Hier',
    days: (n) => `Il y a ${n} j`,
    longAgo: 'Il y a longtemps',
  },
  es: {
    offline: 'Desconectado',
    onlineNow: 'En línea ahora',
    momentsAgo: 'Hace un momento',
    minuteOne: 'Hace 1 min',
    minutes: (n) => `Hace ${n} min`,
    hourOne: 'Hace 1 h',
    hours: (n) => `Hace ${n} h`,
    yesterday: 'Ayer',
    days: (n) => `Hace ${n} d`,
    longAgo: 'Hace tiempo',
  },
  hi: {
    offline: 'ऑफ़लाइन',
    onlineNow: 'अभी ऑनलाइन',
    momentsAgo: 'अभी-अभी',
    minuteOne: '1 मिनट पहले',
    minutes: (n) => `${n} मिनट पहले`,
    hourOne: '1 घंटा पहले',
    hours: (n) => `${n} घंटे पहले`,
    yesterday: 'कल',
    days: (n) => `${n} दिन पहले`,
    longAgo: 'काफी समय पहले',
  },
  zh: {
    offline: '离线',
    onlineNow: '当前在线',
    momentsAgo: '刚刚',
    minuteOne: '1分钟前',
    minutes: (n) => `${n}分钟前`,
    hourOne: '1小时前',
    hours: (n) => `${n}小时前`,
    yesterday: '昨天',
    days: (n) => `${n}天前`,
    longAgo: '很久以前',
  },
  ru: {
    offline: 'Не в сети',
    onlineNow: 'В сети сейчас',
    momentsAgo: 'Только что',
    minuteOne: '1 мин назад',
    minutes: (n) => `${n} мин назад`,
    hourOne: '1 ч назад',
    hours: (n) => `${n} ч назад`,
    yesterday: 'Вчера',
    days: (n) => `${n} дн. назад`,
    longAgo: 'Давно',
  },
};

export function formatSmartLastSeen(
  isOnline?: boolean,
  lastSeenMs?: number | null,
  hideOnlineStatus = false,
  nowMs = Date.now(),
  language: AppLanguage = 'ar'
): string {
  const copy = SMART_LAST_SEEN_COPY[language] || SMART_LAST_SEEN_COPY.en;
  if (hideOnlineStatus) return copy.offline;
  const hasValidTs =
    typeof lastSeenMs === 'number' &&
    Number.isFinite(lastSeenMs) &&
    lastSeenMs <= nowMs + 5 * 60 * 1000;
  if (
    isOnline === true &&
    hasValidTs &&
    nowMs - (lastSeenMs as number) <= ONLINE_ACTIVE_WINDOW_MS
  ) {
    return copy.onlineNow;
  }
  if (hasValidTs) {
    const diffMs = Math.max(0, nowMs - (lastSeenMs as number));
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return copy.momentsAgo;
    if (diffMin < 60) {
      return diffMin === 1 ? copy.minuteOne : copy.minutes(diffMin);
    }
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs <= 23) {
      return diffHrs === 1 ? copy.hourOne : copy.hours(diffHrs);
    }
    const diffDays = Math.floor(diffHrs / 24);
    if (diffDays === 1) return copy.yesterday;
    if (diffDays <= 30) return copy.days(diffDays);
    return copy.longAgo;
  }
  return copy.longAgo;
}

function formatFirestoreTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  }
  return 'الآن';
}

function parseMessageStatus(val: unknown): MessageStatus {
  if (val === 'delivered' || val === 'read') return val;
  return 'sent';
}

function parseReactions(raw: unknown): Record<string, string[]> | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const out: Record<string, string[]> = {};
  for (const [emoji, uids] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(uids)) {
      const clean = uids.filter((x): x is string => typeof x === 'string' && x.length > 0);
      if (clean.length > 0) {
        out[emoji] = clean;
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseReplyTo(raw: unknown): MessageReplyTo | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  const id = typeof r.messageId === 'string' ? r.messageId : typeof r.id === 'string' ? r.id : '';
  const senderId = typeof r.senderId === 'string' ? r.senderId : '';
  const senderName = typeof r.senderName === 'string' ? r.senderName : 'عضو';
  if (!id || !senderId) return undefined;
  const type = (r.type as ChatMessage['type']) || 'text';
  const text =
    typeof r.previewText === 'string'
      ? r.previewText
      : typeof r.text === 'string'
      ? r.text
      : undefined;
  return { id, senderId, senderName, type, text };
}

export function subscribeToUserChats(
  currentUid: string,
  onThreads: (
    threads: {
      chatId: string;
      partnerUid: string;
      lastMessagePreview: string;
      lastMessageType: 'text' | 'voice' | 'video' | 'gift' | 'image';
      lastSenderId: string;
      lastMessageStatus: MessageStatus;
      isPartnerTyping: boolean;
      lastTimestamp: string;
      updatedAtMs: number;
    }[]
  ) => void
): Unsubscribe {
  const path = 'chats';
  const q = query(
    collection(db, 'chats'),
    where('participantIds', 'array-contains', currentUid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const participantIds = Array.isArray(data.participantIds)
            ? data.participantIds.filter((x): x is string => typeof x === 'string')
            : [];
          const partnerUid = participantIds.find((id) => id !== currentUid) || '';
          const rawType = String(data.lastMessageType || 'text');
          const previewOverrides =
            typeof data.previewOverrides === 'object' && data.previewOverrides !== null
              ? (data.previewOverrides as Record<string, Record<string, unknown>>)
              : null;
          const myOverride = previewOverrides?.[currentUid] || null;
          const resolvedRawType = myOverride
            ? String(myOverride.lastMessageType || 'text')
            : rawType;
          const lastMessageType: 'text' | 'voice' | 'video' | 'gift' | 'image' =
            resolvedRawType === 'voice'
              ? 'voice'
              : resolvedRawType === 'video'
              ? 'video'
              : resolvedRawType === 'gift' || resolvedRawType === 'ai-song'
              ? 'gift'
              : resolvedRawType === 'image'
              ? 'image'
              : 'text';
          const effectiveUpdatedAt =
            myOverride?.updatedAt instanceof Timestamp ? myOverride.updatedAt : data.updatedAt;
          const updatedAtMs =
            effectiveUpdatedAt instanceof Timestamp ? effectiveUpdatedAt.toMillis() : Date.now();
          const typingField = data.isTyping;
          const isPartnerTyping =
            typeof typingField === 'boolean'
              ? typingField
              : typeof typingField === 'object' && typingField !== null
              ? Boolean((typingField as Record<string, unknown>)[partnerUid])
              : false;
          return {
            chatId: d.id,
            partnerUid,
            lastMessagePreview: String(
              (myOverride ? myOverride.lastMessagePreview : data.lastMessagePreview) || ''
            ),
            lastMessageType,
            lastSenderId: String(
              (myOverride ? myOverride.lastSenderId : data.lastSenderId) || ''
            ),
            lastMessageStatus: parseMessageStatus(
              myOverride ? myOverride.lastMessageStatus : data.lastMessageStatus
            ),
            isPartnerTyping,
            lastTimestamp: formatFirestoreTimestamp(effectiveUpdatedAt),
            updatedAtMs,
          };
        })
        .filter((x) => Boolean(x.partnerUid))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onThreads(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToChatDocumentTyping(
  chatId: string,
  partnerUid: string,
  onTyping: (isTyping: boolean) => void
): Unsubscribe {
  const path = `chats/${chatId}`;
  return onSnapshot(
    doc(db, 'chats', chatId),
    (snap) => {
      if (!snap.exists()) {
        onTyping(false);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const typingField = data.isTyping;
      if (typeof typingField === 'boolean') {
        onTyping(typingField);
        return;
      }
      if (typeof typingField === 'object' && typingField !== null) {
        onTyping(Boolean((typingField as Record<string, unknown>)[partnerUid]));
        return;
      }
      onTyping(false);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export async function setChatTypingStatusFirestore(
  chatId: string,
  uid: string,
  isTyping: boolean
): Promise<void> {
  const path = `chats/${chatId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId), {
      [`isTyping.${uid}`]: isTyping,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export const CHAT_MESSAGES_PAGE_SIZE = 40;

function mapFirestoreChatMessageDoc(d: {
  id: string;
  data: () => Record<string, unknown>;
}): ChatMessage {
  const data = d.data();
  const deletedFor = Array.isArray(data.deletedFor)
    ? data.deletedFor.filter((x): x is string => typeof x === 'string')
    : undefined;
  return {
    id: d.id,
    senderId: String(data.senderId || ''),
    type: (data.type as ChatMessage['type']) || 'text',
    text: typeof data.text === 'string' ? data.text : undefined,
    voiceDurationSec:
      typeof data.voiceDurationSec === 'number' ? data.voiceDurationSec : undefined,
    voiceUrl: typeof data.voiceUrl === 'string' ? data.voiceUrl : undefined,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : undefined,
    giftId: typeof data.giftId === 'string' ? data.giftId : undefined,
    giftName: typeof data.giftName === 'string' ? data.giftName : undefined,
    giftCost: typeof data.giftCost === 'number' ? data.giftCost : undefined,
    songTitle: typeof data.songTitle === 'string' ? data.songTitle : undefined,
    timestamp: formatFirestoreTimestamp(data.createdAt),
    status: parseMessageStatus(data.status),
    reactions: parseReactions(data.reactions),
    replyTo: parseReplyTo(data.replyTo),
    deletedFor: deletedFor && deletedFor.length > 0 ? deletedFor : undefined,
  };
}

export function subscribeToChatMessages(
  chatId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onPageMeta?: (meta: { earliestDoc: FirestoreDocCursor; hasMoreOlder: boolean }) => void
): Unsubscribe {
  const path = `chats/${chatId}/messages`;
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(CHAT_MESSAGES_PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs.map((d) =>
        mapFirestoreChatMessageDoc({ id: d.id, data: () => d.data() as Record<string, unknown> })
      );
      onMessages(msgs);
      onPageMeta?.({
        earliestDoc: snap.docs.length > 0 ? snap.docs[0] : null,
        hasMoreOlder: snap.docs.length >= CHAT_MESSAGES_PAGE_SIZE,
      });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchOlderChatMessagesPage(
  chatId: string,
  beforeDoc: FirestoreDocCursor,
  pageSize = CHAT_MESSAGES_PAGE_SIZE
): Promise<{
  messages: ChatMessage[];
  earliestDoc: FirestoreDocCursor;
  hasMoreOlder: boolean;
}> {
  if (!chatId || !beforeDoc) {
    return { messages: [], earliestDoc: null, hasMoreOlder: false };
  }
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    endBefore(beforeDoc),
    limitToLast(pageSize)
  );
  const snap = await getDocs(q);
  const msgs: ChatMessage[] = snap.docs.map((d) =>
    mapFirestoreChatMessageDoc({ id: d.id, data: () => d.data() as Record<string, unknown> })
  );
  return {
    messages: msgs,
    earliestDoc: snap.docs.length > 0 ? snap.docs[0] : beforeDoc,
    hasMoreOlder: snap.docs.length >= pageSize,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio blob'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

const CLOUDINARY_IMAGE_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/bnxcexx9/image/upload';
const CLOUDINARY_AUTO_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/bnxcexx9/auto/upload';
const CLOUDINARY_UPLOAD_PRESET = 'ml_default';

async function uploadAudioBlobToCloudinary(
  blob: Blob,
  fileNamePrefix: string
): Promise<string> {
  const mime = (blob.type || 'audio/webm').toLowerCase();
  const ext =
    mime.includes('mp4') || mime.includes('m4a')
      ? 'm4a'
      : mime.includes('ogg')
      ? 'ogg'
      : mime.includes('mpeg') || mime.includes('mp3')
      ? 'mp3'
      : mime.includes('wav')
      ? 'wav'
      : 'webm';
  const file = new File([blob], `${fileNamePrefix}_${Date.now()}.${ext}`, {
    type: mime || 'audio/webm',
  });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const resp = await fetch(CLOUDINARY_AUTO_UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  let payload: { secure_url?: string; url?: string; error?: { message?: string } } | null = null;
  try {
    payload = (await resp.json()) as {
      secure_url?: string;
      url?: string;
      error?: { message?: string };
    };
  } catch {
    payload = null;
  }

  if (!resp.ok) {
    throw new Error(
      payload?.error?.message || `فشل رفع الملف الصوتي إلى Cloudinary (HTTP ${resp.status}).`
    );
  }

  const secureUrl =
    typeof payload?.secure_url === 'string'
      ? payload.secure_url.trim()
      : typeof payload?.url === 'string'
      ? payload.url.trim().replace(/^http:\/\//i, 'https://')
      : '';
  if (!secureUrl) {
    throw new Error('لم يتم استلام رابط الملف الصوتي من السحابة.');
  }
  return secureUrl;
}

export async function uploadVoiceIntroToCloudinary(
  uid: string,
  blob: Blob
): Promise<string> {
  if (!blob || blob.size <= 0) {
    throw new Error('التسجيل الصوتي فارغ، يرجى المحاولة مرة أخرى.');
  }
  if (blob.size > 15 * 1024 * 1024) {
    throw new Error('حجم التسجيل الصوتي كبير جداً.');
  }
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    const dataUrl = await blobToDataUrl(blob);
    if (dataUrl.length > 495000) {
      throw new Error('حجم التسجيل الصوتي كبير جداً في وضع التجربة.');
    }
    return dataUrl;
  }
  try {
    return await withNetworkAutoRetry('رفع التعريف الصوتي', () =>
      uploadAudioBlobToCloudinary(blob, `voice_intro_${uid}`)
    );
  } catch (error) {
    void logSystemError({
      operation: 'رفع التعريف الصوتي',
      error,
      userId: uid,
      source: 'cloudinary',
    });
    throw error;
  }
}

export async function uploadVoiceMessageAudio(
  chatId: string,
  senderUid: string,
  blob: Blob
): Promise<string> {
  if (!blob || blob.size <= 0) {
    throw new Error('الرسالة الصوتية فارغة، يرجى التسجيل مرة أخرى.');
  }
  if (blob.size > 15 * 1024 * 1024) {
    throw new Error('حجم الرسالة الصوتية كبير جداً');
  }
  if (!senderUid || !auth.currentUser || auth.currentUser.uid !== senderUid) {
    const dataUrl = await blobToDataUrl(blob);
    if (dataUrl.length > 495000) {
      throw new Error('حجم الرسالة الصوتية كبير جداً');
    }
    return dataUrl;
  }
  try {
    const safeChatId = (chatId || 'chat').replace(/[^a-zA-Z0-9_-]/g, '_');
    return await withNetworkAutoRetry('رفع رسالة صوتية', () =>
      uploadAudioBlobToCloudinary(blob, `voice_msg_${safeChatId}`)
    );
  } catch (error) {
    void logSystemError({
      operation: 'رفع رسالة صوتية',
      error,
      userId: senderUid,
      source: 'cloudinary',
    });
    throw error;
  }
}

async function compressProfileImageFile(
  file: File,
  maxDimension = 1600,
  quality = 0.92
): Promise<{ blob: Blob; dataUrl: string }> {
  const isImageMime = typeof file.type === 'string' && file.type.startsWith('image/');
  const isImageExt =
    typeof file.name === 'string' &&
    /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 15 ميغابايت).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذّر قراءة الصورة المختارة.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * scale));
    const targetH = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذّر معالجة الصورة على هذا المتصفح.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('تعذّر ضغط الصورة.'));
        },
        'image/jpeg',
        quality
      );
    });
    return { blob, dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadImageToCloudinary(
  blob: Blob,
  fileNamePrefix = 'image'
): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('جهازك غير متصل بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
  }

  const formData = new FormData();
  const safePrefix = fileNamePrefix.replace(/[^a-zA-Z0-9_-]/g, '_') || 'image';
  formData.append('file', blob, `${safePrefix}_${Date.now()}.jpg`);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(CLOUDINARY_IMAGE_UPLOAD_URL, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => null)) as {
      secure_url?: unknown;
      url?: unknown;
      error?: { message?: unknown };
    } | null;

    if (!response.ok) {
      const apiMsg =
        typeof payload?.error?.message === 'string' && payload.error.message.trim()
          ? payload.error.message.trim()
          : '';
      throw new Error(apiMsg ? `تعذّر رفع الصورة: ${apiMsg}` : `فشل رفع الصورة (${response.status}).`);
    }

    const secureUrl =
      typeof payload?.secure_url === 'string' && payload.secure_url.trim()
        ? payload.secure_url.trim()
        : typeof payload?.url === 'string' && payload.url.trim()
        ? payload.url.trim().replace(/^http:\/\//i, 'https://')
        : '';

    if (!secureUrl) {
      throw new Error('لم يتم استلام رابط الصورة المباشر من الخدمة السحابية، حاول مرة أخرى.');
    }

    return secureUrl;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('انتهت مهلة رفع الصورة، يرجى المحاولة مرة أخرى.');
    }
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(msg || 'تعذّر رفع الصورة إلى الخدمة السحابية، حاول مرة أخرى.');
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function uploadProfilePhotoToCloudinary(
  uid: string | null,
  file: File
): Promise<string> {
  try {
    const { blob, dataUrl } = await compressProfileImageFile(file, 1600, 0.92);

    if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
      return dataUrl;
    }

    return await uploadImageToCloudinary(blob, `profile_${uid}`);
  } catch (error) {
    void logSystemError({
      operation: 'رفع صورة البروفايل',
      error,
      userId: uid || undefined,
      source: 'cloudinary',
    });
    throw error;
  }
}

export async function uploadChatImageToCloudinary(
  chatId: string,
  senderUid: string | null,
  file: File,
  allowDataUrlFallback = false
): Promise<string> {
  try {
    const { blob, dataUrl } = await compressProfileImageFile(file, 1600, 0.9);

    if (!senderUid || !auth.currentUser || auth.currentUser.uid !== senderUid) {
      return dataUrl;
    }

    try {
      return await uploadImageToCloudinary(blob, `chat_${chatId || 'room'}`);
    } catch (error) {
      if (allowDataUrlFallback) {
        return dataUrl;
      }
      throw error;
    }
  } catch (error) {
    void logSystemError({
      operation: 'رفع صورة في الدردشة',
      error,
      userId: senderUid || undefined,
      source: 'cloudinary',
    });
    throw error;
  }
}

export const MAX_CHAT_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ChatVideoUploadOptions {
  onProgress?: (percent: number) => void;
  onTaskCreated?: (cancel: () => void) => void;
}

export class VideoUploadCancelledError extends Error {
  constructor() {
    super('تم إلغاء رفع الفيديو.');
    this.name = 'VideoUploadCancelledError';
  }
}

async function uploadVideoToCloudinaryXhr(
  file: File,
  safeChatId: string,
  options?: ChatVideoUploadOptions
): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('جهازك غير متصل بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
  }

  return await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let userCancelled = false;
    let lastLoaded = 0;
    let stallTimer: number | null = null;

    const clearStallTimer = () => {
      if (stallTimer !== null) {
        window.clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const armStallTimer = () => {
      clearStallTimer();
      stallTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          xhr.abort();
        } catch {
          // ignore
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          reject(new Error('انقطع الاتصال بالإنترنت أثناء رفع الفيديو، يرجى المحاولة مجدداً.'));
        } else {
          reject(new Error('انتهت مهلة رفع الفيديو بسبب بطء استجابة الخادم، يرجى المحاولة مرة أخرى.'));
        }
      }, 45000);
    };

    options?.onTaskCreated?.(() => {
      userCancelled = true;
      clearStallTimer();
      try {
        xhr.abort();
      } catch {
        // ignore
      }
    });

    xhr.open('POST', CLOUDINARY_AUTO_UPLOAD_URL, true);
    xhr.timeout = 180000;

    xhr.upload.onprogress = (ev) => {
      if (settled) return;
      if (ev.loaded > lastLoaded) {
        lastLoaded = ev.loaded;
        armStallTimer();
      }
      const total = ev.lengthComputable && ev.total > 0 ? ev.total : file.size || 1;
      const pct = Math.min(99, Math.max(1, Math.round((ev.loaded / total) * 100)));
      options?.onProgress?.(pct);
    };

    xhr.onabort = () => {
      if (settled) return;
      settled = true;
      clearStallTimer();
      if (userCancelled) {
        reject(new VideoUploadCancelledError());
      } else {
        reject(new Error('تم إيقاف عملية رفع الفيديو قبل اكتمالها.'));
      }
    };

    xhr.ontimeout = () => {
      if (settled) return;
      settled = true;
      clearStallTimer();
      reject(new Error('انتهت مهلة رفع الفيديو، يرجى المحاولة مرة أخرى.'));
    };

    xhr.onerror = () => {
      if (settled) return;
      settled = true;
      clearStallTimer();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reject(new Error('جهازك غير متصل بالإنترنت، تعذر إرسال الفيديو.'));
      } else {
        reject(new Error('تعذر الاتصال بخدمة Cloudinary لرفع الفيديو، يرجى المحاولة مرة أخرى.'));
      }
    };

    xhr.onload = () => {
      if (settled) return;
      settled = true;
      clearStallTimer();

      let parsed: {
        secure_url?: string;
        url?: string;
        error?: { message?: string };
      } | null = null;
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as {
          secure_url?: string;
          url?: string;
          error?: { message?: string };
        };
      } catch {
        parsed = null;
      }

      const secureUrl =
        typeof parsed?.secure_url === 'string'
          ? parsed.secure_url.trim()
          : typeof parsed?.url === 'string'
          ? parsed.url.trim().replace(/^http:\/\//i, 'https://')
          : '';

      if (xhr.status >= 200 && xhr.status < 300 && secureUrl) {
        options?.onProgress?.(100);
        resolve(secureUrl);
        return;
      }

      if (xhr.status === 413) {
        reject(new Error('حجم الفيديو يتجاوز الحد الأقصى المسموح على السحابة.'));
        return;
      }
      reject(
        new Error(
          parsed?.error?.message || `تعذر إتمام رفع الفيديو إلى السحابة (رمز الاستجابة ${xhr.status}).`
        )
      );
    };

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('context', `chat_id=${safeChatId}`);

    armStallTimer();
    xhr.send(formData);
  });
}

export async function uploadChatVideoToStorage(
  chatId: string,
  senderUid: string | null,
  file: File,
  options?: ChatVideoUploadOptions
): Promise<string> {
  const safeType = typeof file.type === 'string' ? file.type : '';
  const safeName = typeof file.name === 'string' ? file.name : '';
  const isVideoMime = safeType.startsWith('video/');
  const hasVideoExt = /\.(mp4|webm|mov|m4v|3gp|mkv|avi)$/i.test(safeName);
  if (!isVideoMime && !hasVideoExt) {
    throw new Error('صيغة الملف غير مدعومة. يرجى اختيار ملف فيديو صالح (MP4 أو WebM أو MOV).');
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error('ملف الفيديو فارغ أو تالف، يرجى اختيار ملف آخر.');
  }
  if (file.size > MAX_CHAT_VIDEO_BYTES) {
    throw new Error('حجم الفيديو يتجاوز الحد الأقصى المسموح (50 ميغابايت).');
  }

  options?.onProgress?.(0);

  if (!senderUid || !auth.currentUser || auth.currentUser.uid !== senderUid) {
    let cancelled = false;
    options?.onTaskCreated?.(() => {
      cancelled = true;
    });
    options?.onProgress?.(45);
    try {
      const objUrl = URL.createObjectURL(file);
      if (cancelled) throw new VideoUploadCancelledError();
      options?.onProgress?.(100);
      return objUrl;
    } catch {
      const dataUrl = await blobToDataUrl(file);
      if (cancelled) throw new VideoUploadCancelledError();
      options?.onProgress?.(100);
      return dataUrl;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('جهازك غير متصل بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
  }

  const safeChatId = (chatId || 'group').replace(/[^a-zA-Z0-9_-]/g, '_');

  try {
    return await uploadVideoToCloudinaryXhr(file, safeChatId, options);
  } catch (error) {
    if (!(error instanceof VideoUploadCancelledError)) {
      void logSystemError({
        operation: 'رفع فيديو في الدردشة',
        error,
        userId: senderUid || undefined,
        source: 'cloudinary',
      });
    }
    throw error;
  }
}

export async function sendChatMessageFirestore(
  senderUid: string,
  partnerUid: string,
  payload: {
    type: 'text' | 'voice' | 'image' | 'video';
    text?: string;
    voiceDurationSec?: number;
    voiceUrl?: string;
    imageUrl?: string;
    videoUrl?: string;
    replyTo?: MessageReplyTo;
    initialStatus?: MessageStatus;
  }
): Promise<void> {
  const chatId = getChatDocId(senderUid, partnerUid);
  const chatRef = doc(db, 'chats', chatId);
  const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
  const msgStatus: MessageStatus = payload.initialStatus === 'delivered' ? 'delivered' : 'sent';

  const preview =
    payload.type === 'voice'
      ? 'رسالة صوتية'
      : payload.type === 'image'
      ? '📷 صورة'
      : payload.type === 'video'
      ? '🎬 فيديو'
      : clampString(payload.text, 300, '');

  const msgData: Record<string, unknown> = {
    senderId: senderUid,
    type: payload.type,
    status: msgStatus,
    createdAt: serverTimestamp(),
  };
  if (payload.type === 'text' && payload.text) {
    msgData.text = clampString(payload.text, 1000);
  }
  if (payload.type === 'voice') {
    if (typeof payload.voiceDurationSec === 'number') {
      msgData.voiceDurationSec = Math.min(600, Math.max(0, Math.round(payload.voiceDurationSec)));
    }
    if (payload.voiceUrl && payload.voiceUrl.length <= 500000) {
      msgData.voiceUrl = payload.voiceUrl;
    }
  }
  if (payload.type === 'image' && payload.imageUrl) {
    msgData.imageUrl = clampString(payload.imageUrl, 500);
  }
  if (payload.type === 'video' && payload.videoUrl) {
    msgData.videoUrl = payload.videoUrl.slice(0, 500000);
  }
  if (payload.replyTo && payload.replyTo.id && payload.replyTo.senderId) {
    const replyPreview =
      payload.replyTo.type === 'voice'
        ? '🎤 رسالة صوتية'
        : payload.replyTo.type === 'image'
        ? '📷 صورة'
        : payload.replyTo.type === 'video'
        ? '🎬 فيديو'
        : clampString(payload.replyTo.text, 200, '');
    msgData.replyTo = {
      messageId: clampString(payload.replyTo.id, 128),
      senderId: clampString(payload.replyTo.senderId, 128),
      senderName: clampString(payload.replyTo.senderName, 60, 'عضو') || 'عضو',
      type: payload.replyTo.type,
      previewText: replyPreview,
    };
  }

  try {
    await withNetworkAutoRetry('إرسال رسالة خاصة', async () => {
      const chatSnap = await getDoc(chatRef);
      const batch = writeBatch(db);
      if (!chatSnap.exists()) {
        batch.set(chatRef, {
          participantIds: [senderUid, partnerUid],
          lastMessagePreview: preview,
          lastMessageType: payload.type,
          lastSenderId: senderUid,
          lastMessageStatus: msgStatus,
          isTyping: { [senderUid]: false },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(chatRef, {
          lastMessagePreview: preview,
          lastMessageType: payload.type,
          lastSenderId: senderUid,
          lastMessageStatus: msgStatus,
          [`isTyping.${senderUid}`]: false,
          previewOverrides: deleteField(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(msgRef, msgData);
      await batch.commit();
    });
    void touchUserActivityInFirestore(senderUid);
  } catch (error) {
    void logSystemError({
      operation: 'إرسال رسالة خاصة',
      error,
      userId: senderUid,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
  }
}

export async function toggleMessageReactionFirestore(
  chatId: string,
  messageId: string,
  uid: string,
  emoji: string
): Promise<void> {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(msgRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const existingReactions = parseReactions(data.reactions) || {};
      const currentList = existingReactions[emoji] || [];
      const hasReacted = currentList.includes(uid);
      const nextReactions: Record<string, string[]> = { ...existingReactions };

      if (hasReacted) {
        const filtered = currentList.filter((id) => id !== uid);
        if (filtered.length > 0) {
          nextReactions[emoji] = filtered;
        } else {
          delete nextReactions[emoji];
        }
      } else {
        if (!nextReactions[emoji] && Object.keys(nextReactions).length >= 10) {
          return;
        }
        nextReactions[emoji] = [...currentList, uid];
      }

      tx.update(msgRef, { reactions: nextReactions });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

export async function deleteChatMessageFirestore(
  chatId: string,
  messageId: string,
  uid: string,
  options?: { isLatestMessage?: boolean }
): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'chats', chatId, 'messages', messageId), {
      deletedFor: arrayUnion(uid),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return;
  }

  if (options?.isLatestMessage === false) return;

  try {
    const recentSnap = await getDocs(
      query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(30))
    );
    const latestVisibleDoc = recentSnap.docs.find((docSnap) => {
      if (docSnap.id === messageId) return false;
      const data = docSnap.data() as Record<string, unknown>;
      const deletedList = Array.isArray(data.deletedFor) ? data.deletedFor : [];
      return !deletedList.includes(uid);
    });
    const chatRef = doc(db, 'chats', chatId);
    if (!latestVisibleDoc) {
      await updateDoc(chatRef, {
        [`previewOverrides.${uid}`]: {
          lastMessagePreview: '',
          lastMessageType: 'text',
          lastSenderId: uid,
          lastMessageStatus: 'read',
        },
      });
      return;
    }

    const d = latestVisibleDoc.data() as Record<string, unknown>;
    const msgType = String(d.type || 'text');
    const lastMessageType: 'text' | 'voice' | 'video' | 'gift' | 'image' =
      msgType === 'voice'
        ? 'voice'
        : msgType === 'video'
        ? 'video'
        : msgType === 'image'
        ? 'image'
        : msgType === 'gift' || msgType === 'ai-song'
        ? 'gift'
        : 'text';

    const lastMessagePreview =
      msgType === 'voice'
        ? 'رسالة صوتية'
        : msgType === 'image'
        ? '📷 صورة'
        : msgType === 'video'
        ? '🎬 فيديو'
        : msgType === 'gift'
        ? clampString(`🎁 أرسل ${String(d.giftName || 'هدية')}`, 300)
        : msgType === 'ai-song'
        ? clampString(`🎵 ${String(d.songTitle || 'أغنية')}`, 300)
        : clampString(typeof d.text === 'string' ? d.text : '', 300, '');

    await updateDoc(chatRef, {
      [`previewOverrides.${uid}`]: {
        lastMessagePreview,
        lastMessageType,
        lastSenderId: String(d.senderId || ''),
        lastMessageStatus: parseMessageStatus(d.status),
        ...(d.createdAt ? { updatedAt: d.createdAt } : {}),
      },
    });
  } catch {
    // Non-fatal chat summary sync failure; message was already marked deletedFor uid
  }
}

export async function markChatMessagesDeliveredFirestore(
  chatId: string,
  currentUid: string
): Promise<void> {
  try {
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);
    if (!chatSnap.exists()) return;
    const chatData = chatSnap.data() as Record<string, unknown>;
    if (
      String(chatData.lastSenderId || '') !== currentUid &&
      (!chatData.lastMessageStatus || chatData.lastMessageStatus === 'sent')
    ) {
      await updateDoc(chatRef, { lastMessageStatus: 'delivered' }).catch(() => {});
    }

    const msgsSnap = await getDocs(
      query(collection(db, 'chats', chatId, 'messages'), limit(80))
    );
    const batch = writeBatch(db);
    let count = 0;
    msgsSnap.docs.forEach((d) => {
      const m = d.data() as Record<string, unknown>;
      if (String(m.senderId || '') !== currentUid && (!m.status || m.status === 'sent')) {
        batch.update(d.ref, { status: 'delivered' });
        count++;
      }
    });
    if (count > 0) {
      await batch.commit();
    }
  } catch {
    // Non-fatal status sync failure
  }
}

export async function markChatMessagesReadFirestore(
  chatId: string,
  currentUid: string
): Promise<void> {
  try {
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);
    if (!chatSnap.exists()) return;
    const chatData = chatSnap.data() as Record<string, unknown>;
    if (String(chatData.lastSenderId || '') !== currentUid && chatData.lastMessageStatus !== 'read') {
      await updateDoc(chatRef, { lastMessageStatus: 'read' }).catch(() => {});
    }

    const msgsSnap = await getDocs(
      query(collection(db, 'chats', chatId, 'messages'), limit(120))
    );
    const batch = writeBatch(db);
    let count = 0;
    msgsSnap.docs.forEach((d) => {
      const m = d.data() as Record<string, unknown>;
      if (String(m.senderId || '') !== currentUid && m.status !== 'read') {
        batch.update(d.ref, { status: 'read' });
        count++;
      }
    });
    if (count > 0) {
      await batch.commit();
    }
  } catch {
    // Non-fatal status sync failure
  }
}

export async function clearChatHistoryFirestore(
  chatId: string,
  currentUid: string
): Promise<void> {
  try {
    const msgsRef = collection(db, 'chats', chatId, 'messages');
    const snap = await getDocs(query(msgsRef, limit(400)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.update(doc(db, 'chats', chatId), {
      lastMessagePreview: 'تم مسح سجل المحادثة',
      lastMessageType: 'text',
      lastSenderId: currentUid,
      lastMessageStatus: 'read',
      previewOverrides: deleteField(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
  }
}

export async function deleteChatThreadFirestore(chatId: string): Promise<void> {
  try {
    const msgsRef = collection(db, 'chats', chatId, 'messages');
    const snap = await getDocs(query(msgsRef, limit(400)));
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'chats', chatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `chats/${chatId}`);
  }
}

export interface CreateGroupResult {
  ok: boolean;
  reason?: 'limit_reached' | 'error';
  maxAllowed?: number;
  currentCount?: number;
}

export function getMaxNearbyGroupsForTier(tier?: VipTierId): number {
  if (tier === 'ultimate' || tier === 'svip') return 3;
  if (tier === 'vip') return 2;
  return 1;
}

function mapFirestoreGroupDoc(
  dId: string,
  data: Record<string, unknown>,
  currentUid: string,
  joinedFallback?: boolean
): NearbyGroup {
  const creatorId = String(data.creatorId || '');
  const adminIds = Array.isArray(data.adminIds)
    ? data.adminIds.filter((x): x is string => typeof x === 'string')
    : [];
  const memberIds = Array.isArray(data.memberIds)
    ? data.memberIds.filter((x): x is string => typeof x === 'string')
    : undefined;
  const bannedIds = Array.isArray(data.bannedIds)
    ? data.bannedIds.filter((x): x is string => typeof x === 'string')
    : [];
  const isBannedHere = Boolean(currentUid && bannedIds.includes(currentUid));
  const isMemberFromArray = Boolean(
    creatorId === currentUid || (memberIds && memberIds.includes(currentUid))
  );
  return {
    id: dId,
    name: String(data.name || ''),
    avatar: String(data.avatar || ''),
    regionHeader: String(data.regionHeader || ''),
    distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : 1,
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : 1,
    maxMembers: typeof data.maxMembers === 'number' ? data.maxMembers : 50,
    description: String(data.description || ''),
    creatorId,
    isPublic: data.isPublic !== false,
    adminIds,
    memberIds: memberIds || (creatorId ? [creatorId] : []),
    bannedIds,
    joined: !isBannedHere && (isMemberFromArray || Boolean(joinedFallback)),
  };
}

export const PUBLIC_GROUPS_PAGE_SIZE = 25;

export function subscribeToPublicGroups(
  currentUid: string,
  onGroups: (groups: NearbyGroup[]) => void,
  onPageMeta?: (meta: { lastPublicDoc: FirestoreDocCursor; hasMorePublic: boolean }) => void
): Unsubscribe {
  const path = 'groups';
  const buckets: {
    pub: Map<string, NearbyGroup>;
    mine: Map<string, NearbyGroup>;
    member: Map<string, NearbyGroup>;
  } = {
    pub: new Map(),
    mine: new Map(),
    member: new Map(),
  };

  const emitMerged = () => {
    const merged = new Map<string, NearbyGroup>();
    buckets.pub.forEach((g, id) => merged.set(id, g));
    buckets.mine.forEach((g, id) => merged.set(id, { ...g, joined: true }));
    buckets.member.forEach((g, id) => merged.set(id, { ...g, joined: true }));
    onGroups(Array.from(merged.values()));
  };

  const mapDocsIntoBucket = async (
    docs: Array<{ id: string; data: () => Record<string, unknown> }>,
    bucket: Map<string, NearbyGroup>
  ) => {
    const entries = await Promise.all(
      docs.map(async (d) => {
        const data = d.data();
        const creatorId = String(data.creatorId || '');
        const hasMemberArray = Array.isArray(data.memberIds);
        let joinedFallback = creatorId === currentUid;
        if (!joinedFallback && !hasMemberArray && currentUid) {
          try {
            const memberSnap = await getDoc(doc(db, 'groups', d.id, 'members', currentUid));
            joinedFallback = memberSnap.exists();
          } catch {
            joinedFallback = false;
          }
        }
        return [d.id, mapFirestoreGroupDoc(d.id, data, currentUid, joinedFallback)] as const;
      })
    );
    bucket.clear();
    entries.forEach(([id, g]) => bucket.set(id, g));
    emitMerged();
  };

  const qPublic = query(
    collection(db, 'groups'),
    where('isPublic', '==', true),
    limit(PUBLIC_GROUPS_PAGE_SIZE)
  );
  const unsubPublic = onSnapshot(
    qPublic,
    (snap) => {
      onPageMeta?.({
        lastPublicDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
        hasMorePublic: snap.docs.length >= PUBLIC_GROUPS_PAGE_SIZE,
      });
      void mapDocsIntoBucket(snap.docs, buckets.pub);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );

  const qMine = query(
    collection(db, 'groups'),
    where('creatorId', '==', currentUid),
    limit(PUBLIC_GROUPS_PAGE_SIZE)
  );
  const unsubMine = onSnapshot(
    qMine,
    (snap) => {
      void mapDocsIntoBucket(snap.docs, buckets.mine);
    },
    () => {
      // Non-fatal fallback
    }
  );

  const qMember = query(
    collection(db, 'groups'),
    where('memberIds', 'array-contains', currentUid),
    limit(PUBLIC_GROUPS_PAGE_SIZE)
  );
  const unsubMember = onSnapshot(
    qMember,
    (snap) => {
      void mapDocsIntoBucket(snap.docs, buckets.member);
    },
    () => {
      // Non-fatal fallback
    }
  );

  return () => {
    unsubPublic();
    unsubMine();
    unsubMember();
  };
}

export async function fetchMorePublicGroupsPage(
  currentUid: string,
  cursorDoc: FirestoreDocCursor,
  pageSize = PUBLIC_GROUPS_PAGE_SIZE
): Promise<{
  groups: NearbyGroup[];
  lastDoc: FirestoreDocCursor;
  hasMore: boolean;
}> {
  if (!cursorDoc) {
    return { groups: [], lastDoc: null, hasMore: false };
  }
  const q = query(
    collection(db, 'groups'),
    where('isPublic', '==', true),
    startAfter(cursorDoc),
    limit(pageSize)
  );
  const snap = await getDocs(q);
  const groups = await Promise.all(
    snap.docs.map(async (d) => {
      const data = d.data() as Record<string, unknown>;
      const creatorId = String(data.creatorId || '');
      const hasMemberArray = Array.isArray(data.memberIds);
      let joinedFallback = creatorId === currentUid;
      if (!joinedFallback && !hasMemberArray && currentUid) {
        try {
          const memberSnap = await getDoc(doc(db, 'groups', d.id, 'members', currentUid));
          joinedFallback = memberSnap.exists();
        } catch {
          joinedFallback = false;
        }
      }
      return mapFirestoreGroupDoc(d.id, data, currentUid, joinedFallback);
    })
  );
  return {
    groups,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : cursorDoc,
    hasMore: snap.docs.length >= pageSize,
  };
}

export async function fetchPublicGroupsPageWithCursor(currentUid: string): Promise<{
  groups: NearbyGroup[];
  lastPublicDoc: FirestoreDocCursor;
  hasMorePublic: boolean;
}> {
  const [pubSnap, mineSnap, memberSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'groups'),
        where('isPublic', '==', true),
        limit(PUBLIC_GROUPS_PAGE_SIZE)
      )
    ),
    getDocs(
      query(
        collection(db, 'groups'),
        where('creatorId', '==', currentUid),
        limit(PUBLIC_GROUPS_PAGE_SIZE)
      )
    ).catch(() => null),
    getDocs(
      query(
        collection(db, 'groups'),
        where('memberIds', 'array-contains', currentUid),
        limit(PUBLIC_GROUPS_PAGE_SIZE)
      )
    ).catch(() => null),
  ]);
  const merged = new Map<string, NearbyGroup>();
  pubSnap.docs.forEach((d) => {
    merged.set(d.id, mapFirestoreGroupDoc(d.id, d.data() as Record<string, unknown>, currentUid));
  });
  mineSnap?.docs.forEach((d) => {
    const g = mapFirestoreGroupDoc(d.id, d.data() as Record<string, unknown>, currentUid, true);
    merged.set(d.id, { ...g, joined: true });
  });
  memberSnap?.docs.forEach((d) => {
    const g = mapFirestoreGroupDoc(d.id, d.data() as Record<string, unknown>, currentUid, true);
    merged.set(d.id, { ...g, joined: true });
  });
  return {
    groups: Array.from(merged.values()),
    lastPublicDoc: pubSnap.docs.length > 0 ? pubSnap.docs[pubSnap.docs.length - 1] : null,
    hasMorePublic: pubSnap.docs.length >= PUBLIC_GROUPS_PAGE_SIZE,
  };
}

export async function fetchPublicGroupsOnce(currentUid: string): Promise<NearbyGroup[]> {
  try {
    const res = await fetchPublicGroupsPageWithCursor(currentUid);
    return res.groups;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'groups');
    return [];
  }
}

export async function fetchGroupMemberIdsFromFirestore(groupId: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'groups', groupId, 'members'), limit(60)));
    return snap.docs
      .map((d) => String((d.data() as { userId?: string }).userId || d.id))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function createGroupInFirestore(
  creator: UserProfile,
  name: string,
  regionHeader: string,
  description: string,
  isPublic = true
): Promise<CreateGroupResult> {
  const maxAllowed = getMaxNearbyGroupsForTier(creator.vipTier);
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'groups'), where('creatorId', '==', creator.id))
    );
    if (existingSnap.size >= maxAllowed) {
      return {
        ok: false,
        reason: 'limit_reached',
        maxAllowed,
        currentCount: existingSnap.size,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'groups');
    return { ok: false, reason: 'error' };
  }

  const groupRef = doc(collection(db, 'groups'));
  const memberRef = doc(db, 'groups', groupRef.id, 'members', creator.id);
  const batch = writeBatch(db);
  batch.set(groupRef, {
    name: clampString(name, 80, 'مجموعة جديدة'),
    avatar: clampString(creator.avatar, 500, ''),
    regionHeader: clampString(regionHeader, 100, creator.countryNameAr),
    distanceKm: 1,
    memberCount: 1,
    maxMembers: 50,
    description: clampString(description, 400, ''),
    creatorId: creator.id,
    isPublic: Boolean(isPublic),
    adminIds: [],
    memberIds: [creator.id],
    bannedIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    userId: creator.id,
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupRef.id}`);
    return { ok: false, reason: 'error' };
  }
}

export async function updateGroupPrivacyInFirestore(
  groupId: string,
  isPublic: boolean
): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    await updateDoc(groupRef, {
      isPublic: Boolean(isPublic),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function toggleGroupModeratorInFirestore(
  groupId: string,
  targetUid: string,
  makeModerator: boolean
): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(groupRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (String(data.creatorId || '') === targetUid) return;
      const currentAdmins = Array.isArray(data.adminIds)
        ? data.adminIds.filter((x): x is string => typeof x === 'string')
        : [];
      const nextAdmins = makeModerator
        ? Array.from(new Set([...currentAdmins, targetUid])).slice(0, 20)
        : currentAdmins.filter((id) => id !== targetUid);
      tx.update(groupRef, {
        adminIds: nextAdmins,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function kickGroupMemberInFirestore(
  groupId: string,
  targetUid: string
): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  const memberRef = doc(db, 'groups', groupId, 'members', targetUid);
  try {
    await runTransaction(db, async (tx) => {
      const [groupSnap, memberSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!groupSnap.exists()) return;
      const data = groupSnap.data() as Record<string, unknown>;
      const creatorId = String(data.creatorId || '');
      if (targetUid === creatorId) return;

      const count = typeof data.memberCount === 'number' ? data.memberCount : 1;
      const currentMembers = Array.isArray(data.memberIds)
        ? data.memberIds.filter((x): x is string => typeof x === 'string')
        : [creatorId];
      const currentAdmins = Array.isArray(data.adminIds)
        ? data.adminIds.filter((x): x is string => typeof x === 'string')
        : [];

      const wasMember = memberSnap.exists() || currentMembers.includes(targetUid);
      const nextMembers = currentMembers.filter((id) => id !== targetUid);
      const nextCount = wasMember ? Math.max(1, count - 1) : count;

      const updates: Record<string, unknown> = {
        memberCount: nextCount,
        memberIds: nextMembers,
        updatedAt: serverTimestamp(),
      };
      if (currentAdmins.includes(targetUid)) {
        updates.adminIds = currentAdmins.filter((id) => id !== targetUid);
      }

      if (memberSnap.exists()) {
        tx.delete(memberRef);
      }
      tx.update(groupRef, updates);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }
}

export async function banGroupMemberInFirestore(
  groupId: string,
  targetUid: string
): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  const memberRef = doc(db, 'groups', groupId, 'members', targetUid);
  try {
    await runTransaction(db, async (tx) => {
      const [groupSnap, memberSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!groupSnap.exists()) return;
      const data = groupSnap.data() as Record<string, unknown>;
      const creatorId = String(data.creatorId || '');
      if (targetUid === creatorId) return;

      const count = typeof data.memberCount === 'number' ? data.memberCount : 1;
      const currentMembers = Array.isArray(data.memberIds)
        ? data.memberIds.filter((x): x is string => typeof x === 'string')
        : [creatorId];
      const currentAdmins = Array.isArray(data.adminIds)
        ? data.adminIds.filter((x): x is string => typeof x === 'string')
        : [];
      const currentBanned = Array.isArray(data.bannedIds)
        ? data.bannedIds.filter((x): x is string => typeof x === 'string')
        : [];

      const wasMember = memberSnap.exists() || currentMembers.includes(targetUid);
      const nextMembers = currentMembers.filter((id) => id !== targetUid);
      const nextBanned = Array.from(new Set([...currentBanned, targetUid])).slice(0, 200);
      const nextCount = wasMember ? Math.max(1, count - 1) : count;

      const updates: Record<string, unknown> = {
        memberCount: nextCount,
        memberIds: nextMembers,
        bannedIds: nextBanned,
        updatedAt: serverTimestamp(),
      };
      if (currentAdmins.includes(targetUid)) {
        updates.adminIds = currentAdmins.filter((id) => id !== targetUid);
      }

      if (memberSnap.exists()) {
        tx.delete(memberRef);
      }
      tx.update(groupRef, updates);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }
}

export async function leaveGroupInFirestore(groupId: string, uid: string): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  const memberRef = doc(db, 'groups', groupId, 'members', uid);
  try {
    await runTransaction(db, async (tx) => {
      const [groupSnap, memberSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!groupSnap.exists()) return;
      const data = groupSnap.data() as Record<string, unknown>;
      const creatorId = String(data.creatorId || '');
      if (uid === creatorId) return;

      const count = typeof data.memberCount === 'number' ? data.memberCount : 1;
      const currentMembers = Array.isArray(data.memberIds)
        ? data.memberIds.filter((x): x is string => typeof x === 'string')
        : [creatorId];
      const currentAdmins = Array.isArray(data.adminIds)
        ? data.adminIds.filter((x): x is string => typeof x === 'string')
        : [];

      if (memberSnap.exists()) {
        tx.delete(memberRef);
      }
      tx.update(groupRef, {
        memberCount: Math.max(1, count - 1),
        memberIds: currentMembers.filter((id) => id !== uid),
        adminIds: currentAdmins.filter((id) => id !== uid),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }
}

export async function deleteGroupInFirestore(groupId: string): Promise<void> {
  const groupRef = doc(db, 'groups', groupId);
  try {
    await deleteDoc(groupRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}`);
  }
}

export interface GroupChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  type?: 'text' | 'image' | 'video' | 'voice' | 'gift';
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  voiceUrl?: string;
  voiceDurationSec?: number;
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  recipientId?: string;
  recipientName?: string;
  replyTo?: MessageReplyTo;
  timestamp: string;
}

export interface GroupMessagePayload {
  type?: 'text' | 'image' | 'video' | 'voice' | 'gift';
  text?: string;
  imageUrl?: string;
  videoUrl?: string;
  voiceUrl?: string;
  voiceDurationSec?: number;
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  recipientId?: string;
  recipientName?: string;
  replyTo?: MessageReplyTo;
}

export function subscribeToGroupMessages(
  groupId: string,
  onMessages: (messages: GroupChatMessage[]) => void
): Unsubscribe {
  const path = `groups/${groupId}/messages`;
  const q = query(
    collection(db, 'groups', groupId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: GroupChatMessage[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawType = data.type;
        const msgType: GroupChatMessage['type'] =
          rawType === 'image' ||
          rawType === 'video' ||
          rawType === 'voice' ||
          rawType === 'gift'
            ? rawType
            : 'text';
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'عضو'),
          senderAvatar: String(data.senderAvatar || ''),
          type: msgType,
          text: String(data.text || ''),
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
          videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : undefined,
          voiceUrl: typeof data.voiceUrl === 'string' ? data.voiceUrl : undefined,
          voiceDurationSec:
            typeof data.voiceDurationSec === 'number' ? data.voiceDurationSec : undefined,
          giftId: typeof data.giftId === 'string' ? data.giftId : undefined,
          giftName: typeof data.giftName === 'string' ? data.giftName : undefined,
          giftCost: typeof data.giftCost === 'number' ? data.giftCost : undefined,
          recipientId: typeof data.recipientId === 'string' ? data.recipientId : undefined,
          recipientName: typeof data.recipientName === 'string' ? data.recipientName : undefined,
          replyTo: parseReplyTo(data.replyTo),
          timestamp: formatFirestoreTimestamp(data.createdAt),
        };
      });
      onMessages(msgs);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function sendGroupMessageFirestore(
  groupId: string,
  sender: UserProfile,
  payloadOrText: string | GroupMessagePayload
): Promise<void> {
  const payload: GroupMessagePayload =
    typeof payloadOrText === 'string' ? { type: 'text', text: payloadOrText } : payloadOrText;
  const msgType = payload.type || 'text';
  const cleanText = clampString(payload.text || '', 500, '');

  if (msgType === 'text' && !cleanText) return;
  if (msgType === 'image' && !payload.imageUrl) return;
  if (msgType === 'video' && !payload.videoUrl) return;
  if (msgType === 'voice' && !payload.voiceUrl) return;

  const msgData: Record<string, unknown> = {
    senderId: clampString(sender.id, 128),
    senderName: clampString(sender.name, 60, 'عضو'),
    senderAvatar: clampString(sender.avatar, 500, ''),
    type: msgType,
    text: cleanText,
    createdAt: serverTimestamp(),
  };

  if (msgType === 'image' && payload.imageUrl) {
    msgData.imageUrl = payload.imageUrl.slice(0, 500000);
  }
  if (msgType === 'video' && payload.videoUrl) {
    msgData.videoUrl = payload.videoUrl.slice(0, 500000);
  }
  if (msgType === 'voice' && payload.voiceUrl) {
    msgData.voiceUrl = payload.voiceUrl.slice(0, 500000);
    if (typeof payload.voiceDurationSec === 'number') {
      msgData.voiceDurationSec = Math.min(600, Math.max(0, Math.round(payload.voiceDurationSec)));
    }
  }
  if (msgType === 'gift') {
    if (payload.giftId) msgData.giftId = clampString(payload.giftId, 64);
    if (payload.giftName) msgData.giftName = clampString(payload.giftName, 100);
    if (typeof payload.giftCost === 'number') {
      msgData.giftCost = Math.min(100000, Math.max(0, Math.round(payload.giftCost)));
    }
    if (payload.recipientId) msgData.recipientId = clampString(payload.recipientId, 128);
    if (payload.recipientName) msgData.recipientName = clampString(payload.recipientName, 60);
  }
  if (payload.replyTo) {
    msgData.replyTo = {
      messageId: clampString(payload.replyTo.id, 128),
      senderId: clampString(payload.replyTo.senderId, 128),
      senderName: clampString(payload.replyTo.senderName, 60, 'عضو'),
      type: payload.replyTo.type || 'text',
      previewText: clampString(payload.replyTo.text || '', 200),
    };
  }

  const msgRef = doc(collection(db, 'groups', groupId, 'messages'));
  try {
    await withNetworkAutoRetry('إرسال رسالة في المجموعة', () => setDoc(msgRef, msgData));
    void touchUserActivityInFirestore(sender.id);
  } catch (error) {
    void logSystemError({
      operation: 'إرسال رسالة في المجموعة',
      error,
      userId: sender.numericId || sender.id,
      userName: sender.name,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/messages/${msgRef.id}`);
  }
}

export interface JoinGroupResult {
  ok: boolean;
  reason?: 'banned' | 'full' | 'not_found' | 'already_member' | 'error';
}

export async function joinGroupInFirestore(
  groupId: string,
  uid: string
): Promise<JoinGroupResult> {
  const groupRef = doc(db, 'groups', groupId);
  const memberRef = doc(db, 'groups', groupId, 'members', uid);
  try {
    return await runTransaction(db, async (tx) => {
      const [groupSnap, memberSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!groupSnap.exists()) return { ok: false, reason: 'not_found' };
      const data = groupSnap.data() as Record<string, unknown>;
      const bannedIds = Array.isArray(data.bannedIds)
        ? data.bannedIds.filter((x): x is string => typeof x === 'string')
        : [];
      if (bannedIds.includes(uid)) {
        return { ok: false, reason: 'banned' };
      }
      if (memberSnap.exists()) return { ok: false, reason: 'already_member' };
      const count = typeof data.memberCount === 'number' ? data.memberCount : 1;
      const max = typeof data.maxMembers === 'number' ? data.maxMembers : 50;
      if (count >= max) return { ok: false, reason: 'full' };
      const creatorId = String(data.creatorId || '');
      const prevMembers = Array.isArray(data.memberIds)
        ? data.memberIds.filter((x): x is string => typeof x === 'string')
        : creatorId
        ? [creatorId]
        : [];
      const nextMembers = Array.from(new Set([...prevMembers, uid])).slice(0, max);

      tx.set(memberRef, {
        userId: uid,
        joinedAt: serverTimestamp(),
      });
      tx.update(groupRef, {
        memberCount: count + 1,
        memberIds: nextMembers,
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }
}

export function subscribeToMyLikesCombined(
  uid: string,
  onUpdate: (data: { likedIds: string[]; likedPhotoScopedKeys: string[] }) => void
): Unsubscribe {
  const path = 'likes';
  const q = query(collection(db, 'likes'), where('fromUserId', '==', uid), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const likedIds: string[] = [];
      const likedPhotoScopedKeys: string[] = [];
      snap.docs.forEach((d) => {
        const data = d.data() as {
          type?: string;
          toUserId?: string;
          photoKey?: string;
          photoUrl?: string;
        };
        const toUserId = String(data.toUserId || '').trim();
        if (!toUserId) return;
        if (data.type === 'photo') {
          const photoKey =
            String(data.photoKey || '').trim() || getPhotoKey(String(data.photoUrl || ''));
          if (photoKey) {
            likedPhotoScopedKeys.push(buildScopedPhotoKey(toUserId, photoKey));
          }
        } else {
          likedIds.push(toUserId);
        }
      });
      onUpdate({
        likedIds: Array.from(new Set(likedIds)),
        likedPhotoScopedKeys: Array.from(new Set(likedPhotoScopedKeys)),
      });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToUserLikes(
  uid: string,
  onLikedIds: (likedIds: string[]) => void
): Unsubscribe {
  const path = 'likes';
  const q = query(collection(db, 'likes'), where('fromUserId', '==', uid), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const ids = snap.docs
        .map((d) => {
          const data = d.data() as { toUserId?: string; type?: string };
          if (data.type === 'photo') return '';
          return String(data.toUserId || '');
        })
        .filter(Boolean);
      onLikedIds(ids);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToMyPhotoLikes(
  uid: string,
  onLikedScopedKeys: (scopedKeys: string[]) => void
): Unsubscribe {
  const path = 'likes';
  const q = query(collection(db, 'likes'), where('fromUserId', '==', uid), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const keys = snap.docs
        .map((d) => {
          const data = d.data() as {
            type?: string;
            toUserId?: string;
            photoKey?: string;
            photoUrl?: string;
          };
          if (data.type !== 'photo') return '';
          const toUserId = String(data.toUserId || '').trim();
          const photoKey = String(data.photoKey || '').trim() || getPhotoKey(String(data.photoUrl || ''));
          if (!toUserId || !photoKey) return '';
          return buildScopedPhotoKey(toUserId, photoKey);
        })
        .filter(Boolean);
      onLikedScopedKeys(Array.from(new Set(keys)));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToOwnPhotoLikeCounts(
  ownerUid: string,
  onCountsByPhotoKey: (counts: Record<string, number>) => void
): Unsubscribe {
  const path = 'likes';
  const q = query(collection(db, 'likes'), where('toUserId', '==', ownerUid), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const uniqueLikersByPhoto: Record<string, Set<string>> = {};
      snap.docs.forEach((d) => {
        const data = d.data() as {
          type?: string;
          fromUserId?: string;
          photoKey?: string;
          photoUrl?: string;
        };
        if (data.type !== 'photo') return;
        const fromUid = String(data.fromUserId || '').trim();
        const photoKey = String(data.photoKey || '').trim() || getPhotoKey(String(data.photoUrl || ''));
        if (!fromUid || !photoKey) return;
        if (!uniqueLikersByPhoto[photoKey]) {
          uniqueLikersByPhoto[photoKey] = new Set<string>();
        }
        uniqueLikersByPhoto[photoKey].add(fromUid);
      });
      const counts: Record<string, number> = {};
      Object.entries(uniqueLikersByPhoto).forEach(([key, set]) => {
        counts[key] = set.size;
      });
      onCountsByPhotoKey(counts);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function setPhotoLikeInFirestore(
  fromUid: string,
  toUid: string,
  photoUrl: string,
  shouldLike: boolean
): Promise<void> {
  if (!fromUid || !toUid || fromUid === toUid || !photoUrl) return;
  const normalizedUrl = normalizePhotoUrlForKey(photoUrl);
  const photoKey = getPhotoKey(normalizedUrl);
  if (!photoKey) return;
  const likeId = buildPhotoLikeDocId(fromUid, toUid, photoKey);
  const ref = doc(db, 'likes', likeId);
  try {
    if (shouldLike) {
      await setDoc(ref, {
        fromUserId: fromUid,
        toUserId: toUid,
        photoKey,
        photoUrl: normalizedUrl.slice(0, 500),
        type: 'photo',
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await deleteDoc(ref);
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      shouldLike ? OperationType.CREATE : OperationType.DELETE,
      `likes/${likeId}`
    );
  }
}

export async function setLikeInFirestore(
  fromUid: string,
  toUid: string,
  shouldLike: boolean,
  type: 'like' | 'match' = 'like'
): Promise<void> {
  if (fromUid === toUid) return;
  const likeId = `${fromUid}_${toUid}`;
  const ref = doc(db, 'likes', likeId);
  try {
    if (shouldLike) {
      await setDoc(ref, {
        fromUserId: fromUid,
        toUserId: toUid,
        type,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, shouldLike ? OperationType.CREATE : OperationType.DELETE, `likes/${likeId}`);
  }
}

export interface GiftTxRecord {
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
  createdAtMs?: number;
}

export function computeUserGiftStats(
  giftTxs: GiftTxRecord[],
  userId: string
): {
  receivedGifts: { id: string; giftId: string; nameAr: string; fromName: string; count: number }[];
  charismaScore: number;
  receivedGiftsCount: number;
} {
  const incoming = giftTxs.filter((g) => g.receiverId === userId);
  if (incoming.length === 0) {
    return { receivedGifts: [], charismaScore: 0, receivedGiftsCount: 0 };
  }
  let charismaScore = 0;
  const grouped = new Map<
    string,
    { id: string; giftId: string; nameAr: string; fromName: string; count: number }
  >();
  for (const g of incoming) {
    charismaScore += Math.max(0, g.cost || 0);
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
  return {
    receivedGifts: Array.from(grouped.values()),
    charismaScore,
    receivedGiftsCount: incoming.length,
  };
}

export function subscribeToGiftTransactions(
  onGifts: (gifts: GiftTxRecord[]) => void
): Unsubscribe {
  const path = 'gifts';
  const q = query(collection(db, 'gifts'), where('isPublic', '==', true), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'عضو'),
          senderAvatar: String(data.senderAvatar || ''),
          senderFrame: ALLOWED_FRAMES.includes(data.senderFrame as FrameId)
            ? (data.senderFrame as FrameId)
            : 'none',
          senderCountryCode: String(data.senderCountryCode || 'SA'),
          senderCountryFlag: String(data.senderCountryFlag || '🇸🇦'),
          senderVipTier: ALLOWED_VIPS.includes(data.senderVipTier as VipTierId)
            ? (data.senderVipTier as VipTierId)
            : 'none',
          receiverId: String(data.receiverId || ''),
          receiverName: String(data.receiverName || ''),
          giftId: String(data.giftId || ''),
          giftName: String(data.giftName || ''),
          cost: typeof data.cost === 'number' ? data.cost : 0,
          createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined,
        };
      });
      onGifts(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function sendGiftInFirestore(
  sender: UserProfile,
  receiver: UserProfile,
  isReceiverFirestoreUser: boolean,
  gift: VirtualGift,
  currentOwnedFrames: FrameId[]
): Promise<boolean> {
  const senderRef = doc(db, 'users', sender.id);
  const giftTxRef = doc(collection(db, 'gifts'));
  const chatId =
    isReceiverFirestoreUser && receiver.id !== sender.id
      ? getChatDocId(sender.id, receiver.id)
      : null;
  const chatRef = chatId ? doc(db, 'chats', chatId) : null;
  const msgRef = chatId ? doc(collection(db, 'chats', chatId, 'messages')) : null;
  const privateRef =
    gift.category === 'frame' && gift.frameId
      ? doc(db, 'users', sender.id, 'private', 'account')
      : null;

  try {
    return await withNetworkAutoRetry('إرسال هدية', async () =>
      runTransaction(db, async (tx) => {
        const senderSnap = await tx.get(senderRef);
        if (!senderSnap.exists()) return false;
        const senderBalance = Number(senderSnap.data().pointsBalance || 0);
        if (senderBalance < gift.cost) return false;

        const chatSnap = chatRef ? await tx.get(chatRef) : null;
        const privateSnap = privateRef ? await tx.get(privateRef) : null;

        // 1. Deduct points ONLY from sender (sentimental gift does NOT increase receiver's pointsBalance)
        tx.update(senderRef, {
          pointsBalance: senderBalance - gift.cost,
          updatedAt: serverTimestamp(),
        });

        // 2. Record gift transaction (builds receiver's Sentimental Gift Gallery & Popularity/Charisma)
        tx.set(giftTxRef, {
          senderId: sender.id,
          senderName: clampString(sender.name, 60, 'عضو'),
          senderAvatar: clampString(sender.avatar, 500, ''),
          senderFrame: ALLOWED_FRAMES.includes(sender.frame) ? sender.frame : 'none',
          senderCountryCode: clampString(sender.countryCode, 4, 'SA'),
          senderCountryFlag: clampString(sender.countryFlag, 16, '🇸🇦'),
          senderVipTier: ALLOWED_VIPS.includes(sender.vipTier) ? sender.vipTier : 'none',
          receiverId: receiver.id,
          receiverName: clampString(receiver.name, 60, 'عضو'),
          giftId: clampString(gift.id, 64),
          giftName: clampString(gift.nameAr, 80),
          cost: Math.min(100000, Math.max(1, gift.cost)),
          isPublic: true,
          createdAt: serverTimestamp(),
        });

        // 3. Write gift card message in chat if both are real Firebase users
        if (chatRef && msgRef && chatId) {
          const msgType = gift.category === 'ai-song' ? 'ai-song' : 'gift';
          const preview = clampString(`🎁 أرسل ${gift.nameAr}`, 300);
          if (!chatSnap?.exists()) {
            tx.set(chatRef, {
              participantIds: [sender.id, receiver.id],
              lastMessagePreview: preview,
              lastMessageType: msgType,
              lastSenderId: sender.id,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.update(chatRef, {
              lastMessagePreview: preview,
              lastMessageType: msgType,
              lastSenderId: sender.id,
              previewOverrides: deleteField(),
              updatedAt: serverTimestamp(),
            });
          }
          const msgPayload: Record<string, unknown> = {
            senderId: sender.id,
            type: msgType,
            giftId: clampString(gift.id, 64),
            giftName: clampString(gift.nameAr, 100),
            giftCost: Math.min(100000, Math.max(0, gift.cost)),
            createdAt: serverTimestamp(),
          };
          if (gift.category === 'ai-song') {
            msgPayload.songTitle = clampString(gift.nameAr, 120);
          }
          tx.set(msgRef, msgPayload);
        }

        // 4. Unlock frame in private account if applicable
        if (privateRef && gift.frameId) {
          const nextFrames = currentOwnedFrames.includes(gift.frameId)
            ? currentOwnedFrames
            : [...currentOwnedFrames, gift.frameId];
          if (!privateSnap?.exists()) {
            tx.set(privateRef, {
              uid: sender.id,
              ownedFrames: sanitizeStringArray(nextFrames, 20),
              claimedTaskIds: [],
              monthlyChatPackActive: false,
              blockedIds: [],
              friendIds: [],
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.update(privateRef, {
              ownedFrames: sanitizeStringArray(nextFrames, 20),
              updatedAt: serverTimestamp(),
            });
          }
        }

        return true;
      })
    );
  } catch (error) {
    void logSystemError({
      operation: `إرسال هدية (${gift.nameAr})`,
      error,
      userId: sender.numericId || sender.id,
      userName: sender.name,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.WRITE, 'gifts');
  }
}

export const INVITE_REWARD_POINTS = 200;
export const INVITEE_WELCOME_BONUS_POINTS = 50;
export const PENDING_REFERRAL_STORAGE_KEY = 'pending_referral_code';
export const DEVICE_REFERRAL_CLAIMED_KEY = 'referral_claimed_for_device';

export function captureReferralFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('ref')?.trim();
    if (fromUrl) {
      localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, fromUrl);
      localStorage.setItem('business_pending_ref', fromUrl);
      return fromUrl;
    }
    return (
      localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY) ||
      localStorage.getItem('business_pending_ref') ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

export function clearPendingReferralStorage(): void {
  try {
    localStorage.removeItem(PENDING_REFERRAL_STORAGE_KEY);
    localStorage.removeItem('business_pending_ref');
    const url = new URL(window.location.href);
    if (url.searchParams.has('ref')) {
      url.searchParams.delete('ref');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  } catch {
    // Ignore storage/history errors
  }
}

async function lookupInviterByCode(
  cleanCode: string
): Promise<{ inviterUid: string; inviterName: string } | null> {
  // 1. Primary lookup via dedicated inviteCode field
  const byInviteCodeQ = query(
    collection(db, 'users'),
    where('isDiscoverable', '==', true),
    where('inviteCode', '==', cleanCode),
    limit(1)
  );
  const byInviteCodeSnap = await getDocs(byInviteCodeQ);
  if (!byInviteCodeSnap.empty) {
    const d = byInviteCodeSnap.docs[0];
    return {
      inviterUid: d.id,
      inviterName: String(d.data().name || 'صديقك'),
    };
  }

  // 2. Fallback lookup via numericId (for legacy accounts not yet backfilled)
  const digitsOnly = cleanCode.replace(/\D/g, '');
  if (digitsOnly.length >= 4 && digitsOnly === cleanCode) {
    const byNumericQ = query(
      collection(db, 'users'),
      where('isDiscoverable', '==', true),
      where('numericId', '==', digitsOnly),
      limit(1)
    );
    const byNumericSnap = await getDocs(byNumericQ);
    if (!byNumericSnap.empty) {
      const d = byNumericSnap.docs[0];
      return {
        inviterUid: d.id,
        inviterName: String(d.data().name || 'صديقك'),
      };
    }
  }

  // 3. Direct UID fallback
  if (/^[a-zA-Z0-9_-]{16,128}$/.test(cleanCode)) {
    const uidSnap = await getDoc(doc(db, 'users', cleanCode));
    if (uidSnap.exists()) {
      return {
        inviterUid: uidSnap.id,
        inviterName: String((uidSnap.data() as Record<string, unknown>).name || 'صديقك'),
      };
    }
  }

  return null;
}

export async function verifyReferralCodeInFirestore(
  currentUserUid: string,
  rawReferralCode: string
): Promise<{
  valid: boolean;
  inviterUid?: string;
  inviterName?: string;
  reason?: 'empty' | 'self' | 'not-found' | 'error';
}> {
  const cleanCode = rawReferralCode.trim();
  if (!cleanCode) return { valid: false, reason: 'empty' };
  try {
    const found = await lookupInviterByCode(cleanCode);
    if (!found) return { valid: false, reason: 'not-found' };
    if (found.inviterUid === currentUserUid) return { valid: false, reason: 'self' };
    return { valid: true, inviterUid: found.inviterUid, inviterName: found.inviterName };
  } catch {
    return { valid: false, reason: 'error' };
  }
}

export interface ReferralRedeemResult {
  awarded: boolean;
  inviterUid?: string;
  inviterName?: string;
  usedInviteCode?: string;
  bonusPoints?: number;
  newPointsBalance?: number;
  reason?:
    | 'empty'
    | 'already-redeemed'
    | 'expired-24h'
    | 'device-limit'
    | 'self-referral'
    | 'invalid-code'
    | 'tx-failed'
    | 'error';
}

export async function redeemReferralCodeInFirestore(
  newUserUid: string,
  rawReferralCode: string
): Promise<ReferralRedeemResult> {
  const cleanCode = rawReferralCode.trim().slice(0, 32);
  if (!newUserUid || !cleanCode) {
    return { awarded: false, reason: 'empty' };
  }

  // Device anti-abuse guard (prevents multiple fake accounts claiming referrals from the same device)
  try {
    const deviceClaimed = localStorage.getItem(DEVICE_REFERRAL_CLAIMED_KEY);
    if (deviceClaimed && deviceClaimed.trim().length > 0) {
      return { awarded: false, reason: 'device-limit' };
    }
  } catch {
    // Ignore storage unavailability
  }

  try {
    // 1. Validate new user eligibility (not previously invited & account <= 24 hours old)
    const newUserRef = doc(db, 'users', newUserUid);
    const privateRef = doc(db, 'users', newUserUid, 'private', 'account');
    const [userSnap, privSnap] = await Promise.all([getDoc(newUserRef), getDoc(privateRef)]);

    if (!userSnap.exists()) {
      return { awarded: false, reason: 'tx-failed' };
    }

    const userData = userSnap.data() as Record<string, unknown>;
    if (typeof userData.invitedBy === 'string' && userData.invitedBy.trim().length > 0) {
      return { awarded: false, reason: 'already-redeemed' };
    }

    const existingClaimed = privSnap.exists()
      ? sanitizeStringArray((privSnap.data() as Record<string, unknown>).claimedTaskIds, 50)
      : [];
    if (existingClaimed.includes('referral-redeemed')) {
      return { awarded: false, reason: 'already-redeemed' };
    }

    const createdAtMs =
      userData.createdAt instanceof Timestamp ? userData.createdAt.toMillis() : null;
    if (createdAtMs !== null && Date.now() - createdAtMs > 24 * 60 * 60 * 1000) {
      return { awarded: false, reason: 'expired-24h' };
    }

    // 2. Locate inviter by inviteCode / numericId / uid
    const inviter = await lookupInviterByCode(cleanCode);
    if (!inviter) {
      return { awarded: false, reason: 'invalid-code' };
    }
    if (inviter.inviterUid === newUserUid) {
      return { awarded: false, reason: 'self-referral' };
    }

    const currentInviteePoints =
      typeof userData.pointsBalance === 'number' && !isNaN(userData.pointsBalance)
        ? userData.pointsBalance
        : 0;
    const nextInviteePoints = Math.min(
      10000000,
      currentInviteePoints + INVITEE_WELCOME_BONUS_POINTS
    );

    // 3. Atomically reward inviter (+200P & +1 invitesCount) and invitee (+50P & invitedBy/usedInviteCode)
    const inviterRef = doc(db, 'users', inviter.inviterUid);
    const batch = writeBatch(db);
    batch.update(inviterRef, {
      pointsBalance: increment(INVITE_REWARD_POINTS),
      invitesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(newUserRef, {
      pointsBalance: increment(INVITEE_WELCOME_BONUS_POINTS),
      invitedBy: inviter.inviterUid,
      usedInviteCode: cleanCode,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    // 4. Mark referral-redeemed in private account + device guard + clear pending referral
    const nextClaimed = [...existingClaimed, 'referral-redeemed'];
    await updateUserPrivateInFirestore(newUserUid, { claimedTaskIds: nextClaimed });

    try {
      localStorage.setItem(DEVICE_REFERRAL_CLAIMED_KEY, newUserUid);
    } catch {
      // Ignore storage errors
    }
    clearPendingReferralStorage();

    return {
      awarded: true,
      inviterUid: inviter.inviterUid,
      inviterName: inviter.inviterName,
      usedInviteCode: cleanCode,
      bonusPoints: INVITEE_WELCOME_BONUS_POINTS,
      newPointsBalance: nextInviteePoints,
    };
  } catch {
    return { awarded: false, reason: 'error' };
  }
}

export async function fetchTotalUsersCountForAdmin(): Promise<number | null> {
  try {
    const snap = await getCountFromServer(collection(db, 'users'));
    const count = snap.data().count;
    return typeof count === 'number' && Number.isFinite(count) ? count : null;
  } catch (error) {
    console.warn('fetchTotalUsersCountForAdmin warning:', error);
    return null;
  }
}

export async function deleteFirebaseAccountCompletely(uid: string): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  let backupUserData: DocumentData | null = null;
  let backupPrivateData: DocumentData | null = null;

  try {
    const fbUser = auth.currentUser;
    if (fbUser && fbUser.uid === uid) {
      const lastSignInStr = fbUser.metadata?.lastSignInTime;
      const lastSignInMs = lastSignInStr ? Date.parse(lastSignInStr) : NaN;
      if (Number.isFinite(lastSignInMs) && Date.now() - lastSignInMs > 4 * 60 * 1000) {
        const reauthErr = new Error(
          'لحماية حسابك، يرجى تسجيل الخروج ثم إعادة تسجيل الدخول أولاً قبل حذف الحساب'
        );
        (reauthErr as Error & { code?: string }).code = 'auth/requires-recent-login';
        throw reauthErr;
      }
    }

    const [userSnap, privateSnap] = await Promise.all([
      getDoc(userRef).catch(() => null),
      getDoc(privateRef).catch(() => null),
    ]);
    if (userSnap?.exists()) backupUserData = userSnap.data();
    if (privateSnap?.exists()) backupPrivateData = privateSnap.data();

    await deleteDoc(privateRef).catch(() => {});
    await deleteDoc(userRef);

    if (auth.currentUser && auth.currentUser.uid === uid) {
      try {
        await deleteUser(auth.currentUser);
      } catch (authErr) {
        if (backupUserData) {
          const safeRestore: DocumentData = {
            ...backupUserData,
            pointsBalance: Math.min(50, Number(backupUserData.pointsBalance || 0)),
          };
          await setDoc(userRef, safeRestore).catch(() => {});
        }
        if (backupPrivateData) {
          await setDoc(privateRef, backupPrivateData).catch(() => {});
        }
        throw authErr;
      }
    }
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/requires-recent-login') {
      const reauthErr = new Error(
        'لحماية حسابك، يرجى تسجيل الخروج ثم إعادة تسجيل الدخول أولاً قبل حذف الحساب'
      );
      (reauthErr as Error & { code?: string }).code = 'auth/requires-recent-login';
      throw reauthErr;
    }
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export function buildLeaderboardWithGifts(
  baseLeaderboard: LeaderboardEntry[],
  giftTxs: {
    senderId: string;
    senderName: string;
    senderAvatar: string;
    senderFrame: FrameId;
    senderCountryCode: string;
    senderCountryFlag: string;
    senderVipTier: VipTierId;
    cost: number;
  }[],
  usersById?: Map<string, Pick<UserProfile, 'vipTier' | 'subscriptionCount' | 'frame' | 'avatar' | 'name'>>
): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();
  for (const entry of baseLeaderboard) {
    map.set(entry.userId, { ...entry });
  }
  for (const tx of giftTxs) {
    const liveUser = usersById?.get(tx.senderId);
    const resolvedVipTier = liveUser?.vipTier ?? tx.senderVipTier;
    const resolvedSubCount = liveUser?.subscriptionCount;
    const existing = map.get(tx.senderId);
    if (existing) {
      existing.totalPoints += tx.cost;
      if (liveUser) {
        existing.vipTier = resolvedVipTier;
        existing.subscriptionCount = resolvedSubCount;
        existing.frame = liveUser.frame;
        if (liveUser.avatar) existing.avatar = liveUser.avatar;
        if (liveUser.name) existing.name = liveUser.name;
      }
    } else {
      map.set(tx.senderId, {
        rank: map.size + 1,
        userId: tx.senderId,
        name: liveUser?.name || tx.senderName,
        avatar: liveUser?.avatar || tx.senderAvatar,
        frame: liveUser?.frame || tx.senderFrame,
        countryCode: tx.senderCountryCode,
        countryFlag: tx.senderCountryFlag,
        vipTier: resolvedVipTier,
        subscriptionCount: resolvedSubCount,
        totalPoints: tx.cost,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export function mergeUsersLists(
  realUsers: UserProfile[],
  mockUsers: UserProfile[]
): UserProfile[] {
  const seen = new Set(realUsers.map((u) => u.id));
  return [...realUsers, ...mockUsers.filter((m) => !seen.has(m.id))];
}

// ---------------- ADMIN, REPORTS & SUPPORT ANNOUNCEMENTS ----------------

export const ADMIN_USERS_DEFAULT_LIMIT = 30;

export function subscribeToAllUsersForAdmin(
  onUsers: (users: UserProfile[]) => void
): Unsubscribe {
  const path = 'users';
  const q = query(
    collection(db, 'users'),
    orderBy('createdAt', 'desc'),
    limit(ADMIN_USERS_DEFAULT_LIMIT)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = [];
      snap.forEach((docSnap) => {
        const { user } = mapFirestoreDocToUserProfile(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          false
        );
        list.push(user);
      });
      onUsers(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function searchUsersInFirestoreForAdmin(
  searchText: string
): Promise<UserProfile[]> {
  const trimmed = searchText.trim();
  if (!trimmed) return [];

  const merged = new Map<string, UserProfile>();
  const addSnapDoc = (docSnap: { id: string; exists?: () => boolean; data: () => Record<string, unknown> | undefined }) => {
    if (typeof docSnap.exists === 'function' && !docSnap.exists()) return;
    const rawData = docSnap.data();
    if (!rawData) return;
    const { user } = mapFirestoreDocToUserProfile(docSnap.id, rawData, false);
    merged.set(user.id, user);
  };

  const tasks: Promise<void>[] = [];

  // 1. Direct UID document lookup when query looks like a Firebase UID
  if (!trimmed.includes(' ') && trimmed.length >= 16) {
    tasks.push(
      getDoc(doc(db, 'users', trimmed))
        .then((snap) => {
          if (snap.exists()) {
            addSnapDoc({
              id: snap.id,
              exists: () => true,
              data: () => snap.data() as Record<string, unknown>,
            });
          }
        })
        .catch(() => {})
    );
  }

  // 2. Exact & prefix numericId lookup
  tasks.push(
    getDocs(query(collection(db, 'users'), where('numericId', '==', trimmed), limit(10)))
      .then((snap) => {
        snap.docs.forEach((d) =>
          addSnapDoc({ id: d.id, data: () => d.data() as Record<string, unknown> })
        );
      })
      .catch(() => {})
  );

  if (/^[0-9]+$/.test(trimmed)) {
    tasks.push(
      getDocs(
        query(
          collection(db, 'users'),
          orderBy('numericId'),
          where('numericId', '>=', trimmed),
          where('numericId', '<=', `${trimmed}\uf8ff`),
          limit(20)
        )
      )
        .then((snap) => {
          snap.docs.forEach((d) =>
            addSnapDoc({ id: d.id, data: () => d.data() as Record<string, unknown> })
          );
        })
        .catch(() => {})
    );
  }

  // 3. Name prefix search in Firestore (handles both raw casing & capitalized Latin initial)
  const firstCapVariant =
    trimmed.length > 0 ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : trimmed;
  const nameVariants = Array.from(new Set([trimmed, firstCapVariant].filter(Boolean)));

  nameVariants.forEach((variant) => {
    tasks.push(
      getDocs(
        query(
          collection(db, 'users'),
          orderBy('name'),
          where('name', '>=', variant),
          where('name', '<=', `${variant}\uf8ff`),
          limit(30)
        )
      )
        .then((snap) => {
          snap.docs.forEach((d) =>
            addSnapDoc({ id: d.id, data: () => d.data() as Record<string, unknown> })
          );
        })
        .catch(() => {})
    );
  });

  await Promise.all(tasks);
  return Array.from(merged.values());
}

export async function fetchSingleUserForAdmin(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const { user } = mapFirestoreDocToUserProfile(
      snap.id,
      snap.data() as Record<string, unknown>,
      false
    );
    return user;
  } catch {
    return null;
  }
}

export function formatFirebaseErrorSummary(error: unknown): string {
  if (error && typeof error === 'object') {
    const maybeCode =
      'code' in error && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : '';
    const maybeMessage =
      error instanceof Error
        ? error.message
        : 'message' in error && typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : String(error);

    if (maybeMessage.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(maybeMessage) as { error?: unknown; code?: unknown };
        const parsedCode = typeof parsed.code === 'string' ? parsed.code : maybeCode;
        const parsedErr =
          typeof parsed.error === 'string' && parsed.error.trim().length > 0
            ? parsed.error
            : maybeMessage;
        return parsedCode && !parsedErr.includes(parsedCode)
          ? `${parsedCode}: ${parsedErr}`
          : parsedErr;
      } catch {
        // Ignore JSON parse fallback
      }
    }

    if (maybeCode && !maybeMessage.includes(maybeCode)) {
      return `${maybeCode}: ${maybeMessage}`;
    }
    return maybeMessage;
  }
  return String(error || 'Unknown error');
}

export async function adminUpdateUserInFirestore(
  targetUid: string,
  patch: Partial<{
    pointsBalance: number;
    vipTier: VipTierId;
    hasCustomStoreFrame: boolean;
    frame: FrameId;
    photoVerified: boolean;
    clearPhotos: boolean;
    isBanned: boolean;
    chatBanUntilMs: number | null;
    chatBanReason: string | null;
  }>
): Promise<void> {
  const cleanUid = typeof targetUid === 'string' ? targetUid.trim() : '';
  if (!cleanUid) {
    throw new Error('invalid-argument: معرّف المستخدم المستهدف غير صالح.');
  }
  const path = `users/${cleanUid}`;
  const userRef = doc(db, 'users', cleanUid);
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.pointsBalance === 'number' && Number.isFinite(patch.pointsBalance)) {
    cleanPatch.pointsBalance = Math.min(10000000, Math.max(0, Math.round(patch.pointsBalance)));
  }
  if (patch.vipTier && ALLOWED_VIPS.includes(patch.vipTier)) {
    cleanPatch.vipTier = patch.vipTier;
  }
  if (typeof patch.hasCustomStoreFrame === 'boolean') {
    cleanPatch.hasCustomStoreFrame = patch.hasCustomStoreFrame;
  }
  if (patch.frame && ALLOWED_FRAMES.includes(patch.frame)) {
    cleanPatch.frame = patch.frame;
  }
  if (typeof patch.photoVerified === 'boolean') {
    cleanPatch.photoVerified = patch.photoVerified;
  }
  if (patch.clearPhotos) {
    cleanPatch.avatar = '';
    cleanPatch.photos = [];
    cleanPatch.photoVerified = false;
  }
  if (typeof patch.isBanned === 'boolean') {
    cleanPatch.isBanned = patch.isBanned;
  }
  if ('chatBanUntilMs' in patch) {
    if (
      typeof patch.chatBanUntilMs === 'number' &&
      Number.isFinite(patch.chatBanUntilMs) &&
      patch.chatBanUntilMs > 0
    ) {
      cleanPatch.chatBanUntil = Timestamp.fromMillis(Math.round(patch.chatBanUntilMs));
      const safeReason =
        typeof patch.chatBanReason === 'string' && patch.chatBanReason.trim().length > 0
          ? patch.chatBanReason.trim()
          : 'مخالفة قواعد الدردشة الخاصة أو الغرف الصوتية';
      cleanPatch.chatBanReason = clampString(
        safeReason,
        300,
        'مخالفة قواعد الدردشة الخاصة أو الغرف الصوتية'
      );
    } else {
      cleanPatch.chatBanUntil = null;
      cleanPatch.chatBanReason = null;
    }
  } else if ('chatBanReason' in patch) {
    if (patch.chatBanReason === null || patch.chatBanReason === undefined) {
      cleanPatch.chatBanReason = null;
    } else if (typeof patch.chatBanReason === 'string') {
      cleanPatch.chatBanReason = clampString(patch.chatBanReason.trim(), 300, '');
    }
  }

  try {
    if (patch.vipTier && patch.vipTier !== 'none') {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          throw new Error('not-found: مستند المستخدم غير موجود في قاعدة البيانات.');
        }
        const data = snap.data() as Record<string, unknown>;
        const existingTier: VipTierId = ALLOWED_VIPS.includes(data.vipTier as VipTierId)
          ? (data.vipTier as VipTierId)
          : 'none';
        const existingCount =
          typeof data.subscriptionCount === 'number' && !isNaN(data.subscriptionCount)
            ? Math.max(0, Math.round(data.subscriptionCount))
            : undefined;
        tx.set(
          userRef,
          {
            ...cleanPatch,
            subscriptionCount: getNextSubscriptionCount(existingTier, existingCount),
            lastSubscribedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
      return;
    }
    await setDoc(userRef, cleanPatch, { merge: true });
  } catch (error) {
    const rawCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error('adminUpdateUserInFirestore failed:', {
      targetUid: cleanUid,
      code: rawCode || 'unknown',
      message: rawMessage,
      patch,
      error,
    });
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function computeNextPhotosAfterRemoval(
  currentAvatar: string,
  currentPhotos: string[],
  targetPhotoUrl: string
): { nextAvatar: string; nextPhotos: string[] } {
  const cleanTarget = targetPhotoUrl.trim();
  const cleanAvatar = (currentAvatar || '').trim();
  const cleanPhotos = Array.isArray(currentPhotos)
    ? currentPhotos.map((p) => (typeof p === 'string' ? p.trim() : '')).filter((p) => p.length > 0)
    : [];
  const nextPhotos = cleanPhotos.filter((p) => p !== cleanTarget);
  const wasPrimary = cleanAvatar === cleanTarget || cleanAvatar.length === 0;
  const nextAvatar = wasPrimary ? nextPhotos[0] || '' : cleanAvatar;
  return { nextAvatar, nextPhotos };
}

export async function adminRemoveUserPhotoInFirestore(
  targetUid: string,
  targetPhotoUrl: string
): Promise<{ nextAvatar: string; nextPhotos: string[] }> {
  const cleanUid = typeof targetUid === 'string' ? targetUid.trim() : '';
  const cleanPhotoUrl = typeof targetPhotoUrl === 'string' ? targetPhotoUrl.trim() : '';
  if (!cleanUid || !cleanPhotoUrl) {
    throw new Error('invalid-argument: معرّف المستخدم أو رابط الصورة غير صالح.');
  }
  const path = `users/${cleanUid}`;
  const userRef = doc(db, 'users', cleanUid);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error('not-found: مستند المستخدم غير موجود في قاعدة البيانات.');
      }
      const data = snap.data() as Record<string, unknown>;
      const existingAvatar = typeof data.avatar === 'string' ? data.avatar : '';
      const existingPhotos = Array.isArray(data.photos)
        ? data.photos.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      const { nextAvatar, nextPhotos } = computeNextPhotosAfterRemoval(
        existingAvatar,
        existingPhotos,
        cleanPhotoUrl
      );
      const updatePayload: Record<string, unknown> = {
        avatar: nextAvatar,
        photos: nextPhotos,
        updatedAt: serverTimestamp(),
      };
      if (!nextAvatar) {
        updatePayload.photoVerified = false;
      }
      tx.set(userRef, updatePayload, { merge: true });
      return { nextAvatar, nextPhotos };
    });
  } catch (error) {
    const rawCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    const rawMessage = error instanceof Error ? error.message : String(error);
    console.error('adminRemoveUserPhotoInFirestore failed:', {
      targetUid: cleanUid,
      cleanPhotoUrl,
      code: rawCode || 'unknown',
      message: rawMessage,
      error,
    });
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ChatEvidenceSnapshot {
  text: string;
  count: number;
}

export function formatChatEvidenceText(
  reporter: Pick<UserProfile, 'id' | 'name'>,
  reported: Pick<UserProfile, 'id' | 'name'>,
  messages: Array<
    Pick<
      ChatMessage,
      'senderId' | 'type' | 'text' | 'voiceDurationSec' | 'giftName' | 'songTitle' | 'timestamp'
    >
  >
): ChatEvidenceSnapshot {
  const recent = messages.slice(-10);
  if (recent.length === 0) {
    return { text: '', count: 0 };
  }
  const reporterLabel = clampString(reporter.name, 40, 'المُبلِّغ') || 'المُبلِّغ';
  const reportedLabel = clampString(reported.name, 40, 'المُبلَّغ عنه') || 'المُبلَّغ عنه';
  const lines = recent.map((msg) => {
    const who =
      msg.senderId === reporter.id
        ? `${reporterLabel} (المُبلِّغ)`
        : msg.senderId === reported.id
        ? `${reportedLabel} (المُبلَّغ عنه)`
        : 'عضو';
    let body = '';
    if (msg.type === 'text') {
      body = clampString(msg.text, 400, '').replace(/\s+/g, ' ').trim();
    } else if (msg.type === 'voice') {
      body = `🎤 رسالة صوتية${
        typeof msg.voiceDurationSec === 'number' && msg.voiceDurationSec > 0
          ? ` (${Math.round(msg.voiceDurationSec)}ث)`
          : ''
      }`;
    } else if (msg.type === 'image') {
      body = '📷 صورة مرفقة';
    } else if (msg.type === 'video') {
      body = '🎬 مقطع فيديو';
    } else if (msg.type === 'gift') {
      body = `🎁 هدية${msg.giftName ? `: ${clampString(msg.giftName, 60)}` : ''}`;
    } else if (msg.type === 'ai-song') {
      body = `🎵 أغنية${msg.songTitle ? `: ${clampString(msg.songTitle, 60)}` : ''}`;
    }
    const timePart = msg.timestamp ? ` • ${clampString(msg.timestamp, 30)}` : '';
    return `[${who}${timePart}]: ${body || '(رسالة)'}`;
  });
  // Keep UTF-16 length <= 4000 so UTF-8 byte size stays comfortably below 12000 bytes
  const joined = lines.join('\n').slice(0, 4000);
  return { text: joined, count: recent.length };
}

async function fetchLastChatEvidence(
  reporter: UserProfile,
  reported: UserProfile,
  fallbackMessages?: ChatMessage[]
): Promise<ChatEvidenceSnapshot> {
  if (
    reporter.id &&
    reported.id &&
    reporter.id !== reported.id &&
    reported.id !== 'support-official'
  ) {
    const chatId = getChatDocId(reporter.id, reported.id);
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(chatId)) {
      try {
        const chatSnap = await getDoc(doc(db, 'chats', chatId));
        if (chatSnap.exists()) {
          const chatData = chatSnap.data() as Record<string, unknown>;
          const participants = Array.isArray(chatData.participantIds)
            ? chatData.participantIds
            : [];
          if (participants.includes(reporter.id)) {
            const msgSnap = await getDocs(
              query(
                collection(db, 'chats', chatId, 'messages'),
                orderBy('createdAt', 'desc'),
                limit(10)
              )
            );
            if (!msgSnap.empty) {
              const ordered = [...msgSnap.docs].reverse().map((d) => {
                const m = d.data() as Record<string, unknown>;
                const rawType = String(m.type || 'text');
                const msgType: ChatMessage['type'] =
                  rawType === 'voice' ||
                  rawType === 'gift' ||
                  rawType === 'ai-song' ||
                  rawType === 'image' ||
                  rawType === 'video'
                    ? rawType
                    : 'text';
                return {
                  senderId: String(m.senderId || ''),
                  type: msgType,
                  text: typeof m.text === 'string' ? m.text : undefined,
                  voiceDurationSec:
                    typeof m.voiceDurationSec === 'number' ? m.voiceDurationSec : undefined,
                  giftName: typeof m.giftName === 'string' ? m.giftName : undefined,
                  songTitle: typeof m.songTitle === 'string' ? m.songTitle : undefined,
                  timestamp: formatFirestoreTimestamp(m.createdAt),
                };
              });
              return formatChatEvidenceText(reporter, reported, ordered);
            }
          }
        }
      } catch {
        // Fallback to any locally loaded messages below without blocking report submission
      }
    }
  }
  if (fallbackMessages && fallbackMessages.length > 0) {
    return formatChatEvidenceText(reporter, reported, fallbackMessages);
  }
  return { text: '', count: 0 };
}

export async function submitReportInFirestore(
  reporter: UserProfile,
  reported: UserProfile,
  reason: string,
  fallbackMessages?: ChatMessage[],
  details?: string
): Promise<void> {
  const evidence = await fetchLastChatEvidence(reporter, reported, fallbackMessages);
  const reportRef = doc(collection(db, 'reports'));
  const cleanDetails = clampString(details?.trim(), 500, '');
  const payload: Record<string, unknown> = {
    reporterId: clampString(reporter.id, 128),
    reporterName: clampString(reporter.name, 60, 'عضو') || 'عضو',
    reportedUserId: clampString(reported.id, 128),
    reportedUserName: clampString(reported.name, 60, 'عضو') || 'عضو',
    reason: clampString(reason, 500, 'مخالفة شروط الاستخدام') || 'مخالفة شروط الاستخدام',
    status: 'new',
    createdAt: serverTimestamp(),
  };
  if (cleanDetails) {
    payload.details = cleanDetails;
  }
  const safeAvatar = clampString(reported.avatar, 500, '');
  if (safeAvatar) {
    payload.reportedUserAvatar = safeAvatar;
  }
  const safePhotos = Array.isArray(reported.photos)
    ? Array.from(
        new Set(
          reported.photos
            .map((p) => (typeof p === 'string' ? clampString(p.trim(), 500, '') : ''))
            .filter((p) => p.length > 0)
        )
      ).slice(0, 9)
    : [];
  if (safePhotos.length > 0) {
    payload.reportedUserPhotos = safePhotos;
  }
  if (evidence.count > 0 && evidence.text) {
    payload.chatEvidence = evidence.text;
    payload.chatEvidenceCount = Math.min(10, Math.max(0, evidence.count));
  }
  try {
    await setDoc(reportRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportRef.id}`);
  }
}

export function subscribeToReportsForAdmin(
  onReports: (reports: UserReport[]) => void
): Unsubscribe {
  const path = 'reports';
  const q = query(collection(db, 'reports'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items: UserReport[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdAtMs =
            data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
          const repliedAtMs =
            data.repliedAt instanceof Timestamp ? data.repliedAt.toMillis() : undefined;
          const status: UserReport['status'] =
            data.status === 'resolved' || data.status === 'dismissed'
              ? data.status
              : 'new';
          const ticketType: UserReport['ticketType'] =
            data.ticketType === 'support' || data.reportedUserId === 'support-official'
              ? 'support'
              : 'abuse';
          return {
            id: d.id,
            reporterId: String(data.reporterId || ''),
            reporterName: String(data.reporterName || 'عضو'),
            reportedUserId: String(data.reportedUserId || ''),
            reportedUserName: String(data.reportedUserName || 'عضو'),
            reportedUserAvatar:
              typeof data.reportedUserAvatar === 'string' && data.reportedUserAvatar
                ? data.reportedUserAvatar
                : undefined,
            reportedUserPhotos: Array.isArray(data.reportedUserPhotos)
              ? sanitizeStringArray(data.reportedUserPhotos, 9)
              : undefined,
            reason: String(data.reason || ''),
            details:
              typeof data.details === 'string' && data.details.trim()
                ? data.details.trim()
                : undefined,
            chatEvidence:
              typeof data.chatEvidence === 'string' && data.chatEvidence
                ? data.chatEvidence
                : undefined,
            chatEvidenceCount:
              typeof data.chatEvidenceCount === 'number' ? data.chatEvidenceCount : undefined,
            status,
            ticketType,
            supportThreadUid:
              typeof data.supportThreadUid === 'string' && data.supportThreadUid
                ? data.supportThreadUid
                : ticketType === 'support'
                ? String(data.reporterId || '')
                : undefined,
            adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
            repliedAtMs,
            timestamp: formatFirestoreTimestamp(data.createdAt),
            createdAtMs,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onReports(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function adminUpdateReportStatusInFirestore(
  reportId: string,
  status: 'resolved' | 'dismissed'
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToSystemErrorsForAdmin(
  onErrors: (logs: SystemErrorLog[]) => void
): Unsubscribe {
  let remoteLogs: SystemErrorLog[] = [];

  const emitMerged = () => {
    const localLogs = getLocalSystemErrorLogs();
    const byId = new Map<string, SystemErrorLog>();
    for (const item of [...remoteLogs, ...localLogs]) {
      if (item.id && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    onErrors(merged);
  };

  const handleLocalUpdate = () => emitMerged();
  if (typeof window !== 'undefined') {
    window.addEventListener(SYSTEM_ERRORS_CHANGE_EVENT, handleLocalUpdate);
  }

  // Initial local emit so UI never blocks
  emitMerged();

  const q = query(collection(db, 'system_errors'), limit(120));
  const unsubFirestore = onSnapshot(
    q,
    (snap) => {
      remoteLogs = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdAtMs =
            data.createdAt instanceof Timestamp
              ? data.createdAt.toMillis()
              : typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
              ? data.createdAtMs
              : Date.now();
          const rawSource = typeof data.source === 'string' ? data.source : 'runtime';
          const source: SystemErrorLog['source'] =
            rawSource === 'auth' ||
            rawSource === 'firestore' ||
            rawSource === 'cloudinary' ||
            rawSource === 'ui' ||
            rawSource === 'network'
              ? rawSource
              : 'runtime';
          return {
            id: d.id,
            operation: String(data.operation || 'عملية غير معروفة'),
            errorMessage: String(data.errorMessage || ''),
            userName:
              typeof data.userName === 'string' && data.userName && data.userName !== 'زائر'
                ? data.userName
                : undefined,
            userId:
              typeof data.userId === 'string' && data.userId && data.userId !== 'anonymous'
                ? data.userId
                : undefined,
            source,
            createdAtMs,
            timestamp:
              data.createdAt instanceof Timestamp
                ? formatFirestoreTimestamp(data.createdAt)
                : formatLocalTimestampLabel(createdAtMs),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      emitMerged();
    },
    (error) => {
      // Gracefully keep local logs if system_errors rules are not yet permitted
      console.warn('[subscribeToSystemErrorsForAdmin] Listener fallback:', error);
      emitMerged();
    }
  );

  return () => {
    unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener(SYSTEM_ERRORS_CHANGE_EVENT, handleLocalUpdate);
    }
  };
}

export async function deleteSystemErrorInFirestore(errorId: string): Promise<void> {
  if (!errorId) return;
  removeLocalSystemErrorLog(errorId);
  try {
    await deleteDoc(doc(db, 'system_errors', errorId));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'permission-denied' || code === 'not-found') {
      return;
    }
    console.warn('[deleteSystemErrorInFirestore] Warning:', error);
  }
}

export async function clearAllSystemErrorsInFirestore(errorIds: string[]): Promise<void> {
  clearLocalSystemErrorLogs();
  const cleanIds = Array.from(new Set(errorIds.map((id) => id.trim()).filter(Boolean)));
  if (cleanIds.length === 0) return;

  try {
    for (let i = 0; i < cleanIds.length; i += 400) {
      const chunk = cleanIds.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.delete(doc(db, 'system_errors', id));
      });
      await batch.commit();
    }
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'permission-denied') {
      return;
    }
    console.warn('[clearAllSystemErrorsInFirestore] Warning:', error);
  }
}

export const SUPPORT_REPLY_LOCK_MS = 12 * 60 * 60 * 1000;

export function isSupportThreadLocked(
  state: SupportThreadState | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!state || state.status !== 'waiting_admin' || !state.lastUserMessageAtMs) {
    return false;
  }
  if (state.lastAdminReplyAtMs && state.lastAdminReplyAtMs >= state.lastUserMessageAtMs) {
    return false;
  }
  return nowMs - state.lastUserMessageAtMs < SUPPORT_REPLY_LOCK_MS;
}

export function subscribeToMySupportThread(
  uid: string,
  onState: (state: SupportThreadState | null) => void
): Unsubscribe {
  const path = `supportThreads/${uid}`;
  return onSnapshot(
    doc(db, 'supportThreads', uid),
    (snap) => {
      if (!snap.exists()) {
        onState(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const status: SupportThreadState['status'] =
        data.status === 'waiting_admin'
          ? 'waiting_admin'
          : data.status === 'replied'
          ? 'replied'
          : 'idle';
      const lastUserMessageAtMs =
        data.lastUserMessageAt instanceof Timestamp
          ? data.lastUserMessageAt.toMillis()
          : status === 'waiting_admin'
          ? Date.now()
          : 0;
      const lastAdminReplyAtMs =
        data.lastAdminReplyAt instanceof Timestamp
          ? data.lastAdminReplyAt.toMillis()
          : undefined;
      const welcomeBonusMessage =
        typeof data.welcomeBonusMessage === 'string' && data.welcomeBonusMessage.trim().length > 0
          ? data.welcomeBonusMessage
          : undefined;
      const welcomeBonusAtMs =
        data.welcomeBonusAt instanceof Timestamp ? data.welcomeBonusAt.toMillis() : undefined;
      const userLastReadAtMs =
        Math.max(
          data.userLastReadAt instanceof Timestamp ? data.userLastReadAt.toMillis() : 0,
          typeof data.userLastReadAckMs === 'number' && Number.isFinite(data.userLastReadAckMs)
            ? data.userLastReadAckMs
            : 0
        ) || undefined;
      const unreadCount =
        typeof data.unreadCount === 'number' ? Math.max(0, data.unreadCount) : undefined;
      const isRead = typeof data.isRead === 'boolean' ? data.isRead : undefined;
      const updatedAtMs =
        data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();

      onState({
        uid: String(data.uid || uid),
        status,
        lastUserMessageText:
          typeof data.lastUserMessageText === 'string' ? data.lastUserMessageText : undefined,
        lastUserMessageAtMs,
        lastAdminReplyText:
          typeof data.lastAdminReplyText === 'string' ? data.lastAdminReplyText : undefined,
        lastAdminReplyAtMs,
        welcomeBonusMessage,
        welcomeBonusAtMs,
        unreadCount,
        isRead,
        userLastReadAtMs,
        updatedAtMs,
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeToMySupportMessages(
  uid: string,
  onMessages: (messages: SupportChatMessage[]) => void
): Unsubscribe {
  const path = `supportThreads/${uid}/messages`;
  const q = query(
    collection(db, 'supportThreads', uid, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: SupportChatMessage[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const createdAtMs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        const senderRole: SupportChatMessage['senderRole'] =
          data.senderRole === 'admin' ? 'admin' : 'user';
        return {
          id: d.id,
          senderId:
            senderRole === 'admin' ? 'support-official' : String(data.senderId || uid),
          senderRole,
          type: (data.type as ChatMessage['type']) || 'text',
          text: typeof data.text === 'string' ? data.text : undefined,
          voiceDurationSec:
            typeof data.voiceDurationSec === 'number' ? data.voiceDurationSec : undefined,
          voiceUrl: typeof data.voiceUrl === 'string' ? data.voiceUrl : undefined,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
          videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : undefined,
          replyTo: parseReplyTo(data.replyTo),
          status: parseMessageStatus(data.status),
          timestamp: formatFirestoreTimestamp(data.createdAt),
          createdAtMs,
        };
      });
      onMessages(msgs);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function sendSupportMessageFirestore(
  sender: UserProfile,
  payload: {
    type: 'text' | 'voice' | 'image' | 'video';
    text?: string;
    voiceDurationSec?: number;
    voiceUrl?: string;
    imageUrl?: string;
    videoUrl?: string;
    replyTo?: MessageReplyTo;
  }
): Promise<void> {
  const threadRef = doc(db, 'supportThreads', sender.id);
  const msgRef = doc(collection(db, 'supportThreads', sender.id, 'messages'));
  const reportRef = doc(collection(db, 'reports'));

  const preview =
    payload.type === 'voice'
      ? '🎤 رسالة صوتية'
      : payload.type === 'image'
      ? '📷 صورة'
      : payload.type === 'video'
      ? '🎬 فيديو'
      : clampString(payload.text, 300, 'رسالة دعم فني');

  const ticketReason =
    payload.type === 'text' && payload.text?.trim()
      ? clampString(payload.text.trim(), 1000, 'رسالة دعم فني')
      : preview;

  const msgData: Record<string, unknown> = {
    senderId: sender.id,
    senderRole: 'user',
    type: payload.type,
    status: 'sent',
    createdAt: serverTimestamp(),
  };
  if (payload.type === 'text' && payload.text) {
    msgData.text = clampString(payload.text, 1000);
  }
  if (payload.type === 'voice') {
    if (typeof payload.voiceDurationSec === 'number') {
      msgData.voiceDurationSec = Math.min(
        600,
        Math.max(0, Math.round(payload.voiceDurationSec))
      );
    }
    if (payload.voiceUrl && payload.voiceUrl.length <= 500000) {
      msgData.voiceUrl = payload.voiceUrl;
    }
  }
  if (payload.type === 'image' && payload.imageUrl) {
    msgData.imageUrl = clampString(payload.imageUrl, 500);
  }
  if (payload.type === 'video' && payload.videoUrl) {
    msgData.videoUrl = payload.videoUrl.slice(0, 500000);
  }
  if (payload.replyTo && payload.replyTo.id && payload.replyTo.senderId) {
    const replyPreview =
      payload.replyTo.type === 'voice'
        ? '🎤 رسالة صوتية'
        : payload.replyTo.type === 'image'
        ? '📷 صورة'
        : payload.replyTo.type === 'video'
        ? '🎬 فيديو'
        : clampString(payload.replyTo.text, 200, '');
    msgData.replyTo = {
      messageId: clampString(payload.replyTo.id, 128),
      senderId: clampString(payload.replyTo.senderId, 128),
      senderName: clampString(payload.replyTo.senderName, 60, 'عضو') || 'عضو',
      type: payload.replyTo.type,
      previewText: replyPreview,
    };
  }

  try {
    await withNetworkAutoRetry('إرسال رسالة للدعم الفني', async () => {
      const existingSnap = await getDoc(threadRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Record<string, unknown>;
        const existingLastMs =
          existingData.lastUserMessageAt instanceof Timestamp
            ? existingData.lastUserMessageAt.toMillis()
            : 0;
        if (
          existingData.status === 'waiting_admin' &&
          existingLastMs > 0 &&
          Date.now() - existingLastMs < SUPPORT_REPLY_LOCK_MS
        ) {
          throw new Error('تم استلام رسالتك، يُرجى انتظار رد فريق الدعم قبل إرسال رسالة جديدة');
        }
      }

      const batch = writeBatch(db);
      if (!existingSnap.exists()) {
        batch.set(threadRef, {
          uid: clampString(sender.id, 128),
          userName: clampString(sender.name, 60, 'عضو'),
          userAvatar: clampString(sender.avatar, 500, ''),
          lastUserMessageText: clampString(preview, 300, 'رسالة دعم فني'),
          lastUserMessageAt: serverTimestamp(),
          status: 'waiting_admin',
          unreadCount: 0,
          isRead: true,
          userLastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(threadRef, {
          userName: clampString(sender.name, 60, 'عضو'),
          userAvatar: clampString(sender.avatar, 500, ''),
          lastUserMessageText: clampString(preview, 300, 'رسالة دعم فني'),
          lastUserMessageAt: serverTimestamp(),
          status: 'waiting_admin',
          unreadCount: 0,
          isRead: true,
          userLastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, msgData);
      batch.set(reportRef, {
        reporterId: clampString(sender.id, 128),
        reporterName: clampString(sender.name, 60, 'عضو'),
        reportedUserId: 'support-official',
        reportedUserName: 'Support',
        reason: ticketReason,
        status: 'new',
        ticketType: 'support',
        supportThreadUid: clampString(sender.id, 128),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('يُرجى انتظار رد فريق الدعم')
    ) {
      throw error;
    }
    void logSystemError({
      operation: 'إرسال رسالة للدعم الفني',
      error,
      userId: sender.numericId || sender.id,
      userName: sender.name,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.WRITE, `supportThreads/${sender.id}`);
  }
}

export async function adminReplyToSupportTicketInFirestore(params: {
  reportId: string;
  targetUid: string;
  targetUserName?: string;
  targetUserAvatar?: string;
  originalMessage?: string;
  replyText: string;
}): Promise<void> {
  const cleanReply = clampString(params.replyText.trim(), 1000, '');
  if (!cleanReply) return;

  const threadRef = doc(db, 'supportThreads', params.targetUid);
  const msgRef = doc(collection(db, 'supportThreads', params.targetUid, 'messages'));
  const reportRef = doc(db, 'reports', params.reportId);

  try {
    const threadSnap = await getDoc(threadRef);
    const batch = writeBatch(db);

    batch.set(msgRef, {
      senderId: 'support-official',
      senderRole: 'admin',
      type: 'text',
      text: cleanReply,
      status: 'delivered',
      createdAt: serverTimestamp(),
    });

    if (threadSnap.exists()) {
      batch.update(threadRef, {
        lastAdminReplyText: clampString(cleanReply, 300, ''),
        lastAdminReplyAt: serverTimestamp(),
        status: 'replied',
        unreadCount: 1,
        isRead: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(threadRef, {
        uid: clampString(params.targetUid, 128),
        userName: clampString(params.targetUserName, 60, 'عضو'),
        userAvatar: clampString(params.targetUserAvatar, 500, ''),
        lastUserMessageText: clampString(params.originalMessage, 300, 'رسالة دعم فني'),
        lastUserMessageAt: serverTimestamp(),
        lastAdminReplyText: clampString(cleanReply, 300, ''),
        lastAdminReplyAt: serverTimestamp(),
        status: 'replied',
        unreadCount: 1,
        isRead: false,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(reportRef, {
      status: 'resolved',
      adminReply: cleanReply,
      repliedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supportThreads/${params.targetUid}`);
  }
}

export async function markSupportThreadReadFirestore(
  uid: string,
  minReadAtMs?: number
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const ackMs =
    typeof minReadAtMs === 'number' && Number.isFinite(minReadAtMs) && minReadAtMs > 0
      ? Math.floor(minReadAtMs)
      : 0;

  try {
    const privRef = doc(db, 'users', uid, 'private', 'account');
    const privSnap = await getDoc(privRef);
    const existingPrivAckMs = privSnap.exists()
      ? Math.max(
          privSnap.data()?.lastReadSupportAt instanceof Timestamp
            ? privSnap.data()!.lastReadSupportAt.toMillis()
            : 0,
          typeof privSnap.data()?.lastReadSupportAckMs === 'number'
            ? privSnap.data()!.lastReadSupportAckMs
            : 0
        )
      : 0;
    const nextAckMs = Math.max(existingPrivAckMs, ackMs);
    await setDoc(
      privRef,
      {
        uid,
        lastReadSupportAt: serverTimestamp(),
        ...(nextAckMs > 0 ? { lastReadSupportAckMs: nextAckMs } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    console.warn('markSupportThreadReadFirestore private account update warning:', error);
  }

  const threadRef = doc(db, 'supportThreads', uid);
  try {
    const snap = await getDoc(threadRef);
    if (!snap.exists()) {
      await setDoc(
        threadRef,
        {
          uid,
          status: 'idle',
          unreadCount: 0,
          isRead: true,
          userLastReadAt: serverTimestamp(),
          ...(ackMs > 0 ? { userLastReadAckMs: ackMs } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      const data = snap.data() as Record<string, unknown>;
      const existingReadMs = Math.max(
        data.userLastReadAt instanceof Timestamp ? data.userLastReadAt.toMillis() : 0,
        typeof data.userLastReadAckMs === 'number' ? data.userLastReadAckMs : 0
      );
      const needsThreadUpdate =
        data.unreadCount !== 0 ||
        data.isRead !== true ||
        !(data.userLastReadAt instanceof Timestamp) ||
        (ackMs > 0 && existingReadMs < ackMs);
      if (needsThreadUpdate) {
        const nextThreadAckMs = Math.max(existingReadMs, ackMs);
        await updateDoc(threadRef, {
          unreadCount: 0,
          isRead: true,
          userLastReadAt: serverTimestamp(),
          ...(nextThreadAckMs > 0 ? { userLastReadAckMs: nextThreadAckMs } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    console.warn('markSupportThreadReadFirestore thread update warning:', error);
  }

  try {
    const msgsSnap = await getDocs(
      query(
        collection(db, 'supportThreads', uid, 'messages'),
        where('senderRole', '==', 'admin'),
        limit(100)
      )
    );
    const unreadMsgs = msgsSnap.docs.filter((d) => d.data()?.status !== 'read');
    if (unreadMsgs.length > 0) {
      const batch = writeBatch(db);
      unreadMsgs.forEach((d) => {
        batch.update(d.ref, { status: 'read' });
      });
      await batch.commit();
    }
  } catch (error) {
    console.warn('markSupportThreadReadFirestore messages update warning:', error);
  }
}

export function subscribeToSupportAnnouncements(
  onAnnouncements: (items: SupportAnnouncement[]) => void
): Unsubscribe {
  const path = 'supportAnnouncements';
  const q = query(
    collection(db, 'supportAnnouncements'),
    where('isActive', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SupportAnnouncement[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdAtMs =
            data.createdAt instanceof Timestamp
              ? data.createdAt.toMillis()
              : typeof data.createdAt === 'number' && Number.isFinite(data.createdAt)
              ? data.createdAt
              : d.metadata.hasPendingWrites
              ? Date.now()
              : 0;
          return {
            id: d.id,
            title: typeof data.title === 'string' ? data.title : undefined,
            message: String(data.message || ''),
            senderName: String(data.senderName || 'Support'),
            timestamp: formatFirestoreTimestamp(data.createdAt),
            createdAtMs,
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onAnnouncements(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function adminPublishSupportAnnouncement(
  adminUid: string,
  message: string,
  title?: string
): Promise<void> {
  const ref = doc(collection(db, 'supportAnnouncements'));
  const payload: Record<string, unknown> = {
    message: clampString(message, 1000, ''),
    senderName: 'Support',
    isActive: true,
    createdBy: clampString(adminUid, 128),
    createdAt: serverTimestamp(),
  };
  if (title && title.trim()) {
    payload.title = clampString(title.trim(), 100);
  }
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportAnnouncements/${ref.id}`);
  }
}

// ---------------- SUPERSTAR STAGE SEATS (FIRESTORE) ----------------

export const SUPERSTAR_SEAT_SLOTS: Array<{
  seatId: string;
  tier: 1 | 2 | 3;
  slotIndex: number;
  rank: number;
}> = [
  { seatId: 'tier1_0', tier: 1, slotIndex: 0, rank: 1 },
  { seatId: 'tier2_0', tier: 2, slotIndex: 0, rank: 2 },
  { seatId: 'tier2_1', tier: 2, slotIndex: 1, rank: 3 },
  ...Array.from({ length: 15 }, (_, i) => ({
    seatId: `tier3_${i}`,
    tier: 3 as const,
    slotIndex: i,
    rank: i + 4,
  })),
];

export function emptySuperstarStage(): SuperstarStageState {
  return {
    tier1: null,
    tier2: [null, null],
    tier3: Array.from({ length: 15 }, () => null),
  };
}

export async function cleanupExpiredSuperstarSeatsInFirestore(seatIds: string[]): Promise<void> {
  if (!auth.currentUser || seatIds.length === 0) return;
  const uniqueIds = Array.from(new Set(seatIds)).slice(0, 25);
  try {
    const batch = writeBatch(db);
    uniqueIds.forEach((seatId) => {
      batch.delete(doc(db, 'superstarSeats', seatId));
    });
    await batch.commit();
  } catch (error) {
    // Another client may have deleted the expired seat concurrently; ignore not-found / contention
    const code = (error as { code?: string })?.code;
    if (code === 'permission-denied') {
      console.warn('Expired superstar seat cleanup skipped:', error);
    }
  }
}

export function subscribeToSuperstarSeats(
  onStage: (stage: SuperstarStageState) => void
): Unsubscribe {
  const path = 'superstarSeats';
  const q = query(collection(db, 'superstarSeats'), where('tier', 'in', [1, 2, 3]), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const stage = emptySuperstarStage();
      const expiredIds: string[] = [];

      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const tier = Number(data.tier);
        const slotIndex = Number(data.slotIndex);
        const userId = typeof data.userId === 'string' ? data.userId : '';
        if (!userId || ![1, 2, 3].includes(tier)) return;

        const bookedAtMs =
          data.bookedAt instanceof Timestamp ? data.bookedAt.toMillis() : nowMs;
        const expiresAtMs =
          data.expiresAt instanceof Timestamp
            ? data.expiresAt.toMillis()
            : bookedAtMs + SUPERSTAR_STAY_MS;

        if (expiresAtMs <= nowMs) {
          expiredIds.push(d.id);
          return;
        }

        const safeTier = tier as 1 | 2 | 3;
        const seatUser: SuperstarSeatUser = {
          seatId: d.id,
          tier: safeTier,
          slotIndex,
          userId,
          name: typeof data.name === 'string' && data.name.trim() ? data.name : 'عضو',
          avatar: typeof data.avatar === 'string' ? data.avatar : '',
          countryCode: typeof data.countryCode === 'string' ? data.countryCode : 'SA',
          countryFlag: typeof data.countryFlag === 'string' ? data.countryFlag : '🇸🇦',
          vipTier: ALLOWED_VIPS.includes(data.vipTier as VipTierId)
            ? (data.vipTier as VipTierId)
            : 'none',
          frame: ALLOWED_FRAMES.includes(data.frame as FrameId)
            ? (data.frame as FrameId)
            : 'none',
          cost:
            typeof data.cost === 'number' && data.cost > 0
              ? data.cost
              : SUPERSTAR_BASE_COST[safeTier],
          bookedAtMs,
          expiresAtMs,
        };

        if (safeTier === 1) {
          stage.tier1 = seatUser;
        } else if (safeTier === 2 && slotIndex >= 0 && slotIndex < 2) {
          stage.tier2[slotIndex] = seatUser;
        } else if (safeTier === 3 && slotIndex >= 0 && slotIndex < 15) {
          stage.tier3[slotIndex] = seatUser;
        }
      });

      if (expiredIds.length > 0) {
        void cleanupExpiredSuperstarSeatsInFirestore(expiredIds);
      }

      onStage(stage);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export interface SuperstarBookingResult {
  nextBalance: number;
  demotedUserName?: string;
  demotedToRank?: number;
}

export async function bookSuperstarSeatInFirestore(
  user: UserProfile,
  tier: 1 | 2 | 3,
  slotIndex: number,
  cost: number
): Promise<SuperstarBookingResult> {
  if (!auth.currentUser || auth.currentUser.uid !== user.id) {
    throw new Error('يجب تسجيل الدخول لحسابك لتأكيد الحجز بالنقاط.');
  }

  const targetSeatId = `tier${tier}_${slotIndex}`;
  const targetIndex = SUPERSTAR_SEAT_SLOTS.findIndex((s) => s.seatId === targetSeatId);
  if (targetIndex < 0) {
    throw new Error('المقعد المختار غير صالح.');
  }

  const roundedCost = Math.min(1000000, Math.round(cost));

  const syncServerNowMs = async (): Promise<number> => {
    const userRef = doc(db, 'users', user.id);
    try {
      await updateDoc(userRef, { updatedAt: serverTimestamp() });
      const clockSnap = await getDocFromServer(userRef);
      const serverTs = clockSnap.data()?.updatedAt;
      if (serverTs instanceof Timestamp) {
        return serverTs.toMillis();
      }
    } catch {
      try {
        const clockSnap = await getDocFromServer(userRef);
        const d = clockSnap.data();
        const serverTs = d?.updatedAt ?? d?.lastActive ?? d?.lastSeen;
        if (serverTs instanceof Timestamp) {
          return serverTs.toMillis();
        }
      } catch {
        // fallback to local clock below
      }
    }
    return Date.now();
  };

  let serverNowMs = await syncServerNowMs();

  const executeBookingTx = async (referenceNowMs: number) => {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', user.id);
      const seatRefs = SUPERSTAR_SEAT_SLOTS.map((s) => doc(db, 'superstarSeats', s.seatId));
      const [userSnap, ...seatSnaps] = await Promise.all([
        tx.get(userRef),
        ...seatRefs.map((ref) => tx.get(ref)),
      ]);

      if (!userSnap.exists()) {
        throw new Error('لم يتم العثور على ملف المستخدم في قاعدة البيانات.');
      }

      const userData = userSnap.data() as Record<string, unknown>;
      const serverBalance =
        typeof userData.pointsBalance === 'number' && !isNaN(userData.pointsBalance)
          ? Math.max(0, Math.round(userData.pointsBalance))
          : 0;

      const nowMs = referenceNowMs;

      interface ActiveTxSeat {
        ref: ReturnType<typeof doc>;
        slot: (typeof SUPERSTAR_SEAT_SLOTS)[number];
        userId: string;
        name: string;
        avatar: string;
        countryCode: string;
        countryFlag: string;
        vipTier: VipTierId;
        frame: FrameId;
        cost: number;
        bookedAtTs: Timestamp;
        expiresAtTs: Timestamp | null;
        bookedAtMs: number;
        expiresAtMs: number;
      }

      const activeSeatsById = new Map<string, ActiveTxSeat>();
      const ownExpiredSeatRefs: Array<{ seatId: string; ref: ReturnType<typeof doc> }> = [];

      seatSnaps.forEach((snap, idx) => {
        if (!snap.exists()) return;
        const slot = SUPERSTAR_SEAT_SLOTS[idx];
        const d = snap.data() as Record<string, unknown>;
        const occupantId = typeof d.userId === 'string' ? d.userId : '';
        const bookedAtTs =
          d.bookedAt instanceof Timestamp ? d.bookedAt : Timestamp.fromMillis(nowMs);
        const bookedAtMs = bookedAtTs.toMillis();
        const expiresAtTs = d.expiresAt instanceof Timestamp ? d.expiresAt : null;
        const expiresAtMs = expiresAtTs ? expiresAtTs.toMillis() : bookedAtMs + SUPERSTAR_STAY_MS;

        if (!occupantId || expiresAtMs <= nowMs) {
          if (occupantId === user.id) {
            ownExpiredSeatRefs.push({ seatId: slot.seatId, ref: snap.ref });
          }
          return;
        }

        const seatCost =
          typeof d.cost === 'number' && Number.isFinite(d.cost) && d.cost >= 1 && d.cost <= 1000000
            ? d.cost
            : SUPERSTAR_BASE_COST[slot.tier];
        const rawCC = typeof d.countryCode === 'string' ? d.countryCode.trim() : 'SA';
        const safeCC = rawCC.length >= 2 && rawCC.length <= 4 ? rawCC : 'SA';
        const rawCF = typeof d.countryFlag === 'string' ? d.countryFlag.trim() : '🇸🇦';
        const safeCF = rawCF.length >= 1 && rawCF.length <= 16 ? rawCF : '🇸🇦';

        activeSeatsById.set(slot.seatId, {
          ref: snap.ref,
          slot,
          userId: occupantId,
          name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'عضو',
          avatar: typeof d.avatar === 'string' ? d.avatar : '',
          countryCode: safeCC,
          countryFlag: safeCF,
          vipTier: ALLOWED_VIPS.includes(d.vipTier as VipTierId)
            ? (d.vipTier as VipTierId)
            : 'none',
          frame: ALLOWED_FRAMES.includes(d.frame as FrameId)
            ? (d.frame as FrameId)
            : 'none',
          cost: seatCost,
          bookedAtTs,
          expiresAtTs,
          bookedAtMs,
          expiresAtMs,
        });
      });

      const baseCost = SUPERSTAR_BASE_COST[tier];
      const targetActive = activeSeatsById.get(targetSeatId) || null;
      const isReplacingOther = Boolean(targetActive && targetActive.userId !== user.id);

      const minRequiredCost =
        isReplacingOther && targetActive
          ? Math.max(baseCost, targetActive.cost + SUPERSTAR_OUTBID_STEP)
          : baseCost;

      if (roundedCost < minRequiredCost) {
        throw new Error(
          isReplacingOther && targetActive
            ? `المقعد محجوز حالياً بـ ${targetActive.cost}P. يلزم ${minRequiredCost}P على الأقل للمنافسة.`
            : `الحد الأدنى لهذا المقعد هو ${minRequiredCost}P.`
        );
      }

      if (serverBalance < roundedCost) {
        throw new Error(
          `رصيدك الفعلي (${serverBalance}P) غير كافٍ، المطلوب ${roundedCost}P.`
        );
      }

      // Find any other active seat currently held by the booking user
      let oldUserSeat: ActiveTxSeat | null = null;
      for (const entry of activeSeatsById.values()) {
        if (entry.userId === user.id && entry.slot.seatId !== targetSeatId) {
          oldUserSeat = entry;
          break;
        }
      }

      // If displacing another user, find a lower available seat so they keep their remaining 7-day stay
      let demotedTargetSlot: (typeof SUPERSTAR_SEAT_SLOTS)[number] | null = null;
      if (isReplacingOther && targetActive) {
        const isSlotAvailableForDemotion = (candidateId: string) =>
          candidateId !== targetSeatId &&
          (!activeSeatsById.has(candidateId) ||
            (oldUserSeat !== null && candidateId === oldUserSeat.slot.seatId));

        for (let i = targetIndex + 1; i < SUPERSTAR_SEAT_SLOTS.length; i++) {
          if (isSlotAvailableForDemotion(SUPERSTAR_SEAT_SLOTS[i].seatId)) {
            demotedTargetSlot = SUPERSTAR_SEAT_SLOTS[i];
            break;
          }
        }

        if (!demotedTargetSlot && targetActive.slot.tier === 3) {
          for (let i = 0; i < targetIndex; i++) {
            const candidate = SUPERSTAR_SEAT_SLOTS[i];
            if (candidate.tier === 3 && isSlotAvailableForDemotion(candidate.seatId)) {
              demotedTargetSlot = candidate;
              break;
            }
          }
        }
      }

      // 1. Delete only this user's own expired seats inside the transaction
      ownExpiredSeatRefs.forEach(({ seatId, ref }) => {
        if (seatId !== targetSeatId && seatId !== demotedTargetSlot?.seatId) {
          tx.delete(ref);
        }
      });

      // 2. Vacate booking user's previous seat (unless demoted occupant is moved into it)
      if (oldUserSeat && oldUserSeat.slot.seatId !== demotedTargetSlot?.seatId) {
        tx.delete(oldUserSeat.ref);
      }

      // 3. Deduct points atomically from Firestore user document
      const nextBalance = serverBalance - roundedCost;
      tx.update(userRef, {
        pointsBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      // 4. Write new 7-day reservation for booking user using server-aligned expiration timestamp
      const rawCountryCode = clampString(user.countryCode, 4, 'SA').trim();
      const safeCountryCode = rawCountryCode.length >= 2 ? rawCountryCode : 'SA';
      const safeCountryFlag = clampString(user.countryFlag, 16, '🇸🇦').trim() || '🇸🇦';
      const safeName = clampString(user.name, 60, 'عضو').trim() || 'عضو';
      const newExpiresAt = Timestamp.fromMillis(nowMs + SUPERSTAR_STAY_MS);

      tx.set(doc(db, 'superstarSeats', targetSeatId), {
        seatId: targetSeatId,
        tier,
        slotIndex,
        userId: user.id,
        name: safeName,
        avatar: clampString(user.avatar || '', 500, ''),
        countryCode: safeCountryCode,
        countryFlag: safeCountryFlag,
        vipTier: ALLOWED_VIPS.includes(user.vipTier) ? user.vipTier : 'none',
        frame:
          user.frame === 'vip-wings' || user.frame === 'svip-wings' || user.frame === 'ultimate-wings'
            ? user.frame
            : tier === 1
            ? 'gold-crown'
            : ALLOWED_FRAMES.includes(user.frame)
            ? user.frame
            : 'none',
        cost: roundedCost,
        bookedAt: serverTimestamp(),
        expiresAt: newExpiresAt,
      });

      // 5. Demote displaced occupant preserving their exact remaining duration (bookedAt & expiresAt)
      if (isReplacingOther && targetActive && demotedTargetSlot) {
        tx.set(doc(db, 'superstarSeats', demotedTargetSlot.seatId), {
          seatId: demotedTargetSlot.seatId,
          tier: demotedTargetSlot.tier,
          slotIndex: demotedTargetSlot.slotIndex,
          userId: targetActive.userId,
          name: clampString(targetActive.name, 60, 'عضو').trim() || 'عضو',
          avatar: clampString(targetActive.avatar, 500, ''),
          countryCode: targetActive.countryCode,
          countryFlag: targetActive.countryFlag,
          vipTier: targetActive.vipTier,
          frame: targetActive.frame,
          cost: targetActive.cost,
          bookedAt: targetActive.bookedAtTs,
          expiresAt: targetActive.expiresAtTs ?? Timestamp.fromMillis(targetActive.expiresAtMs),
          movedFromSeatId: targetSeatId,
        });
      }

      return {
        nextBalance,
        demotedUserName: demotedTargetSlot && targetActive ? targetActive.name : undefined,
        demotedToRank: demotedTargetSlot?.rank,
      };
    });
  };

  try {
    return await executeBookingTx(serverNowMs);
  } catch (primaryError) {
    const code =
      typeof primaryError === 'object' && primaryError !== null && 'code' in primaryError
        ? String((primaryError as { code?: string }).code)
        : '';
    const msg = primaryError instanceof Error ? primaryError.message : '';
    const isPermissionErr =
      code === 'permission-denied' || msg.includes('Missing or insufficient permissions');

    if (isPermissionErr) {
      try {
        const userSnap = await getDoc(doc(db, 'users', user.id));
        if (userSnap.exists()) {
          const existingData = userSnap.data() as Record<string, unknown>;
          const mapped = mapFirestoreDocToUserProfile(user.id, existingData, true);
          await updateUserProfileInFirestore(user.id, mapped.user, mapped.pointsBalance);
        }
        serverNowMs = await syncServerNowMs();
        return await executeBookingTx(serverNowMs);
      } catch (retryError) {
        console.error('bookSuperstarSeatInFirestore retry failed:', retryError);
      }
    }

    console.error('bookSuperstarSeatInFirestore failed:', {
      code,
      message: msg,
      serverNowMs,
      clientNowMs: Date.now(),
      targetSeatId,
      roundedCost,
      error: primaryError,
    });

    if (isPermissionErr) {
      throw new Error(
        'تعذر حفظ الحجز بسبب قيود الصلاحيات في قاعدة البيانات، يرجى إعادة تسجيل الدخول والمحاولة مرة أخرى.'
      );
    }
    if (code === 'unavailable' || code === 'deadline-exceeded' || msg.includes('network')) {
      throw new Error('تعذر إتمام الحجز بسبب انقطاع الاتصال بالشبكة، يرجى المحاولة مرة أخرى.');
    }
    if (msg && !msg.startsWith('{')) {
      throw primaryError;
    }
    throw new Error('حدث خطأ في الخادم أثناء تأكيد الحجز، يرجى المحاولة مرة أخرى.');
  }
}

// ---------------- REAL-TIME AUDIO / VIDEO CALL SIGNALING (FIRESTORE) ----------------

function mapDocToCallSession(id: string, data: Record<string, unknown>): CallSession {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  return {
    id,
    callerId: String(data.callerId || ''),
    callerName: String(data.callerName || 'عضو بزنس'),
    callerAvatar: String(data.callerAvatar || ''),
    callerCountryCode: String(data.callerCountryCode || 'SA'),
    callerCountryFlag: String(data.callerCountryFlag || '🇸🇦'),
    receiverId: String(data.receiverId || ''),
    receiverName: String(data.receiverName || 'عضو بزنس'),
    receiverAvatar: String(data.receiverAvatar || ''),
    roomID: String(data.roomID || ''),
    type: data.type === 'video' ? 'video' : 'voice',
    status: (['ringing', 'accepted', 'rejected', 'ended', 'missed'].includes(
      String(data.status)
    )
      ? String(data.status)
      : 'ringing') as CallStatus,
    createdAtMs,
  };
}

export async function createCallInviteInFirestore(
  caller: UserProfile,
  receiver: UserProfile,
  type: 'voice' | 'video'
): Promise<CallSession> {
  const callRef = doc(collection(db, 'calls'));
  const roomID = buildCallRoomId(caller.id, receiver.id);
  const path = `calls/${callRef.id}`;

  const payload = {
    callerId: clampString(caller.id, 128),
    callerName: clampString(caller.name, 60, 'عضو بزنس'),
    callerAvatar: clampString(caller.avatar, 500, ''),
    callerCountryCode: clampString(caller.countryCode, 4, 'SA'),
    callerCountryFlag: clampString(caller.countryFlag, 16, '🇸🇦'),
    receiverId: clampString(receiver.id, 128),
    receiverName: clampString(receiver.name, 60, 'عضو بزنس'),
    receiverAvatar: clampString(receiver.avatar, 500, ''),
    roomID,
    type,
    status: 'ringing' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(callRef, payload);
    return {
      id: callRef.id,
      callerId: payload.callerId,
      callerName: payload.callerName,
      callerAvatar: payload.callerAvatar,
      callerCountryCode: payload.callerCountryCode,
      callerCountryFlag: payload.callerCountryFlag,
      receiverId: payload.receiverId,
      receiverName: payload.receiverName,
      receiverAvatar: payload.receiverAvatar,
      roomID,
      type,
      status: 'ringing',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCallStatusInFirestore(
  callId: string,
  status: CallStatus
): Promise<void> {
  if (!callId) return;
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transition race errors if call already ended/closed
  }
}

export function subscribeToIncomingCalls(
  receiverUid: string,
  onIncomingCall: (call: CallSession | null) => void
): Unsubscribe {
  const path = 'calls';
  const q = query(
    collection(db, 'calls'),
    where('receiverId', '==', receiverUid),
    where('status', '==', 'ringing'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const freshCalls = snap.docs
        .map((d) => mapDocToCallSession(d.id, d.data() as Record<string, unknown>))
        .filter((c) => now - c.createdAtMs < 120000)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onIncomingCall(freshCalls[0] || null);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeToCallDocument(
  callId: string,
  onUpdate: (call: CallSession | null) => void
): Unsubscribe {
  const path = `calls/${callId}`;
  return onSnapshot(
    doc(db, 'calls', callId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapDocToCallSession(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

// ---------------- REAL-TIME VOICE CHAT ROOMS (DISCOVER) ----------------

export function buildDefaultVoiceSeats(host?: UserProfile): ChatRoomSeat[] {
  return Array.from({ length: 10 }, (_, idx) => {
    if (idx === 0 && host) {
      return {
        seatIndex: 0,
        userId: host.id,
        userName: host.name,
        avatar: host.avatar,
        isMuted: false,
        isSpeaking: true,
        isLocked: false,
      };
    }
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
}

function normalizeSeatsList(raw: unknown): ChatRoomSeat[] {
  const base = buildDefaultVoiceSeats();
  if (!Array.isArray(raw)) return base;
  return base.map((fallback, idx) => {
    const item = raw[idx] as Record<string, unknown> | undefined;
    if (!item || typeof item !== 'object') return fallback;
    const isLocked = Boolean(item.isLocked);
    return {
      seatIndex: idx,
      userId: isLocked
        ? null
        : typeof item.userId === 'string' && item.userId
        ? item.userId
        : null,
      userName: isLocked
        ? null
        : typeof item.userName === 'string' && item.userName
        ? item.userName
        : null,
      avatar: isLocked
        ? null
        : typeof item.avatar === 'string' && item.avatar
        ? item.avatar
        : null,
      isMuted: Boolean(item.isMuted),
      isSpeaking: isLocked ? false : Boolean(item.isSpeaking),
      isLocked,
    };
  });
}

function isSeatOccupiedByUser(seat: ChatRoomSeat, user: UserProfile): boolean {
  if (seat.userId && user.id) return seat.userId === user.id;
  return Boolean(seat.userName && seat.userName === user.name);
}

function extractVoiceRoomIdList(raw: unknown, maxItems = 200): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
  ).slice(0, maxItems);
}

function isVoiceSubscriberTier(tier: unknown): boolean {
  return tier === 'vip' || tier === 'svip' || tier === 'ultimate';
}

function computeVoiceRoomActiveCount(seats: ChatRoomSeat[], participantIds: string[]): number {
  const occupiedCount = seats.filter((s) => Boolean(s.userName)).length;
  return Math.min(500, Math.max(occupiedCount, participantIds.length));
}

export const VOICE_ROOMS_PAGE_SIZE = 25;

function mapFirestoreVoiceRoomDoc(id: string, data: Record<string, unknown>): VoiceChatRoom {
  const seats = normalizeSeatsList(data.seats);
  const participantIds = extractVoiceRoomIdList(data.participantIds, 200);
  const kickedUserIds = extractVoiceRoomIdList(data.kickedUserIds, 200);
  return {
    id,
    hostId: typeof data.hostId === 'string' ? data.hostId : undefined,
    name: String(data.name || 'غرفة صوتية'),
    avatar: String(data.avatar || ''),
    hostName: String(data.hostName || 'مضيف'),
    regionTitle: String(data.regionTitle || ''),
    countryCode: String(data.countryCode || 'SA'),
    countryFlag: String(data.countryFlag || '🇸🇦'),
    activeCount:
      typeof data.activeCount === 'number'
        ? Math.max(data.activeCount, computeVoiceRoomActiveCount(seats, participantIds))
        : computeVoiceRoomActiveCount(seats, participantIds),
    topicTag: String(data.topicTag || 'دردشة عامة'),
    isHot: Boolean(data.isHot),
    followerIds: extractVoiceRoomIdList(data.followerIds, 500),
    participantIds,
    kickedUserIds,
    seats,
    initialMessages: [],
  };
}

export function subscribeToVoiceRooms(
  onRooms: (rooms: VoiceChatRoom[]) => void,
  onPageMeta?: (meta: { lastDoc: FirestoreDocCursor; hasMore: boolean }) => void
): Unsubscribe {
  const path = 'voiceRooms';
  const q = query(
    collection(db, 'voiceRooms'),
    where('isPublic', '==', true),
    limit(VOICE_ROOMS_PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rooms: VoiceChatRoom[] = snap.docs.map((d) =>
        mapFirestoreVoiceRoomDoc(d.id, d.data() as Record<string, unknown>)
      );
      onRooms(rooms);
      onPageMeta?.({
        lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
        hasMore: snap.docs.length >= VOICE_ROOMS_PAGE_SIZE,
      });
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function fetchMoreVoiceRoomsPage(
  cursorDoc: FirestoreDocCursor,
  pageSize = VOICE_ROOMS_PAGE_SIZE
): Promise<{
  rooms: VoiceChatRoom[];
  lastDoc: FirestoreDocCursor;
  hasMore: boolean;
}> {
  if (!cursorDoc) {
    return { rooms: [], lastDoc: null, hasMore: false };
  }
  const q = query(
    collection(db, 'voiceRooms'),
    where('isPublic', '==', true),
    startAfter(cursorDoc),
    limit(pageSize)
  );
  const snap = await getDocs(q);
  const rooms: VoiceChatRoom[] = snap.docs.map((d) =>
    mapFirestoreVoiceRoomDoc(d.id, d.data() as Record<string, unknown>)
  );
  return {
    rooms,
    lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : cursorDoc,
    hasMore: snap.docs.length >= pageSize,
  };
}

export async function createVoiceRoomInFirestore(
  host: UserProfile,
  input: { name: string; topicTag: string; regionTitle?: string }
): Promise<VoiceChatRoom> {
  const roomRef = doc(collection(db, 'voiceRooms'));
  const msgRef = doc(collection(db, 'voiceRooms', roomRef.id, 'messages'));
  const seats = buildDefaultVoiceSeats(host);
  const regionTitle =
    clampString(
      input.regionTitle || (host.city ? `${host.city}، ${host.countryNameAr}` : host.countryNameAr),
      100,
      host.countryNameAr
    ) || 'العالم العربي';
  const roomName = clampString(input.name, 80, `غرفة ${host.name}`);
  const topicTag = clampString(input.topicTag, 40, 'دردشة عامة');
  const cleanHostId = clampString(host.id, 128);

  const batch = writeBatch(db);
  batch.set(roomRef, {
    name: roomName,
    avatar: clampString(host.avatar, 500, ''),
    hostId: cleanHostId,
    hostName: clampString(host.name, 60, 'عضو'),
    regionTitle,
    countryCode: clampString(host.countryCode, 4, 'SA'),
    countryFlag: clampString(host.countryFlag, 16, '🇸🇦'),
    topicTag,
    activeCount: 1,
    isHot: true,
    isPublic: true,
    followerIds: [],
    participantIds: [cleanHostId],
    kickedUserIds: [],
    seats,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(msgRef, {
    senderId: cleanHostId,
    sender: clampString(host.name, 60, 'عضو'),
    text: `مرحباً بكم في غرفة "${roomName}" 🎙️`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      id: roomRef.id,
      hostId: host.id,
      name: roomName,
      avatar: host.avatar,
      hostName: host.name,
      regionTitle,
      countryCode: host.countryCode,
      countryFlag: host.countryFlag,
      activeCount: 1,
      topicTag,
      isHot: true,
      followerIds: [],
      participantIds: [cleanHostId],
      kickedUserIds: [],
      seats,
      initialMessages: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `voiceRooms/${roomRef.id}`);
  }
}

export async function joinVoiceRoomPresenceInFirestore(
  roomId: string,
  userId: string
): Promise<{ ok: boolean; kicked?: boolean; reason?: string }> {
  const cleanUid = clampString(userId, 128);
  if (!cleanUid) return { ok: false, reason: 'مستخدم غير صالح' };
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return { ok: false, reason: 'الغرفة غير موجودة' };
      const data = snap.data() as Record<string, unknown>;
      const kickedUserIds = extractVoiceRoomIdList(data.kickedUserIds, 200);
      if (kickedUserIds.includes(cleanUid)) {
        return {
          ok: false,
          kicked: true,
          reason: 'تم طردك من هذه الغرفة ولا يمكنك الدخول إليها',
        };
      }
      const prevParticipants = extractVoiceRoomIdList(data.participantIds, 200);
      const nextParticipants = prevParticipants.includes(cleanUid)
        ? prevParticipants
        : [...prevParticipants, cleanUid].slice(0, 200);
      const seats = normalizeSeatsList(data.seats);
      const nextActiveCount = computeVoiceRoomActiveCount(seats, nextParticipants);

      if (!prevParticipants.includes(cleanUid) || nextActiveCount !== Number(data.activeCount || 0)) {
        tx.update(roomRef, {
          participantIds: nextParticipants,
          activeCount: nextActiveCount,
          updatedAt: serverTimestamp(),
        });
      }
      return { ok: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
    return { ok: false, reason: 'تعذر الانضمام إلى الغرفة الصوتية' };
  }
}

export async function toggleVoiceRoomSeatInFirestore(
  roomId: string,
  seatIndex: number,
  user: UserProfile,
  _options?: { emptyOwnerlessCost?: number }
): Promise<{ ok: boolean; reason?: string; newPointsBalance?: number }> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  const userRef = doc(db, 'users', user.id);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return { ok: false, reason: 'الغرفة غير موجودة' };
      const data = snap.data() as Record<string, unknown>;
      const kickedUserIds = extractVoiceRoomIdList(data.kickedUserIds, 200);
      if (kickedUserIds.includes(user.id)) {
        return { ok: false, reason: 'تم طردك من هذه الغرفة الصوتية' };
      }

      const seats = normalizeSeatsList(data.seats);
      const targetSeat = seats.find((s) => s.seatIndex === seatIndex);
      if (!targetSeat) return { ok: false, reason: 'المقعد غير متاح' };

      if (!targetSeat.userName && targetSeat.isLocked) {
        return { ok: false, reason: 'هذا المقعد مغلق من قِبل صاحب الغرفة 🔒' };
      }

      const prevParticipants = extractVoiceRoomIdList(data.participantIds, 200);
      let nextParticipants = prevParticipants;
      let updatedBalance: number | undefined;
      let nextSeats: ChatRoomSeat[];

      if (!targetSeat.userName) {
        const hostId = String(data.hostId || '');
        const isHost = Boolean(hostId && hostId === user.id);
        const isHostPresent =
          isHost ||
          (Boolean(hostId) &&
            (prevParticipants.includes(hostId) || seats.some((s) => s.userId === hostId)));

        const userSnap = await tx.get(userRef);
        const userData = userSnap.data() as Record<string, unknown> | undefined;
        const authoritativeTier =
          typeof userData?.vipTier === 'string' ? userData.vipTier : user.vipTier;
        const isSubscriber = isVoiceSubscriberTier(authoritativeTier);
        const requiredCost = !isHost && !isHostPresent && !isSubscriber ? 50 : 0;

        if (requiredCost > 0) {
          const currentPts = Number(userData?.pointsBalance ?? user.pointsBalance ?? 0);
          if (currentPts < requiredCost) {
            return {
              ok: false,
              reason: `رصيدك غير كافٍ (تحتاج ${requiredCost} نقطة لأخذ المايك عند غياب صاحب الغرفة)`,
            };
          }
          updatedBalance = currentPts - requiredCost;
          tx.update(userRef, {
            pointsBalance: updatedBalance,
            updatedAt: serverTimestamp(),
          });
        }

        const cleanUid = clampString(user.id, 128);
        if (cleanUid && !nextParticipants.includes(cleanUid)) {
          nextParticipants = [...nextParticipants, cleanUid].slice(0, 200);
        }

        // Sit on target empty seat (and vacate any other seat held by this user)
        nextSeats = seats.map((s) => {
          if (s.seatIndex === seatIndex) {
            return {
              ...s,
              userId: cleanUid,
              userName: clampString(user.name, 60, 'عضو'),
              avatar: clampString(user.avatar, 500, ''),
              isMuted: false,
              isSpeaking: true,
              isLocked: false,
            };
          }
          if (isSeatOccupiedByUser(s, user)) {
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
      } else if (isSeatOccupiedByUser(targetSeat, user)) {
        // Step down from own seat
        nextSeats = seats.map((s) =>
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
      } else {
        return { ok: false, reason: 'هذا المقعد مشغول حالياً' };
      }

      tx.update(roomRef, {
        seats: nextSeats,
        participantIds: nextParticipants,
        activeCount: computeVoiceRoomActiveCount(nextSeats, nextParticipants),
        updatedAt: serverTimestamp(),
      });
      return { ok: true, newPointsBalance: updatedBalance };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
    return { ok: false, reason: 'تعذر تحديث المقعد' };
  }
}

export async function toggleVoiceRoomSeatLockInFirestore(
  roomId: string,
  seatIndex: number,
  hostId: string
): Promise<boolean> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return false;
      const data = snap.data() as Record<string, unknown>;
      if (String(data.hostId || '') !== hostId) return false;
      const seats = normalizeSeatsList(data.seats);
      const participantIds = extractVoiceRoomIdList(data.participantIds, 200);
      const nextSeats = seats.map((s) => {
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
          : {
              ...s,
              isLocked: false,
            };
      });
      tx.update(roomRef, {
        seats: nextSeats,
        activeCount: computeVoiceRoomActiveCount(nextSeats, participantIds),
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
    return false;
  }
}

export async function kickUserFromVoiceRoomInFirestore(
  roomId: string,
  hostId: string,
  targetUserId: string
): Promise<{ ok: boolean; reason?: string }> {
  const cleanTargetId = clampString(targetUserId, 128);
  if (!cleanTargetId || cleanTargetId === hostId) {
    return { ok: false, reason: 'لا يمكن طرد صاحب الغرفة' };
  }
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return { ok: false, reason: 'الغرفة غير موجودة' };
      const data = snap.data() as Record<string, unknown>;
      if (String(data.hostId || '') !== hostId) {
        return { ok: false, reason: 'فقط صاحب الغرفة يمكنه طرد الأعضاء' };
      }

      const seats = normalizeSeatsList(data.seats);
      const nextSeats = seats.map((s) =>
        s.userId === cleanTargetId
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
      const nextParticipants = extractVoiceRoomIdList(data.participantIds, 200).filter(
        (id) => id !== cleanTargetId
      );
      const prevKicked = extractVoiceRoomIdList(data.kickedUserIds, 200);
      const nextKicked = prevKicked.includes(cleanTargetId)
        ? prevKicked
        : [...prevKicked, cleanTargetId].slice(-200);

      tx.update(roomRef, {
        seats: nextSeats,
        participantIds: nextParticipants,
        kickedUserIds: nextKicked,
        activeCount: computeVoiceRoomActiveCount(nextSeats, nextParticipants),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
    return { ok: false, reason: 'تعذر طرد المستخدم من الغرفة' };
  }
}

export async function updateVoiceRoomNameInFirestore(
  roomId: string,
  newName: string
): Promise<void> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  const cleanName = clampString(newName, 80, '');
  if (!cleanName) return;
  try {
    await updateDoc(roomRef, {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
  }
}

export async function toggleVoiceRoomFollowInFirestore(
  roomId: string,
  uid: string
): Promise<boolean> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return false;
      const data = snap.data() as Record<string, unknown>;
      const prevFollowers = Array.isArray(data.followerIds)
        ? data.followerIds.filter((x): x is string => typeof x === 'string')
        : [];
      const wasFollowing = prevFollowers.includes(uid);
      const nextFollowers = wasFollowing
        ? prevFollowers.filter((id) => id !== uid)
        : Array.from(new Set([...prevFollowers, uid])).slice(0, 500);
      tx.update(roomRef, {
        followerIds: nextFollowers,
        updatedAt: serverTimestamp(),
      });
      return !wasFollowing;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
    return false;
  }
}

export async function toggleVoiceRoomSeatMuteInFirestore(
  roomId: string,
  user: UserProfile
): Promise<void> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const seats = normalizeSeatsList(data.seats);
      const participantIds = extractVoiceRoomIdList(data.participantIds, 200);
      let changed = false;
      const nextSeats = seats.map((s) => {
        if (isSeatOccupiedByUser(s, user)) {
          changed = true;
          const nextMuted = !s.isMuted;
          return {
            ...s,
            isMuted: nextMuted,
            isSpeaking: !nextMuted,
          };
        }
        return s;
      });
      if (!changed) return;
      tx.update(roomRef, {
        seats: nextSeats,
        activeCount: computeVoiceRoomActiveCount(nextSeats, participantIds),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voiceRooms/${roomId}`);
  }
}

export async function leaveVoiceRoomSeatsInFirestore(
  roomId: string,
  user: UserProfile
): Promise<void> {
  const roomRef = doc(db, 'voiceRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const kickedUserIds = extractVoiceRoomIdList(data.kickedUserIds, 200);
      if (kickedUserIds.includes(user.id)) return;

      const seats = normalizeSeatsList(data.seats);
      let seatsChanged = false;
      const nextSeats = seats.map((s) => {
        if (isSeatOccupiedByUser(s, user)) {
          seatsChanged = true;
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
      const prevParticipants = extractVoiceRoomIdList(data.participantIds, 200);
      const nextParticipants = prevParticipants.filter((id) => id !== user.id);
      const presenceChanged = nextParticipants.length !== prevParticipants.length;

      if (!seatsChanged && !presenceChanged) return;
      tx.update(roomRef, {
        seats: nextSeats,
        participantIds: nextParticipants,
        activeCount: computeVoiceRoomActiveCount(nextSeats, nextParticipants),
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal on room close
  }
}

const VOICE_REPLY_PREFIX = '\u200B[[R|';
const VOICE_REPLY_SUFFIX = ']]\n';

export function encodeVoiceRoomMessageText(
  text: string,
  replyTo?: { sender: string; text: string }
): string {
  const cleanBody = text.trim();
  if (!replyTo) {
    return clampString(cleanBody, 500, '');
  }
  const safeSender = replyTo.sender.replace(/[|\[\]\n\r]/g, ' ').trim().slice(0, 40) || 'عضو';
  const safeSnippet = replyTo.text.replace(/[|\[\]\n\r]/g, ' ').trim().slice(0, 75);
  const header = `${VOICE_REPLY_PREFIX}${safeSender}|${safeSnippet}${VOICE_REPLY_SUFFIX}`;
  const maxBodyLen = Math.max(1, 500 - header.length);
  return `${header}${cleanBody.slice(0, maxBodyLen)}`;
}

export function decodeVoiceRoomMessageText(
  raw: string
): { text: string; replyTo?: { sender: string; text: string } } {
  if (!raw.startsWith(VOICE_REPLY_PREFIX)) {
    return { text: raw };
  }
  const endIdx = raw.indexOf(VOICE_REPLY_SUFFIX);
  if (endIdx === -1) {
    return { text: raw };
  }
  const meta = raw.slice(VOICE_REPLY_PREFIX.length, endIdx);
  const sepIdx = meta.indexOf('|');
  if (sepIdx === -1) {
    return { text: raw.slice(endIdx + VOICE_REPLY_SUFFIX.length) };
  }
  const sender = meta.slice(0, sepIdx).trim();
  const snippet = meta.slice(sepIdx + 1).trim();
  const body = raw.slice(endIdx + VOICE_REPLY_SUFFIX.length);
  return {
    text: body,
    replyTo: { sender: sender || 'عضو', text: snippet },
  };
}

export function subscribeToVoiceRoomMessages(
  roomId: string,
  onMessages: (messages: VoiceRoomMessage[]) => void
): Unsubscribe {
  const path = `voiceRooms/${roomId}/messages`;
  const q = query(
    collection(db, 'voiceRooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: VoiceRoomMessage[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const decoded = decodeVoiceRoomMessageText(String(data.text || ''));
        const msgType =
          data.type === 'gift' || data.type === 'system' ? data.type : 'text';
        return {
          id: d.id,
          senderId: typeof data.senderId === 'string' ? data.senderId : undefined,
          sender: String(data.sender || 'عضو'),
          text: decoded.text,
          type: msgType,
          giftId: typeof data.giftId === 'string' ? data.giftId : undefined,
          giftName: typeof data.giftName === 'string' ? data.giftName : undefined,
          giftCost: typeof data.giftCost === 'number' ? data.giftCost : undefined,
          recipientId: typeof data.recipientId === 'string' ? data.recipientId : undefined,
          recipientName: typeof data.recipientName === 'string' ? data.recipientName : undefined,
          replyTo: decoded.replyTo,
        };
      });
      onMessages(msgs);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function sendVoiceRoomMessageFirestore(
  roomId: string,
  sender: UserProfile,
  text: string,
  replyTo?: { sender: string; text: string },
  giftMeta?: {
    type: 'gift' | 'system';
    giftId?: string;
    giftName?: string;
    giftCost?: number;
    recipientId?: string;
    recipientName?: string;
  }
): Promise<void> {
  const msgRef = doc(collection(db, 'voiceRooms', roomId, 'messages'));
  const encodedText = encodeVoiceRoomMessageText(text, replyTo);
  const payload: Record<string, unknown> = {
    senderId: clampString(sender.id, 128),
    sender: clampString(sender.name, 60, 'عضو'),
    text: encodedText || ' ',
    createdAt: serverTimestamp(),
  };
  if (giftMeta) {
    payload.type = giftMeta.type;
    if (giftMeta.giftId) payload.giftId = clampString(giftMeta.giftId, 64);
    if (giftMeta.giftName) payload.giftName = clampString(giftMeta.giftName, 100);
    if (typeof giftMeta.giftCost === 'number') {
      payload.giftCost = Math.min(100000, Math.max(0, Math.round(giftMeta.giftCost)));
    }
    if (giftMeta.recipientId) payload.recipientId = clampString(giftMeta.recipientId, 128);
    if (giftMeta.recipientName) payload.recipientName = clampString(giftMeta.recipientName, 60);
  }
  try {
    await withNetworkAutoRetry('إرسال رسالة في الغرفة الصوتية', () => setDoc(msgRef, payload));
    void touchUserActivityInFirestore(sender.id);
  } catch (error) {
    void logSystemError({
      operation: 'إرسال رسالة في الغرفة الصوتية',
      error,
      userId: sender.numericId || sender.id,
      userName: sender.name,
      source: 'firestore',
    });
    handleFirestoreError(error, OperationType.CREATE, `voiceRooms/${roomId}/messages/${msgRef.id}`);
  }
}

export interface ProfileVisitorRecord {
  id: string;
  visitedUserId: string;
  visitorId: string;
  visitorName: string;
  visitorAvatar: string;
  visitorFrame: FrameId;
  visitorGender: Gender;
  visitorAge: number;
  visitorCountryCode: string;
  visitorCountryFlag: string;
  visitorCity: string;
  visitorVipTier: VipTierId;
  visitedAtMs: number;
}

export function formatVisitTimeArabic(visitedAtMs: number): string {
  const diffMs = Math.max(0, Date.now() - visitedAtMs);
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin === 1) return 'منذ دقيقة';
  if (diffMin === 2) return 'منذ دقيقتين';
  if (diffMin <= 10) return `منذ ${diffMin} دقائق`;
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours === 1) return 'منذ ساعة';
  if (diffHours === 2) return 'منذ ساعتين';
  if (diffHours <= 10) return `منذ ${diffHours} ساعات`;
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'منذ يوم';
  if (diffDays === 2) return 'منذ يومين';
  return `منذ ${diffDays} أيام`;
}

export async function recordProfileVisitInFirestore(
  visitor: UserProfile,
  visitedUserId: string
): Promise<void> {
  if (!visitedUserId || !visitor?.id || visitedUserId === visitor.id) return;
  if (!auth.currentUser || auth.currentUser.uid !== visitor.id) return;

  const cleanVisitedId = clampString(visitedUserId, 128);
  const cleanVisitorId = clampString(visitor.id, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanVisitedId) || !/^[a-zA-Z0-9_-]+$/.test(cleanVisitorId)) {
    return;
  }

  const safeAge = Math.min(120, Math.max(18, Math.round(Number(visitor.age) || 18)));
  const safeFrame: FrameId = ALLOWED_FRAMES.includes(visitor.frame) ? visitor.frame : 'none';
  const safeVipTier: VipTierId = ALLOWED_VIPS.includes(visitor.vipTier) ? visitor.vipTier : 'none';
  const safeGender: Gender = visitor.gender === 'female' ? 'female' : 'male';
  const rawCountryCode = clampString(visitor.countryCode, 4, 'SA').trim();
  const safeCountryCode = rawCountryCode.length >= 2 ? rawCountryCode : 'SA';
  const safeCountryFlag = clampString(visitor.countryFlag, 16, '🇸🇦').trim() || '🇸🇦';
  const safeName = clampString(visitor.name, 60, 'عضو بزنس').trim() || 'عضو بزنس';

  const visitRef = doc(db, 'users', cleanVisitedId, 'visitors', cleanVisitorId);
  try {
    await setDoc(visitRef, {
      visitedUserId: cleanVisitedId,
      visitorId: cleanVisitorId,
      visitorName: safeName,
      visitorAvatar: clampString(visitor.avatar, 500, ''),
      visitorFrame: safeFrame,
      visitorGender: safeGender,
      visitorAge: safeAge,
      visitorCountryCode: safeCountryCode,
      visitorCountryFlag: safeCountryFlag,
      visitorCity: clampString(visitor.city, 80, ''),
      visitorVipTier: safeVipTier,
      visitedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('recordProfileVisitInFirestore skipped:', err);
  }
}

export function subscribeToProfileVisitors(
  uid: string,
  onVisitors: (visitors: ProfileVisitorRecord[]) => void
): Unsubscribe {
  if (!uid) {
    onVisitors([]);
    return () => {};
  }
  const path = `users/${uid}/visitors`;
  const q = query(
    collection(db, 'users', uid, 'visitors'),
    where('visitedUserId', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ProfileVisitorRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const visitedAtMs =
            data.visitedAt instanceof Timestamp ? data.visitedAt.toMillis() : Date.now();
          return {
            id: d.id,
            visitedUserId: String(data.visitedUserId || uid),
            visitorId: String(data.visitorId || d.id),
            visitorName: String(data.visitorName || 'عضو بزنس'),
            visitorAvatar: String(data.visitorAvatar || ''),
            visitorFrame: ALLOWED_FRAMES.includes(data.visitorFrame as FrameId)
              ? (data.visitorFrame as FrameId)
              : 'none',
            visitorGender: (data.visitorGender === 'female' ? 'female' : 'male') as Gender,
            visitorAge: typeof data.visitorAge === 'number' ? data.visitorAge : 20,
            visitorCountryCode: String(data.visitorCountryCode || 'SA'),
            visitorCountryFlag: String(data.visitorCountryFlag || '🇸🇦'),
            visitorCity: String(data.visitorCity || ''),
            visitorVipTier: ALLOWED_VIPS.includes(data.visitorVipTier as VipTierId)
              ? (data.visitorVipTier as VipTierId)
              : 'none',
            visitedAtMs,
          };
        })
        .filter((item) => item.visitorId !== uid)
        .sort((a, b) => b.visitedAtMs - a.visitedAtMs);
      onVisitors(list);
    },
    (error) => {
      console.warn('subscribeToProfileVisitors warning:', path, error);
      onVisitors([]);
    }
  );
}

// ============================================================================
// Drift / Wish Bottles & Bottle Chats (100% Real Firestore Integration)
// ============================================================================

export const MAX_BOTTLES_SENT_PER_DAY = 10;
export const MAX_BOTTLES_CAUGHT_PER_DAY = 20;

const ALLOWED_BOTTLE_THEMES: BottleThemeId[] = [
  'ocean-teal',
  'sunset-coral',
  'amber-sand',
  'lavender-twilight',
  'mint-breeze',
];

const ALLOWED_BOTTLE_PREFS: BottleGenderPreference[] = ['any', 'male', 'female'];

export function getTodayBottleDayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatBottleDateTimeArabic(ms: number): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return formatVisitTimeArabic(ms);
  }
}

function sanitizeBottleTheme(theme: unknown): BottleThemeId {
  return ALLOWED_BOTTLE_THEMES.includes(theme as BottleThemeId)
    ? (theme as BottleThemeId)
    : 'ocean-teal';
}

function sanitizeSafeCountryCode(code: unknown): string {
  const clean = clampString(code, 4, 'SA').trim();
  return clean.length >= 2 ? clean : 'SA';
}

function sanitizeSafeCountryFlag(flag: unknown): string {
  return clampString(flag, 16, '🇸🇦').trim() || '🇸🇦';
}

function sanitizeSafeName(name: unknown): string {
  return clampString(name, 60, 'عضو بزنس').trim() || 'عضو بزنس';
}

function mapFirestoreDriftBottle(id: string, data: Record<string, unknown>): DriftBottle {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
  const keptAtMs =
    data.keptAt instanceof Timestamp ? data.keptAt.toMillis() : undefined;
  const status: BottleStatus =
    data.status === 'kept' || data.status === 'lost' ? data.status : 'floating';

  return {
    id,
    authorId: String(data.authorId || ''),
    authorName: sanitizeSafeName(data.authorName),
    authorAvatar: clampString(data.authorAvatar, 500, ''),
    authorFrame: ALLOWED_FRAMES.includes(data.authorFrame as FrameId)
      ? (data.authorFrame as FrameId)
      : 'none',
    authorGender: data.authorGender === 'female' ? 'female' : 'male',
    authorAge:
      typeof data.authorAge === 'number'
        ? Math.min(120, Math.max(18, Math.round(data.authorAge)))
        : 22,
    authorCountryCode: sanitizeSafeCountryCode(data.authorCountryCode),
    authorFlag: sanitizeSafeCountryFlag(data.authorCountryFlag),
    city: clampString(data.authorCity, 80, ''),
    authorVipTier: ALLOWED_VIPS.includes(data.authorVipTier as VipTierId)
      ? (data.authorVipTier as VipTierId)
      : 'none',
    message: clampString(data.message, 500, ''),
    themeColor: sanitizeBottleTheme(data.themeColor),
    status,
    keptById: typeof data.keptById === 'string' ? data.keptById : undefined,
    keptByName: typeof data.keptByName === 'string' ? data.keptByName : undefined,
    keptByAvatar: typeof data.keptByAvatar === 'string' ? data.keptByAvatar : undefined,
    timestamp: formatBottleDateTimeArabic(createdAtMs),
    createdAtMs,
    keptAtMs,
  };
}

export function subscribeToBottleUserState(
  uid: string,
  onState: (state: BottleUserQuotaState) => void
): Unsubscribe {
  const todayKey = getTodayBottleDayKey();
  if (!uid) {
    onState({
      dayKey: todayKey,
      sentCount: 0,
      caughtCount: 0,
      genderPreference: 'any',
      seenBottleIds: [],
    });
    return () => {};
  }

  const ref = doc(db, 'users', uid, 'bottleState', 'daily');
  return onSnapshot(
    ref,
    (snap) => {
      const currentDayKey = getTodayBottleDayKey();
      if (!snap.exists()) {
        onState({
          dayKey: currentDayKey,
          sentCount: 0,
          caughtCount: 0,
          genderPreference: 'any',
          seenBottleIds: [],
        });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const storedDay = typeof data.dayKey === 'string' ? data.dayKey : currentDayKey;
      const isSameDay = storedDay === currentDayKey;
      const pref: BottleGenderPreference = ALLOWED_BOTTLE_PREFS.includes(
        data.genderPreference as BottleGenderPreference
      )
        ? (data.genderPreference as BottleGenderPreference)
        : 'any';
      const seenBottleIds = sanitizeStringArray(data.seenBottleIds, 100);

      onState({
        dayKey: currentDayKey,
        sentCount: isSameDay && typeof data.sentCount === 'number'
          ? Math.min(MAX_BOTTLES_SENT_PER_DAY, Math.max(0, Math.round(data.sentCount)))
          : 0,
        caughtCount: isSameDay && typeof data.caughtCount === 'number'
          ? Math.min(MAX_BOTTLES_CAUGHT_PER_DAY, Math.max(0, Math.round(data.caughtCount)))
          : 0,
        genderPreference: pref,
        seenBottleIds,
      });
    },
    (error) => {
      console.warn('subscribeToBottleUserState warning:', error);
      onState({
        dayKey: getTodayBottleDayKey(),
        sentCount: 0,
        caughtCount: 0,
        genderPreference: 'any',
        seenBottleIds: [],
      });
    }
  );
}

export async function updateBottleGenderPreferenceInFirestore(
  uid: string,
  vipTier: VipTierId,
  genderPreference: BottleGenderPreference
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  const isVip = vipTier === 'vip' || vipTier === 'svip' || vipTier === 'ultimate';
  if (genderPreference !== 'any' && !isVip) {
    throw new Error('تفضيل الجنس متاح لمشتركي VIP و SVIP و ultimate VIP فقط.');
  }

  const ref = doc(db, 'users', uid, 'bottleState', 'daily');
  const todayKey = getTodayBottleDayKey();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          uid,
          dayKey: todayKey,
          sentCount: 0,
          caughtCount: 0,
          genderPreference,
          seenBottleIds: [],
          updatedAt: serverTimestamp(),
        });
        return;
      }
      const existingData = snap.data() as Record<string, unknown>;
      const sameDay = existingData.dayKey === todayKey;
      tx.update(ref, {
        dayKey: todayKey,
        sentCount: sameDay && typeof existingData.sentCount === 'number'
          ? Math.min(MAX_BOTTLES_SENT_PER_DAY, Math.max(0, Math.round(existingData.sentCount)))
          : 0,
        caughtCount: sameDay && typeof existingData.caughtCount === 'number'
          ? Math.min(MAX_BOTTLES_CAUGHT_PER_DAY, Math.max(0, Math.round(existingData.caughtCount)))
          : 0,
        genderPreference,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    const reason = formatFirestoreErrorReason(error);
    console.error('updateBottleGenderPreferenceInFirestore failed:', reason, error);
    throw new Error(reason);
  }
}

export async function recordBottleCatchAttemptInFirestore(
  uid: string,
  vipTier: VipTierId,
  bottleId: string,
  incrementCatchQuota: boolean
): Promise<BottleUserQuotaState> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }

  const ref = doc(db, 'users', uid, 'bottleState', 'daily');
  const todayKey = getTodayBottleDayKey();
  const isVip = vipTier === 'vip' || vipTier === 'svip' || vipTier === 'ultimate';

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      const sameDay = existingData?.dayKey === todayKey;
      const currentSent =
        sameDay && typeof existingData?.sentCount === 'number'
          ? Math.min(MAX_BOTTLES_SENT_PER_DAY, Math.max(0, Math.round(existingData.sentCount)))
          : 0;
      const currentCaught =
        sameDay && typeof existingData?.caughtCount === 'number'
          ? Math.min(MAX_BOTTLES_CAUGHT_PER_DAY, Math.max(0, Math.round(existingData.caughtCount)))
          : 0;

      if (incrementCatchQuota && currentCaught >= MAX_BOTTLES_CAUGHT_PER_DAY) {
        throw new Error('LIMIT_REACHED');
      }

      const rawPref = existingData?.genderPreference;
      const safePref: BottleGenderPreference =
        isVip && (rawPref === 'male' || rawPref === 'female') ? rawPref : 'any';

      const existingSeen = sanitizeStringArray(existingData?.seenBottleIds, 100);
      const cleanId = clampString(bottleId, 128);
      const nextSeen = cleanId
        ? [cleanId, ...existingSeen.filter((id) => id !== cleanId)].slice(0, 100)
        : existingSeen;
      const nextCaught = incrementCatchQuota ? currentCaught + 1 : currentCaught;

      if (!snap.exists()) {
        tx.set(ref, {
          uid,
          dayKey: todayKey,
          sentCount: currentSent,
          caughtCount: nextCaught,
          genderPreference: safePref,
          seenBottleIds: nextSeen,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          dayKey: todayKey,
          sentCount: currentSent,
          caughtCount: nextCaught,
          genderPreference: safePref,
          seenBottleIds: nextSeen,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        dayKey: todayKey,
        sentCount: currentSent,
        caughtCount: nextCaught,
        genderPreference: safePref,
        seenBottleIds: nextSeen,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'LIMIT_REACHED') {
      throw new Error('استهلكت الحد اليومي لالتقاط الزجاجات (20 زجاجة اليوم). عُد غداً!');
    }
    const reason = formatFirestoreErrorReason(error);
    console.error('recordBottleCatchAttemptInFirestore failed:', reason, error);
    throw new Error(reason);
  }
}

export function subscribeToFloatingBottles(
  onBottles: (bottles: DriftBottle[]) => void
): Unsubscribe {
  const path = 'driftBottles';
  const q = query(collection(db, 'driftBottles'), where('status', '==', 'floating'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapFirestoreDriftBottle(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onBottles(list);
    },
    (error) => {
      console.warn('subscribeToFloatingBottles warning:', path, error);
      onBottles([]);
    }
  );
}

export function subscribeToMySentBottles(
  uid: string,
  onBottles: (bottles: DriftBottle[]) => void
): Unsubscribe {
  if (!uid) {
    onBottles([]);
    return () => {};
  }
  const path = 'driftBottles(author)';
  const q = query(collection(db, 'driftBottles'), where('authorId', '==', uid), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapFirestoreDriftBottle(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onBottles(list);
    },
    (error) => {
      console.warn('subscribeToMySentBottles warning:', path, error);
      onBottles([]);
    }
  );
}

export async function throwDriftBottleInFirestore(
  author: UserProfile,
  input: { message: string; themeColor: BottleThemeId }
): Promise<DriftBottle> {
  if (!author?.id || !auth.currentUser || auth.currentUser.uid !== author.id) {
    throw new Error('يرجى تسجيل الدخول أولاً قبل إرسال زجاجة.');
  }

  const cleanMessage = clampString(input.message.trim(), 500, '');
  if (!cleanMessage) {
    throw new Error('يرجى كتابة رسالة أولاً.');
  }

  const stateRef = doc(db, 'users', author.id, 'bottleState', 'daily');
  const bottleRef = doc(collection(db, 'driftBottles'));
  const todayKey = getTodayBottleDayKey();
  const safeTheme = sanitizeBottleTheme(input.themeColor);
  const isVip =
    author.vipTier === 'vip' || author.vipTier === 'svip' || author.vipTier === 'ultimate';
  const safeName = sanitizeSafeName(author.name);
  const safeAvatar = clampString(author.avatar, 500, '');
  const safeFrame: FrameId = ALLOWED_FRAMES.includes(author.frame) ? author.frame : 'none';
  const safeGender: Gender = author.gender === 'female' ? 'female' : 'male';
  const safeAge = Math.min(120, Math.max(18, Math.round(Number(author.age) || 20)));
  const safeCountryCode = sanitizeSafeCountryCode(author.countryCode);
  const safeCountryFlag = sanitizeSafeCountryFlag(author.countryFlag);
  const safeCity = clampString(author.city, 80, '');
  const safeVipTier: VipTierId = ALLOWED_VIPS.includes(author.vipTier) ? author.vipTier : 'none';

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(stateRef);
      const existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      const sameDay = existingData?.dayKey === todayKey;
      const currentSent =
        sameDay && typeof existingData?.sentCount === 'number'
          ? Math.min(MAX_BOTTLES_SENT_PER_DAY, Math.max(0, Math.round(existingData.sentCount)))
          : 0;
      const currentCaught =
        sameDay && typeof existingData?.caughtCount === 'number'
          ? Math.min(MAX_BOTTLES_CAUGHT_PER_DAY, Math.max(0, Math.round(existingData.caughtCount)))
          : 0;

      if (currentSent >= MAX_BOTTLES_SENT_PER_DAY) {
        throw new Error('SEND_LIMIT_REACHED');
      }

      const rawPref = existingData?.genderPreference;
      const safePref: BottleGenderPreference =
        isVip && (rawPref === 'male' || rawPref === 'female') ? rawPref : 'any';
      const existingSeen = sanitizeStringArray(existingData?.seenBottleIds, 100);

      if (!snap.exists()) {
        tx.set(stateRef, {
          uid: author.id,
          dayKey: todayKey,
          sentCount: currentSent + 1,
          caughtCount: currentCaught,
          genderPreference: safePref,
          seenBottleIds: existingSeen,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(stateRef, {
          dayKey: todayKey,
          sentCount: currentSent + 1,
          caughtCount: currentCaught,
          genderPreference: safePref,
          seenBottleIds: existingSeen,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(bottleRef, {
        bottleId: bottleRef.id,
        authorId: author.id,
        authorName: safeName,
        authorAvatar: safeAvatar,
        authorFrame: safeFrame,
        authorGender: safeGender,
        authorAge: safeAge,
        authorCountryCode: safeCountryCode,
        authorCountryFlag: safeCountryFlag,
        authorCity: safeCity,
        authorVipTier: safeVipTier,
        message: cleanMessage,
        themeColor: safeTheme,
        status: 'floating',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const nowMs = Date.now();
    return {
      id: bottleRef.id,
      authorId: author.id,
      authorName: safeName,
      authorAvatar: safeAvatar,
      authorFrame: safeFrame,
      authorGender: safeGender,
      authorAge: safeAge,
      authorCountryCode: safeCountryCode,
      authorFlag: safeCountryFlag,
      city: safeCity,
      authorVipTier: safeVipTier,
      message: cleanMessage,
      themeColor: safeTheme,
      status: 'floating',
      timestamp: formatBottleDateTimeArabic(nowMs),
      createdAtMs: nowMs,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'SEND_LIMIT_REACHED') {
      throw new Error('وصلت للحد الأقصى اليومي (10 زجاجات في اليوم). يمكنك الإرسال مجدداً غداً.');
    }
    const reason = formatFirestoreErrorReason(error);
    console.error('throwDriftBottleInFirestore failed:', reason, error);
    throw new Error(reason);
  }
}

export async function keepBottleAndStartChatInFirestore(
  catcher: UserProfile,
  bottle: DriftBottle
): Promise<BottleChatThread> {
  if (!catcher?.id || !auth.currentUser || auth.currentUser.uid !== catcher.id) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  if (!bottle.id || bottle.authorId === catcher.id) {
    throw new Error('لا يمكنك الاحتفاظ بزجاجتك الخاصة.');
  }

  const bottleRef = doc(db, 'driftBottles', bottle.id);
  const chatRef = doc(db, 'bottleChats', bottle.id);

  const safeCatcherName = sanitizeSafeName(catcher.name);
  const safeCatcherAvatar = clampString(catcher.avatar, 500, '');
  const safeCatcherFrame: FrameId = ALLOWED_FRAMES.includes(catcher.frame) ? catcher.frame : 'none';
  const safeCatcherGender: Gender = catcher.gender === 'female' ? 'female' : 'male';
  const safeCatcherAge = Math.min(120, Math.max(18, Math.round(Number(catcher.age) || 20)));
  const safeCatcherCountryCode = sanitizeSafeCountryCode(catcher.countryCode);
  const safeCatcherCountryFlag = sanitizeSafeCountryFlag(catcher.countryFlag);
  const safeCatcherVip: VipTierId = ALLOWED_VIPS.includes(catcher.vipTier) ? catcher.vipTier : 'none';

  const safeAuthorName = sanitizeSafeName(bottle.authorName);
  const safeAuthorAvatar = clampString(bottle.authorAvatar, 500, '');
  const safeAuthorFrame: FrameId =
    bottle.authorFrame && ALLOWED_FRAMES.includes(bottle.authorFrame) ? bottle.authorFrame : 'none';
  const safeAuthorGender: Gender = bottle.authorGender === 'female' ? 'female' : 'male';
  const safeAuthorAge = Math.min(120, Math.max(18, Math.round(Number(bottle.authorAge) || 22)));
  const safeAuthorCountryCode = sanitizeSafeCountryCode(bottle.authorCountryCode);
  const safeAuthorCountryFlag = sanitizeSafeCountryFlag(bottle.authorFlag);
  const safeAuthorVip: VipTierId =
    bottle.authorVipTier && ALLOWED_VIPS.includes(bottle.authorVipTier)
      ? bottle.authorVipTier
      : 'none';

  const safeTheme = sanitizeBottleTheme(bottle.themeColor);
  const safeBottleMsg = clampString(bottle.message, 500, 'رسالة زجاجة');
  const bottleCreatedMs = bottle.createdAtMs || Date.now();
  const preview = 'تم الاحتفاظ بالزجاجة وبدأت المحادثة';

  const batch = writeBatch(db);
  batch.update(bottleRef, {
    status: 'kept',
    keptById: catcher.id,
    keptByName: safeCatcherName,
    keptByAvatar: safeCatcherAvatar,
    keptAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(chatRef, {
    chatId: bottle.id,
    bottleId: bottle.id,
    bottleMessage: safeBottleMsg,
    bottleThemeColor: safeTheme,
    bottleCreatedAt: Timestamp.fromMillis(bottleCreatedMs),
    authorId: bottle.authorId,
    authorName: safeAuthorName,
    authorAvatar: safeAuthorAvatar,
    authorFrame: safeAuthorFrame,
    authorGender: safeAuthorGender,
    authorAge: safeAuthorAge,
    authorCountryCode: safeAuthorCountryCode,
    authorCountryFlag: safeAuthorCountryFlag,
    authorVipTier: safeAuthorVip,
    catcherId: catcher.id,
    catcherName: safeCatcherName,
    catcherAvatar: safeCatcherAvatar,
    catcherFrame: safeCatcherFrame,
    catcherGender: safeCatcherGender,
    catcherAge: safeCatcherAge,
    catcherCountryCode: safeCatcherCountryCode,
    catcherCountryFlag: safeCatcherCountryFlag,
    catcherVipTier: safeCatcherVip,
    participantIds: [bottle.authorId, catcher.id],
    lastMessagePreview: preview,
    lastSenderId: catcher.id,
    isRead: false,
    readByIds: [catcher.id],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (code === 'permission-denied' || code === 'not-found' || code === 'failed-precondition') {
      throw new Error('تم التقاط هذه الزجاجة من عضو آخر للتو! التقط زجاجة أخرى من البحر.');
    }
    const reason = formatFirestoreErrorReason(error);
    console.error('keepBottleAndStartChatInFirestore failed:', reason, error);
    throw new Error(reason);
  }

  const nowMs = Date.now();
  return {
    id: bottle.id,
    bottleId: bottle.id,
    bottleMessage: safeBottleMsg,
    bottleThemeColor: safeTheme,
    bottleTimestamp: formatBottleDateTimeArabic(bottleCreatedMs),
    bottleCreatedAtMs: bottleCreatedMs,
    authorId: bottle.authorId,
    catcherId: catcher.id,
    partner: {
      id: bottle.authorId,
      numericId: '100000',
      name: safeAuthorName,
      avatar: safeAuthorAvatar,
      frame: safeAuthorFrame,
      gender: safeAuthorGender,
      age: safeAuthorAge,
      countryCode: safeAuthorCountryCode,
      countryFlag: safeAuthorCountryFlag,
      countryNameAr: '',
      city: bottle.city || '',
      distanceKm: 5,
      distanceLabel: '5km',
      online: true,
      lastActiveMinutes: 0,
      lastActiveLabel: 'متصل',
      bio: '',
      vipTier: safeAuthorVip,
      photoVerified: false,
      socialLinks: [],
      zodiac: 'الميزان',
      heightCm: 0,
      relationship: '',
      interests: [],
    },
    lastMessagePreview: preview,
    lastSenderId: catcher.id,
    lastTimestamp: 'الآن',
    updatedAtMs: nowMs,
    isRead: true,
    readByIds: [catcher.id],
  };
}

export async function deleteSentBottleInFirestore(bottleId: string): Promise<void> {
  if (!bottleId) return;
  try {
    await deleteDoc(doc(db, 'driftBottles', bottleId));
  } catch (error) {
    const reason = formatFirestoreErrorReason(error);
    console.error('deleteSentBottleInFirestore failed:', reason, error);
    throw new Error(reason);
  }
}

export function subscribeToBottleChats(
  uid: string,
  onChats: (chats: BottleChatThread[]) => void
): Unsubscribe {
  if (!uid) {
    onChats([]);
    return () => {};
  }
  const path = 'bottleChats';
  const q = query(
    collection(db, 'bottleChats'),
    where('participantIds', 'array-contains', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: BottleChatThread[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const authorId = String(data.authorId || '');
          const catcherId = String(data.catcherId || '');
          const isMeAuthor = authorId === uid;

          const partnerId = isMeAuthor ? catcherId : authorId;
          const partnerName = sanitizeSafeName(isMeAuthor ? data.catcherName : data.authorName);
          const partnerAvatar = clampString(
            isMeAuthor ? data.catcherAvatar : data.authorAvatar,
            500,
            ''
          );
          const rawFrame = isMeAuthor ? data.catcherFrame : data.authorFrame;
          const partnerFrame: FrameId = ALLOWED_FRAMES.includes(rawFrame as FrameId)
            ? (rawFrame as FrameId)
            : 'none';
          const partnerGender: Gender =
            (isMeAuthor ? data.catcherGender : data.authorGender) === 'female' ? 'female' : 'male';
          const rawAge = isMeAuthor ? data.catcherAge : data.authorAge;
          const partnerAge =
            typeof rawAge === 'number' ? Math.min(120, Math.max(18, Math.round(rawAge))) : 22;
          const partnerCountryCode = sanitizeSafeCountryCode(
            isMeAuthor ? data.catcherCountryCode : data.authorCountryCode
          );
          const partnerCountryFlag = sanitizeSafeCountryFlag(
            isMeAuthor ? data.catcherCountryFlag : data.authorCountryFlag
          );
          const rawVip = isMeAuthor ? data.catcherVipTier : data.authorVipTier;
          const partnerVip: VipTierId = ALLOWED_VIPS.includes(rawVip as VipTierId)
            ? (rawVip as VipTierId)
            : 'none';

          const bottleCreatedAtMs =
            data.bottleCreatedAt instanceof Timestamp
              ? data.bottleCreatedAt.toMillis()
              : Date.now();
          const updatedAtMs =
            data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();

          const lastSenderId = String(data.lastSenderId || '');
          const readByIds = Array.isArray(data.readByIds)
            ? data.readByIds.filter((id): id is string => typeof id === 'string')
            : [];
          const isRead =
            lastSenderId === uid ||
            readByIds.includes(uid) ||
            (data.isRead === true && readByIds.length === 0);

          return {
            id: d.id,
            bottleId: String(data.bottleId || d.id),
            bottleMessage: clampString(data.bottleMessage, 500, ''),
            bottleThemeColor: sanitizeBottleTheme(data.bottleThemeColor),
            bottleTimestamp: formatBottleDateTimeArabic(bottleCreatedAtMs),
            bottleCreatedAtMs,
            authorId,
            catcherId,
            partner: {
              id: partnerId,
              numericId: '100000',
              name: partnerName,
              avatar: partnerAvatar,
              frame: partnerFrame,
              gender: partnerGender,
              age: partnerAge,
              countryCode: partnerCountryCode,
              countryFlag: partnerCountryFlag,
              countryNameAr: '',
              city: '',
              distanceKm: 5,
              distanceLabel: '5km',
              online: true,
              lastActiveMinutes: 0,
              lastActiveLabel: 'متصل',
              bio: '',
              vipTier: partnerVip,
              photoVerified: false,
              socialLinks: [],
              zodiac: 'الميزان',
              heightCm: 0,
              relationship: '',
              interests: [],
            },
            lastMessagePreview: clampString(data.lastMessagePreview, 300, ''),
            lastSenderId,
            lastTimestamp: formatVisitTimeArabic(updatedAtMs),
            updatedAtMs,
            isRead,
            readByIds,
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChats(threads);
    },
    (error) => {
      console.warn('subscribeToBottleChats warning:', path, error);
      onChats([]);
    }
  );
}

export function subscribeToBottleChatMessages(
  chatId: string,
  onMessages: (messages: BottleChatMessage[]) => void
): Unsubscribe {
  if (!chatId) {
    onMessages([]);
    return () => {};
  }
  const path = `bottleChats/${chatId}/messages`;
  const q = query(
    collection(db, 'bottleChats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limitToLast(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: BottleChatMessage[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const createdAtMs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          senderName: sanitizeSafeName(data.senderName),
          text: clampString(data.text, 1000, ''),
          timestamp: formatVisitTimeArabic(createdAtMs),
          createdAtMs,
        };
      });
      onMessages(msgs);
    },
    (error) => {
      console.warn('subscribeToBottleChatMessages warning:', path, error);
      onMessages([]);
    }
  );
}

export async function sendBottleChatMessageInFirestore(
  chatId: string,
  sender: UserProfile,
  text: string
): Promise<void> {
  if (!chatId || !sender?.id || !auth.currentUser || auth.currentUser.uid !== sender.id) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  const cleanText = clampString(text.trim(), 1000, '');
  if (!cleanText) return;

  const chatRef = doc(db, 'bottleChats', chatId);
  const msgRef = doc(collection(db, 'bottleChats', chatId, 'messages'));
  const safeSenderName = sanitizeSafeName(sender.name);
  const preview = clampString(cleanText, 300, '');

  const batch = writeBatch(db);
  batch.set(msgRef, {
    senderId: sender.id,
    senderName: safeSenderName,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
  batch.update(chatRef, {
    lastMessagePreview: preview,
    lastSenderId: sender.id,
    isRead: false,
    readByIds: [sender.id],
    updatedAt: serverTimestamp(),
  });

  try {
    await withNetworkAutoRetry('إرسال رسالة زجاجة الأمنيات', () => batch.commit());
    void touchUserActivityInFirestore(sender.id);
  } catch (error) {
    void logSystemError({
      operation: 'إرسال رسالة زجاجة الأمنيات',
      error,
      userId: sender.numericId || sender.id,
      userName: sender.name,
      source: 'firestore',
    });
    const reason = formatFirestoreErrorReason(error);
    console.error('sendBottleChatMessageInFirestore failed:', reason, error);
    throw new Error(reason);
  }
}

export async function markBottleChatsReadInFirestore(
  uid: string,
  chatIds: string[]
): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const uniqueIds = Array.from(new Set(chatIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return;

  try {
    const batch = writeBatch(db);
    uniqueIds.forEach((chatId) => {
      batch.update(doc(db, 'bottleChats', chatId), {
        isRead: true,
        readByIds: arrayUnion(uid),
      });
    });
    await batch.commit();
  } catch (error) {
    console.warn('markBottleChatsReadInFirestore warning:', error);
  }
}

export async function removeBottleChatInFirestore(
  chatId: string,
  bottleId: string
): Promise<void> {
  if (!chatId) return;
  try {
    await deleteDoc(doc(db, 'bottleChats', chatId));
  } catch (error) {
    const reason = formatFirestoreErrorReason(error);
    console.error('removeBottleChatInFirestore failed:', reason, error);
    throw new Error(reason);
  }

  if (bottleId) {
    try {
      await updateDoc(doc(db, 'driftBottles', bottleId), {
        status: 'lost',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if bottle was already marked lost or deleted by author
    }
  }
}
