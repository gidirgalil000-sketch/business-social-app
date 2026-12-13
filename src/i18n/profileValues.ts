import type { AppLanguage } from './types';
import type { TranslationKey } from './translations';
import { MAP_PRESET_CITIES } from '../utils/geolocation';
import { ALL_COUNTRIES } from '../data/countries';

type TranslatorFn = (key: TranslationKey, vars?: Record<string, string | number>) => string;

const PROFILE_VALUE_KEY_MAP: Record<string, TranslationKey> = {
  // Status
  'على الإنترنت': 'pvStatusOnline',
  'متصل الآن': 'nearbyOnlineNow',
  'نشط': 'nearbyOnlineNow',
  'رسمي': 'contactsOfficialBadge',
  'دبي': 'pvCityDubai',
  'غير محدد': 'locUnspecified',
  'موقع مخصص': 'locCustomLocation',

  // Chat System Statuses & Previews
  'بدأت محادثة جديدة': 'chatNewConversationPreview',
  'تم مسح سجل المحادثة': 'chatHistoryClearedPreview',
  'تم الاحتفاظ بالزجاجة وبدأت المحادثة': 'chatBottleKeptPreview',
  'الآن': 'chatJustNow',
  'رسالة صوتية': 'chatVoiceLabel',
  '🎤 رسالة صوتية': 'chatVoicePreview',
  '📷 صورة': 'chatImagePreview',
  '🎬 فيديو': 'chatVideoPreview',

  // Preferences / Gender
  'ذكر': 'male',
  'أنثى': 'pvGenderFemale',
  'لا أفضلية': 'pvNoPreference',
  'الجميع': 'pvAll',

  // Income
  'أفضل عدم الإفصاح': 'pvIncomePreferNot',

  // Body types
  'نحيف': 'pvBodySlim',
  'متوسط الطول': 'pvBodyAverage',
  'رياضي': 'pvBodyAthletic',
  'ممتلئ': 'pvBodyCurvy',
  'طويل القامة': 'pvBodyTall',

  // Appearance
  'الشرق الاوسط': 'pvAppMiddleEastern',
  'عربي': 'pvAppArab',
  'متوسطي': 'pvAppMediterranean',
  'آسيوي': 'pvAppAsian',
  'أوروبي': 'pvAppEuropean',
  'أفريقي': 'pvAppAfrican',

  // Hair color
  'أسود': 'pvHairBlack',
  'بني داكن': 'pvHairDarkBrown',
  'بني فاتح': 'pvHairLightBrown',
  'أشقر': 'pvHairBlonde',
  'كستنائي': 'pvHairChestnut',
  'رمادي': 'pvHairGray',

  // Eye color
  'بني': 'pvEyeBrown',
  'عسلي': 'pvEyeHazel',
  'أخضر': 'pvEyeGreen',
  'أزرق': 'pvEyeBlue',

  // Relationship
  'أعزب': 'pvRelSingle',
  'أعزب / عزباء': 'pvRelSingle',
  'الوضع معقد': 'pvRelComplicated',
  'متزوج': 'pvRelMarried',
  'مطلق': 'pvRelDivorced',
  'أبحث عن علاقة جادة': 'pvRelSerious',
  'صداقة وتعارف': 'pvRelFriendship',
  'تواصل مهني': 'pvRelNetworking',
  'مرتبط / مرتبطة': 'pvRelTaken',
  'دعم رسمي': 'pvRelOfficialSupport',

  // Children
  'لايوجد': 'pvChildrenNone',
  'نعيش معا': 'pvChildrenTogether',
  'منفصلين': 'pvChildrenSeparate',

  // Yes / No / Sometimes
  'نعم': 'pvYes',
  'لا': 'pvNo',
  'أحياناً': 'pvSometimes',

  // Diet
  'أي شيء': 'pvDietAnything',
  'حلال': 'pvDietHalal',
  'نباتي': 'pvDietVegan',
  'كيتو': 'pvDietKeto',
  'صحي متوازن': 'pvDietHealthy',

  // Education
  'الثانوية العليا': 'pvEduHighSchool',
  'دبلوم': 'pvEduDiploma',
  'بكالوريوس': 'pvEduBachelors',
  'ماجستير': 'pvEduMasters',
  'دكتوراه': 'pvEduPhd',

  // Style
  'مثالي': 'pvStyleIdeal',
  'عصري': 'pvStyleModern',
  'كلاسيكي': 'pvStyleClassic',
  'بسيط': 'pvStyleSimple',

  // Zodiac signs
  'الحمل': 'pvZodiacAries',
  'الثور': 'pvZodiacTaurus',
  'الجوزاء': 'pvZodiacGemini',
  'السرطان': 'pvZodiacCancer',
  'الأسد': 'pvZodiacLeo',
  'العذراء': 'pvZodiacVirgo',
  'الميزان': 'pvZodiacLibra',
  'العقرب': 'pvZodiacScorpio',
  'القوس': 'pvZodiacSagittarius',
  'الجدي': 'pvZodiacCapricorn',
  'الدلو': 'pvZodiacAquarius',
  'الحوت': 'pvZodiacPisces',

  // Personality traits
  'مؤدب': 'pvTraitPolite',
  'بسيطة': 'pvTraitSimple',
  'صادق': 'pvTraitHonest',
  'متفايل': 'pvTraitOptimistic',
  'متفائل': 'pvTraitOptimistic',
  'اجتماعي': 'pvTraitSocial',
  'ممتع': 'pvTraitFun',
  'خجول': 'pvTraitShy',
  'مثقف': 'pvTraitCultured',
  'بارد': 'pvTraitCalm',
  'هادئ': 'pvTraitCalm',
  'رومانسي': 'pvTraitRomantic',
  'بالغ الدقة': 'pvTraitDetail',
  'كريم': 'pvTraitGenerous',
  'متوحد': 'pvTraitIntrovert',
  'صلب': 'pvTraitStrong',
  'منزلي': 'pvTraitHomebody',
  'متردد': 'pvTraitIndecisive',
  'حازم': 'pvTraitDecisive',
  'طبيعي': 'pvTraitNatural',
  'أناني': 'pvTraitSelfish',

  // Hobbies
  'الأفلام': 'pvHobbyMovies',
  'الرياضة': 'pvHobbySports',
  'مشاهدة المباريات الرياضية': 'pvHobbyWatchSports',
  'الموسيقي': 'pvHobbyMusic',
  'الموسيقى': 'pvHobbyMusic',
  'الغناء': 'pvHobbySinging',
  'الطبخ': 'pvHobbyCooking',
  'تذوق الطعام': 'pvHobbyFood',
  'الشراب': 'pvHobbyDrinks',
  'التسوق': 'pvHobbyShopping',
  'شراء الملابس': 'pvHobbyFashion',
  'اتمشي في الهواء الطلق': 'pvHobbyOutdoors',
  'المشي في الهواء الطلق': 'pvHobbyOutdoors',
  'القياده': 'pvHobbyDriving',
  'القيادة': 'pvHobbyDriving',
  'السياحه': 'pvHobbyTravel',
  'السياحة': 'pvHobbyTravel',
  'الفن': 'pvHobbyArt',
  'تعليم المهارات': 'pvHobbySkills',
  'دراسة اللغات': 'pvHobbyLanguages',
  'قراءة': 'pvHobbyReading',
  'القراءة': 'pvHobbyReading',
  'الرسوم المتحركه': 'pvHobbyAnime',
  'الرسوم المتحركة': 'pvHobbyAnime',
  'مشاهدة التلفاز': 'pvHobbyTv',
  'الالعاب': 'pvHobbyGaming',
  'الألعاب': 'pvHobbyGaming',
  'الإنترنت': 'pvHobbyInternet',
  'الرهان': 'pvHobbyBetting',
  'الحيوانات الاليفه': 'pvHobbyPets',
  'الحيوانات الأليفة': 'pvHobbyPets',
  'التجميل والحميه': 'pvHobbyBeauty',
  'التجميل والحمية': 'pvHobbyBeauty',
  'خدمة العملاء': 'pvHobbySupport',
  'أمان المجتمع': 'pvHobbySafety',
  'الدردشة': 'pvHobbyChatting',
  'التعارف': 'pvHobbyDating',
};

