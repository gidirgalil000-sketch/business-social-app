import {
  CountryItem,
  UserProfile,
  VirtualGift,
  GooglePlayBillingProduct,
} from '../types/app';
import { ALL_COUNTRIES } from './countries';

export const COUNTRIES: CountryItem[] = ALL_COUNTRIES;

export const ZODIAC_SIGNS = [
  'الحمل',
  'الثور',
  'الجوزاء',
  'السرطان',
  'الأسد',
  'العذراء',
  'الميزان',
  'العقرب',
  'القوس',
  'الجدي',
  'الدلو',
  'الحوت',
];

export const RELATIONSHIP_OPTIONS = [
  'أعزب / عزباء',
  'صداقة وتعارف',
  'تواصل مهني',
  'مرتبط / مرتبطة',
  'لا أفضلية',
];

export const AVATARS = {
  leila: '/src/assets/images/avatar_woman_leila_1795976169381.jpg',
  tariq: '/src/assets/images/avatar_man_tariq_1795976170310.jpg',
  noor: '/src/assets/images/avatar_woman_noor_1795976170537.jpg',
  kareem: '/src/assets/images/avatar_man_kareem_1795976171105.jpg',
  reem: '/src/assets/images/avatar_woman_reem_1795976171733.jpg',
  zaid: '/src/assets/images/avatar_man_zaid_1795976171681.jpg',
};

export const OFFICIAL_SUPPORT_USER: UserProfile = {
  id: 'support-official',
  numericId: '100001',
  name: 'Support',
  avatar: 'support-svg',
  frame: 'royal-diamond',
  gender: 'male',
  age: 28,
  countryCode: 'AE',
  countryFlag: '🇦🇪',
  countryNameAr: 'الإمارات',
  city: 'دبي',
  distanceKm: 0,
  distanceLabel: 'رسمي',
  online: true,
  lastActiveMinutes: 0,
  lastActiveLabel: 'متصل الآن',
  bio: 'الحساب الرسمي للدعم الفني في تطبيق بزنس (Business). نرد خلال دقائق.',
  vipTier: 'ultimate',
  photoVerified: true,
  emailVerified: true,
  socialLinks: [],
  zodiac: 'الميزان',
  heightCm: 180,
  relationship: 'دعم رسمي',
  interests: ['خدمة العملاء', 'أمان المجتمع'],
  isOfficialSupport: true,
};

export const VIRTUAL_GIFTS: VirtualGift[] = [
  { id: 'gift-rose', nameAr: 'وردة حمراء', cost: 100, category: 'gift', accentColor: '#FF4D6D' },
  { id: 'gift-coffee', nameAr: 'قهوة عربية', cost: 200, category: 'gift', accentColor: '#A47148' },
  { id: 'gift-heart', nameAr: 'قلب متألق', cost: 500, category: 'gift', accentColor: '#FF6B8B' },
  { id: 'gift-perfume', nameAr: 'عطر فاخر', cost: 1000, category: 'gift', accentColor: '#9B5DE5' },
  { id: 'gift-bouquet', nameAr: 'باقة ملكية', cost: 1500, category: 'gift', accentColor: '#F15BB5' },
  { id: 'gift-watch', nameAr: 'ساعة ذهبية', cost: 2500, category: 'gift', accentColor: '#EAB308' },
  { id: 'gift-ring', nameAr: 'خاتم ألماس', cost: 3500, category: 'gift', accentColor: '#38BDF8' },
  { id: 'gift-crown', nameAr: 'تاج الفخامة', cost: 5000, category: 'gift', accentColor: '#F59E0B' },
  { id: 'gift-car', nameAr: 'سيارة رياضية', cost: 6500, category: 'gift', accentColor: '#EF4444' },
  { id: 'gift-yacht', nameAr: 'يخت خاص', cost: 8000, category: 'gift', accentColor: '#0EA5E9' },
  { id: 'gift-palace', nameAr: 'قصر الأحلام', cost: 9000, category: 'gift', accentColor: '#8B5CF6' },
  { id: 'gift-rocket', nameAr: 'صاروخ النجوم', cost: 10000, category: 'gift', accentColor: '#FF6B8B' },
  // AI Songs
  { id: 'song-romance', nameAr: 'أغنية نسيم الليل', cost: 300, category: 'ai-song', accentColor: '#FF6B8B', songDuration: '0:45', songMood: 'رومانسي هادئ' },
  { id: 'song-oud', nameAr: 'معزوفة عود شرقي', cost: 600, category: 'ai-song', accentColor: '#D97706', songDuration: '1:10', songMood: 'طرب أصيل' },
  { id: 'song-party', nameAr: 'إيقاع السعادة', cost: 1200, category: 'ai-song', accentColor: '#EC4899', songDuration: '1:00', songMood: 'حماسي مبهج' },
  { id: 'song-vip', nameAr: 'سيمفونية الملوك', cost: 3000, category: 'ai-song', accentColor: '#EAB308', songDuration: '1:30', songMood: 'فخم ملكي' },
  // Frames
  { id: 'frame-pink', nameAr: 'إطار الورد الوردي', cost: 400, category: 'frame', accentColor: '#FF6B8B', frameId: 'pink-rose' },
  { id: 'frame-emerald', nameAr: 'إطار الزمرد', cost: 800, category: 'frame', accentColor: '#10B981', frameId: 'emerald-glow' },
  { id: 'frame-flame', nameAr: 'إطار اللهب المميز', cost: 1200, category: 'frame', accentColor: '#F97316', frameId: 'flame-vip' },
  { id: 'frame-gold', nameAr: 'إطار التاج الذهبي', cost: 2000, category: 'frame', accentColor: '#F59E0B', frameId: 'gold-crown' },
  { id: 'frame-galaxy', nameAr: 'إطار المجرة الملكي', cost: 3000, category: 'frame', accentColor: '#9333EA', frameId: 'royal-galaxy' },
  { id: 'frame-diamond', nameAr: 'إطار الماس الملكي', cost: 4500, category: 'frame', accentColor: '#38BDF8', frameId: 'royal-diamond' },
];

