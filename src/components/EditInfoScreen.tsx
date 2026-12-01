import React, { useState, useMemo, useEffect, useRef } from 'react';
import { UserProfile } from '../types/app';
import { COUNTRIES } from '../data/mockData';
import { uploadProfilePhotoToStorage } from '../services/firebaseService';
import { GiftIllustration } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import {
  X,
  Plus,
  Copy,
  Check,
  ChevronLeft,
  Mail,
  Gift,
  Video,
  Mic,
  Square,
  Play,
  Trash2,
  ShieldCheck,
  Search,
  Sparkles,
  Camera,
  ImagePlus,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface EditInfoScreenProps {
  user: UserProfile;
  onSaveAndClose: (updated: UserProfile) => void;
  onPersistPhotos?: (updated: UserProfile) => Promise<void> | void;
  onToast: (msg: string) => void;
}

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
  | { type: 'clips' }
  | { type: 'photo-slot'; index: number };

const HOBBY_OPTIONS = [
  'الرياضة',
  'التسوق',
  'شراء الملابس',
  'دراسة اللغات',
  'التجميل والحمية',
  'السفر',
  'القراءة',
  'التصوير',
  'القهوة',
  'الموسيقى',
  'الطبخ',
];

const MBTI_TYPES = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
];

const PERSONALITY_TRAIT_OPTIONS = [
  'هادئ', 'اجتماعي', 'طموح', 'مبدع', 'منظم', 'رومانسي', 'مرح', 'مستقل', 'متفائل',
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
    childrenStatus: user.childrenStatus || 'لا يوجد',
    smoking: user.smoking || 'لا',
    drinking: user.drinking || 'لا',
    diet: user.diet || 'أي شيء',
    education: user.education || 'بكالوريوس',
    personalityType: user.personalityType || 'INTJ',
    personalityTraits: user.personalityTraits || ['طموح', 'هادئ'],
    styleType: user.styleType || 'عصري',
    linkedAccounts: user.linkedAccounts || {
      email: Boolean(user.emailVerified),
      google: false,
      facebook: false,
      x: false,
      tiktok: false,
    },
    receivedGifts: user.receivedGifts || [
      { id: 'rg1', giftId: 'gift-rose', nameAr: 'وردة حمراء', fromName: 'ليلى الشامي', count: 3 },
      { id: 'rg2', giftId: 'gift-heart', nameAr: 'قلب متألق', fromName: 'طارق المنصور', count: 1 },
    ],
    myClips: user.myClips || [
      { id: 'cl1', title: 'لحظات من يومي ☕', duration: '0:15', views: 142 },
    ],
  }));

  const [copiedId, setCopiedId] = useState(false);
  const [editor, setEditor] = useState<FieldEditorKind>(null);
  const [tempText, setTempText] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSecs, setVoiceSecs] = useState(0);
  const [newClipTitle, setNewClipTitle] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState('');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isRecordingVoice) return;
    const t = setInterval(() => setVoiceSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecordingVoice]);

  const photos = form.photos || [];
  const totalReceivedGifts = (form.receivedGifts || []).reduce((acc, g) => acc + g.count, 0);

  const selectedCountry = useMemo(
    () => COUNTRIES.find((c) => c.code === form.countryCode) || COUNTRIES[0],
    [form.countryCode]
  );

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

  const toggleLinkedAccount = (
    key: 'email' | 'google' | 'facebook' | 'x' | 'tiktok',
    label: string
  ) => {
    const current = Boolean(form.linkedAccounts?.[key]);
    setForm((prev) => ({
      ...prev,
      linkedAccounts: { ...prev.linkedAccounts, [key]: !current },
    }));
    onToast(!current ? `تم ربط حساب ${label}` : `تم إلغاء ربط ${label}`);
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

          {/* 5 Square Linked Account Icons: Email, Google, Facebook, X, TikTok */}
          <div className="flex items-center gap-2.5">
            {/* Email */}
            <button
              type="button"
              onClick={() => toggleLinkedAccount('email', 'البريد الإلكتروني')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
                form.linkedAccounts?.email
                  ? 'bg-[#FF6B8B] border-[#FF6B8B] text-white'
                  : 'bg-neutral-50 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-500'
              }`}
              title="البريد الإلكتروني"
            >
              <Mail className="w-4 h-4" />
            </button>

            {/* Google */}
            <button
              type="button"
              onClick={() => toggleLinkedAccount('google', 'Google')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border font-black text-sm transition-all ${
                form.linkedAccounts?.google
                  ? 'bg-red-500 border-red-500 text-white'
                  : 'bg-neutral-50 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-500'
              }`}
              title="Google"
            >
              G
            </button>

            {/* Facebook */}
            <button
              type="button"
              onClick={() => toggleLinkedAccount('facebook', 'Facebook')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border font-black text-sm transition-all ${
                form.linkedAccounts?.facebook
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-neutral-50 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-500'
              }`}
              title="Facebook"
            >
              f
            </button>

            {/* X */}
            <button
              type="button"
              onClick={() => toggleLinkedAccount('x', 'X')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border font-black text-sm transition-all ${
                form.linkedAccounts?.x
                  ? 'bg-neutral-900 border-neutral-900 dark:bg-white dark:text-neutral-900 text-white'
                  : 'bg-neutral-50 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-500'
              }`}
              title="X"
            >
              𝕏
            </button>

            {/* TikTok */}
            <button
              type="button"
              onClick={() => toggleLinkedAccount('tiktok', 'TikTok')}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border font-black text-xs transition-all ${
                form.linkedAccounts?.tiktok
                  ? 'bg-neutral-900 border-[#FF6B8B] text-[#FF6B8B]'
                  : 'bg-neutral-50 dark:bg-[#1E1E1E] border-neutral-200 dark:border-neutral-700 text-neutral-500'
              }`}
              title="TikTok"
            >
              TT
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

          {/* 7. المدرسة / الجامعة (مع زر "تحقق" على اليسار) */}
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setEditor({ type: 'school' })}
              className="flex-1 text-right min-w-0"
            >
              <div className="text-sm font-bold text-neutral-900 dark:text-white">
                المدرسة / الجامعة
              </div>
              {form.school && (
                <div className="text-xs text-neutral-500 truncate mt-0.5">{form.school}</div>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!form.school?.trim()) {
                  setEditor({ type: 'school' });
                } else {
                  setForm((f) => ({ ...f, schoolVerified: true }));
                  onToast('تم توثيق المدرسة / الجامعة بنجاح ✓');
                }
              }}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold shrink-0 ${
                form.schoolVerified
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#FF6B8B]/12 text-[#FF6B8B]'
              }`}
            >
              {form.schoolVerified ? 'موثق ✓' : 'تحقق'}
            </button>
          </div>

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
            value={form.city}
            onClick={() => setEditor({ type: 'city' })}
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
                'لا يوجد',
                'لدي أطفال',
                'أرغب في الأطفال مستقبلاً',
                'لا أرغب في الأطفال',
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

          {/* 26. شخصية (سمات متعددة + شارة مثل INTJ) */}
          <FieldRow
            label="شخصية"
            value={
              <span className="inline-flex items-center gap-1.5">
                <span className="truncate max-w-[110px]">
                  {(form.personalityTraits || []).join('، ')}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500 text-white text-[10px] font-black">
                  {form.personalityType}
                </span>
              </span>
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

          {/* 30. مقاطعي */}
          <FieldRow
            label="مقاطعي"
            value={
              <span className="inline-flex items-center gap-1">
                <Video className="w-4 h-4 text-[#FF6B8B]" />
                <span className="tabular-nums">{(form.myClips || []).length} مقاطع</span>
              </span>
            }
            onClick={() => setEditor({ type: 'clips' })}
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
                          city: c.cities[0] || c.nameAr,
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

            {/* City Picker */}
            {editor.type === 'city' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    اختر المدينة ({selectedCountry.nameAr})
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-2 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-y-auto">
                  {selectedCountry.cities.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => {
                        setForm((f) => ({ ...f, city }));
                        setEditor(null);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between"
                    >
                      <span className="text-sm font-bold text-neutral-900 dark:text-white">
                        {city}
                      </span>
                      {form.city === city && <Check className="w-4 h-4 text-[#FF6B8B]" />}
                    </button>
                  ))}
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
                      if (form.school?.trim()) {
                        setForm((f) => ({ ...f, schoolVerified: true }));
                        onToast('تم توثيق المؤسسة التعليمية ✓');
                      }
                      setEditor(null);
                    }}
                    className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>حفظ وتوثيق</span>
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

            {/* Personality (Multi-traits + MBTI Type) */}
            {editor.type === 'personality' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    الشخصية ونمط MBTI
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-3 space-y-4 overflow-y-auto">
                  <div>
                    <div className="text-xs font-bold text-neutral-500 mb-2">نمط الشخصية</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {MBTI_TYPES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, personalityType: code }))}
                          className={`py-1.5 rounded-xl text-xs font-black ${
                            form.personalityType === code
                              ? 'bg-indigo-500 text-white'
                              : 'bg-neutral-100 dark:bg-[#121212] text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-neutral-500 mb-2">السمات الشخصية</div>
                    <div className="flex flex-wrap gap-2">
                      {PERSONALITY_TRAIT_OPTIONS.map((trait) => {
                        const active = (form.personalityTraits || []).includes(trait);
                        return (
                          <button
                            key={trait}
                            type="button"
                            onClick={() =>
                              setForm((f) => {
                                const curr = f.personalityTraits || [];
                                return {
                                  ...f,
                                  personalityTraits: active
                                    ? curr.filter((x) => x !== trait)
                                    : [...curr, trait],
                                };
                              })
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                              active
                                ? 'bg-[#FF6B8B] text-white'
                                : 'bg-neutral-100 dark:bg-[#121212] text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {trait}
                          </button>
                        );
                      })}
                    </div>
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

            {/* Hobbies Multi-Select */}
            {editor.type === 'hobbies' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    اختر هواياتك
                  </h3>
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
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            interests: active
                              ? f.interests.filter((x) => x !== hobby)
                              : [...f.interests, hobby],
                          }))
                        }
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

            {/* My Clips ("مقاطعي") Manager */}
            {editor.type === 'clips' && (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                    مقاطعي القصيرة
                  </h3>
                  <button onClick={() => setEditor(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-3 space-y-3 overflow-y-auto">
                  {(form.myClips || []).map((clip) => (
                    <div
                      key={clip.id}
                      className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FF6B8B]/15 text-[#FF6B8B] flex items-center justify-center">
                          <Video className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-neutral-900 dark:text-white">
                            {clip.title}
                          </div>
                          <div className="text-[11px] text-neutral-500 tabular-nums">
                            {clip.duration} · {clip.views} مشاهدة
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            myClips: (f.myClips || []).filter((c) => c.id !== clip.id),
                          }))
                        }
                        className="text-neutral-400 hover:text-[#FF4D4F]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  <div className="flex gap-2 pt-2">
                    <input
                      type="text"
                      value={newClipTitle}
                      onChange={(e) => setNewClipTitle(e.target.value)}
                      placeholder="عنوان مقطع فيديو جديد..."
                      className="flex-1 px-3 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newClipTitle.trim()) return;
                        setForm((f) => ({
                          ...f,
                          myClips: [
                            ...(f.myClips || []),
                            {
                              id: `cl-${Date.now()}`,
                              title: newClipTitle.trim(),
                              duration: '0:12',
                              views: 1,
                            },
                          ],
                        }));
                        setNewClipTitle('');
                        onToast('تمت إضافة المقطع بنجاح');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#FF6B8B] text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>إضافة</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
