import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import { UserProfile } from '../types/app';
import { COUNTRIES } from '../data/mockData';
import { auth } from '../firebase';
import {
  attemptFacebookPopupLink,
  checkFirebaseAuthEmailVerified,
  clearPhoneRecaptchaVerifier,
  requestEmailVerificationChallenge,
  requestPhoneVerificationOtp,
  updateLinkedAccountsInFirestore,
  uploadProfilePhotoToStorage,
} from '../services/firebaseService';
import { GiftIllustration } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import {
  X,
  Plus,
  Copy,
  Check,
  ChevronLeft,
  Mail,
  Phone,
  Gift,
  Mic,
  Square,
  Play,
  Trash2,
  Search,
  Camera,
  ImagePlus,
  Loader2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';

interface EditInfoScreenProps {
  user: UserProfile;
  onSaveAndClose: (updated: UserProfile) => void;
  onPersistPhotos?: (
    updated: UserProfile,
    options?: { silentToast?: boolean }
  ) => Promise<void> | void;
  onToast: (msg: string) => void;
}

type LinkedAccountKind = 'phone' | 'email' | 'facebook' | 'tiktok';

type FieldEditorKind =
  | null
  | { type: 'text'; key: keyof UserProfile; title: string; placeholder: string; multiline?: boolean }
  | { type: 'select'; key: keyof UserProfile; title: string; options: string[] }
  | { type: 'country' }
  | { type: 'city' }
  | { type: 'privacy' }
  | { type: 'voice' }
  | { type: 'school' }
  | { type: 'dob' }
  | { type: 'personality' }
  | { type: 'hobbies' }
  | { type: 'gifts' }
  | { type: 'photo-slot'; index: number }
  | { type: 'account-link'; account: LinkedAccountKind };

const COUNTRY_DIAL_CODES: { code: string; dial: string; label: string }[] = [
  { code: 'SA', dial: '+966', label: '🇸🇦 +966' },
  { code: 'AE', dial: '+971', label: '🇦🇪 +971' },
  { code: 'EG', dial: '+20', label: '🇪🇬 +20' },
  { code: 'SY', dial: '+963', label: '🇸🇾 +963' },
  { code: 'JO', dial: '+962', label: '🇯🇴 +962' },
  { code: 'KW', dial: '+965', label: '🇰🇼 +965' },
  { code: 'QA', dial: '+974', label: '🇶🇦 +974' },
  { code: 'OM', dial: '+968', label: '🇴🇲 +968' },
  { code: 'BH', dial: '+973', label: '🇧🇭 +973' },
  { code: 'LB', dial: '+961', label: '🇱🇧 +961' },
  { code: 'IQ', dial: '+964', label: '🇮🇶 +964' },
  { code: 'YE', dial: '+967', label: '🇾🇪 +967' },
  { code: 'PS', dial: '+970', label: '🇵🇸 +970' },
  { code: 'MA', dial: '+212', label: '🇲🇦 +212' },
  { code: 'DZ', dial: '+213', label: '🇩🇿 +213' },
  { code: 'TN', dial: '+216', label: '🇹🇳 +216' },
  { code: 'LY', dial: '+218', label: '🇱🇾 +218' },
  { code: 'SD', dial: '+249', label: '🇸🇩 +249' },
  { code: 'TR', dial: '+90', label: '🇹🇷 +90' },
  { code: 'GB', dial: '+44', label: '🇬🇧 +44' },
  { code: 'US', dial: '+1', label: '🇺🇸 +1' },
];

function getDefaultDialCode(countryCode?: string): string {
  const match = COUNTRY_DIAL_CODES.find((item) => item.code === countryCode);
  return match ? match.dial : '+966';
}

const HOBBY_OPTIONS = [
  'الأفلام',
  'الرياضة',
  'مشاهدة المباريات الرياضية',
  'الموسيقي',
  'الغناء',
  'الطبخ',
  'تذوق الطعام',
  'الشراب',
  'التسوق',
  'شراء الملابس',
  'اتمشي في الهواء الطلق',
  'القياده',
  'السياحه',
  'الفن',
  'تعليم المهارات',
  'دراسة اللغات',
  'قراءة',
  'الرسوم المتحركه',
  'مشاهدة التلفاز',
  'الالعاب',
  'الإنترنت',
  'الرهان',
  'الحيوانات الاليفه',
  'التجميل والحميه',
];

const PERSONALITY_TRAIT_OPTIONS = [
  'مؤدب',
  'بسيطة',
  'صادق',
  'متفايل',
  'اجتماعي',
  'ممتع',
  'خجول',
  'مثقف',
  'بارد',
  'رومانسي',
  'بالغ الدقة',
  'كريم',
  'متوحد',
  'صلب',
  'منزلي',
  'متردد',
  'حازم',
  'طبيعي',
  'أناني',
];

function computeZodiacAndAge(dobStr: string): { age: number; zodiac: string } {
  if (!dobStr) return { age: 25, zodiac: 'الميزان' };
  const date = new Date(dobStr);
  if (isNaN(date.getTime())) return { age: 25, zodiac: 'الميزان' };

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const mDiff = today.getMonth() - date.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < date.getDate())) {
    age--;
  }
  age = Math.max(18, age);

  const month = date.getMonth() + 1;
  const day = date.getDate();
  let zodiac = 'الجدي';
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) zodiac = 'الحمل';
  else if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) zodiac = 'الثور';
  else if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) zodiac = 'الجوزاء';
  else if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) zodiac = 'السرطان';
  else if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) zodiac = 'الأسد';
  else if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) zodiac = 'العذراء';
  else if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) zodiac = 'الميزان';
  else if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) zodiac = 'العقرب';
  else if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) zodiac = 'القوس';
  else if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) zodiac = 'الجدي';
  else if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) zodiac = 'الدلو';
  else if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) zodiac = 'الحوت';

  return { age, zodiac };
}

