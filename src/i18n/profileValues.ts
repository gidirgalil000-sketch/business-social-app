import type { TranslationKey } from './translations';

type TranslatorFn = (key: TranslationKey, vars?: Record<string, string | number>) => string;

const PROFILE_VALUE_KEY_MAP: Record<string, TranslationKey> = {
  // Status
  'على الإنترنت': 'pvStatusOnline',
  'متصل الآن': 'nearbyOnlineNow',
  'نشط': 'nearbyOnlineNow',
  'رسمي': 'contactsOfficialBadge',
  'دبي': 'pvCityDubai',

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