const GIFT_KEY_BY_ID_OR_NAME: Record<string, TranslationKey> = {
  // Gift IDs
  'gift-rose': 'giftRose',
  'gift-coffee': 'giftCoffee',
  'gift-heart': 'giftHeart',
  'gift-perfume': 'giftPerfume',
  'gift-bouquet': 'giftBouquet',
  'gift-watch': 'giftWatch',
  'gift-ring': 'giftRing',
  'gift-crown': 'giftCrown',
  'gift-car': 'giftCar',
  'gift-yacht': 'giftYacht',
  'gift-palace': 'giftPalace',
  'gift-rocket': 'giftRocket',
  'song-romance': 'songRomance',
  'song-oud': 'songOud',
  'song-party': 'songParty',
  'song-vip': 'songVip',
  'frame-pink': 'framePink',
  'frame-emerald': 'frameEmerald',
  'frame-flame': 'frameFlame',
  'frame-gold': 'frameGold',
  'frame-galaxy': 'frameGalaxy',
  'frame-diamond': 'frameDiamond',

  // Canonical Arabic names stored in Firestore/state
  'وردة حمراء': 'giftRose',
  'قهوة عربية': 'giftCoffee',
  'قلب متألق': 'giftHeart',
  'عطر فاخر': 'giftPerfume',
  'باقة ملكية': 'giftBouquet',
  'ساعة ذهبية': 'giftWatch',
  'خاتم ألماس': 'giftRing',
  'تاج الفخامة': 'giftCrown',
  'سيارة رياضية': 'giftCar',
  'يخت خاص': 'giftYacht',
  'قصر الأحلام': 'giftPalace',
  'صاروخ النجوم': 'giftRocket',
  'أغنية نسيم الليل': 'songRomance',
  'معزوفة عود شرقي': 'songOud',
  'إيقاع السعادة': 'songParty',
  'سيمفونية الملوك': 'songVip',
  'إطار الورد الوردي': 'framePink',
  'إطار الزمرد': 'frameEmerald',
  'إطار اللهب المميز': 'frameFlame',
  'إطار التاج الذهبي': 'frameGold',
  'إطار المجرة الملكي': 'frameGalaxy',
  'إطار الماس الملكي': 'frameDiamond',
};

