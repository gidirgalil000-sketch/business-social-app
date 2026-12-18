import React, { useState, useMemo, useEffect, useRef } from 'react';
import { UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { GiftIllustration } from './GiftArt';
import { formatSmartLastSeen, isOnlineStatusHidden, isUserActivelyOnline } from '../services/firebaseService';
import { getLocalizedCountryName } from '../data/countries';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { optimizeCloudinaryImageUrl } from '../utils/cloudinary';
import { buildScopedPhotoKey, getPhotoKey } from '../utils/photoKey';
import { useI18n } from '../i18n';
import {
  translateGiftName,
  translateLocationLabel,
  translateProfileValue,
} from '../i18n/profileValues';
import {
  ArrowRight,
  Ban,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Gift,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  Instagram,
  MapPin,
  MessageCircle,
  Mic,
  Pause,
  Pencil,
  Play,
  Ruler,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
  Flame,
} from 'lucide-react';

interface UserProfileScreenProps {
  user: UserProfile | null;
  isOwnProfile?: boolean;
  isFriend: boolean;
  isLiked: boolean;
  isBlocked: boolean;
  likedPhotoScopedKeys?: ReadonlySet<string> | string[];
  ownPhotoLikeCounts?: Record<string, number>;
  onClose: () => void;
  onStartChat: (user: UserProfile) => void;
  onOpenGift: (user: UserProfile) => void;
  onToggleFriend: (userId: string) => void;
  onToggleLike: (userId: string) => void;
  onTogglePhotoLike?: (user: UserProfile, photoUrl: string) => void;
  onToggleBlock: (userId: string) => void;
  onReport: (user: UserProfile, reason: string, details?: string) => void;
  onEditOwnProfile?: () => void;
}

function isRenderableImageUrl(src: string): boolean {
  return src.startsWith('/') || src.startsWith('http') || src.startsWith('data:');
}

export const UserProfileScreen: React.FC<UserProfileScreenProps> = ({
  user,
  isOwnProfile = false,
  isFriend,
  isLiked,
  isBlocked,
  likedPhotoScopedKeys,
  ownPhotoLikeCounts,
  onClose,
  onStartChat,
  onOpenGift,
  onToggleFriend,
  onToggleLike,
  onTogglePhotoLike,
  onToggleBlock,
  onReport,
  onEditOwnProfile,
}) => {
  const { t, dir, isRtl, language } = useI18n();
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroDragOffsetX, setHeroDragOffsetX] = useState(0);
  const heroTouchStartRef = useRef<{ x: number; y: number; horizontalLocked: boolean } | null>(null);
  const heroLastSwipeEndMsRef = useRef(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxDragOffsetX, setLightboxDragOffsetX] = useState(0);
  const lightboxTouchStartRef = useRef<{ x: number; y: number; horizontalLocked: boolean } | null>(
    null
  );
  const lightboxLastSwipeEndMsRef = useRef(0);
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportConfirmed, setReportConfirmed] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const [isPlayingVoiceIntro, setIsPlayingVoiceIntro] = useState(false);
  const [voiceIntroCurrentSec, setVoiceIntroCurrentSec] = useState(0);
  const voiceIntroAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopVoiceIntroAudio = () => {
    if (voiceIntroAudioRef.current) {
      try {
        voiceIntroAudioRef.current.pause();
        voiceIntroAudioRef.current.currentTime = 0;
        voiceIntroAudioRef.current.src = '';
      } catch {
        // ignore
      }
      voiceIntroAudioRef.current = null;
    }
    setIsPlayingVoiceIntro(false);
    setVoiceIntroCurrentSec(0);
  };

  useEffect(() => {
    setShowReportBox(false);
    setReportReason('');
    setReportDetails('');
    setReportConfirmed(false);
    stopVoiceIntroAudio();
    return () => {
      stopVoiceIntroAudio();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!reportConfirmed) return;
    const timer = window.setTimeout(() => setReportConfirmed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [reportConfirmed]);

  useEffect(() => {
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const galleryPhotos = useMemo(() => {
    if (!user) return [];
    const raw = [...(user.photos || []), user.avatar].filter(
      (src) => typeof src === 'string' && src.trim().length > 0 && isRenderableImageUrl(src)
    );
    return Array.from(new Set(raw));
  }, [user]);

  useRegisterBackHandler(lightboxIndex !== null, () => setLightboxIndex(null), 90);
  useRegisterBackHandler(Boolean(user), onClose, 80);

  if (!user) return null;

  const safeHeroIndex =
    galleryPhotos.length > 0 ? Math.min(heroIndex, galleryPhotos.length - 1) : 0;
  const currentHeroPhoto = galleryPhotos[safeHeroIndex] || null;
  const hasLikedPhotoKey = (photoUrl: string): boolean => {
    if (!likedPhotoScopedKeys) return false;
    const scopedKey = buildScopedPhotoKey(user.id, photoUrl);
    if (!scopedKey) return false;
    return Array.isArray(likedPhotoScopedKeys)
      ? likedPhotoScopedKeys.includes(scopedKey)
      : likedPhotoScopedKeys.has(scopedKey);
  };
  const goPrevHero = () => {
    if (galleryPhotos.length <= 1) return;
    setHeroIndex((prev) => (prev - 1 + galleryPhotos.length) % galleryPhotos.length);
  };
  const goNextHero = () => {
    if (galleryPhotos.length <= 1) return;
    setHeroIndex((prev) => (prev + 1) % galleryPhotos.length);
  };
  const hideOnline = isOnlineStatusHidden(user);
  const activeTs = user.lastActiveMs ?? user.lastSeenMs;
  const visibleOnline = Boolean(user.isOfficialSupport || isUserActivelyOnline(user, presenceNowMs));
  const showDistance = user.privacySettings?.showDistance ?? true;
  const showAge = user.privacySettings?.showAge ?? true;
  const countryLabel = getLocalizedCountryName(user.countryCode, user.countryNameAr, isRtl);
  const effectiveReportReason = reportReason || t('reportReasonInappropriate');
  const voiceIntroUrl = (user.voiceIntroUrl ?? user.linkedAccounts?.voiceIntroUrl ?? '').trim();
  const voiceIntroSec =
    user.voiceIntroSec ?? user.linkedAccounts?.voiceIntroSec ?? null;

  const handleToggleVoiceIntro = async () => {
    if (!voiceIntroUrl) return;
    if (isPlayingVoiceIntro && voiceIntroAudioRef.current) {
      stopVoiceIntroAudio();
      return;
    }
    stopVoiceIntroAudio();
    try {
      const audio = new Audio(voiceIntroUrl);
      voiceIntroAudioRef.current = audio;
      audio.ontimeupdate = () => {
        setVoiceIntroCurrentSec(Math.floor(audio.currentTime || 0));
      };
      audio.onended = () => {
        setIsPlayingVoiceIntro(false);
        setVoiceIntroCurrentSec(0);
      };
      audio.onerror = () => {
        stopVoiceIntroAudio();
      };
      setIsPlayingVoiceIntro(true);
      await audio.play();
    } catch {
      stopVoiceIntroAudio();
    }
  };

  const detailItems: { label: string; value: string }[] = [
    user.jobTitle ? { label: t('detailJob'), value: user.jobTitle } : null,
    user.companyName ? { label: t('detailCompany'), value: user.companyName } : null,
    user.education ? { label: t('detailEducation'), value: translateProfileValue(user.education, t) } : null,
    user.school ? { label: t('detailSchool'), value: user.school } : null,
    user.interestedIn ? { label: t('detailInterestedIn'), value: translateProfileValue(user.interestedIn, t) } : null,
    user.styleType ? { label: t('detailStyle'), value: translateProfileValue(user.styleType, t, 'styleType') } : null,
    user.appearance ? { label: t('detailAppearance'), value: translateProfileValue(user.appearance, t) } : null,
    user.bodyType ? { label: t('detailBodyType'), value: translateProfileValue(user.bodyType, t) } : null,
    user.hairColor ? { label: t('detailHairColor'), value: translateProfileValue(user.hairColor, t, 'hairColor') } : null,
    user.eyeColor ? { label: t('detailEyeColor'), value: translateProfileValue(user.eyeColor, t, 'eyeColor') } : null,
    user.bloodType ? { label: t('detailBloodType'), value: user.bloodType } : null,
    user.childrenStatus ? { label: t('detailChildren'), value: translateProfileValue(user.childrenStatus, t) } : null,
    user.smoking ? { label: t('detailSmoking'), value: translateProfileValue(user.smoking, t) } : null,
    user.drinking ? { label: t('detailDrinking'), value: translateProfileValue(user.drinking, t) } : null,
    user.diet ? { label: t('detailDiet'), value: translateProfileValue(user.diet, t) } : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item && item.value.trim()));

  const handleCopyId = () => {
    navigator.clipboard?.writeText(user.numericId).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[75] bg-black/50 backdrop-blur-xs flex justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] h-[100dvh] bg-[#FAFAFA] dark:bg-[#121212] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scrollable Profile Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-28">
          {/* Hero Cover Photo Slider */}
          <div
            className="relative w-full h-[300px] bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] overflow-hidden select-none touch-pan-y"
            onTouchStart={(e) => {
              if (e.touches.length !== 1) return;
              heroTouchStartRef.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
                horizontalLocked: false,
              };
            }}
            onTouchMove={(e) => {
              const start = heroTouchStartRef.current;
              if (!start || e.touches.length !== 1) return;
              const dx = e.touches[0].clientX - start.x;
              const dy = e.touches[0].clientY - start.y;
              if (!start.horizontalLocked) {
                if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                  heroTouchStartRef.current = null;
                  setHeroDragOffsetX(0);
                  return;
                }
                if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
                  start.horizontalLocked = true;
                }
              }
              if (start.horizontalLocked && galleryPhotos.length > 1) {
                setHeroDragOffsetX(Math.max(-95, Math.min(95, dx * 0.65)));
              }
            }}
            onTouchEnd={(e) => {
              const start = heroTouchStartRef.current;
              if (start && start.horizontalLocked && galleryPhotos.length > 1) {
                const endX = e.changedTouches[0]?.clientX ?? start.x;
                const dx = endX - start.x;
                if (Math.abs(dx) >= 40) {
                  heroLastSwipeEndMsRef.current = Date.now();
                  if (isRtl) {
                    if (dx > 0) goNextHero();
                    else goPrevHero();
                  } else {
                    if (dx < 0) goNextHero();
                    else goPrevHero();
                  }
                }
              }
              heroTouchStartRef.current = null;
              setHeroDragOffsetX(0);
            }}
            onTouchCancel={() => {
              heroTouchStartRef.current = null;
              setHeroDragOffsetX(0);
            }}
          >
            {currentHeroPhoto ? (
              <img
                src={optimizeCloudinaryImageUrl(currentHeroPhoto)}
                alt={user.name}
                referrerPolicy="no-referrer"
                draggable={false}
                onClick={() => {
                  if (Date.now() - heroLastSwipeEndMsRef.current < 350) return;
                  setLightboxIndex(safeHeroIndex);
                }}
                style={
                  heroDragOffsetX !== 0
                    ? { transform: `translateX(${heroDragOffsetX}px)` }
                    : undefined
                }
                className={`w-full h-full object-cover cursor-zoom-in ${
                  heroDragOffsetX === 0 ? 'transition-all duration-300' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/90">
                <Sparkles className="w-10 h-10 mb-2 opacity-80" />
                <span className="text-sm font-bold">{user.name}</span>
              </div>
            )}

            {/* Top & Bottom Scrims */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />

            {/* Top Bar Controls */}
            <div className="absolute inset-x-0 top-0 pt-safe-3 px-4 pb-3 flex items-center justify-between z-20">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/55 transition-colors"
                aria-label={t('back')}
              >
                <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
              </button>

              <div className="flex items-center gap-2">
                {galleryPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(safeHeroIndex)}
                    className="px-2.5 py-1.5 rounded-full bg-black/35 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1 tabular-nums"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>
                      {safeHeroIndex + 1} / {galleryPhotos.length}
                    </span>
                  </button>
                )}

                {isOwnProfile && onEditOwnProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditOwnProfile();
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/90 text-[#FB176C] text-xs font-extrabold flex items-center gap-1 shadow leading-snug"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('profileEditBtn')}</span>
                  </button>
                ) : (
                  !user.isOfficialSupport && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowReportBox((v) => !v)}
                        className="w-9 h-9 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/55 transition-colors"
                        aria-label={t('reportAction')}
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBlock(user.id)}
                        className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                          isBlocked
                            ? 'bg-red-600 text-white'
                            : 'bg-black/35 text-white hover:bg-black/55'
                        }`}
                        aria-label={isBlocked ? t('unblockAction') : t('blockAction')}
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    </>
                  )
                )}
              </div>
            </div>

            {/* Hero Slider Arrows & Dots */}
            {galleryPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrevHero}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/55"
                  aria-label={t('profilePrevPhotoAria')}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextHero}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/55"
                  aria-label={t('profileNextPhotoAria')}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="absolute bottom-14 inset-x-0 flex items-center justify-center gap-1.5 z-10">
                  {galleryPhotos.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setHeroIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === safeHeroIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50'
                      }`}
                      aria-label={t('profilePhotoIndexAria', { index: idx + 1 })}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Main Profile Header Card */}
          <div className="relative -mt-10 mx-3.5 bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-md border border-neutral-100 dark:border-neutral-800">
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => galleryPhotos.length > 0 && setLightboxIndex(0)}
                className="-mt-12 shrink-0 rounded-full focus:outline-none"
                aria-label={t('profileZoomAvatarAria')}
              >
                <AvatarWithFrame
                  src={user.avatar}
                  name={user.name}
                  frame={user.frame}
                  vipTier={user.vipTier}
                  hasCustomStoreFrame={user.hasCustomStoreFrame}
                  size="xl"
                  online={visibleOnline}
                  showOfflineDot={!user.isOfficialSupport}
                  isOfficialSupport={user.isOfficialSupport}
                />
              </button>

              <div className="flex-1 min-w-0 pt-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white truncate">
                    {user.name}
                  </h2>
                  <VipBadge tier={user.vipTier} subscriptionCount={user.subscriptionCount} />
                  {user.isOfficialSupport && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-bold">
                      {t('profileOfficialBadge')}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <CountryFlag code={user.countryCode} flag={user.countryFlag} size="md" />
                  {showAge && <AgeGenderBadge gender={user.gender} age={user.age} />}
                </div>

                <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] text-neutral-500 dark:text-neutral-400">
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 font-bold text-neutral-700 dark:text-neutral-200 tabular-nums"
                  >
                    <span>ID: {user.numericId}</span>
                    {copiedId ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3 text-neutral-400" />
                    )}
                  </button>

                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#FB176C] shrink-0" />
                    <span>
                      {user.city && countryLabel
                        ? `${translateLocationLabel(user.city, t, language)}, ${countryLabel}`
                        : translateLocationLabel(user.city, t, language) || countryLabel}
                    </span>
                  </span>

                  {showDistance && !user.isOfficialSupport && (
                    <span className="tabular-nums">• {translateLocationLabel(user.distanceLabel, t, language)}</span>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                      visibleOnline
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        visibleOnline ? 'bg-emerald-500' : 'bg-neutral-400'
                      }`}
                    />
                    <span>
                      {visibleOnline
                        ? t('nearbyOnlineNow')
                        : formatSmartLastSeen(user.isOnline, activeTs, hideOnline, presenceNowMs, language)}
                    </span>
                  </span>
                  {user.statusText && user.statusText !== 'على الإنترنت' && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/30 text-[#FB176C] text-[10px] font-bold">
                      {translateProfileValue(user.statusText, t)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Bio */}
            {user.bio && (
              <div className="mt-4 pt-3.5 border-t border-neutral-100 dark:border-neutral-800">
                <div className="text-[11px] font-bold text-neutral-400 mb-1 leading-snug">
                  {t('profileBioLabel')}
                </div>
                <p className="text-sm text-neutral-800 dark:text-neutral-100 leading-relaxed whitespace-pre-line">
                  {user.isOfficialSupport ? t('supportBioOfficial') : user.bio}
                </p>
              </div>
            )}

            {/* Real Voice Intro Player */}
            {voiceIntroUrl && (
              <div className="mt-4 pt-3.5 border-t border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-400 leading-snug">
                    <Mic className="w-3.5 h-3.5 text-[#FB176C]" />
                    <span>{t('editFieldVoice')}</span>
                  </div>
                  <span className="text-[11px] font-extrabold text-[#FB176C] tabular-nums">
                    {isPlayingVoiceIntro
                      ? `00:${String(voiceIntroCurrentSec).padStart(2, '0')} / 00:${String(
                          voiceIntroSec || 15
                        ).padStart(2, '0')}`
                      : `00:${String(voiceIntroSec || 15).padStart(2, '0')}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleVoiceIntro()}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-l from-[#FB176C]/10 via-[#FB4E36]/10 to-[#FEA804]/10 border border-[#FB176C]/25 hover:border-[#FB176C]/45 flex items-center gap-3 transition-all active:scale-[0.99]"
                >
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white flex items-center justify-center shrink-0 shadow-sm">
                    {isPlayingVoiceIntro ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </span>
                  <div className="flex-1 flex items-center gap-1 h-6 overflow-hidden">
                    {[12, 20, 15, 24, 18, 22, 14, 24, 16, 21, 13, 19, 23, 15, 18, 12].map(
                      (barH, idx) => (
                        <span
                          key={idx}
                          className={`flex-1 rounded-full transition-all duration-300 ${
                            isPlayingVoiceIntro
                              ? 'bg-[#FB176C] animate-pulse'
                              : 'bg-[#FB176C]/45'
                          }`}
                          style={{
                            height: `${Math.max(6, Math.round((barH / 24) * 20))}px`,
                            animationDelay: `${(idx % 5) * 90}ms`,
                          }}
                        />
                      )
                    )}
                  </div>
                </button>
              </div>
            )}

            {/* Report Box */}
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
          </div>

          <div className="px-3.5 mt-3.5 space-y-3.5">
            {/* Popularity / Charisma Banner */}
            <div className="rounded-2xl p-3.5 bg-gradient-to-l from-[#FEA804]/12 via-[#FB4E36]/10 to-[#FB176C]/10 border border-amber-200/70 dark:border-amber-800/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white flex items-center justify-center shadow-xs shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                    {t('meCharismaTitle')}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                    {t('profileCharismaDesc')}
                  </div>
                </div>
              </div>
              <div className={`${isRtl ? 'text-left' : 'text-right'} shrink-0`}>
                <div className="text-base font-black text-[#FB176C] tabular-nums">
                  {(user.charismaScore ?? 0).toLocaleString('en-US')}
                </div>
                <div className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {user.receivedGiftsCount ??
                    (user.receivedGifts?.reduce((sum, g) => sum + g.count, 0) ?? 0)}{' '}
                  {t('profileGiftsUnit')}
                </div>
              </div>
            </div>

            {/* Core Highlights */}
            <div className="grid grid-cols-3 gap-2 bg-white dark:bg-[#1E1E1E] p-3.5 rounded-2xl border border-neutral-100 dark:border-neutral-800 text-center shadow-2xs">
              <div>
                <div className="text-[11px] text-neutral-400">{t('profileZodiacLabel')}</div>
                <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 flex items-center justify-center gap-1 leading-snug">
                  <Sparkles className="w-3 h-3 text-[#FB176C] shrink-0" />
                  <span>{translateProfileValue(user.zodiac, t)}</span>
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

            {/* Photos Gallery Section */}
            <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5 leading-snug">
                  <ImageIcon className="w-4 h-4 text-[#FB176C] shrink-0" />
                  <span>{t('profilePhotoAlbumTitle')}</span>
                </h3>
                <span className="text-[11px] font-bold text-neutral-400 tabular-nums">
                  {galleryPhotos.length}{' '}
                  {galleryPhotos.length === 1 ? t('profilePhotoSingle') : t('profilePhotosPlural')}
                </span>
              </div>

              {galleryPhotos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {galleryPhotos.map((photo, idx) => {
                    const ownerLikesCount = isOwnProfile
                      ? ownPhotoLikeCounts?.[getPhotoKey(photo)] ?? 0
                      : 0;
                    return (
                      <button
                        key={`${photo}-${idx}`}
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        className="relative aspect-square rounded-2xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 group"
                      >
                        <img
                          src={optimizeCloudinaryImageUrl(photo)}
                          alt={`${user.name} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {isOwnProfile && ownerLikesCount > 0 && (
                          <span className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[10px] font-extrabold inline-flex items-center gap-1 tabular-nums">
                            <Heart className="w-2.5 h-2.5 fill-[#FB176C] text-[#FB176C]" />
                            <span>{ownerLikesCount}</span>
                          </span>
                        )}
                        {idx === 0 && (
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/55 text-white text-[9px] font-bold">
                            {t('profilePrimaryBadge')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-5 text-center text-xs text-neutral-400 bg-neutral-50 dark:bg-[#151515] rounded-xl leading-relaxed">
                  {t('profileNoExtraPhotos')}
                </div>
              )}
            </div>

            {/* Work / Education Highlight */}
            {(user.jobTitle || user.companyName || user.education || user.school) && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs space-y-2.5">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                  {t('profileWorkStudyTitle')}
                </h3>
                {(user.jobTitle || user.companyName) && (
                  <div className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-neutral-200 leading-relaxed">
                    <Briefcase className="w-4 h-4 text-[#FB176C] shrink-0" />
                    <span>
                      {[user.jobTitle, user.companyName].filter(Boolean).join(' • ')}
                    </span>
                  </div>
                )}
                {(user.education || user.school) && (
                  <div className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-neutral-200 leading-relaxed">
                    <GraduationCap className="w-4 h-4 text-[#FB176C] shrink-0" />
                    <span>
                      {[translateProfileValue(user.education, t), user.school]
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Personal Details Grid */}
            {detailItems.length > 0 && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white mb-3 leading-snug">
                  {t('profilePersonalDetailsTitle')}
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {detailItems.map((item) => (
                    <div
                      key={item.label}
                      className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#141414]"
                    >
                      <div className="text-[10px] text-neutral-400 leading-snug">{item.label}</div>
                      <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 mt-0.5 truncate leading-snug">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Personality Traits */}
            {user.personalityTraits && user.personalityTraits.length > 0 && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white mb-2 leading-snug">
                  {t('profileTraitsTitle')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {user.personalityTraits.map((trait) => (
                    <span
                      key={trait}
                      className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-[#FB176C] text-xs font-bold leading-snug"
                    >
                      {translateProfileValue(trait, t)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Interests */}
            {user.interests.length > 0 && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white mb-2 leading-snug">
                  {t('profileInterestsLabel')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {user.interests.map((interest) => (
                    <span
                      key={interest}
                      className="px-2.5 py-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-semibold leading-snug"
                    >
                      {translateProfileValue(interest, t)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Social Links */}
            {user.socialLinks.length > 0 && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white mb-2.5 leading-snug">
                  {t('profileSocialTitle')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {user.socialLinks.map((s) => (
                    <span
                      key={`${s.platform}-${s.handle}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200/60 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200"
                    >
                      {s.platform === 'instagram' ? (
                        <Instagram className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      )}
                      <span dir="ltr">{s.handle}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Verification & Trust Badges */}
            {user.emailVerified && (
              <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white mb-2.5 flex items-center gap-1.5 leading-snug">
                  <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>{t('profileVerificationsTitle')}</span>
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-300 font-bold leading-snug">
                    {t('profileEmailVerifiedBadge')}
                  </span>
                </div>
              </div>
            )}

            {/* Received Gifts Gallery */}
            <div className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5 leading-snug">
                  <Gift className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{t('profileReceivedGiftsTitle')}</span>
                </h3>
                <span className="text-[11px] font-bold text-[#FB176C] tabular-nums">
                  {user.receivedGiftsCount ??
                    (user.receivedGifts?.reduce((sum, g) => sum + g.count, 0) ?? 0)}{' '}
                  {t('profileGiftsUnit')}
                </span>
              </div>
              {user.receivedGifts && user.receivedGifts.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {user.receivedGifts.slice(0, 12).map((g) => (
                    <div
                      key={g.id}
                      className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-100 dark:border-neutral-800 flex flex-col items-center text-center"
                    >
                      <GiftIllustration giftId={g.giftId} className="w-10 h-10" />
                      <span className="text-[11px] font-bold text-neutral-800 dark:text-neutral-100 mt-1 leading-snug line-clamp-2 max-w-full">
                        {translateGiftName(g.giftId || g.nameAr, t, g.nameAr)}
                      </span>
                      <span className="text-[10px] text-neutral-400 truncate max-w-full">
                        {t('profileGiftFrom', { name: g.fromName })}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#FB176C] tabular-nums">
                        ×{g.count}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-5 text-center text-xs text-neutral-400 bg-neutral-50 dark:bg-[#151515] rounded-xl leading-relaxed px-2">
                  {isOwnProfile ? t('profileNoGiftsOwn') : t('profileNoGiftsOther')}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="bg-white/95 dark:bg-[#1E1E1E]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 px-4 py-3 pb-safe shrink-0">
          {isOwnProfile ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditOwnProfile?.();
              }}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-all leading-snug"
            >
              <Pencil className="w-4 h-4 shrink-0" />
              <span>{t('profileEditMyDataPhotos')}</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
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
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGift(user);
                  }}
                  className="py-2.5 px-1 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold text-xs flex flex-col items-center justify-center gap-0.5 leading-snug"
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>{t('profileGiftBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLike(user.id)}
                  className={`py-2.5 px-1 rounded-2xl font-bold text-xs flex flex-col items-center justify-center gap-0.5 transition-colors leading-snug ${
                    isLiked
                      ? 'bg-rose-500 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  <Heart className={`w-4 h-4 shrink-0 ${isLiked ? 'fill-white' : ''}`} />
                  <span>{isLiked ? t('profileLikedBtn') : t('profileLikeBtn')}</span>
                </button>
              </div>

              {!user.isOfficialSupport && (
                <button
                  type="button"
                  onClick={() => onToggleFriend(user.id)}
                  className={`w-full py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors leading-snug ${
                    isFriend
                      ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {isFriend ? <UserCheck className="w-4 h-4 shrink-0" /> : <UserPlus className="w-4 h-4 shrink-0" />}
                  <span>{isFriend ? t('profileInFriendsBtn') : t('profileAddFriendBtn')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {lightboxIndex !== null && galleryPhotos[lightboxIndex] && (() => {
        const currentPhotoUrl = galleryPhotos[lightboxIndex];
        const isCurrentPhotoLiked = hasLikedPhotoKey(currentPhotoUrl);
        const ownerLikesCount = isOwnProfile
          ? ownPhotoLikeCounts?.[getPhotoKey(currentPhotoUrl)] ?? 0
          : 0;

        const goPrevLightbox = () => {
          if (galleryPhotos.length <= 1) return;
          setLightboxIndex((lightboxIndex - 1 + galleryPhotos.length) % galleryPhotos.length);
        };

        const goNextLightbox = () => {
          if (galleryPhotos.length <= 1) return;
          setLightboxIndex((lightboxIndex + 1) % galleryPhotos.length);
        };

        return (
          <div
            className="fixed inset-0 z-[95] bg-black/95 flex flex-col justify-between p-4 select-none"
            onClick={(e) => {
              e.stopPropagation();
              if (Date.now() - lightboxLastSwipeEndMsRef.current < 350) return;
              setLightboxIndex(null);
            }}
          >
            <div
              className="flex items-center justify-between text-white pt-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-xs font-bold tabular-nums">
                {lightboxIndex + 1} / {galleryPhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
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
                lightboxTouchStartRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                  horizontalLocked: false,
                };
              }}
              onTouchMove={(e) => {
                const start = lightboxTouchStartRef.current;
                if (!start || e.touches.length !== 1) return;
                const dx = e.touches[0].clientX - start.x;
                const dy = e.touches[0].clientY - start.y;
                if (!start.horizontalLocked) {
                  if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                    lightboxTouchStartRef.current = null;
                    setLightboxDragOffsetX(0);
                    return;
                  }
                  if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
                    start.horizontalLocked = true;
                  }
                }
                if (start.horizontalLocked && galleryPhotos.length > 1) {
                  setLightboxDragOffsetX(Math.max(-95, Math.min(95, dx * 0.65)));
                }
              }}
              onTouchEnd={(e) => {
                const start = lightboxTouchStartRef.current;
                if (start && start.horizontalLocked && galleryPhotos.length > 1) {
                  const endX = e.changedTouches[0]?.clientX ?? start.x;
                  const dx = endX - start.x;
                  if (Math.abs(dx) >= 40) {
                    lightboxLastSwipeEndMsRef.current = Date.now();
                    if (isRtl) {
                      if (dx > 0) goNextLightbox();
                      else goPrevLightbox();
                    } else {
                      if (dx < 0) goNextLightbox();
                      else goPrevLightbox();
                    }
                  }
                }
                lightboxTouchStartRef.current = null;
                setLightboxDragOffsetX(0);
              }}
              onTouchCancel={() => {
                lightboxTouchStartRef.current = null;
                setLightboxDragOffsetX(0);
              }}
            >
              <img
                src={optimizeCloudinaryImageUrl(currentPhotoUrl)}
                alt={user.name}
                referrerPolicy="no-referrer"
                draggable={false}
                style={
                  lightboxDragOffsetX !== 0
                    ? { transform: `translateX(${lightboxDragOffsetX}px)` }
                    : undefined
                }
                className={`max-w-full max-h-[72dvh] rounded-2xl object-contain ${
                  lightboxDragOffsetX === 0 ? 'transition-transform duration-200 ease-out' : ''
                }`}
              />
              {galleryPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevLightbox}
                    className="absolute right-2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                    aria-label={t('profilePrevPhotoAria')}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextLightbox}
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
              {!isOwnProfile && !user.isOfficialSupport && onTogglePhotoLike && (
                <button
                  type="button"
                  aria-pressed={isCurrentPhotoLiked}
                  onClick={() => onTogglePhotoLike(user, currentPhotoUrl)}
                  className={`px-6 py-2.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 transition-all active:scale-95 ${
                    isCurrentPhotoLiked
                      ? 'bg-gradient-to-r from-[#FB176C] to-[#FB4E36] text-white shadow-lg shadow-[#FB176C]/30'
                      : 'bg-white/15 hover:bg-white/25 border border-white/20 text-white backdrop-blur-md'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      isCurrentPhotoLiked ? 'fill-white scale-110' : ''
                    }`}
                  />
                  <span>{isCurrentPhotoLiked ? t('photoLikedAction') : t('photoLikeAction')}</span>
                </button>
              )}

              {isOwnProfile && (
                <div className="px-4 py-2 rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold inline-flex items-center gap-2 tabular-nums">
                  <Heart className="w-4 h-4 fill-[#FB176C] text-[#FB176C] shrink-0" />
                  <span>
                    {ownerLikesCount}{' '}
                    {ownerLikesCount === 1
                      ? t('photoLikesSingleUnit')
                      : t('photoLikesPluralUnit')}
                  </span>
                </div>
              )}

              {galleryPhotos.length > 1 && (
                <div className="flex items-center justify-center gap-2 overflow-x-auto max-w-full">
                  {galleryPhotos.map((src, idx) => (
                    <button
                      key={`${src}-thumb-${idx}`}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                        idx === lightboxIndex ? 'border-[#FB176C] scale-105' : 'border-transparent opacity-60'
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
