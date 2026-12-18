import React, { useState, useMemo, useEffect, useRef } from 'react';
import { UserProfile } from '../types/app';
import { COUNTRIES } from '../data/mockData';
import { getLocalizedCountryName } from '../data/countries';
import { uploadProfilePhotoToCloudinary, uploadVoiceIntroToCloudinary } from '../services/firebaseService';
import { GiftIllustration } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import { useI18n } from '../i18n/index.tsx';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import { getPhotoKey } from '../utils/photoKey';
import {
  translateGiftName,
  translateLocationLabel,
  translateProfileValue,
} from '../i18n/profileValues';
import {
  X,
  Plus,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  Search,
  Camera,
  ImagePlus,
  Loader2,
  AlertCircle,
  Maximize2,
  Heart,
} from 'lucide-react';

interface EditInfoScreenProps {
  user: UserProfile;
  ownPhotoLikeCounts?: Record<string, number>;
  onSaveAndClose: (updated: UserProfile) => Promise<void> | void;
  onPersistPhotos?: (
    updated: UserProfile,
    options?: { silentToast?: boolean }
  ) => Promise<void> | void;
  onToast: (msg: string) => void;
}

type FieldEditorKind =
  | null
  | { type: 'text'; key: keyof UserProfile; title: string; placeholder: string; multiline?: boolean }
  | { type: 'select'; key: keyof UserProfile; title: string; options: string[] }
  | { type: 'country' }
  | { type: 'city' }
  | { type: 'voice' }
  | { type: 'school' }
  | { type: 'dob' }
  | { type: 'personality' }
  | { type: 'hobbies' }
  | { type: 'gifts' }
  | { type: 'photo-slot'; index: number };