export function translateGiftName(
  giftIdOrName: string | undefined | null,
  t: TranslatorFn,
  fallbackName?: string
): string {
  const candidates = [giftIdOrName, fallbackName].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    const key = GIFT_KEY_BY_ID_OR_NAME[trimmed];
    if (key) return t(key);
  }
  return fallbackName || giftIdOrName || '';
}

const EXTRA_CITY_EN_MAP: Record<string, string> = {
  'عمان': 'Amman',
  'جبيل': 'Byblos',
  'الجهراء': 'Al Jahra',
  'الخور': 'Al Khor',
  'لوسيل': 'Lusail',
  'المحرق': 'Muharraq',
  'الرفاع': 'Riffa',
  'صحار': 'Sohar',
  'نزوى': 'Nizwa',
  'الخليل': 'Hebron',
  'قسنطينة': 'Constantine',
  'عنابة': 'Annaba',
  'صفاقس': 'Sfax',
  'بنزرت': 'Bizerte',
  'مصراتة': 'Misrata',
  'تعز': 'Taiz',
  'حضرموت': 'Hadhramaut',
  'أم درمان': 'Omdurman',
  'بورتسودان': 'Port Sudan',
  'إزمير': 'Izmir',
  'أنطاليا': 'Antalya',
  'غازي عنتاب': 'Gaziantep',
  'فرانكفورت': 'Frankfurt',
  'هامبورغ': 'Hamburg',
  'مانشستر': 'Manchester',
  'برمنغهام': 'Birmingham',
  'ليفربول': 'Liverpool',
  'ليون': 'Lyon',
  'مارسيليا': 'Marseille',
  'نيس': 'Nice',
  'لوس أنجلوس': 'Los Angeles',
  'شيكاغو': 'Chicago',
  'ديترويت': 'Detroit',
  'مونتريال': 'Montreal',
  'أوتاوا': 'Ottawa',
  'فانكوفر': 'Vancouver',
  'الرياض': 'Riyadh',
  'جدة': 'Jeddah',
  'القاهرة': 'Cairo',
  'دمشق': 'Damascus',
  'بيروت': 'Beirut',
  'بغداد': 'Baghdad',
  'الكويت': 'Kuwait',
};

