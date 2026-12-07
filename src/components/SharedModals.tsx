import React, { useState } from 'react';
import { UserProfile, VipTierId } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { isOnlineStatusHidden } from '../services/firebaseService';
import {
  X,
  MessageCircle,
  Gift,
  Heart,
  UserPlus,
  UserCheck,
  ShieldAlert,
  Ban,
  MapPin,
  Camera,
  Users,
  CheckCircle2,
  Ruler,
  Sparkles,
  Flag,
} from 'lucide-react';

import { getDisplaySubscriptionCount } from '../utils/vipPriority';

export const VipBadge: React.FC<{
  tier: VipTierId;
  compact?: boolean;
  subscriptionCount?: number;
  showCount?: boolean;
}> = ({ tier, compact, subscriptionCount, showCount = true }) => {
  if (tier === 'none') return null;
  const count = showCount ? getDisplaySubscriptionCount(tier, subscriptionCount) : 0;

  if (tier === 'vip') {
    return (
      <span
        dir="ltr"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-gradient-to-r from-emerald-500 to-lime-500 text-white whitespace-nowrap shrink-0 tabular-nums leading-none shadow-2xs"
      >
        <span>VIP</span>
        {count > 0 && (
          <span className="px-1 py-[1px] rounded bg-white/25 text-[9.5px] font-black leading-none">
            {count}
          </span>
        )}
      </span>
    );
  }
  if (tier === 'svip') {
    return (
      <span
        dir="ltr"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-red-500 text-white whitespace-nowrap shrink-0 tabular-nums leading-none shadow-2xs"
      >
        <span>SVIP</span>
        {count > 0 && (
          <span className="px-1 py-[1px] rounded bg-white/25 text-[9.5px] font-black leading-none">
            {count}
          </span>
        )}
      </span>
    );
  }
  return (
    <span
      dir="ltr"
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-gradient-to-r from-neutral-900 via-amber-800 to-amber-500 text-amber-200 border border-amber-400/60 whitespace-nowrap shrink-0 tabular-nums leading-none shadow-2xs"
    >
      <span>{compact ? 'UVIP' : 'ultimate VIP'}</span>
      {count > 0 && (
        <span className="px-1 py-[1px] rounded bg-amber-300/20 text-amber-100 text-[9.5px] font-black leading-none">
          {count}
        </span>
      )}
    </span>
  );
};

export const AgeGenderBadge: React.FC<{ gender: 'male' | 'female'; age: number }> = ({
  gender,
  age,
}) => {
  const isMale = gender === 'male';
  return (
    <span
      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-bold text-white tabular-nums whitespace-nowrap shrink-0"
      style={{ backgroundColor: isMale ? '#4A90E2' : '#FF5C8A' }}
    >
      <span>{age}</span>
      <span>{isMale ? '♂' : '♀'}</span>
    </span>
  );
};