const HOBBY_OPTIONS = [
  'الدردشة',
  'التعارف',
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
  ownPhotoLikeCounts,
  onSaveAndClose,
  onPersistPhotos,
  onToast,
}) => {
  const { t, dir, isRtl, language } = useI18n();
  const [form, setForm] = useState<UserProfile>(() => ({
    ...user,
    photos:
      user.photos && user.photos.filter(Boolean).length > 0
        ? user.photos.filter(Boolean)
        : user.avatar
        ? [user.avatar]
        : [],
    interestedIn: user.interestedIn || '',
    privacySettings: user.privacySettings || {
      showOnline: true,
      showDistance: true,
      showAge: true,
    },
    statusText: user.statusText || '',
    voiceIntroUrl: user.voiceIntroUrl ?? user.linkedAccounts?.voiceIntroUrl ?? null,
    voiceIntroSec: user.voiceIntroSec ?? user.linkedAccounts?.voiceIntroSec ?? null,
    school: user.school || '',
    schoolVerified: user.schoolVerified || false,
    birthDate: user.birthDate || '',
    heightRange:
      user.heightRange ||
      (user.heightCm > 0 ? `${Math.max(150, user.heightCm - 2)}-${user.heightCm + 2}cm` : ''),
    annualIncome: user.annualIncome || '',
    jobTitle: user.jobTitle || '',
    companyName: user.companyName || '',
    bodyType: user.bodyType || '',
    appearance: user.appearance || '',
    hairColor: user.hairColor || '',
    eyeColor: user.eyeColor || '',
    bloodType: user.bloodType || '',
    childrenStatus: user.childrenStatus || '',
    smoking: user.smoking || '',
    drinking: user.drinking || '',
    diet: user.diet || '',
    education: user.education || '',
    personalityType: user.personalityType || '',
    personalityTraits: user.personalityTraits || [],
    styleType: user.styleType || '',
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
      voiceIntroUrl: user.voiceIntroUrl ?? user.linkedAccounts?.voiceIntroUrl ?? null,
      voiceIntroSec: user.voiceIntroSec ?? user.linkedAccounts?.voiceIntroSec ?? null,
    },
    receivedGifts: user.receivedGifts || [],
  }));

  const [copiedId, setCopiedId] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editor, setEditor] = useState<FieldEditorKind>(null);
  const [tempText, setTempText] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSecs, setVoiceSecs] = useState(0);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voicePlaybackSec, setVoicePlaybackSec] = useState(0);
  const [voiceError, setVoiceError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState<number | null>(null);
  const [previewDragOffsetX, setPreviewDragOffsetX] = useState(0);
  const previewTouchStartRef = useRef<{ x: number; y: number; horizontalLocked: boolean } | null>(
    null
  );
  const previewLastSwipeEndMsRef = useRef(0);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceCancelRef = useRef(false);
  const voiceRecordTimerRef = useRef<number | null>(null);
  const voiceStartMsRef = useRef<number>(0);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopVoicePlayback = () => {
    if (voiceAudioRef.current) {
      try {
        voiceAudioRef.current.pause();
        voiceAudioRef.current.currentTime = 0;
        voiceAudioRef.current.src = '';
      } catch {
        // ignore
      }
      voiceAudioRef.current = null;
    }
    setIsPlayingVoice(false);
    setVoicePlaybackSec(0);
  };

  const cleanupVoiceRecordingResources = (cancelUpload = false) => {
    if (cancelUpload) {
      voiceCancelRef.current = true;
    }
    if (voiceRecordTimerRef.current !== null) {
      window.clearInterval(voiceRecordTimerRef.current);
      voiceRecordTimerRef.current = null;
    }
    const rec = voiceRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    voiceRecorderRef.current = null;
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      voiceStreamRef.current = null;
    }
    setIsRecordingVoice(false);
  };

  useEffect(() => {
    return () => {
      cleanupVoiceRecordingResources(true);
      stopVoicePlayback();
    };
  }, []);

  useEffect(() => {
    if (editor?.type !== 'voice') {
      stopVoicePlayback();
      cleanupVoiceRecordingResources(true);
      setVoiceError('');
    }
  }, [editor]);

  useRegisterBackHandler(previewPhotoIndex !== null, () => setPreviewPhotoIndex(null), 90);
  useRegisterBackHandler(editor !== null, () => setEditor(null), 58);

  const handleSaveAndClose = async () => {
    if (isSaving || uploadingPhoto || uploadingVoice) return;
    setIsSaving(true);
    try {
      const cleanedForm: UserProfile = {
        ...form,
        name: form.name.trim() || user.name || 'مستخدم بزنس',
        bio: form.bio.trim(),
        city: form.city.trim(),
        school: (form.school || '').trim(),
        jobTitle: (form.jobTitle || '').trim(),
        companyName: (form.companyName || '').trim(),
        statusText: (form.statusText || '').trim(),
      };
      await onSaveAndClose(cleanedForm);
    } catch {
      // Error toast already handled by parent onUpdateProfile
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartVoiceIntroRecording = async () => {
    if (isRecordingVoice || uploadingVoice) return;
    stopVoicePlayback();
    setVoiceError('');
    voiceCancelRef.current = false;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      const msg = 'المتصفح أو الجهاز الحالي لا يدعم تسجيل الصوت مباشرة.';
      setVoiceError(msg);
      onToast(msg);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;

      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      let chosenMime = '';
      for (const candidate of mimeCandidates) {
        try {
          if (MediaRecorder.isTypeSupported(candidate)) {
            chosenMime = candidate;
            break;
          }
        } catch {
          // continue
        }
      }

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
      voiceRecorderRef.current = recorder;
      voiceChunksRef.current = [];
      voiceStartMsRef.current = Date.now();
      setVoiceSecs(0);
      setIsRecordingVoice(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          voiceChunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        cleanupVoiceRecordingResources(true);
        setVoiceError('حدث خطأ أثناء تسجيل الصوت، يرجى المحاولة مجدداً.');
      };

      recorder.onstop = async () => {
        const wasCancelled = voiceCancelRef.current;
        if (voiceRecordTimerRef.current !== null) {
          window.clearInterval(voiceRecordTimerRef.current);
          voiceRecordTimerRef.current = null;
        }
        if (voiceStreamRef.current) {
          voiceStreamRef.current.getTracks().forEach((tr) => {
            try {
              tr.stop();
            } catch {
              // ignore
            }
          });
          voiceStreamRef.current = null;
        }
        voiceRecorderRef.current = null;
        setIsRecordingVoice(false);

        if (wasCancelled) {
          voiceChunksRef.current = [];
          return;
        }

        const elapsedSec = Math.min(
          15,
          Math.max(1, Math.round((Date.now() - voiceStartMsRef.current) / 1000))
        );
        const blob = new Blob(voiceChunksRef.current, {
          type: recorder.mimeType || chosenMime || 'audio/webm',
        });
        voiceChunksRef.current = [];

        if (blob.size <= 0) {
          setVoiceError('لم يتم التقاط صوت واضح، يرجى المحاولة مرة أخرى.');
          return;
        }

        setUploadingVoice(true);
        setVoiceError('');
        try {
          const uploadedUrl = await uploadVoiceIntroToCloudinary(form.id, blob);
          setForm((prev) => {
            const nextForm: UserProfile = {
              ...prev,
              voiceIntroUrl: uploadedUrl,
              voiceIntroSec: elapsedSec,
              linkedAccounts: {
                ...(prev.linkedAccounts || {}),
                voiceIntroUrl: uploadedUrl,
                voiceIntroSec: elapsedSec,
              },
            };
            if (onPersistPhotos) {
              void onPersistPhotos(nextForm, { silentToast: true });
            }
            return nextForm;
          });
          onToast(t('editVoiceSavedToast'));
        } catch (err) {
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'تعذّر رفع التعريف الصوتي، حاول مرة أخرى.';
          setVoiceError(msg);
          onToast(msg);
        } finally {
          setUploadingVoice(false);
        }
      };

      recorder.start(200);
      voiceRecordTimerRef.current = window.setInterval(() => {
        const elapsedMs = Date.now() - voiceStartMsRef.current;
        const sec = Math.min(15, Math.floor(elapsedMs / 1000));
        setVoiceSecs(sec);
        if (elapsedMs >= 15000 && recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      }, 150);
    } catch (err) {
      cleanupVoiceRecordingResources(true);
      const isDenied =
        err instanceof Error &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      const msg = isDenied
        ? 'يرجى السماح بإذن الميكروفون لتسجيل التعريف الصوتي.'
        : 'تعذّر تشغيل الميكروفون، يرجى التحقق من الجهاز.';
      setVoiceError(msg);
      onToast(msg);
    }
  };

  const handleStopVoiceIntroRecording = () => {
    if (!isRecordingVoice) return;
    if (voiceRecordTimerRef.current !== null) {
      window.clearInterval(voiceRecordTimerRef.current);
      voiceRecordTimerRef.current = null;
    }
    const rec = voiceRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        cleanupVoiceRecordingResources(true);
      }
    } else {
      setIsRecordingVoice(false);
    }
  };

  const handleTogglePlayRecordedVoice = async () => {
    const src = form.voiceIntroUrl;
    if (!src) return;
    if (isPlayingVoice && voiceAudioRef.current) {
      stopVoicePlayback();
      return;
    }
    stopVoicePlayback();
    try {
      const audio = new Audio(src);
      voiceAudioRef.current = audio;
      audio.ontimeupdate = () => {
        setVoicePlaybackSec(Math.floor(audio.currentTime || 0));
      };
      audio.onended = () => {
        setIsPlayingVoice(false);
        setVoicePlaybackSec(0);
      };
      audio.onerror = () => {
        setIsPlayingVoice(false);
        setVoicePlaybackSec(0);
        onToast('تعذّر تشغيل الملف الصوتي حالياً.');
      };
      setIsPlayingVoice(true);
      await audio.play();
    } catch {
      stopVoicePlayback();
      onToast('تعذّر تشغيل الملف الصوتي حالياً.');
    }
  };

  const handleDeleteVoiceIntro = () => {
    stopVoicePlayback();
    setForm((prev) => {
      const nextForm: UserProfile = {
        ...prev,
        voiceIntroUrl: null,
        voiceIntroSec: null,
        linkedAccounts: {
          ...(prev.linkedAccounts || {}),
          voiceIntroUrl: null,
          voiceIntroSec: null,
        },
      };
      if (onPersistPhotos) {
        void onPersistPhotos(nextForm, { silentToast: true });
      }
      return nextForm;
    });
    onToast('تم حذف التعريف الصوتي.');
  };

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
    onToast(t('editCopyIdToast', { id: form.numericId }));
    setTimeout(() => setCopiedId(false), 1800);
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
    const normalizedOptions = ['', ...options.filter((opt) => opt !== '')];
    setEditor({ type: 'select', key, title, options: normalizedOptions });
  };

  const FieldRow: React.FC<{
    label: string;
    value?: React.ReactNode;
    onClick: () => void;
    hideArrow?: boolean;
  }> = ({ label, value, onClick, hideArrow }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 active:bg-neutral-100 dark:active:bg-neutral-800 transition-colors text-start"
    >
      <span className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
        {label}
      </span>
      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
        <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 truncate max-w-[180px]">
          {value}
        </div>
        {!hideArrow && (
          <ChevronLeft
            className={`w-4 h-4 text-neutral-400 shrink-0 ${!isRtl ? 'rotate-180' : ''}`}
          />
        )}
      </div>
    </button>
  );

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-40 bg-white dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto"
    >
      {/* Top Brand Gradient Header with Title & Close (×) */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 px-4 min-h-[calc(54px+var(--safe-top))] pb-2 flex items-center justify-between gap-2 shrink-0 shadow-xs">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => void handleSaveAndClose()}
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/20 disabled:opacity-60 transition-colors shrink-0"
          aria-label={t('editInfoCloseSaveAria')}
        >
          <X className="w-5 h-5" />
        </button>

        <h1 className="text-base font-extrabold leading-snug text-center">
          {t('editInfoHeaderTitle')}
        </h1>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => void handleSaveAndClose()}
          className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 disabled:opacity-60 text-xs font-extrabold leading-snug shrink-0 inline-flex items-center gap-1.5"
        >
          {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
          <span>{t('save')}</span>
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
                      : 'border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#1E1E1E] hover:border-[#FB176C]'
                  }`}
                >
                  {imgUrl ? (
                    <>
                      <img
                        src={optimizeCloudinaryImageUrl(imgUrl)}
                        alt={`${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {(ownPhotoLikeCounts?.[getPhotoKey(imgUrl)] ?? 0) > 0 && (
                        <span className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[10px] font-extrabold inline-flex items-center gap-1 tabular-nums">
                          <Heart className="w-2.5 h-2.5 fill-[#FB176C] text-[#FB176C]" />
                          <span>{ownPhotoLikeCounts?.[getPhotoKey(imgUrl)] ?? 0}</span>
                        </span>
                      )}
                      {idx === 0 && (
                        <span className="absolute bottom-1.5 end-1.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#FB176C] to-[#FB4E36] text-white text-[9px] font-extrabold leading-snug">
                          {t('profilePrimaryBadge')}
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

        {/* 2. ID Number with Copy */}
        <div className="px-4 pb-4 border-b border-neutral-100 dark:border-neutral-800">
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
        </div>

        {/* 3. Interactive Fields List (Exact Top-to-Bottom Order) */}
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {/* 1. الاسم */}
          <FieldRow
            label={t('editFieldName')}
            value={form.name || t('editNotSet')}
            onClick={() =>
              openTextEditor('name', t('editFieldNameTitle'), t('editFieldNamePlaceholder'))
            }
          />

          {/* 2. الرغبة في التعرف على */}
          <FieldRow
            label={t('editFieldInterestedIn')}
            value={form.interestedIn ? translateProfileValue(form.interestedIn, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('interestedIn', t('editFieldInterestedIn'), [
                'ذكر',
                'أنثى',
                'لا أفضلية',
              ])
            }
          />

          {/* 3. الدولة والعلم */}
          <FieldRow
            label={t('editFieldCountry')}
            value={
              <span className="inline-flex items-center gap-1.5">
                <CountryFlag code={form.countryCode} flag={form.countryFlag} size="sm" />
                <span>
                  {getLocalizedCountryName(form.countryCode, form.countryNameAr, isRtl)}
                </span>
              </span>
            }
            onClick={() => setEditor({ type: 'country' })}
          />

          {/* 4. الحالة النصية */}
          <FieldRow
            label={t('editFieldStatus')}
            value={form.statusText ? translateProfileValue(form.statusText, t) : t('editNotSet')}
            onClick={() =>
              openTextEditor(
                'statusText',
                t('editFieldStatus'),
                t('editFieldStatusPlaceholder')
              )
            }
          />

          {/* 6. تسجيل تعريف صوتي */}
          <FieldRow
            label={t('editFieldVoice')}
            value={
              form.voiceIntroUrl && form.voiceIntroSec ? (
                <span className="text-[#FB176C] font-bold tabular-nums">
                  {t('editFieldVoiceRecorded', {
                    sec: String(form.voiceIntroSec).padStart(2, '0'),
                  })}
                </span>
              ) : (
                t('editNotSet')
              )
            }
            onClick={() => setEditor({ type: 'voice' })}
          />

          {/* 7. المدرسة / الجامعة */}
          <FieldRow
            label={t('editFieldSchool')}
            value={form.school || t('editNotSet')}
            onClick={() => setEditor({ type: 'school' })}
          />

          {/* 8. تاريخ الميلاد */}
          <FieldRow
            label={t('editFieldDob')}
            value={
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white tabular-nums"
                style={{
                  backgroundColor: form.gender === 'male' ? '#4A90E2' : '#FF5C8A',
                }}
              >
                <span>
                  {t('editFieldZodiacPrefix')} {translateProfileValue(form.zodiac, t)}
                </span>
                <span>{form.age}</span>
                <span>{form.gender === 'male' ? '♂' : '♀'}</span>
              </span>
            }
            onClick={() => setEditor({ type: 'dob' })}
          />

          {/* 9. تعريف */}
          <FieldRow
            label={t('editFieldBio')}
            value={form.bio || t('editNotSet')}
            onClick={() =>
              openTextEditor(
                'bio',
                t('editFieldBioTitle'),
                t('editFieldBioPlaceholder'),
                true
              )
            }
          />

          {/* 10. الطول */}
          <FieldRow
            label={t('editFieldHeight')}
            value={form.heightRange || t('editNotSet')}
            onClick={() =>
              openSelectEditor('heightRange', t('editFieldHeight'), [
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
            label={t('editFieldCity')}
            value={form.city ? translateLocationLabel(form.city, t, language) : t('editNotSet')}
            onClick={() => {
              setTempText(form.city || '');
              setEditor({ type: 'city' });
            }}
          />

          {/* 12. الدخل السنوي */}
          <FieldRow
            label={t('editFieldIncome')}
            value={form.annualIncome ? translateProfileValue(form.annualIncome, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('annualIncome', t('editFieldIncome'), [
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
            label={t('editFieldJob')}
            value={form.jobTitle || t('editNotSet')}
            onClick={() =>
              openTextEditor('jobTitle', t('editFieldJob'), t('editFieldJobPlaceholder'))
            }
          />

          {/* 14. اسم الشركة */}
          <FieldRow
            label={t('editFieldCompany')}
            value={form.companyName || t('editNotSet')}
            onClick={() =>
              openTextEditor(
                'companyName',
                t('editFieldCompany'),
                t('editFieldCompanyPlaceholder')
              )
            }
          />

          {/* 15. شكل الجسم */}
          <FieldRow
            label={t('editFieldBody')}
            value={form.bodyType ? translateProfileValue(form.bodyType, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('bodyType', t('editFieldBody'), [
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
            label={t('editFieldAppearance')}
            value={form.appearance ? translateProfileValue(form.appearance, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('appearance', t('editFieldAppearance'), [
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
            label={t('editFieldHair')}
            value={
              form.hairColor ? translateProfileValue(form.hairColor, t, 'hairColor') : t('editNotSet')
            }
            onClick={() =>
              openSelectEditor('hairColor', t('editFieldHair'), [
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
            label={t('editFieldEye')}
            value={
              form.eyeColor ? translateProfileValue(form.eyeColor, t, 'eyeColor') : t('editNotSet')
            }
            onClick={() =>
              openSelectEditor('eyeColor', t('editFieldEye'), [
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
            label={t('editFieldBlood')}
            value={form.bloodType || t('editNotSet')}
            onClick={() =>
              openSelectEditor('bloodType', t('editFieldBlood'), [
                'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-',
              ])
            }
          />

          {/* 20. الارتباط العاطفي */}
          <FieldRow
            label={t('editFieldRelationship')}
            value={form.relationship ? translateProfileValue(form.relationship, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('relationship', t('editFieldRelationship'), [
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
            label={t('editFieldChildren')}
            value={
              form.childrenStatus ? translateProfileValue(form.childrenStatus, t) : t('editNotSet')
            }
            onClick={() =>
              openSelectEditor('childrenStatus', t('editFieldChildren'), [
                'لايوجد',
                'نعيش معا',
                'منفصلين',
              ])
            }
          />

          {/* 22. تدخين */}
          <FieldRow
            label={t('editFieldSmoking')}
            value={form.smoking ? translateProfileValue(form.smoking, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('smoking', t('editFieldSmoking'), ['نعم', 'لا', 'أحياناً'])
            }
          />

          {/* 23. الشرب */}
          <FieldRow
            label={t('editFieldDrinking')}
            value={form.drinking ? translateProfileValue(form.drinking, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('drinking', t('editFieldDrinking'), ['نعم', 'لا', 'أحياناً'])
            }
          />

          {/* 24. حمية */}
          <FieldRow
            label={t('editFieldDiet')}
            value={form.diet ? translateProfileValue(form.diet, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('diet', t('editFieldDiet'), [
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
            label={t('editFieldEducation')}
            value={form.education ? translateProfileValue(form.education, t) : t('editNotSet')}
            onClick={() =>
              openSelectEditor('education', t('editFieldEducation'), [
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
            label={t('editFieldTraits')}
            value={
              (form.personalityTraits || [])
                .slice(0, 3)
                .map((tr) => translateProfileValue(tr, t))
                .join(', ') || t('editNotSet')
            }
            onClick={() => setEditor({ type: 'personality' })}
          />

          {/* 27. النمط */}
          <FieldRow
            label={t('editFieldStyle')}
            value={
              form.styleType ? translateProfileValue(form.styleType, t, 'styleType') : t('editNotSet')
            }
            onClick={() =>
              openSelectEditor('styleType', t('editFieldStyle'), [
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
            label={t('editFieldHobbies')}
            value={
              (form.interests || [])
                .slice(0, 3)
                .map((hb) => translateProfileValue(hb, t))
                .join(', ') || t('editNotSet')
            }
            onClick={() => setEditor({ type: 'hobbies' })}
          />

          {/* 29. الهدايا المتلقاة */}
          <FieldRow
            label={t('editFieldReceivedGifts')}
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
            {/* Photo Slot Picker (Device Gallery / Camera / Remove only) */}
            {editor.type === 'photo-slot' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editUpdatePhotoTitle', { index: editor.index + 1 })}
                  </h3>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => setEditor(null)}
                    className="disabled:opacity-40"
                    aria-label={t('close')}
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
                      const uploadedUrl = await uploadProfilePhotoToCloudinary(form.id || null, file);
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
                          : t('editPhotoUploadErr');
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
                      const uploadedUrl = await uploadProfilePhotoToCloudinary(form.id || null, file);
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
                          : t('editCameraUploadErr');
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
                          src={optimizeCloudinaryImageUrl(photos[editor.index])}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {editor.index === 0 && (
                          <span className="absolute bottom-1.5 end-1.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#FB176C] to-[#FB4E36] text-white text-[9px] font-extrabold leading-snug">
                            {t('profilePrimaryBadge')}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center leading-relaxed">
                    {t('editPhotoSubtitle')}
                  </p>

                  {photoUploadError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2 leading-relaxed"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{photoUploadError}</span>
                    </div>
                  )}

                  {photos[editor.index] && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => {
                        const targetIndex = editor.index;
                        setEditor(null);
                        setPreviewPhotoIndex(targetIndex);
                      }}
                      className="w-full py-3 px-4 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:brightness-110 disabled:opacity-60 text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.98] leading-snug"
                    >
                      <Maximize2 className="w-4 h-4 shrink-0" />
                      <span>{t('editViewFullPhoto')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => galleryInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.98] leading-snug"
                  >
                    {uploadingPhoto ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{t('editUploadingPhoto')}</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span>{t('editUploadFromGallery')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full py-3 px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 disabled:opacity-60 text-neutral-800 dark:text-neutral-100 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.98] leading-snug"
                  >
                    <Camera className="w-4 h-4 text-[#FB176C] shrink-0" />
                    <span>{t('editTakeCameraPhoto')}</span>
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
                      className="w-full py-2.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-60 text-[#FF4D4F] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors leading-snug"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>{t('editRemovePhoto')}</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Text Input Editor */}
            {editor.type === 'text' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {editor.title}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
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
                      className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                    />
                  ) : (
                    <input
                      type="text"
                      value={tempText}
                      onChange={(e) => setTempText(e.target.value)}
                      placeholder={editor.placeholder}
                      className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, [editor.key]: tempText.trim() }));
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-sm font-extrabold transition-all leading-snug"
                  >
                    {t('confirm')}
                  </button>
                </div>
              </>
            )}

            {/* Single Select List */}
            {editor.type === 'select' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {editor.title}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-2 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                  {editor.options.map((opt) => {
                    const currentVal = String(form[editor.key] ?? '');
                    const selected = currentVal === opt;
                    const displayLabel =
                      opt === ''
                        ? t('editNotSet')
                        : translateProfileValue(
                            opt,
                            t,
                            editor.key === 'hairColor' ||
                              editor.key === 'eyeColor' ||
                              editor.key === 'styleType'
                              ? editor.key
                              : undefined
                          );
                    return (
                      <button
                        key={opt || '__not_set__'}
                        type="button"
                        onClick={() => {
                          setForm((f) => {
                            const next: UserProfile = { ...f, [editor.key]: opt };
                            if (editor.key === 'heightRange') {
                              if (!opt) {
                                next.heightCm = 0;
                              } else {
                                const match = opt.match(/^(\d+)\s*-\s*(\d+)/);
                                if (match) {
                                  next.heightCm = Math.round(
                                    (Number(match[1]) + Number(match[2])) / 2
                                  );
                                }
                              }
                            }
                            return next;
                          });
                          setEditor(null);
                        }}
                        className="w-full py-3 px-2 flex items-center justify-between text-start"
                      >
                        <span
                          className={`text-sm font-bold leading-snug ${
                            selected ? 'text-[#FB176C]' : 'text-neutral-800 dark:text-neutral-200'
                          }`}
                        >
                          {displayLabel}
                        </span>
                        {selected && <Check className="w-4 h-4 text-[#FB176C] shrink-0" />}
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
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldCountryTitle')}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative my-3">
                  <Search className="w-4 h-4 text-neutral-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder={t('searchCountryPlaceholder')}
                    className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-neutral-900 dark:text-white focus:outline-none"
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
                          city: f.city?.trim() ? f.city : '',
                        }));
                        setCountrySearch('');
                        setEditor(null);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2.5">
                        <CountryFlag code={c.code} flag={c.flag} size="md" />
                        <span className="text-sm font-bold text-neutral-900 dark:text-white">
                          {isRtl ? c.nameAr : c.nameEn}
                        </span>
                      </span>
                      {form.countryCode === c.code && (
                        <Check className="w-4 h-4 text-[#FB176C]" />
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
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldCity')}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  <input
                    type="text"
                    value={tempText}
                    onChange={(e) => setTempText(e.target.value)}
                    placeholder={t('editFieldCityPlaceholder')}
                    className="w-full p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, city: tempText.trim() }));
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-sm font-extrabold transition-all leading-snug"
                  >
                    {t('save')}
                  </button>
                </div>
              </>
            )}

            {/* Voice Intro Recorder */}
            {editor.type === 'voice' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldVoice')}
                  </h3>
                  <button
                    type="button"
                    disabled={uploadingVoice}
                    onClick={() => {
                      stopVoicePlayback();
                      cleanupVoiceRecordingResources(true);
                      setEditor(null);
                    }}
                    aria-label={t('close')}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-5 flex flex-col items-center text-center">
                  <button
                    type="button"
                    disabled={uploadingVoice}
                    onClick={() => {
                      if (!isRecordingVoice) {
                        void handleStartVoiceIntroRecording();
                      } else {
                        handleStopVoiceIntroRecording();
                      }
                    }}
                    className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 disabled:opacity-60 ${
                      isRecordingVoice
                        ? 'bg-[#FF4D4F] animate-pulse'
                        : 'bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804]'
                    }`}
                  >
                    {uploadingVoice ? (
                      <Loader2 className="w-7 h-7 animate-spin" />
                    ) : isRecordingVoice ? (
                      <Square className="w-7 h-7 fill-white" />
                    ) : (
                      <Mic className="w-8 h-8" />
                    )}
                  </button>

                  <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200 mt-3 tabular-nums leading-relaxed">
                    {uploadingVoice
                      ? 'جاري رفع التعريف الصوتي...'
                      : isRecordingVoice
                      ? `جاري التسجيل... 00:${String(voiceSecs).padStart(2, '0')} / 00:15`
                      : 'اضغط لبدء تسجيل تعريف صوتي حقيقي (الحد الأقصى 15 ثانية)'}
                  </p>

                  {voiceError && (
                    <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#FF4D4F] px-3">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{voiceError}</span>
                    </div>
                  )}

                  {form.voiceIntroUrl && !isRecordingVoice && !uploadingVoice && (
                    <div className="mt-4 w-full flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePlayRecordedVoice()}
                        className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/70 dark:hover:bg-neutral-700/70 text-xs font-bold text-[#FB176C] flex items-center gap-2 leading-snug tabular-nums transition-colors"
                      >
                        {isPlayingVoice ? (
                          <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        )}
                        <span>
                          {isPlayingVoice
                            ? `إيقاف (00:${String(voicePlaybackSec).padStart(2, '0')})`
                            : `${t('editVoicePlayCurrent')} (00:${String(form.voiceIntroSec || 0).padStart(2, '0')})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDeleteVoiceIntro}
                        className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] hover:bg-rose-100 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors"
                        aria-label="حذف التعريف الصوتي"
                        title="حذف التعريف الصوتي"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* School / University */}
            {editor.type === 'school' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldSchool')}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 space-y-3">
                  <input
                    type="text"
                    value={form.school || ''}
                    onChange={(e) => setForm((f) => ({ ...f, school: e.target.value }))}
                    placeholder={t('editFieldSchoolPlaceholder')}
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
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all leading-snug"
                  >
                    {t('save')}
                  </button>
                </div>
              </>
            )}

            {/* Date of Birth (Auto-calculates Age & Zodiac) */}
            {editor.type === 'dob' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldDob')}
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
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
                    <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300 leading-snug">
                      {t('editAutoBadgeLabel')}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white tabular-nums"
                      style={{
                        backgroundColor: form.gender === 'male' ? '#4A90E2' : '#FF5C8A',
                      }}
                    >
                      <span>
                        {t('editFieldZodiacPrefix')} {translateProfileValue(form.zodiac, t)}
                      </span>
                      <span>{form.age}</span>
                      <span>{form.gender === 'male' ? '♂' : '♀'}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all leading-snug"
                  >
                    {t('save')}
                  </button>
                </div>
              </>
            )}

            {/* Personality Traits (Max 5, No MBTI) */}
            {editor.type === 'personality' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                      {t('editFieldTraits')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums leading-snug">
                      {t('editMaxSelectHint', { count: (form.personalityTraits || []).length })}
                    </p>
                  </div>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 flex flex-wrap gap-2 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        personalityType: '',
                        personalityTraits: [],
                      }))
                    }
                    className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors leading-snug ${
                      (form.personalityTraits || []).length === 0
                        ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white'
                        : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {t('editNotSet')}
                  </button>
                  {PERSONALITY_TRAIT_OPTIONS.map((trait) => {
                    const curr = form.personalityTraits || [];
                    const active = curr.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => {
                          if (!active && curr.length >= 5) {
                            onToast(t('editMaxSelectToast'));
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
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors leading-snug ${
                          active
                            ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white'
                            : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {translateProfileValue(trait, t)}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all leading-snug"
                >
                  {t('save')}
                </button>
              </>
            )}

            {/* Hobbies Multi-Select (Max 5) */}
            {editor.type === 'hobbies' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                      {t('editFieldHobbiesSelect')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums leading-snug">
                      {t('editMaxSelectHint', { count: form.interests.length })}
                    </p>
                  </div>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-4 flex flex-wrap gap-2 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        interests: [],
                      }))
                    }
                    className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors leading-snug ${
                      form.interests.length === 0
                        ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white'
                        : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {t('editNotSet')}
                  </button>
                  {HOBBY_OPTIONS.map((hobby) => {
                    const active = form.interests.includes(hobby);
                    return (
                      <button
                        key={hobby}
                        type="button"
                        onClick={() => {
                          if (!active && form.interests.length >= 5) {
                            onToast(t('editMaxSelectToast'));
                            return;
                          }
                          setForm((f) => ({
                            ...f,
                            interests: active
                              ? f.interests.filter((x) => x !== hobby)
                              : [...f.interests, hobby].slice(0, 5),
                          }));
                        }}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-colors leading-snug ${
                          active
                            ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white'
                            : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {translateProfileValue(hobby, t)}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditor(null)}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold transition-all leading-snug"
                >
                  {t('editSaveHobbiesBtn')}
                </button>
              </>
            )}

            {/* Received Gifts Viewer */}
            {editor.type === 'gifts' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('editFieldReceivedGifts')} ({totalReceivedGifts})
                  </h3>
                  <button onClick={() => setEditor(null)} aria-label={t('close')}>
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
                          <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                            {translateGiftName(g.giftId || g.nameAr, t, g.nameAr)}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {t('profileGiftFrom', { name: g.fromName })}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-black text-[#FB176C] tabular-nums">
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

      {/* Fullscreen Photo Preview Overlay */}
      {previewPhotoIndex !== null && photos[previewPhotoIndex] && (() => {
        const safeIndex = Math.min(previewPhotoIndex, photos.length - 1);
        const currentPhotoUrl = photos[safeIndex];
        const currentPhotoLikes = ownPhotoLikeCounts?.[getPhotoKey(currentPhotoUrl)] ?? 0;

        const goPrevPhoto = () => {
          if (photos.length <= 1) return;
          setPreviewPhotoIndex((safeIndex - 1 + photos.length) % photos.length);
        };

        const goNextPhoto = () => {
          if (photos.length <= 1) return;
          setPreviewPhotoIndex((safeIndex + 1) % photos.length);
        };

        return (
          <div
            dir={dir}
            className="fixed inset-0 z-[95] bg-black/95 flex flex-col justify-between p-4 select-none"
            onClick={(e) => {
              e.stopPropagation();
              if (Date.now() - previewLastSwipeEndMsRef.current < 350) return;
              setPreviewPhotoIndex(null);
            }}
          >
            <div
              className="flex items-center justify-between text-white pt-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-xs font-bold tabular-nums">
                {safeIndex + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhotoIndex(null)}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                aria-label={t('profileClosePhotoAria')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="flex-1 flex items-center justify-center relative my-3 touch-none overflow-hidden"
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                if (e.touches.length !== 1) return;
                previewTouchStartRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                  horizontalLocked: false,
                };
              }}
              onTouchMove={(e) => {
                const start = previewTouchStartRef.current;
                if (!start || e.touches.length !== 1) return;
                const dx = e.touches[0].clientX - start.x;
                const dy = e.touches[0].clientY - start.y;
                if (!start.horizontalLocked) {
                  if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                    previewTouchStartRef.current = null;
                    setPreviewDragOffsetX(0);
                    return;
                  }
                  if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
                    start.horizontalLocked = true;
                  }
                }
                if (start.horizontalLocked && photos.length > 1) {
                  setPreviewDragOffsetX(Math.max(-95, Math.min(95, dx * 0.65)));
                }
              }}
              onTouchEnd={(e) => {
                const start = previewTouchStartRef.current;
                if (start && start.horizontalLocked && photos.length > 1) {
                  const endX = e.changedTouches[0]?.clientX ?? start.x;
                  const dx = endX - start.x;
                  if (Math.abs(dx) >= 40) {
                    previewLastSwipeEndMsRef.current = Date.now();
                    if (isRtl) {
                      if (dx > 0) goNextPhoto();
                      else goPrevPhoto();
                    } else {
                      if (dx < 0) goNextPhoto();
                      else goPrevPhoto();
                    }
                  }
                }
                previewTouchStartRef.current = null;
                setPreviewDragOffsetX(0);
              }}
              onTouchCancel={() => {
                previewTouchStartRef.current = null;
                setPreviewDragOffsetX(0);
              }}
            >
              <img
                src={optimizeCloudinaryImageUrl(currentPhotoUrl)}
                alt={`${safeIndex + 1}`}
                referrerPolicy="no-referrer"
                draggable={false}
                style={
                  previewDragOffsetX !== 0
                    ? { transform: `translateX(${previewDragOffsetX}px)` }
                    : undefined
                }
                className={`max-w-full max-h-[75dvh] rounded-2xl object-contain ${
                  previewDragOffsetX === 0 ? 'transition-transform duration-200 ease-out' : ''
                }`}
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevPhoto}
                    className="absolute right-2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                    aria-label={t('profilePrevPhotoAria')}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextPhoto}
                    className="absolute left-2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                    aria-label={t('profileNextPhotoAria')}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div
              className="flex flex-col items-center gap-3 pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-2 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold inline-flex items-center gap-2 tabular-nums">
                <Heart className="w-4 h-4 fill-[#FB176C] text-[#FB176C] shrink-0" />
                <span>
                  {currentPhotoLikes}{' '}
                  {currentPhotoLikes === 1
                    ? t('photoLikesSingleUnit')
                    : t('photoLikesPluralUnit')}
                </span>
              </div>

              {photos.length > 1 && (
                <div className="flex items-center justify-center gap-2 overflow-x-auto max-w-full">
                  {photos.map((src, idx) => (
                    <button
                      key={`${src}-edit-preview-${idx}`}
                      type="button"
                      onClick={() => setPreviewPhotoIndex(idx)}
                      className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                        idx === safeIndex
                          ? 'border-[#FB176C] scale-105'
                          : 'border-transparent opacity-60'
                      }`}
                    >
                      <img
                        src={optimizeCloudinaryImageUrl(src)}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