const PRESET_CITY_EN_BY_AR: Record<string, string> = {
  ...Object.fromEntries(MAP_PRESET_CITIES.map((c) => [c.nameAr, c.nameEn])),
  ...EXTRA_CITY_EN_MAP,
};

const PRESET_CITY_AR_BY_EN: Record<string, string> = {
  ...Object.fromEntries(MAP_PRESET_CITIES.map((c) => [c.nameEn.toLowerCase(), c.nameAr])),
  ...Object.fromEntries(
    Object.entries(EXTRA_CITY_EN_MAP).map(([ar, en]) => [en.toLowerCase(), ar])
  ),
};

const HAIR_OVERRIDE_KEYS: Record<string, TranslationKey> = {
  'أسود': 'pvHairBlack',
};

const EYE_OVERRIDE_KEYS: Record<string, TranslationKey> = {
  'أسود': 'pvHairBlack',
};

const STYLE_OVERRIDE_KEYS: Record<string, TranslationKey> = {
  'رياضي': 'pvStyleSporty',
};

export function translateProfileValue(
  rawValue: string | undefined | null,
  t: TranslatorFn,
  fieldHint?: 'hairColor' | 'eyeColor' | 'styleType'
): string {
  if (!rawValue) return '';
  const trimmed = rawValue.trim();
  if (!trimmed) return '';

  if (fieldHint === 'hairColor' && HAIR_OVERRIDE_KEYS[trimmed]) {
    return t(HAIR_OVERRIDE_KEYS[trimmed]);
  }
  if (fieldHint === 'eyeColor' && EYE_OVERRIDE_KEYS[trimmed]) {
    return t(EYE_OVERRIDE_KEYS[trimmed]);
  }
  if (fieldHint === 'styleType' && STYLE_OVERRIDE_KEYS[trimmed]) {
    return t(STYLE_OVERRIDE_KEYS[trimmed]);
  }

  const key = PROFILE_VALUE_KEY_MAP[trimmed];
  return key ? t(key) : rawValue;
}

export function translateLocationLabel(
  rawValue: string | undefined | null,
  t: TranslatorFn,
  language: AppLanguage
): string {
  if (!rawValue) return '';
  const trimmed = rawValue.trim();
  if (!trimmed) return '';

  // Handle compound "City - Country" group region headers
  if (trimmed.includes(' - ')) {
    const parts = trimmed.split(' - ').map((part) => translateLocationLabel(part, t, language));
    return parts.join(' - ');
  }

  const sysKey = PROFILE_VALUE_KEY_MAP[trimmed];
  if (sysKey) {
    return t(sysKey);
  }

  if (language === 'ar') {
    const matchedArCity = PRESET_CITY_AR_BY_EN[trimmed.toLowerCase()];
    if (matchedArCity) return matchedArCity;
    const matchedArCountry = ALL_COUNTRIES.find(
      (c) => c.nameEn.toLowerCase() === trimmed.toLowerCase()
    );
    if (matchedArCountry) return matchedArCountry.nameAr;
    return rawValue;
  }

  const matchedEnCity = PRESET_CITY_EN_BY_AR[trimmed];
  if (matchedEnCity) return matchedEnCity;

  const matchedCountry = ALL_COUNTRIES.find((c) => c.nameAr === trimmed);
  if (matchedCountry) return matchedCountry.nameEn;

  return rawValue;
}

export function translateChatSystemText(
  rawValue: string | undefined | null,
  t: TranslatorFn
): string {
  if (!rawValue) return '';
  const trimmed = rawValue.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('🎁 أرسل ')) {
    const giftPart = trimmed.slice('🎁 أرسل '.length).trim();
    const localizedGift = translateGiftName(giftPart, t, giftPart);
    return `🎁 ${t('chatSentGiftPreview', { gift: localizedGift })}`;
  }

  const key = PROFILE_VALUE_KEY_MAP[trimmed];
  return key ? t(key) : rawValue;
}