interface UserProfileModalProps {
  user: UserProfile | null;
  isFriend: boolean;
  isLiked: boolean;
  isBlocked: boolean;
  onClose: () => void;
  onStartChat: (user: UserProfile) => void;
  onOpenGift: (user: UserProfile) => void;
  onToggleFriend: (userId: string) => void;
  onToggleLike: (userId: string) => void;
  onToggleBlock: (userId: string) => void;
  onReport: (user: UserProfile, reason: string) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  isFriend,
  isLiked,
  isBlocked,
  onClose,
  onStartChat,
  onOpenGift,
  onToggleFriend,
  onToggleLike,
  onToggleBlock,
  onReport,
}) => {
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState('محتوى غير لائق أو إزعاج');

  if (!user) return null;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-b from-[#FF6B8B] to-[#FF8FA6] px-5 pt-4 pb-12 text-white">
          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReportBox((v) => !v)}
                className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                aria-label="إبلاغ"
              >
                <Flag className="w-4 h-4" />
              </button>
              <button
                onClick={() => onToggleBlock(user.id)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isBlocked ? 'bg-red-600 text-white' : 'bg-white/20 hover:bg-white/30'
                }`}
                aria-label={isBlocked ? 'إلغاء الحظر' : 'حظر المستخدم'}
              >
                <Ban className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 pb-6 -mt-10 overflow-y-auto no-scrollbar">
          <div className="flex flex-col items-center text-center">
            <AvatarWithFrame
              src={user.avatar}
              name={user.name}
              frame={user.frame}
              vipTier={user.vipTier}
              size="xl"
              online={
                !isOnlineStatusHidden(user) &&
                Boolean(user.isOfficialSupport || user.isOnline === true || user.online)
              }
              isOfficialSupport={user.isOfficialSupport}
            />
            <div className="mt-3 flex flex-col items-center gap-1.5">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <h3 className="text-xl font-bold text-neutral-900 dark:text-white">{user.name}</h3>
                <VipBadge tier={user.vipTier} subscriptionCount={user.subscriptionCount} />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <CountryFlag code={user.countryCode} flag={user.countryFlag} size="md" />
                <AgeGenderBadge gender={user.gender} age={user.age} />
              </div>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 tabular-nums">
              ID: {user.numericId} · {user.city}، {user.countryNameAr} · {user.distanceLabel}
            </p>
            <p className="mt-3 text-sm text-neutral-700 dark:text-neutral-200 leading-relaxed">
              {user.bio}
            </p>
          </div>

          {showReportBox && (
            <div className="mt-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
              <p className="text-xs font-bold text-rose-700 dark:text-rose-300 mb-2">
                الإبلاغ عن {user.name}
              </p>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full text-xs p-2 rounded-xl bg-white dark:bg-[#121212] border border-rose-200 dark:border-rose-800 text-neutral-800 dark:text-neutral-100 mb-2"
              >
                <option value="محتوى غير لائق أو إزعاج">محتوى غير لائق أو إزعاج</option>
                <option value="حساب مزيف أو انتحال شخصية">حساب مزيف أو انتحال شخصية</option>
                <option value="مخالفة معايير سلامة الأطفال (CSAE)">
                  مخالفة معايير سلامة الأطفال (CSAE)
                </option>
                <option value="احتيال أو رسائل عشوائية">احتيال أو رسائل عشوائية</option>
              </select>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    onReport(user, reportReason);
                    setShowReportBox(false);
                  }}
                  className="flex-1 py-2 rounded-xl bg-[#FF4D4F] text-white text-xs font-bold"
                >
                  إرسال البلاغ
                </button>
                <button
                  onClick={() => setShowReportBox(false)}
                  className="px-4 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2 text-center bg-neutral-50 dark:bg-[#121212] p-3 rounded-2xl">
            <div>
              <div className="text-[11px] text-neutral-400">البرج</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 flex items-center justify-center gap-1">
                <Sparkles className="w-3 h-3 text-[#FF6B8B]" />
                {user.zodiac}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-400">الطول</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 tabular-nums flex items-center justify-center gap-1">
                <Ruler className="w-3 h-3 text-[#FF6B8B]" />
                {user.heightCm} سم
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-400">الحالة</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 truncate">
                {user.relationship}
              </div>
            </div>
          </div>

          {user.interests.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-bold text-neutral-500 dark:text-neutral-400 mb-1.5">
                الاهتمامات
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-neutral-600 dark:text-neutral-300">
                {user.interests.map((item, idx) => (
                  <span key={item}>
                    {item}
                    {idx < user.interests.length - 1 ? ' · ' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-4 gap-2">
            <button
              onClick={() => {
                onClose();
                onStartChat(user);
              }}
              className="col-span-2 py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>دردشة الآن</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenGift(user);
              }}
              className="py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold text-xs flex flex-col items-center justify-center gap-0.5"
            >
              <Gift className="w-4 h-4" />
              <span>هدية</span>
            </button>
            <button
              onClick={() => onToggleLike(user.id)}
              className={`py-3 rounded-2xl font-bold text-xs flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isLiked
                  ? 'bg-rose-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-white' : ''}`} />
              <span>{isLiked ? 'أعجبك' : 'إعجاب'}</span>
            </button>
          </div>

          <button
            onClick={() => onToggleFriend(user.id)}
            className={`mt-2.5 w-full py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
              isFriend
                ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
            }`}
          >
            {isFriend ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{isFriend ? 'في قائمة الأصدقاء' : 'إضافة إلى الأصدقاء'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export type PermissionKind = 'location' | 'cameraMic' | 'contacts';

interface PermissionModalProps {
  kind: PermissionKind | null;
  onAllow: (kind: PermissionKind) => void;
  onSkip: (kind: PermissionKind) => void;
}

export const PermissionModal: React.FC<PermissionModalProps> = ({ kind, onAllow, onSkip }) => {
  if (!kind) return null;

  const config = {
    location: {
      icon: <MapPin className="w-8 h-8 text-[#FF6B8B]" />,
      title: 'السماح بالوصول إلى الموقع الجغرافي',
      body: 'يستخدم تطبيق بزنس (Business) موقعك التقريبي لعرض المسافة بينك وبين الأشخاص والمجموعات القريبة منك بدقة دون مشاركة عنوانك الدقيق.',
      cta: 'السماح بالموقع',
    },
    cameraMic: {
      icon: <Camera className="w-8 h-8 text-[#FF6B8B]" />,
      title: 'السماح بالكاميرا والميكروفون',
      body: 'نحتاج إلى إذن الكاميرا والميكروفون لإجراء مكالمات الصوت والفيديو المباشرة وتسجيل الرسائل الصوتية وإرسال الصور في الدردشة.',
      cta: 'السماح بالكاميرا والميكروفون',
    },
    contacts: {
      icon: <Users className="w-8 h-8 text-[#FF6B8B]" />,
      title: 'مزامنة جهات الاتصال (+50P مكافأة)',
      body: 'اعثر على أصدقائك المسجلين في بزنس (Business) وادعُ جهات اتصالك لتحصل فوراً على +50 نقطة في محفظتك!',
      cta: 'مزامنة والحصول على +50P',
    },
  }[kind];

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-6 text-center shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-[#FF6B8B]/10 flex items-center justify-center mx-auto mb-4">
          {config.icon}
        </div>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-white">{config.title}</h3>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
          {config.body}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => onAllow(kind)}
            className="w-full py-3 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] text-white font-bold text-sm transition-colors"
          >
            {config.cta}
          </button>
          <button
            onClick={() => onSkip(kind)}
            className="w-full py-2.5 rounded-2xl text-neutral-500 dark:text-neutral-400 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            ليس الآن
          </button>
        </div>
      </div>
    </div>
  );
};

export type LegalDocKind = 'eula' | 'privacy' | 'csae';

export const LegalDocModal: React.FC<{
  doc: LegalDocKind | null;
  onClose: () => void;
}> = ({ doc, onClose }) => {
  if (!doc) return null;

  const docs = {
    eula: {
      title: 'اتفاقية ترخيص المستخدم النهائي (EULA) وشروط الاستخدام',
      content: [
        'مرحباً بك في تطبيق بزنس (Business). باستخدامك للتطبيق فإنك تقرّ بأن عمرك لا يقل عن 18 عاماً.',
        'يُمنع منعاً باتاً نشر أي محتوى مسيء، عنيف، إباحي، أو ينطوي على خطاب كراهية أو تحرش أو انتحال شخصية.',
        'يحتفظ فريق الإشراف في بزنس بالحق في تعليق أو حذف أي حساب يخالف قواعد المجتمع فوراً دون إشعار مسبق.',
        'تتوفر أدوات الإبلاغ والحظر داخل كل ملف شخصي وغرفة دردشة لضمان بيئة تواصل آمنة ومحترمة.',
      ],
    },
    privacy: {
      title: 'سياسة الخصوصية وحماية البيانات',
      content: [
        'نحن نحترم خصوصيتك في تطبيق بزنس (Business) ونلتزم بحماية بياناتك الشخصية وفق متطلبات متجر Google Play.',
        'تُستخدم بيانات الموقع الجغرافي لحساب المسافة التقريبية فقط، ويمكنك إيقاف الأذونات في أي وقت من إعدادات جهازك.',
        'لا نبيع بياناتك الشخصية لأي طرف ثالث. يمكنك طلب حذف حسابك وجميع بياناتك نهائياً من قائمة الإعدادات.',
      ],
    },
    csae: {
      title: 'معايير سلامة الأطفال (سياسة عدم التسامح المطلق CSAE)',
      content: [
        'تطبيق بزنس (Business) مخصص حصرياً للبالغين بعمر 18 عاماً فما فوق، ويطبق سياسة عدم التسامح المطلق تجاه أي استغلال أو إساءة جنسية للأطفال (CSAE).',
        'يتم حظر أي مستخدم يشتبه في كونه قاصراً أو يحاول استغلال القاصرين فوراً وإبلاغ الجهات المختصة.',
        'يمكن لأي مستخدم الإبلاغ عن أي مخالفة عبر زر (!) داخل البطاقات أو عبر حساب الدعم الرسمي (Support).',
      ],
    },
  }[doc];

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl max-h-[82dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-[#FF6B8B]">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{docs.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
          >
            <X className="w-4 h-4 text-neutral-600 dark:text-neutral-300" />
          </button>
        </div>
        <div className="py-4 space-y-3 overflow-y-auto text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
          {docs.content.map((p, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#FF6B8B] shrink-0 mt-0.5" />
              <p>{p}</p>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-[#FF6B8B] text-white font-bold text-sm"
        >
          فهمت
        </button>
      </div>
    </div>
  );
};