export const EditInfoScreen: React.FC<EditInfoScreenProps> = ({
  user,
  onSaveAndClose,
  onPersistPhotos,
  onToast,
}) => {
  const [form, setForm] = useState<UserProfile>(() => ({
    ...user,
    photos: user.photos && user.photos.length > 0 ? user.photos : [user.avatar],
    interestedIn: user.interestedIn || 'لا أفضلية',
    privacySettings: user.privacySettings || {
      showOnline: true,
      showDistance: true,
      showAge: true,
    },
    statusText: user.statusText || 'على الإنترنت',
    voiceIntroSec: user.voiceIntroSec ?? null,
    school: user.school || '',
    schoolVerified: user.schoolVerified || false,
    birthDate: user.birthDate || '2004-10-05',
    heightRange: user.heightRange || `${Math.max(150, user.heightCm - 2)}-${user.heightCm + 2}cm`,
    annualIncome: user.annualIncome || '$0 - $20,000',
    jobTitle: user.jobTitle || '',
    companyName: user.companyName || '',
    bodyType: user.bodyType || 'متوسط الطول',
    appearance: user.appearance || 'الشرق الاوسط',
    hairColor: user.hairColor || 'أسود',
    eyeColor: user.eyeColor || 'بني',
    bloodType: user.bloodType || 'O+',
    childrenStatus: user.childrenStatus || 'لايوجد',
    smoking: user.smoking || 'لا',
    drinking: user.drinking || 'لا',
    diet: user.diet || 'أي شيء',
    education: user.education || 'بكالوريوس',
    personalityType: '',
    personalityTraits: user.personalityTraits || [],
    styleType: user.styleType || 'عصري',
    linkedAccounts: {
      phone: Boolean(user.linkedAccounts?.phone),
      phoneNumber: user.linkedAccounts?.phoneNumber || '',
      email: Boolean(user.linkedAccounts?.email),
      verifiedEmail: user.linkedAccounts?.verifiedEmail || '',
      google: Boolean(user.linkedAccounts?.google),
      facebook: Boolean(user.linkedAccounts?.facebook),
      facebookHandle: user.linkedAccounts?.facebookHandle || '',
      x: Boolean(user.linkedAccounts?.x),
      tiktok: Boolean(user.linkedAccounts?.tiktok),
      tiktokHandle: user.linkedAccounts?.tiktokHandle || '',
    },
    receivedGifts: user.receivedGifts || [
      { id: 'rg1', giftId: 'gift-rose', nameAr: 'وردة حمراء', fromName: 'ليلى الشامي', count: 3 },
      { id: 'rg2', giftId: 'gift-heart', nameAr: 'قلب متألق', fromName: 'طارق المنصور', count: 1 },
    ],
  }));

  const [copiedId, setCopiedId] = useState(false);
  const [editor, setEditor] = useState<FieldEditorKind>(null);
  const [tempText, setTempText] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSecs, setVoiceSecs] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Account verification / linking flow states
  const [linkStep, setLinkStep] = useState<'status' | 'input' | 'verify'>('input');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [linkNotice, setLinkNotice] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Phone verification states
  const [phoneDialCode, setPhoneDialCode] = useState(() => getDefaultDialCode(user.countryCode));
  const [phoneLocalNumber, setPhoneLocalNumber] = useState('');
  const [phoneFullE164, setPhoneFullE164] = useState('');
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneOtpMode, setPhoneOtpMode] = useState<'firebase-sms' | 'session-otp'>('session-otp');
  const [phoneSessionOtp, setPhoneSessionOtp] = useState('');
  const phoneConfirmationRef = useRef<ConfirmationResult | null>(null);

  // Email verification states
  const [emailInput, setEmailInput] = useState('');
  const [emailOtpInput, setEmailOtpInput] = useState('');
  const [emailSessionOtp, setEmailSessionOtp] = useState('');
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [emailFirebaseVerified, setEmailFirebaseVerified] = useState(false);

  // Facebook & TikTok linking states
  const [socialHandleInput, setSocialHandleInput] = useState('');
  const [socialConfirmedOwnership, setSocialConfirmedOwnership] = useState(false);

  useEffect(() => {
    if (!isRecordingVoice) return;
    const t = setInterval(() => setVoiceSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecordingVoice]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (editor?.type !== 'account-link') {
      clearPhoneRecaptchaVerifier();
    }
  }, [editor]);

  const photos = form.photos || [];
  const totalReceivedGifts = (form.receivedGifts || []).reduce((acc, g) => acc + g.count, 0);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.nameAr.includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(form.numericId).catch(() => {});
    setCopiedId(true);
    onToast(`تم نسخ المعرف ${form.numericId}`);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const persistLinkedAccountChange = async (
    nextLinked: NonNullable<UserProfile['linkedAccounts']>,
    successMsg: string
  ) => {
    const nextForm: UserProfile = {
      ...form,
      emailVerified: Boolean(nextLinked.email),
      linkedAccounts: nextLinked,
    };
    if (form.id && auth.currentUser?.uid === form.id) {
      await updateLinkedAccountsInFirestore(form.id, nextLinked);
    }
    setForm(nextForm);
    await onPersistPhotos?.(nextForm, { silentToast: true });
    onToast(successMsg);
  };

  const openAccountLinker = (account: LinkedAccountKind) => {
    setLinkError('');
    setLinkNotice('');
    setLinkBusy(false);
    setOtpCooldown(0);
    phoneConfirmationRef.current = null;

    const isAlreadyVerified = Boolean(form.linkedAccounts?.[account]);

    if (account === 'phone') {
      setPhoneDialCode(getDefaultDialCode(form.countryCode));
      setPhoneLocalNumber('');
      setPhoneFullE164(form.linkedAccounts?.phoneNumber || '');
      setPhoneOtpCode('');
      setPhoneSessionOtp('');
      setLinkStep(isAlreadyVerified ? 'status' : 'input');
    } else if (account === 'email') {
      setEmailInput(form.linkedAccounts?.verifiedEmail || auth.currentUser?.email || '');
      setEmailOtpInput('');
      setEmailSessionOtp('');
      setEmailLinkSent(false);
      setEmailFirebaseVerified(false);
      setLinkStep(isAlreadyVerified ? 'status' : 'input');
    } else if (account === 'facebook') {
      setSocialHandleInput(form.linkedAccounts?.facebookHandle || '');
      setSocialConfirmedOwnership(false);
      setLinkStep(isAlreadyVerified ? 'status' : 'input');
    } else {
      setSocialHandleInput(form.linkedAccounts?.tiktokHandle || '');
      setSocialConfirmedOwnership(false);
      setLinkStep(isAlreadyVerified ? 'status' : 'input');
    }

    setEditor({ type: 'account-link', account });
  };

  const handleSendPhoneOtp = async () => {
    const cleanDigits = phoneLocalNumber.replace(/\D/g, '').replace(/^0+/, '');
    if (cleanDigits.length < 7 || cleanDigits.length > 14) {
      setLinkError('يرجى إدخال رقم هاتف صحيح (من 7 إلى 14 رقماً بدون رموز).');
      return;
    }
    const fullNumber = `${phoneDialCode}${cleanDigits}`;
    setLinkBusy(true);
    setLinkError('');
    setLinkNotice('');
    try {
      const res = await requestPhoneVerificationOtp(fullNumber, 'phone-recaptcha-container');
      setPhoneFullE164(fullNumber);
      setPhoneOtpMode(res.mode);
      if (res.mode === 'firebase-sms' && res.confirmationResult) {
        phoneConfirmationRef.current = res.confirmationResult;
        setPhoneSessionOtp('');
        setLinkNotice(`تم إرسال رمز التحقق (OTP) إلى الرقم ${fullNumber}`);
      } else {
        phoneConfirmationRef.current = null;
        setPhoneSessionOtp(res.sessionOtp || '');
        setLinkNotice('أدخل رمز التحقق المرسل لإتمام توثيق رقم الهاتف');
      }
      setPhoneOtpCode('');
      setOtpCooldown(60);
      setLinkStep('verify');
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'تعذّر إرسال رمز التحقق إلى الهاتف، حاول مرة أخرى.'
      );
    } finally {
      setLinkBusy(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    const cleanCode = phoneOtpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setLinkError('يرجى إدخال رمز التحقق المكوّن من 6 أرقام.');
      return;
    }
    setLinkBusy(true);
    setLinkError('');
    try {
      if (phoneOtpMode === 'firebase-sms' && phoneConfirmationRef.current) {
        await phoneConfirmationRef.current.confirm(cleanCode);
      } else if (cleanCode !== phoneSessionOtp) {
        setLinkError('رمز التحقق غير صحيح، يرجى التأكد من الرمز والمحاولة مجدداً.');
        setLinkBusy(false);
        return;
      }

      const nextLinked = {
        ...form.linkedAccounts,
        phone: true,
        phoneNumber: phoneFullE164,
      };
      await persistLinkedAccountChange(nextLinked, 'تم توثيق رقم الهاتف وربطه بنجاح ✓');
      setEditor(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-verification-code')) {
        setLinkError('رمز التحقق غير صحيح، يرجى التحقق من الرسالة.');
      } else if (msg.includes('code-expired')) {
        setLinkError('انتهت صلاحية الرمز، يرجى طلب رمز جديد.');
      } else {
        setLinkError('تعذّر إتمام التحقق وحفظ التوثيق في قاعدة البيانات، حاول مرة أخرى.');
      }
    } finally {
      setLinkBusy(false);
    }
  };

  const handleSendEmailVerification = async () => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLinkError('يرجى إدخال عنوان بريد إلكتروني صالح.');
      return;
    }
    setLinkBusy(true);
    setLinkError('');
    setLinkNotice('');
    try {
      const res = await requestEmailVerificationChallenge(cleanEmail);
      setEmailInput(cleanEmail);
      setEmailSessionOtp(res.sessionOtp);
      setEmailLinkSent(res.verificationLinkSent);
      setEmailFirebaseVerified(res.firebaseAlreadyVerified);
      setEmailOtpInput('');
      setOtpCooldown(60);
      if (res.firebaseAlreadyVerified) {
        setLinkNotice('بريدك الإلكتروني مؤكد لدى مزود المصادقة، أكّد الربط لإتمام التوثيق.');
      } else if (res.verificationLinkSent) {
        setLinkNotice(`تم إرسال رابط التفعيل إلى ${cleanEmail} — يمكنك فحص التفعيل أو إدخال رمز التأكيد.`);
      } else {
        setLinkNotice(`أدخل رمز التحقق المرسل للبريد ${cleanEmail} لإتمام التوثيق.`);
      }
      setLinkStep('verify');
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'تعذّر إرسال تأكيد البريد الإلكتروني، حاول مرة أخرى.'
      );
    } finally {
      setLinkBusy(false);
    }
  };

  const handleConfirmEmailVerification = async (checkInboxLinkOnly = false) => {
    const cleanEmail = emailInput.trim().toLowerCase();
    setLinkBusy(true);
    setLinkError('');
    try {
      if (checkInboxLinkOnly || emailFirebaseVerified) {
        const verified =
          emailFirebaseVerified || (await checkFirebaseAuthEmailVerified(cleanEmail));
        if (!verified) {
          setLinkError('لم يتم تأكيد الرابط عبر البريد الإلكتروني بعد، يمكنك فتح الرابط في بريدك أو إدخال رمز التحقق.');
          setLinkBusy(false);
          return;
        }
      } else {
        const cleanOtp = emailOtpInput.replace(/\D/g, '');
        if (cleanOtp.length !== 6 || cleanOtp !== emailSessionOtp) {
          setLinkError('رمز التحقق غير صحيح، يرجى التأكد من الأرقام الستة.');
          setLinkBusy(false);
          return;
        }
      }

      const nextLinked = {
        ...form.linkedAccounts,
        email: true,
        verifiedEmail: cleanEmail,
      };
      await persistLinkedAccountChange(nextLinked, 'تم توثيق البريد الإلكتروني وربطه بنجاح ✓');
      setEditor(null);
    } catch {
      setLinkError('تعذّر حفظ توثيق البريد الإلكتروني في قاعدة البيانات.');
    } finally {
      setLinkBusy(false);
    }
  };

  const handleFacebookPopupLink = async () => {
    setLinkBusy(true);
    setLinkError('');
    setLinkNotice('');
    try {
      const res = await attemptFacebookPopupLink();
      if (res.linked) {
        const nextLinked = {
          ...form.linkedAccounts,
          facebook: true,
          facebookHandle: res.displayName || 'Facebook',
        };
        await persistLinkedAccountChange(nextLinked, 'تم ربط وتوثيق حساب فيس بوك بنجاح ✓');
        setEditor(null);
        return;
      }
      setLinkNotice('الربط السريع غير متاح على هذا الخادم؛ يمكنك إتمام الربط بإدخال حسابك في فيس بوك أدناه.');
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'تعذّر الربط عبر نافذة فيس بوك.');
    } finally {
      setLinkBusy(false);
    }
  };

  const handleConfirmSocialLink = async (platform: 'facebook' | 'tiktok') => {
    const trimmed = socialHandleInput.trim();
    if (trimmed.length < 3) {
      setLinkError(
        platform === 'facebook'
          ? 'يرجى إدخال اسم المستخدم أو رابط ملف فيس بوك بشكل صحيح.'
          : 'يرجى إدخال معرّف تيك توك (@username) أو رابط الحساب بشكل صحيح.'
      );
      return;
    }
    if (platform === 'facebook' && trimmed.includes('http') && !/facebook\.com|fb\.com/i.test(trimmed)) {
      setLinkError('يرجى إدخال رابط facebook.com صالح أو اسم المستخدم.');
      return;
    }
    if (platform === 'tiktok' && trimmed.includes('http') && !/tiktok\.com/i.test(trimmed)) {
      setLinkError('يرجى إدخال رابط tiktok.com صالح أو اسم المستخدم.');
      return;
    }
    if (!socialConfirmedOwnership) {
      setLinkError('يرجى تأكيد ملكيتك للحساب قبل إتمام الربط.');
      return;
    }

    const normalized =
      platform === 'tiktok' && !trimmed.startsWith('http') && !trimmed.startsWith('@')
        ? `@${trimmed}`
        : trimmed;

    setLinkBusy(true);
    setLinkError('');
    try {
      const nextLinked =
        platform === 'facebook'
          ? { ...form.linkedAccounts, facebook: true, facebookHandle: normalized }
          : { ...form.linkedAccounts, tiktok: true, tiktokHandle: normalized };
      await persistLinkedAccountChange(
        nextLinked,
        platform === 'facebook'
          ? 'تم ربط حساب فيس بوك وحفظه بنجاح ✓'
          : 'تم ربط حساب تيك توك وحفظه بنجاح ✓'
      );
      setEditor(null);
    } catch {
      setLinkError('تعذّر حفظ بيانات الربط في قاعدة البيانات، حاول مرة أخرى.');
    } finally {
      setLinkBusy(false);
    }
  };

  const handleUnlinkAccount = async (account: LinkedAccountKind) => {
    setLinkBusy(true);
    setLinkError('');
    try {
      const nextLinked = { ...form.linkedAccounts };
      if (account === 'phone') {
        nextLinked.phone = false;
        nextLinked.phoneNumber = '';
      } else if (account === 'email') {
        nextLinked.email = false;
        nextLinked.verifiedEmail = '';
      } else if (account === 'facebook') {
        nextLinked.facebook = false;
        nextLinked.facebookHandle = '';
      } else {
        nextLinked.tiktok = false;
        nextLinked.tiktokHandle = '';
      }
      const labelMap: Record<LinkedAccountKind, string> = {
        phone: 'الهاتف',
        email: 'البريد الإلكتروني',
        facebook: 'فيس بوك',
        tiktok: 'تيك توك',
      };
      await persistLinkedAccountChange(nextLinked, `تم إلغاء ربط ${labelMap[account]}`);
      setEditor(null);
    } catch {
      setLinkError('تعذّر تحديث حالة الربط في قاعدة البيانات.');
    } finally {
      setLinkBusy(false);
    }
  };

  const openTextEditor = (
    key: keyof UserProfile,
    title: string,
    placeholder: string,
    multiline = false
  ) => {
    setTempText(String(form[key] || ''));
    setEditor({ type: 'text', key, title, placeholder, multiline });
  };

  const openSelectEditor = (key: keyof UserProfile, title: string, options: string[]) => {
    setEditor({ type: 'select', key, title, options });
  };

  const privacyBadgeCount = [
    form.privacySettings?.showOnline,
    form.privacySettings?.showDistance,
    form.privacySettings?.showAge,
  ].filter(Boolean).length;

  const FieldRow: React.FC<{
    label: string;
    value?: React.ReactNode;
    onClick: () => void;
    hideArrow?: boolean;
  }> = ({ label, value, onClick, hideArrow }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800 transition-colors text-right"
    >
      <span className="text-sm font-bold text-neutral-900 dark:text-white shrink-0">
        {label}
      </span>
      <div className="flex items-center gap-1.5 min-w-0">
        <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate max-w-[190px]">
          {value}
        </div>
        {!hideArrow && <ChevronLeft className="w-4 h-4 text-neutral-400 shrink-0" />}
      </div>
    </button>
  );

  return (
    <div className="fixed inset-0 z-40 bg-white dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
      {/* Top Pink Header (#FF6B8B) with Title & Close (×) on the Right */}
      <header className="bg-[#FF6B8B] text-white pt-safe px-4 h-[calc(54px+env(safe-area-inset-top,0px))] flex items-center justify-between shrink-0 shadow-xs">
        <button
          onClick={() => onSaveAndClose(form)}
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
          aria-label="إغلاق وحفظ"
        >
          <X className="w-5 h-5" />
        </button>

        <h1 className="text-base font-extrabold">تعديل المعلومات</h1>

        <button
          onClick={() => onSaveAndClose(form)}
          className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-extrabold"
        >
          حفظ
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-28 bg-white dark:bg-[#121212]">
        {/* 1. 9-Square Profile Photos Grid (3 cols x 3 rows) */}
        <div className="p-4">
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }).map((_, idx) => {
              const imgUrl = photos[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setPhotoUploadError('');
                    setEditor({ type: 'photo-slot', index: idx });
                  }}
                  className={`relative aspect-square rounded-2xl overflow-hidden border transition-all flex items-center justify-center ${
                    imgUrl
                      ? 'border-neutral-200 dark:border-neutral-700'
                      : 'border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#1E1E1E] hover:border-[#FF6B8B]'
                  }`}
                >
                  {imgUrl ? (
                    <>
                      <img
                        src={imgUrl}
                        alt={`صورة ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#FF6B8B] text-white text-[9px] font-extrabold">
                          رئيسية
                        </span>
                      )}
                    </>
                  ) : (
                    <Plus className="w-6 h-6 text-neutral-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. ID Number with Copy + Horizontal Row of 5 Linked Account Icons */}
        <div className="px-4 pb-4 border-b border-neutral-100 dark:border-neutral-800 space-y-3">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-2 text-xs font-extrabold text-neutral-700 dark:text-neutral-200 tabular-nums"
            >
              <span dir="ltr">ID: {form.numericId}</span>
              {copiedId ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-neutral-400" />
              )}
            </button>
          </div>

          {/* 4 Linked Account Icons with Clear Labels Below: Phone, Email, Facebook, TikTok */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            {/* 1. الهاتف */}
            <button
              type="button"
              onClick={() => openAccountLinker('phone')}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`relative w-11 h-11 rounded-2xl flex items-center justify-center border transition-all group-active:scale-95 ${
                  form.linkedAccounts?.phone
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                    : 'bg-neutral-100 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500'
                }`}
              >
                <Phone className="w-5 h-5" />
                {form.linkedAccounts?.phone && (
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-white text-emerald-600 flex items-center justify-center shadow-xs border border-emerald-200">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] font-bold leading-tight text-center ${
                  form.linkedAccounts?.phone
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                الهاتف
              </span>
            </button>

            {/* 2. البريد الالكتروني */}
            <button
              type="button"
              onClick={() => openAccountLinker('email')}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`relative w-11 h-11 rounded-2xl flex items-center justify-center border transition-all group-active:scale-95 ${
                  form.linkedAccounts?.email
                    ? 'bg-[#FF4D6D] border-[#FF4D6D] text-white shadow-sm'
                    : 'bg-neutral-100 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500'
                }`}
              >
                <Mail className="w-5 h-5" />
                {form.linkedAccounts?.email && (
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-white text-[#FF4D6D] flex items-center justify-center shadow-xs border border-rose-200">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] font-bold leading-tight text-center ${
                  form.linkedAccounts?.email
                    ? 'text-[#FF4D6D]'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                البريد الالكتروني
              </span>
            </button>

            {/* 3. فيس بوك */}
            <button
              type="button"
              onClick={() => openAccountLinker('facebook')}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`relative w-11 h-11 rounded-2xl flex items-center justify-center border font-black text-lg transition-all group-active:scale-95 ${
                  form.linkedAccounts?.facebook
                    ? 'bg-[#1877F2] border-[#1877F2] text-white shadow-sm'
                    : 'bg-neutral-100 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500'
                }`}
              >
                f
                {form.linkedAccounts?.facebook && (
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-white text-[#1877F2] flex items-center justify-center shadow-xs border border-blue-200">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] font-bold leading-tight text-center ${
                  form.linkedAccounts?.facebook
                    ? 'text-[#1877F2] dark:text-blue-400'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                فيس بوك
              </span>
            </button>

            {/* 4. تيك توك */}
            <button
              type="button"
              onClick={() => openAccountLinker('tiktok')}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span
                className={`relative w-11 h-11 rounded-2xl flex items-center justify-center border transition-all group-active:scale-95 ${
                  form.linkedAccounts?.tiktok
                    ? 'bg-neutral-950 dark:bg-black border-neutral-900 dark:border-neutral-600 text-white shadow-sm'
                    : 'bg-neutral-100 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
                {form.linkedAccounts?.tiktok && (
                  <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-white text-neutral-900 flex items-center justify-center shadow-xs border border-neutral-300">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] font-bold leading-tight text-center ${
                  form.linkedAccounts?.tiktok
                    ? 'text-neutral-900 dark:text-white'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                تيك توك
              </span>
            </button>
          </div>
        </div>

        {/* 3. Interactive Fields List (Exact Top-to-Bottom Order) */}
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {/* 1. الاسم */}
          <FieldRow
            label="الاسم"
            value={form.name}
            onClick={() => openTextEditor('name', 'تعديل الاسم', 'أدخل اسمك')}
          />

          {/* 2. الرغبة في التعرف على */}
          <FieldRow
            label="الرغبة في التعرف على"
            value={form.interestedIn}
            onClick={() =>
              openSelectEditor('interestedIn', 'الرغبة في التعرف على', [
                'ذكر',
                'أنثى',
                'لا أفضلية',
              ])
            }
          />

          {/* 3. الدولة والعلم */}
          <FieldRow
            label="الدولة والعلم"
            value={
              <span className="inline-flex items-center gap-1.5">
                <CountryFlag code={form.countryCode} flag={form.countryFlag} size="sm" />
                <span>{form.countryNameAr}</span>
              </span>
            }
            onClick={() => setEditor({ type: 'country' })}
          />

          {/* 4. ضبط الخصوصية */}
          <FieldRow
            label="ضبط الخصوصية"
            value={
              <span className="inline-flex items-center gap-1">
                <span className="px-2 py-0.5 rounded-full bg-[#FF6B8B]/12 text-[#FF6B8B] text-[10px] font-extrabold tabular-nums">
                  {privacyBadgeCount}/3 مفعّل
                </span>
              </span>
            }
            onClick={() => setEditor({ type: 'privacy' })}
          />

          {/* 5. الحالة النصية */}
          <FieldRow
            label="الحالة النصية"
            value={form.statusText || 'مع ذكر لا شيء'}
            onClick={() =>
              openTextEditor('statusText', 'الحالة النصية', 'مثال: على الإنترنت / أبحث عن أصدقاء')
            }
          />

          {/* 6. تسجيل تعريف صوتي */}
          <FieldRow
            label="تسجيل تعريف صوتي"
            value={
              form.voiceIntroSec ? (
                <span className="text-[#FF6B8B] font-bold tabular-nums">
                  تعريف مسجل (0:{String(form.voiceIntroSec).padStart(2, '0')})
                </span>
              ) : (
                'انقر هنا للضبط'
              )
            }
            onClick={() => setEditor({ type: 'voice' })}
          />

          {/* 7. المدرسة / الجامعة */}
          <FieldRow
            label="المدرسة / الجامعة"
            value={form.school || 'غير محدد'}
            onClick={() => setEditor({ type: 'school' })}
          />

          {/* 8. تاريخ الميلاد (مع شارة ملونة تحسب العمر والبرج تلقائياً مثل: برج الميزان 20 ♀) */}
          <FieldRow
            label="تاريخ الميلاد"
            value={
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white tabular-nums"
                style={{
                  backgroundColor: form.gender === 'male' ? '#4A90E2' : '#FF5C8A',
                }}
              >
                <span>برج {form.zodiac}</span>
                <span>{form.age}</span>
                <span>{form.gender === 'male' ? '♂' : '♀'}</span>
              </span>
            }
            onClick={() => setEditor({ type: 'dob' })}
          />

          {/* 9. تعريف */}
          <FieldRow
            label="تعريف"
            value={form.bio || 'أضف نبذة عنك'}
            onClick={() =>
              openTextEditor('bio', 'تعريف (النبذة الشخصية)', 'اكتب نبذة جذابة عن نفسك...', true)
            }
          />

          {/* 10. الطول */}
          <FieldRow
            label="الطول"
            value={form.heightRange}
            onClick={() =>
              openSelectEditor('heightRange', 'الطول', [
                '150-155cm',
                '156-160cm',
                '161-165cm',
                '166-170cm',
                '171-175cm',
                '176-180cm',
                '181-185cm',
                '186-195cm',
              ])
            }
          />

          {/* 11. مدينة */}
          <FieldRow
            label="مدينة"
            value={form.city || 'اكتب مدينتك'}
            onClick={() => {
              setTempText(form.city || '');
              setEditor({ type: 'city' });
            }}
          />

          {/* 12. الدخل السنوي */}
          <FieldRow
            label="الدخل السنوي"
            value={form.annualIncome}
            onClick={() =>
              openSelectEditor('annualIncome', 'الدخل السنوي', [
                '$0 - $20,000',
                '$20,000 - $50,000',
                '$50,000 - $100,000',
                '+$100,000',
                'أفضل عدم الإفصاح',
              ])
            }
          />

          {/* 13. الوظيفة */}
          <FieldRow
            label="الوظيفة"
            value={form.jobTitle || 'غير محدد'}
            onClick={() => openTextEditor('jobTitle', 'الوظيفة', 'مثال: مهندس برمجيات / مصمم')}
          />

          {/* 14. اسم الشركة */}
          <FieldRow
            label="اسم الشركة"
            value={form.companyName || 'غير محدد'}
            onClick={() => openTextEditor('companyName', 'اسم الشركة', 'اكتب اسم الشركة أو جهة العمل')}
          />

          {/* 15. شكل الجسم */}
          <FieldRow
            label="شكل الجسم"
            value={form.bodyType}
            onClick={() =>
              openSelectEditor('bodyType', 'شكل الجسم', [
                'نحيف',
                'متوسط الطول',
                'رياضي',
                'ممتلئ',
                'طويل القامة',
              ])
            }
          />

          {/* 16. الهيئة */}
          <FieldRow
            label="الهيئة"
            value={form.appearance}
            onClick={() =>
              openSelectEditor('appearance', 'الهيئة', [
                'الشرق الاوسط',
                'عربي',
                'متوسطي',
                'آسيوي',
                'أوروبي',
                'أفريقي',
              ])
            }
          />

          {/* 17. لون الشعر */}
          <FieldRow
            label="لون الشعر"
            value={form.hairColor}
            onClick={() =>
              openSelectEditor('hairColor', 'لون الشعر', [
                'أسود',
                'بني داكن',
                'بني فاتح',
                'أشقر',
                'كستنائي',
                'رمادي',
              ])
            }
          />

          {/* 18. لون العيون */}
          <FieldRow
            label="لون العيون"
            value={form.eyeColor}
            onClick={() =>
              openSelectEditor('eyeColor', 'لون العيون', [
                'بني',
                'أسود',
                'عسلي',
                'أخضر',
                'أزرق',
              ])
            }
          />

          {/* 19. فصيلة الدم */}
          <FieldRow
            label="فصيلة الدم"
            value={form.bloodType}
            onClick={() =>
              openSelectEditor('bloodType', 'فصيلة الدم', [
                'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-',
              ])
            }
          />

          {/* 20. الارتباط العاطفي */}
          <FieldRow
            label="الارتباط العاطفي"
            value={form.relationship}
            onClick={() =>
              openSelectEditor('relationship', 'الارتباط العاطفي', [
                'أعزب',
                'الوضع معقد',
                'متزوج',
                'مطلق',
                'أبحث عن علاقة جادة',
              ])
            }
          />

          {/* 21. الاطفال */}
          <FieldRow
            label="الاطفال"
            value={form.childrenStatus}
            onClick={() =>
              openSelectEditor('childrenStatus', 'الاطفال', [
                'لايوجد',
                'نعيش معا',
                'منفصلين',
              ])
            }
          />

          {/* 22. تدخين */}
          <FieldRow
            label="تدخين"
            value={form.smoking}
            onClick={() => openSelectEditor('smoking', 'تدخين', ['نعم', 'لا', 'أحياناً'])}
          />

          {/* 23. الشرب */}
          <FieldRow
            label="الشرب"
            value={form.drinking}
            onClick={() => openSelectEditor('drinking', 'الشرب', ['نعم', 'لا', 'أحياناً'])}
          />

          {/* 24. حمية */}
          <FieldRow
            label="حمية"
            value={form.diet}
            onClick={() =>
              openSelectEditor('diet', 'حمية', [
                'أي شيء',
                'حلال',
                'نباتي',
                'كيتو',
                'صحي متوازن',
              ])
            }
          />

          {/* 25. الخلفية الاكاديمية */}
          <FieldRow
            label="الخلفية الاكاديمية"
            value={form.education}
            onClick={() =>
              openSelectEditor('education', 'الخلفية الاكاديمية', [
                'الثانوية العليا',
                'دبلوم',
                'بكالوريوس',
                'ماجستير',
                'دكتوراه',
              ])
            }
          />

          {/* 26. شخصية */}
          <FieldRow
            label="شخصية"
            value={
              (form.personalityTraits || []).slice(0, 3).join('، ') || 'اختر صفاتك'
            }
            onClick={() => setEditor({ type: 'personality' })}
          />

          {/* 27. النمط */}
          <FieldRow
            label="النمط"
            value={form.styleType}
            onClick={() =>
              openSelectEditor('styleType', 'النمط', [
                'مثالي',
                'عصري',
                'كلاسيكي',
                'رياضي',
                'بسيط',
              ])
            }
          />

          {/* 28. هواية */}
          <FieldRow
            label="هواية"
            value={(form.interests || []).slice(0, 3).join('، ') || 'اختر هواياتك'}
            onClick={() => setEditor({ type: 'hobbies' })}
          />

          {/* 29. الهدايا المتلقاة */}
          <FieldRow
            label="الهدايا المتلقاة"
            value={
              <span className="inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#FF4D4F]" />
                <span className="font-extrabold text-neutral-800 dark:text-white tabular-nums">
                  {totalReceivedGifts}
                </span>
              </span>
            }
            onClick={() => setEditor({ type: 'gifts' })}
          />
        </div>
      </div>

      {/* Field Editor Modal */}
      {editor && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setEditor(null)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl p-5 max-h-[82dvh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Account Verification & Linking Modal (Phone OTP, Email Verify, Facebook, TikTok) */}
            {editor.type === 'account-link' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-white text-sm font-black ${
                        editor.account === 'phone'
                          ? 'bg-emerald-500'
                          : editor.account === 'email'
                          ? 'bg-[#FF4D6D]'
                          : editor.account === 'facebook'
                          ? 'bg-[#1877F2]'
                          : 'bg-neutral-950'
                      }`}
                    >
                      {editor.account === 'phone' && <Phone className="w-4 h-4" />}
                      {editor.account === 'email' && <Mail className="w-4 h-4" />}
                      {editor.account === 'facebook' && 'f'}
                      {editor.account === 'tiktok' && (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                        </svg>
                      )}
                    </span>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      {editor.account === 'phone'
                        ? 'ربط وتوثيق رقم الهاتف'
                        : editor.account === 'email'
                        ? 'ربط وتوثيق البريد الإلكتروني'
                        : editor.account === 'facebook'
                        ? 'ربط حساب فيس بوك'
                        : 'ربط حساب تيك توك'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={linkBusy}
                    onClick={() => setEditor(null)}
                    className="disabled:opacity-40"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="py-4 space-y-3 overflow-y-auto">
                  {linkError && (
                    <div
                      role="alert"
                      className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{linkError}</span>
                    </div>
                  )}

                  {linkNotice && (
                    <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                      {linkNotice}
                    </div>
                  )}

                  {/* Already Linked Status View */}
                  {linkStep === 'status' && (
                    <div className="space-y-3">
                      <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          <ShieldCheck className="w-4 h-4" />
                          <span>تم التوثيق والربط بنجاح</span>
                        </div>
                        <div
                          dir="ltr"
                          className="text-sm font-bold text-neutral-900 dark:text-white text-right break-all"
                        >
                          {editor.account === 'phone'
                            ? form.linkedAccounts?.phoneNumber || 'رقم هاتف موثّق'
                            : editor.account === 'email'
                            ? form.linkedAccounts?.verifiedEmail || auth.currentUser?.email || 'بريد موثّق'
                            : editor.account === 'facebook'
                            ? form.linkedAccounts?.facebookHandle || 'حساب فيس بوك مربوط'
                            : form.linkedAccounts?.tiktokHandle || 'حساب تيك توك مربوط'}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={() => {
                          setLinkError('');
                          setLinkNotice('');
                          setLinkStep('input');
                        }}
                        className="w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-60 text-white text-xs font-extrabold"
                      >
                        تحديث / تغيير الحساب
                      </button>

                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={() => handleUnlinkAccount(editor.account)}
                        className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60"
                      >
                        {linkBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        <span>إلغاء الربط</span>
                      </button>
                    </div>
                  )}

                  {/* 1. PHONE FLOW */}
                  {editor.account === 'phone' && linkStep === 'input' && (
                    <div className="space-y-3">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        أدخل رقم هاتفك لإرسال رمز تحقق (OTP) وتوثيق الحساب.
                      </p>
                      <div className="flex items-center gap-2" dir="ltr">
                        <select
                          value={phoneDialCode}
                          onChange={(e) => setPhoneDialCode(e.target.value)}
                          className="px-2.5 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-900 dark:text-white shrink-0"
                          aria-label="رمز الدولة"
                        >
                          {COUNTRY_DIAL_CODES.map((c) => (
                            <option key={c.code} value={c.dial}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={phoneLocalNumber}
                          onChange={(e) => setPhoneLocalNumber(e.target.value.replace(/[^\d\s-]/g, ''))}
                          placeholder="5XXXXXXXX"
                          className="flex-1 min-w-0 p-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white tabular-nums"
                        />
                      </div>
                      <div id="phone-recaptcha-container" />
                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={handleSendPhoneOtp}
                        className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                      >
                        {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>إرسال رمز التحقق (OTP)</span>
                      </button>
                    </div>
                  )}

                  {editor.account === 'phone' && linkStep === 'verify' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          الرقم: <strong dir="ltr" className="text-neutral-900 dark:text-white">{phoneFullE164}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLinkError('');
                            setLinkNotice('');
                            setLinkStep('input');
                          }}
                          className="text-emerald-600 font-bold"
                        >
                          تعديل الرقم
                        </button>
                      </div>

                      {phoneOtpMode === 'session-otp' && phoneSessionOtp && (
                        <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between">
                          <span>رمز التحقق المرسل لجلسة التوثيق:</span>
                          <span dir="ltr" className="font-black text-sm tracking-widest tabular-nums">
                            {phoneSessionOtp}
                          </span>
                        </div>
                      )}

                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        dir="ltr"
                        value={phoneOtpCode}
                        onChange={(e) => setPhoneOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="أدخل رمز OTP المكوّن من 6 أرقام"
                        className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-center text-base font-extrabold tracking-[0.35em] text-neutral-900 dark:text-white tabular-nums"
                      />

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-neutral-400">لم يصلك الرمز؟</span>
                        <button
                          type="button"
                          disabled={otpCooldown > 0 || linkBusy}
                          onClick={handleSendPhoneOtp}
                          className="font-bold text-emerald-600 disabled:text-neutral-400 tabular-nums"
                        >
                          {otpCooldown > 0 ? `إعادة الإرسال بعد ${otpCooldown}ث` : 'إعادة إرسال الرمز'}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={linkBusy || phoneOtpCode.length < 6}
                        onClick={handleConfirmPhoneOtp}
                        className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                      >
                        {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>تأكيد الرمز وتوثيق الهاتف</span>
                      </button>
                    </div>
                  )}

                  {/* 2. EMAIL FLOW */}
                  {editor.account === 'email' && linkStep === 'input' && (
                    <div className="space-y-3">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        أدخل بريدك الإلكتروني لإرسال تأكيد التحقق وربطه بحسابك.
                      </p>
                      <input
                        type="email"
                        dir="ltr"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={handleSendEmailVerification}
                        className="w-full py-3 rounded-2xl bg-[#FF4D6D] hover:bg-[#e83c5c] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                      >
                        {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>إرسال تأكيد / رمز التحقق</span>
                      </button>
                    </div>
                  )}

                  {editor.account === 'email' && linkStep === 'verify' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400 truncate max-w-[230px]">
                          البريد: <strong dir="ltr" className="text-neutral-900 dark:text-white">{emailInput}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setLinkError('');
                            setLinkNotice('');
                            setLinkStep('input');
                          }}
                          className="text-[#FF4D6D] font-bold shrink-0"
                        >
                          تغيير البريد
                        </button>
                      </div>

                      {emailFirebaseVerified ? (
                        <button
                          type="button"
                          disabled={linkBusy}
                          onClick={() => handleConfirmEmailVerification(true)}
                          className="w-full py-3 rounded-2xl bg-[#FF4D6D] hover:bg-[#e83c5c] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                        >
                          {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                          <span>تأكيد وربط البريد الإلكتروني</span>
                        </button>
                      ) : (
                        <>
                          {emailLinkSent && (
                            <button
                              type="button"
                              disabled={linkBusy}
                              onClick={() => handleConfirmEmailVerification(true)}
                              className="w-full py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-xs font-extrabold border border-neutral-200 dark:border-neutral-700 flex items-center justify-center gap-2"
                            >
                              {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                              <span>فحص التفعيل من رابط البريد الآن</span>
                            </button>
                          )}

                          {emailSessionOtp && (
                            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between">
                              <span>رمز تأكيد البريد المؤقت:</span>
                              <span dir="ltr" className="font-black text-sm tracking-widest tabular-nums">
                                {emailSessionOtp}
                              </span>
                            </div>
                          )}

                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            dir="ltr"
                            value={emailOtpInput}
                            onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="أدخل رمز التحقق المكوّن من 6 أرقام"
                            className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-center text-base font-extrabold tracking-[0.35em] text-neutral-900 dark:text-white tabular-nums"
                          />

                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-neutral-400">إعادة إرسال؟</span>
                            <button
                              type="button"
                              disabled={otpCooldown > 0 || linkBusy}
                              onClick={handleSendEmailVerification}
                              className="font-bold text-[#FF4D6D] disabled:text-neutral-400 tabular-nums"
                            >
                              {otpCooldown > 0 ? `بعد ${otpCooldown}ث` : 'إعادة إرسال التأكيد'}
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={linkBusy || emailOtpInput.length < 6}
                            onClick={() => handleConfirmEmailVerification(false)}
                            className="w-full py-3 rounded-2xl bg-[#FF4D6D] hover:bg-[#e83c5c] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                          >
                            {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>تأكيد الرمز وتوثيق البريد</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* 3. FACEBOOK FLOW */}
                  {editor.account === 'facebook' && linkStep === 'input' && (
                    <div className="space-y-3">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        اربط حسابك في فيس بوك عبر المصادقة أو إدخال اسم المستخدم / رابط الملف الشخصي.
                      </p>

                      {auth.currentUser && (
                        <button
                          type="button"
                          disabled={linkBusy}
                          onClick={handleFacebookPopupLink}
                          className="w-full py-2.5 rounded-2xl bg-[#1877F2]/12 hover:bg-[#1877F2]/20 text-[#1877F2] dark:text-blue-400 border border-[#1877F2]/30 text-xs font-extrabold flex items-center justify-center gap-2"
                        >
                          <span className="font-black text-sm">f</span>
                          <span>ربط مباشر عبر نافذة فيس بوك</span>
                        </button>
                      )}

                      <input
                        type="text"
                        dir="ltr"
                        value={socialHandleInput}
                        onChange={(e) => setSocialHandleInput(e.target.value)}
                        placeholder="https://facebook.com/username أو @username"
                        className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                      />

                      <label className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={socialConfirmedOwnership}
                          onChange={(e) => setSocialConfirmedOwnership(e.target.checked)}
                          className="mt-0.5 accent-[#1877F2] rounded"
                        />
                        <span>أقرّ بأن حساب فيس بوك المدخل يخصني وأوافق على ربطه بملفي الشخصي</span>
                      </label>

                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={() => handleConfirmSocialLink('facebook')}
                        className="w-full py-3 rounded-2xl bg-[#1877F2] hover:bg-[#1465d1] disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                      >
                        {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>تأكيد وربط فيس بوك</span>
                      </button>
                    </div>
                  )}

                  {/* 4. TIKTOK FLOW */}
                  {editor.account === 'tiktok' && linkStep === 'input' && (
                    <div className="space-y-3">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        أدخل معرّف تيك توك (@username) أو رابط حسابك لإتمام الربط وحفظه في ملفك الشخصي.
                      </p>

                      <input
                        type="text"
                        dir="ltr"
                        value={socialHandleInput}
                        onChange={(e) => setSocialHandleInput(e.target.value)}
                        placeholder="@username أو https://tiktok.com/@username"
                        className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                      />

                      <label className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={socialConfirmedOwnership}
                          onChange={(e) => setSocialConfirmedOwnership(e.target.checked)}
                          className="mt-0.5 accent-neutral-900 rounded"
                        />
                        <span>أقرّ بأن حساب تيك توك المدخل يخصني وأوافق على ربطه بملفي الشخصي</span>
                      </label>

                      <button
                        type="button"
                        disabled={linkBusy}
                        onClick={() => handleConfirmSocialLink('tiktok')}
                        className="w-full py-3 rounded-2xl bg-neutral-950 hover:bg-neutral-800 dark:bg-black dark:border dark:border-neutral-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2"
                      >
                        {linkBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>تأكيد وربط تيك توك</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Photo Slot Picker (Device Gallery / Camera / Remove only) */}
            {editor.type === 'photo-slot' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    تحديث الصورة ({editor.index + 1}/9)
                  </h3>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => setEditor(null)}
                    className="disabled:opacity-40"
                    aria-label="إغلاق"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || editor.type !== 'photo-slot') return;
                    const slotIndex = editor.index;
                    setUploadingPhoto(true);
                    setPhotoUploadError('');
                    try {
                      const uploadedUrl = await uploadProfilePhotoToStorage(form.id || null, file);
                      const nextPhotos = [...photos];
                      if (slotIndex < nextPhotos.length) {
                        nextPhotos[slotIndex] = uploadedUrl;
                      } else {
                        nextPhotos.push(uploadedUrl);
                      }
                      const trimmedPhotos = nextPhotos.slice(0, 9);
                      const nextForm: UserProfile = {
                        ...form,
                        photos: trimmedPhotos,
                        avatar: trimmedPhotos[0] || '',
                      };
                      setForm(nextForm);
                      setEditor(null);
                      await onPersistPhotos?.(nextForm);
                    } catch (err) {
                      const reason =
                        err instanceof Error && err.message.trim()
                          ? err.message
                          : 'تعذّر رفع الصورة المختارة، يرجى المحاولة مرة أخرى.';
                      setPhotoUploadError(reason);
                      onToast(reason);
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || editor.type !== 'photo-slot') return;
                    const slotIndex = editor.index;
                    setUploadingPhoto(true);
                    setPhotoUploadError('');
                    try {
                      const uploadedUrl = await uploadProfilePhotoToStorage(form.id || null, file);
                      const nextPhotos = [...photos];
                      if (slotIndex < nextPhotos.length) {
                        nextPhotos[slotIndex] = uploadedUrl;
                      } else {
                        nextPhotos.push(uploadedUrl);
                      }
                      const trimmedPhotos = nextPhotos.slice(0, 9);
                      const nextForm: UserProfile = {
                        ...form,
                        photos: trimmedPhotos,
                        avatar: trimmedPhotos[0] || '',
                      };
                      setForm(nextForm);
                      setEditor(null);
                      await onPersistPhotos?.(nextForm);
                    } catch (err) {
                      const reason =
                        err instanceof Error && err.message.trim()
                          ? err.message
                          : 'تعذّر التقاط أو رفع الصورة، يرجى المحاولة مرة أخرى.';
                      setPhotoUploadError(reason);
                      onToast(reason);
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />

                <div className="py-4 space-y-3 overflow-y-auto">
                  {photos[editor.index] && (
                    <div className="flex flex-col items-center gap-2 pb-1">
                      <div className="relative w-28 h-28 rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800">
                        <img
                          src={photos[editor.index]}
                          alt="الصورة الحالية"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {editor.index === 0 && (
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#FF6B8B] text-white text-[9px] font-extrabold">
                            رئيسية
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center">
                    اختر صورة من جهازك أو التقط صورة جديدة لتحديث هذه الخانة
                  </p>

                  {photoUploadError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{photoUploadError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => galleryInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    {uploadingPhoto ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري رفع الصورة...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-4 h-4" />
                        <span>اختيار صورة من الجهاز / المعرض</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 disabled:opacity-60 text-neutral-800 dark:text-neutral-100 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                  >
                    <Camera className="w-4 h-4 text-[#FF6B8B]" />
                    <span>التقاط صورة بالكاميرا</span>
                  </button>

                  {photos[editor.index] && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={async () => {
                        const nextPhotos = photos.filter((_, i) => i !== editor.index);
                        const nextForm: UserProfile = {
                          ...form,
                          photos: nextPhotos,
                          avatar: nextPhotos[0] || '',
                        };
                        setForm(nextForm);
                        setEditor(null);
                        await onPersistPhotos?.(nextForm);
                      }}
                      className="w-full py-2.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-60 text-[#FF4D4F] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>إزالة الصورة الحالية</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Text Input Editor */}
            {editor.type === 'text' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    {editor.title}
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  {editor.multiline ? (
                    <textarea
                      rows={4}
                      value={tempText}
                      onChange={(e) => setTempText(e.target.value)}
                      placeholder={editor.placeholder}
                      className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
                    />
                  ) : (
                    <input
                      type="text"
                      value={tempText}
                      onChange={(e) => setTempText(e.target.value)}
                      placeholder={editor.placeholder}
                      className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, [editor.key]: tempText.trim() }));
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-sm font-extrabold"
                  >
                    تأكيد
                  </button>
                </div>
              </>
            )}

            {/* Single Select List */}
            {editor.type === 'select' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    {editor.title}
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-2 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                  {editor.options.map((opt) => {
                    const selected = String(form[editor.key]) === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setForm((f) => ({ ...f, [editor.key]: opt }));
                          setEditor(null);
                        }}
                        className="w-full py-3 px-2 flex items-center justify-between text-right"
                      >
                        <span
                          className={`text-sm font-bold ${
                            selected ? 'text-[#FF6B8B]' : 'text-neutral-800 dark:text-neutral-200'
                          }`}
                        >
                          {opt}
                        </span>
                        {selected && <Check className="w-4 h-4 text-[#FF6B8B]" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Country Picker */}
            {editor.type === 'country' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    اختر الدولة والعلم
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative my-3">
                  <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="ابحث عن الدولة..."
                    className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                  {filteredCountries.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setForm((f) => ({
                          ...f,
                          countryCode: c.code,
                          countryFlag: c.flag,
                          countryNameAr: c.nameAr,
                          city: f.city?.trim() ? f.city : c.cities[0] || c.nameAr,
                        }));
                        setCountrySearch('');
                        setEditor(null);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2.5">
                        <CountryFlag code={c.code} flag={c.flag} size="md" />
                        <span className="text-sm font-bold text-neutral-900 dark:text-white">
                          {c.nameAr}
                        </span>
                      </span>
                      {form.countryCode === c.code && (
                        <Check className="w-4 h-4 text-[#FF6B8B]" />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* City Manual Input */}
            {editor.type === 'city' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    المدينة
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  <input
                    type="text"
                    value={tempText}
                    onChange={(e) => setTempText(e.target.value)}
                    placeholder="اكتب اسم مدينتك..."
                    className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, city: tempText.trim() }));
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-sm font-extrabold"
                  >
                    حفظ
                  </button>
                </div>
              </>
            )}

            {/* Privacy Settings */}
            {editor.type === 'privacy' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    ضبط الخصوصية
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  {[
                    { key: 'showOnline' as const, label: 'إظهار حالة الاتصال (متصل الآن)' },
                    { key: 'showDistance' as const, label: 'إظهار المسافة التقريبية' },
                    { key: 'showAge' as const, label: 'إظهار العمر في البطاقات' },
                  ].map((item) => {
                    const active = Boolean(form.privacySettings?.[item.key]);
                    return (
                      <div key={item.key} className="flex items-center justify-between py-1">
                        <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                          {item.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              privacySettings: {
                                showOnline: f.privacySettings?.showOnline ?? true,
                                showDistance: f.privacySettings?.showDistance ?? true,
                                showAge: f.privacySettings?.showAge ?? true,
                                [item.key]: !active,
                              },
                            }))
                          }
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                            active ? 'bg-[#FF6B8B] justify-start' : 'bg-neutral-300 justify-end'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow" />
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold mt-2"
                  >
                    حفظ الخصوصية
                  </button>
                </div>
              </>
            )}

            {/* Voice Intro Recorder */}
            {editor.type === 'voice' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    تسجيل تعريف صوتي
                  </h3>
                  <button
                    onClick={() => {
                      setIsRecordingVoice(false);
                      setEditor(null);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-6 flex flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isRecordingVoice) {
                        setVoiceSecs(0);
                        setIsRecordingVoice(true);
                      } else {
                        setIsRecordingVoice(false);
                        setForm((f) => ({ ...f, voiceIntroSec: Math.max(3, voiceSecs) }));
                        onToast('تم حفظ التعريف الصوتي بنجاح');
                        setEditor(null);
                      }
                    }}
                    className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 ${
                      isRecordingVoice ? 'bg-[#FF4D4F]' : 'bg-[#FF6B8B]'
                    }`}
                  >
                    {isRecordingVoice ? (
                      <Square className="w-7 h-7 fill-white" />
                    ) : (
                      <Mic className="w-8 h-8" />
                    )}
                  </button>
                  <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200 mt-3 tabular-nums">
                    {isRecordingVoice
                      ? `جارٍ التسجيل... 0:${String(voiceSecs).padStart(2, '0')}`
                      : 'اضغط لبدء تسجيل تعريف صوتي (حتى 15 ثانية)'}
                  </p>
                  {form.voiceIntroSec && !isRecordingVoice && (
                    <button
                      type="button"
                      onClick={() => onToast(`تشغيل التعريف الصوتي (0:${String(form.voiceIntroSec).padStart(2, '0')})`)}
                      className="mt-4 px-4 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-[#FF6B8B] flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>تشغيل المقطع الحالي</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {/* School / University */}
            {editor.type === 'school' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    المدرسة / الجامعة
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  <input
                    type="text"
                    value={form.school || ''}
                    onChange={(e) => setForm((f) => ({ ...f, school: e.target.value }))}
                    placeholder="اكتب اسم الجامعة أو المدرسة"
                    className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        school: (f.school || '').trim(),
                        schoolVerified: false,
                      }));
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold"
                  >
                    حفظ
                  </button>
                </div>
              </>
            )}

            {/* Date of Birth (Auto-calculates Age & Zodiac) */}
            {editor.type === 'dob' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    تاريخ الميلاد
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  <input
                    type="date"
                    value={form.birthDate || '2004-10-05'}
                    onChange={(e) => {
                      const val = e.target.value;
                      const { age, zodiac } = computeZodiacAndAge(val);
                      setForm((f) => ({ ...f, birthDate: val, age, zodiac }));
                    }}
                    className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white tabular-nums"
                  />
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-neutral-50 dark:bg-[#121212]">
                    <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                      الشارة التلقائية:
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white tabular-nums"
                      style={{
                        backgroundColor: form.gender === 'male' ? '#4A90E2' : '#FF5C8A',
                      }}
                    >
                      <span>برج {form.zodiac}</span>
                      <span>{form.age}</span>
                      <span>{form.gender === 'male' ? '♂' : '♀'}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold"
                  >
                    حفظ
                  </button>
                </div>
              </>
            )}

            {/* Personality Traits (Max 5, No MBTI) */}
            {editor.type === 'personality' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      شخصية
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      يمكنك اختيار 5 على الأكثر ({(form.personalityTraits || []).length}/5)
                    </p>
                  </div>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 flex flex-wrap gap-2 overflow-y-auto">
                  {PERSONALITY_TRAIT_OPTIONS.map((trait) => {
                    const curr = form.personalityTraits || [];
                    const active = curr.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => {
                          if (!active && curr.length >= 5) {
                            onToast('يمكنك اختيار 5 على الأكثر');
                            return;
                          }
                          setForm((f) => {
                            const current = f.personalityTraits || [];
                            return {
                              ...f,
                              personalityType: '',
                              personalityTraits: active
                                ? current.filter((x) => x !== trait)
                                : [...current, trait].slice(0, 5),
                            };
                          });
                        }}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#FF6B8B] text-white'
                            : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {trait}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold"
                >
                  حفظ
                </button>
              </>
            )}

            {/* Hobbies Multi-Select (Max 5) */}
            {editor.type === 'hobbies' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                      اختر هواياتك
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      يمكنك اختيار 5 على الأكثر ({form.interests.length}/5)
                    </p>
                  </div>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 flex flex-wrap gap-2 overflow-y-auto">
                  {HOBBY_OPTIONS.map((hobby) => {
                    const active = form.interests.includes(hobby);
                    return (
                      <button
                        key={hobby}
                        type="button"
                        onClick={() => {
                          if (!active && form.interests.length >= 5) {
                            onToast('يمكنك اختيار 5 على الأكثر');
                            return;
                          }
                          setForm((f) => ({
                            ...f,
                            interests: active
                              ? f.interests.filter((x) => x !== hobby)
                              : [...f.interests, hobby].slice(0, 5),
                          }));
                        }}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#FF6B8B] text-white'
                            : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {hobby}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold"
                >
                  حفظ الهوايات
                </button>
              </>
            )}

            {/* Received Gifts Viewer */}
            {editor.type === 'gifts' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    الهدايا المتلقاة ({totalReceivedGifts})
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-3 space-y-2.5 overflow-y-auto">
                  {(form.receivedGifts || []).map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <GiftIllustration giftId={g.giftId} className="w-10 h-10" />
                        <div>
                          <div className="text-xs font-extrabold text-neutral-900 dark:text-white">
                            {g.nameAr}
                          </div>
                          <div className="text-[11px] text-neutral-500">من {g.fromName}</div>
                        </div>
                      </div>
                      <span className="text-xs font-black text-[#FF6B8B] tabular-nums">
                        ×{g.count}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
