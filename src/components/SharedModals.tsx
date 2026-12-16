import React, { useEffect, useState } from 'react';
import { UserProfile, VipTierId } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { isUserActivelyOnline } from '../services/firebaseService';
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
  Check,
  CheckCircle2,
  Ruler,
  Sparkles,
  Flag,
} from 'lucide-react';

import { getDisplaySubscriptionCount } from '../utils/vipPriority';
import { getLocalizedCountryName } from '../data/countries';
import { useI18n } from '../i18n';
import { translateProfileValue } from '../i18n/profileValues';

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
  onReport: (user: UserProfile, reason: string, details?: string) => void;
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
  const { t, dir, isRtl } = useI18n();
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportConfirmed, setReportConfirmed] = useState(false);

  useEffect(() => {
    setShowReportBox(false);
    setReportReason('');
    setReportDetails('');
    setReportConfirmed(false);
  }, [user?.id]);

  useEffect(() => {
    if (!reportConfirmed) return;
    const timer = window.setTimeout(() => setReportConfirmed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [reportConfirmed]);

  if (!user) return null;

  const countryLabel = getLocalizedCountryName(user.countryCode, user.countryNameAr, isRtl);
  const effectiveReportReason = reportReason || t('reportReasonInappropriate');

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] px-5 pt-4 pb-12 text-white">
          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
              aria-label={t('close')}
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReportBox((v) => !v)}
                className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                aria-label={t('reportAction')}
              >
                <Flag className="w-4 h-4" />
              </button>
              <button
                onClick={() => onToggleBlock(user.id)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isBlocked ? 'bg-red-600 text-white' : 'bg-white/20 hover:bg-white/30'
                }`}
                aria-label={isBlocked ? t('unblockAction') : t('blockAction')}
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
              hasCustomStoreFrame={user.hasCustomStoreFrame}
              size="xl"
              online={isUserActivelyOnline(user)}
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
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 tabular-nums leading-snug">
              ID: {user.numericId} · {user.city}
              {countryLabel ? `, ${countryLabel}` : ''}
              {user.distanceLabel ? ` · ${user.distanceLabel}` : ''}
            </p>
            <p className="mt-3 text-sm text-neutral-700 dark:text-neutral-200 leading-relaxed">
              {user.bio}
            </p>
          </div>

          {showReportBox && (
            <div className="mt-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 space-y-2.5">
              <p className="text-xs font-bold text-rose-700 dark:text-rose-300 leading-snug">
                {t('reportTitle', { name: user.name })}
              </p>
              <select
                value={effectiveReportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl bg-white dark:bg-[#121212] border border-rose-200 dark:border-rose-800 text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-[#FF4D4F]"
              >
                <option value={t('reportReasonInappropriate')}>{t('reportReasonInappropriate')}</option>
                <option value={t('reportReasonInappropriatePhoto')}>{t('reportReasonInappropriatePhoto')}</option>
                <option value={t('reportReasonFake')}>{t('reportReasonFake')}</option>
                <option value={t('reportReasonCsae')}>{t('reportReasonCsae')}</option>
                <option value={t('reportReasonSpam')}>{t('reportReasonSpam')}</option>
              </select>
              <div>
                <label className="block text-[11px] font-bold text-rose-700 dark:text-rose-300 mb-1 leading-snug">
                  تفاصيل إضافية (اختياري)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="اشرح المشكلة أو أضف أي تفاصيل تساعدنا في المراجعة..."
                  className="w-full text-xs p-2.5 rounded-xl bg-white dark:bg-[#121212] border border-rose-200 dark:border-rose-800 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-[#FF4D4F] resize-none leading-relaxed"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const trimmedDetails = reportDetails.trim();
                    onReport(
                      user,
                      effectiveReportReason,
                      trimmedDetails ? trimmedDetails : undefined
                    );
                    setReportDetails('');
                    setShowReportBox(false);
                    setReportConfirmed(true);
                  }}
                  className="flex-1 py-2 rounded-xl bg-[#FF4D4F] hover:bg-[#e53e40] text-white text-xs font-bold leading-snug transition-colors"
                >
                  {t('reportSubmitBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReportBox(false);
                    setReportDetails('');
                  }}
                  className="px-4 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100 leading-snug"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

          {reportConfirmed && !showReportBox && (
            <div className="mt-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5 text-emerald-800 dark:text-emerald-200">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="flex-1 text-xs font-bold leading-relaxed">
                تم استلام بلاغك بنجاح، ستتم مراجعته واتخاذ الإجراء اللازم خلال 24 ساعة
              </p>
              <button
                type="button"
                onClick={() => setReportConfirmed(false)}
                className="text-emerald-600/70 hover:text-emerald-800 dark:text-emerald-300/70 shrink-0"
                aria-label={t('close')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2 text-center bg-neutral-50 dark:bg-[#121212] p-3 rounded-2xl">
            <div>
              <div className="text-[11px] text-neutral-400">{t('profileZodiacLabel')}</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 flex items-center justify-center gap-1 leading-snug">
                <Sparkles className="w-3 h-3 text-[#FB176C] shrink-0" />
                <span>{user.zodiac}</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-400">{t('profileHeightLabel')}</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 tabular-nums flex items-center justify-center gap-1 leading-snug">
                <Ruler className="w-3 h-3 text-[#FB176C] shrink-0" />
                <span>
                  {user.heightRange ||
                    (user.heightCm > 0 ? `${user.heightCm} ${t('profileCmUnit')}` : t('editNotSet'))}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-400">{t('profileStatusLabel')}</div>
              <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 truncate leading-snug">
                {user.relationship ? translateProfileValue(user.relationship, t) : t('editNotSet')}
              </div>
            </div>
          </div>

          {user.interests.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-bold text-neutral-500 dark:text-neutral-400 mb-1.5 leading-snug">
                {t('profileInterestsLabel')}
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {user.interests.map((item, idx) => (
                  <span key={item}>
                    {translateProfileValue(item, t)}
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
              className="col-span-2 py-3 px-2 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all leading-snug"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t('profileChatNowBtn')}</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenGift(user);
              }}
              className="py-3 px-1 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold text-xs flex flex-col items-center justify-center gap-0.5 leading-snug"
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>{t('profileGiftBtn')}</span>
            </button>
            <button
              onClick={() => onToggleLike(user.id)}
              className={`py-3 px-1 rounded-2xl font-bold text-xs flex flex-col items-center justify-center gap-0.5 transition-colors leading-snug ${
                isLiked
                  ? 'bg-rose-500 text-white'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
              }`}
            >
              <Heart className={`w-4 h-4 shrink-0 ${isLiked ? 'fill-white' : ''}`} />
              <span>{isLiked ? t('profileLikedBtn') : t('profileLikeBtn')}</span>
            </button>
          </div>

          <button
            onClick={() => onToggleFriend(user.id)}
            className={`mt-2.5 w-full py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors leading-snug ${
              isFriend
                ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
            }`}
          >
            {isFriend ? <UserCheck className="w-4 h-4 shrink-0" /> : <UserPlus className="w-4 h-4 shrink-0" />}
            <span>{isFriend ? t('profileInFriendsBtn') : t('profileAddFriendBtn')}</span>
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
  const { t, dir } = useI18n();
  if (!kind) return null;

  const config = {
    location: {
      icon: <MapPin className="w-8 h-8 text-[#FB176C]" />,
      title: t('permLocationTitle'),
      body: t('permLocationBody'),
      cta: t('permLocationCta'),
    },
    cameraMic: {
      icon: <Camera className="w-8 h-8 text-[#FB176C]" />,
      title: t('permCameraMicTitle'),
      body: t('permCameraMicBody'),
      cta: t('permCameraMicCta'),
    },
    contacts: {
      icon: <Users className="w-8 h-8 text-[#FB176C]" />,
      title: t('permContactsTitle'),
      body: t('permContactsBody'),
      cta: t('permContactsCta'),
    },
  }[kind];

  return (
    <div dir={dir} className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-6 text-center shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-[#FB176C]/10 flex items-center justify-center mx-auto mb-4">
          {config.icon}
        </div>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-white leading-snug">{config.title}</h3>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
          {config.body}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => onAllow(kind)}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-bold text-sm transition-all leading-snug"
          >
            {config.cta}
          </button>
          <button
            onClick={() => onSkip(kind)}
            className="w-full py-2.5 rounded-2xl text-neutral-500 dark:text-neutral-400 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors leading-snug"
          >
            {t('permNotNow')}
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
  const { t, dir } = useI18n();
  if (!doc) return null;

  const docs = {
    eula: {
      title: t('legalEulaTitle'),
      content: [t('legalEulaP1'), t('legalEulaP2'), t('legalEulaP3'), t('legalEulaP4')],
    },
    privacy: {
      title: t('legalPrivacyTitle'),
      content: [t('legalPrivacyP1'), t('legalPrivacyP2'), t('legalPrivacyP3')],
    },
    csae: {
      title: t('legalCsaeTitle'),
      content: [t('legalCsaeP1'), t('legalCsaeP2'), t('legalCsaeP3')],
    },
  }[doc];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl max-h-[82dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2 text-[#FB176C] min-w-0">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">{docs.title}</h3>
          </div>
          <button
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 text-neutral-600 dark:text-neutral-300" />
          </button>
        </div>
        <div className="py-4 space-y-3 overflow-y-auto text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
          {docs.content.map((p, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#FB176C] shrink-0 mt-0.5" />
              <p>{p}</p>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-bold text-sm transition-all leading-snug"
        >
          {t('legalUnderstoodBtn')}
        </button>
      </div>
    </div>
  );
};