export const VIP_PRODUCTS: GooglePlayBillingProduct[] = [
  {
    sku: 'business_vip_monthly',
    tierId: 'vip',
    title: 'VIP',
    subtitle: 'المزايا الأساسية للتميز والظهور',
    basePriceUsd: 9.99,
    priceDisplay: '$9.99',
    periodLabel: 'اشتراك شهري',
  },
  {
    sku: 'business_svip_monthly',
    tierId: 'svip',
    title: 'SVIP',
    subtitle: 'أولوية الرسائل والبحث المتقدم المجاني',
    basePriceUsd: 19.99,
    priceDisplay: '$19.99',
    periodLabel: 'اشتراك شهري',
  },
  {
    sku: 'business_ultimate_vip_yearly',
    tierId: 'ultimate',
    title: 'ultimate VIP',
    subtitle: 'فتح 100% من جميع المزايا بلا حدود',
    basePriceUsd: 59.99,
    priceDisplay: '$59.99',
    periodLabel: 'اشتراك شهري · العضوية الملكية الشاملة',
  },
];

export const VIP_FEATURE_ROWS: {
  label: string;
  vip: boolean;
  svip: boolean;
  ultimate: boolean;
}[] = [
  { label: 'شارة VIP المميزة بجانب الاسم', vip: true, svip: true, ultimate: true },
  { label: 'رؤية من زار ملفك الشخصي', vip: true, svip: true, ultimate: true },
  { label: 'التحكم بحالة الاتصال وإخفاء الظهور', vip: true, svip: true, ultimate: true },
  { label: 'تغيير الموقع الجغرافي على الخريطة بلا حدود', vip: true, svip: true, ultimate: true },
  { label: 'مايك غرف مجاني', vip: true, svip: true, ultimate: true },
  { label: 'توسيع حد إنشاء المجموعات القريبة (2 لـ VIP · 3 لـ SVIP و ultimate VIP)', vip: true, svip: true, ultimate: true },
  { label: 'خصم 50% على البحث المتقدم', vip: true, svip: false, ultimate: false },
  { label: 'أولوية ظهور رسائلك في الدردشة', vip: false, svip: true, ultimate: true },
  { label: 'اسم متلألئ ملون في القوائم', vip: false, svip: true, ultimate: true },
  { label: 'بحث متقدم مجاني 100%', vip: false, svip: true, ultimate: true },
  { label: 'عدد أصدقاء وقائمة حظر غير محدودة', vip: false, svip: false, ultimate: true },
  { label: 'إطار حصري بأجنحة متحركة للصورة الشخصية', vip: true, svip: true, ultimate: true },
];

export const INITIAL_VOICE_CHAT_ROOMS: import('../types/app').VoiceChatRoom[] = [];


