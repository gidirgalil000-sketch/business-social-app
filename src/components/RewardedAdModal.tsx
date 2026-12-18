import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Loader2,
  Lock,
  Radio,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';
import { isAndroidNativeAdMobSupported } from '../services/admobService';

interface RewardedAdModalProps {
  open: boolean;
  rewardPoints?: number;
  onCompleteReward: () => Promise<void> | void;
  onClose: () => void;
}

const AD_DURATION_SECONDS = 15;

function getSafeHttpsUrl(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  open,
  rewardPoints = 5,
  onCompleteReward,
  onClose,
}) => {
  const { t, dir } = useI18n();
  const rewardedScriptUrl = getSafeHttpsUrl(import.meta.env.VITE_REWARDED_AD_SCRIPT);
  const rewardedVideoUrl = getSafeHttpsUrl(import.meta.env.VITE_REWARDED_AD_VIDEO_URL);

  const fallbackSlides = [
    {
      title: t('adSlide1Title'),
      subtitle: t('adSlide1Sub'),
      badge: t('adSlide1Badge'),
      gradient: 'from-[#FB176C] via-[#FB4E36] to-[#FEA804]',
      icon: <Crown className="w-14 h-14 text-amber-200 fill-amber-300/30" />,
    },
    {
      title: t('adSlide2Title'),
      subtitle: t('adSlide2Sub'),
      badge: t('adSlide2Badge'),
      gradient: 'from-violet-600 via-[#FB176C] to-[#FB4E36]',
      icon: <Radio className="w-14 h-14 text-white" />,
    },
    {
      title: t('adSlide3Title'),
      subtitle: t('adSlide3Sub'),
      badge: t('adSlide3Badge'),
      gradient: 'from-emerald-600 via-teal-500 to-[#FB4E36]',
      icon: <Gift className="w-14 h-14 text-amber-200" />,
    },
  ];

  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);
  const [isMuted, setIsMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const [scriptStatus, setScriptStatus] = useState<'idle' | 'loaded' | 'failed'>(
    rewardedScriptUrl ? 'idle' : 'failed'
  );
  const [completing, setCompleting] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [rewardGranted, setRewardGranted] = useState(false);

  const scriptContainerRef = useRef<HTMLDivElement | null>(null);
  const claimTriggeredRef = useRef(false);
  const rewardGrantedRef = useRef(false);
  const autoClaimTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onCompleteReward);
  onCompleteRef.current = onCompleteReward;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const clearAutoClaimTimer = useCallback(() => {
    if (autoClaimTimerRef.current !== null) {
      window.clearTimeout(autoClaimTimerRef.current);
      autoClaimTimerRef.current = null;
    }
  }, []);

  const triggerClaim = useCallback(async () => {
    clearAutoClaimTimer();
    if (!isAndroidNativeAdMobSupported()) {
      setClaimError('الإعلانات بمكافأة متاحة حصرياً عبر تطبيق الأندرويد');
      return;
    }
    if (claimTriggeredRef.current || rewardGrantedRef.current) return;

    claimTriggeredRef.current = true;
    setCompleting(true);
    setClaimError('');

    try {
      await onCompleteRef.current();
      rewardGrantedRef.current = true;
      setRewardGranted(true);
      onCloseRef.current();
    } catch (err) {
      claimTriggeredRef.current = false;
      const reason =
        err instanceof Error && err.message.trim()
          ? err.message
          : t('adErrFallback');
      setClaimError(reason);
    } finally {
      setCompleting(false);
    }
  }, [clearAutoClaimTimer, t]);

  // Block Android hardware/gesture back during countdown; claim or close cleanly after countdown ends
  useRegisterBackHandler(
    open,
    () => {
      if (secondsLeft === 0) {
        if (claimError) {
          onCloseRef.current();
        } else {
          void triggerClaim();
        }
      }
    },
    95
  );

  useEffect(() => {
    if (!open) {
      clearAutoClaimTimer();
      return;
    }
    setSecondsLeft(AD_DURATION_SECONDS);
    setIsMuted(true);
    setVideoFailed(false);
    setCompleting(false);
    setClaimError('');
    setRewardGranted(false);
    claimTriggeredRef.current = false;
    rewardGrantedRef.current = false;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
      clearAutoClaimTimer();
    };
  }, [open, clearAutoClaimTimer]);

  useEffect(() => {
    if (!open || !rewardedScriptUrl || !scriptContainerRef.current) {
      setScriptStatus('failed');
      return;
    }
    const container = scriptContainerRef.current;
    container.innerHTML = '';
    setScriptStatus('idle');

    const script = document.createElement('script');
    script.src = rewardedScriptUrl;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.onload = () => {
      window.setTimeout(() => {
        if (container.childElementCount > 1) {
          setScriptStatus('loaded');
        } else {
          setScriptStatus('failed');
        }
      }, 900);
    };
    script.onerror = () => {
      setScriptStatus('failed');
    };
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [open, rewardedScriptUrl]);

  // Automatically trigger reward once after countdown reaches 0 if user does not tap claim first
  useEffect(() => {
    if (
      !open ||
      secondsLeft !== 0 ||
      claimTriggeredRef.current ||
      rewardGrantedRef.current ||
      claimError
    ) {
      return;
    }

    autoClaimTimerRef.current = window.setTimeout(() => {
      void triggerClaim();
    }, 1200);

    return () => {
      clearAutoClaimTimer();
    };
  }, [open, secondsLeft, claimError, triggerClaim, clearAutoClaimTimer]);

  if (!open || !isAndroidNativeAdMobSupported()) return null;

  const elapsed = AD_DURATION_SECONDS - secondsLeft;
  const progressRatio = Math.min(1, Math.max(0, elapsed / AD_DURATION_SECONDS));
  const slideIdx = Math.min(fallbackSlides.length - 1, Math.floor(elapsed / 5));
  const activeSlide = fallbackSlides[slideIdx];

  const showExternalScript = Boolean(rewardedScriptUrl) && scriptStatus !== 'failed';
  const showExternalVideo = !showExternalScript && Boolean(rewardedVideoUrl) && !videoFailed;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('adModalAria')}
    >
      <div className="w-full max-w-[390px] rounded-3xl overflow-hidden bg-[#161616] text-white border border-white/10 shadow-2xl flex flex-col">
        {/* Top Ad Bar: Mandatory Disclosure + Countdown / Claimed State */}
        <div className="px-4 py-3 bg-black/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-extrabold text-white/90">
              {t('adRewardedBadge')}
            </span>
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1 tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              +{rewardPoints}P
            </span>
          </div>

          <div className="flex items-center gap-2">
            {showExternalVideo && (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? t('adUnmuteAria') : t('adMuteAria')}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <div className="px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tabular-nums flex items-center gap-1.5">
              {secondsLeft > 0 ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t('adRemainingSec', { sec: secondsLeft })}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {completing
                      ? t('adAddingPoints')
                      : claimError
                      ? t('adClaimFailed')
                      : t('adCompleted')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Ad Creative Viewport */}
        <div className="relative h-72 w-full bg-black overflow-hidden">
          {showExternalScript && (
            <div
              ref={scriptContainerRef}
              className="w-full h-full flex items-center justify-center p-4"
            />
          )}

          {showExternalVideo && (
            <video
              src={rewardedVideoUrl!}
              autoPlay
              loop
              playsInline
              muted={isMuted}
              onError={() => setVideoFailed(true)}
              className="w-full h-full object-cover"
            />
          )}

          {!showExternalScript && !showExternalVideo && (
            <div
              className={`w-full h-full bg-gradient-to-br ${activeSlide.gradient} p-6 flex flex-col items-center justify-center text-center transition-colors duration-500`}
            >
              <div className="w-24 h-24 rounded-3xl bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center mb-4 shadow-xl">
                {activeSlide.icon}
              </div>
              <span className="text-[11px] font-extrabold text-amber-200 tracking-wide">
                {activeSlide.badge}
              </span>
              <h3 className="text-xl font-black text-white mt-1.5 leading-snug">
                {activeSlide.title}
              </h3>
              <p className="text-xs text-white/90 mt-2 max-w-[280px] leading-relaxed">
                {activeSlide.subtitle}
              </p>
            </div>
          )}

          {/* Smooth 15-second compositor progress bar */}
          <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/20">
            <div
              className="h-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FEA804] origin-right transition-transform duration-1000 ease-linear"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>

        {/* Bottom Footer / Explicit Claim & Error Controls */}
        <div className="px-4 py-3.5 bg-[#1C1C1C] space-y-2.5">
          {claimError && (
            <div
              role="alert"
              className="p-2.5 rounded-2xl bg-red-500/15 border border-red-400/35 text-red-200 text-xs font-semibold flex items-start gap-2 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{claimError}</span>
            </div>
          )}

          {secondsLeft > 0 ? (
            <div className="flex items-center justify-between gap-3">
              <div className="text-[11px] text-neutral-300 leading-relaxed">
                {t('adWaitHint', { points: rewardPoints })}
              </div>
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center font-black text-sm text-[#FB4E36] tabular-nums shrink-0">
                {secondsLeft}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={completing || rewardGranted}
                onClick={() => void triggerClaim()}
                className={`flex-1 py-2.5 px-4 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70 leading-snug ${
                  claimError
                    ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'
                }`}
              >
                {completing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{t('adAddingBtn', { points: rewardPoints })}</span>
                  </>
                ) : claimError ? (
                  <>
                    <Coins className="w-4 h-4 shrink-0" />
                    <span>{t('adRetryBtn', { points: rewardPoints })}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t('adClaimAndCloseBtn', { points: rewardPoints })}</span>
                  </>
                )}
              </button>

              {claimError && (
                <button
                  type="button"
                  disabled={completing}
                  onClick={() => onCloseRef.current()}
                  aria-label={t('close')}
                  className="px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold flex items-center gap-1 shrink-0 transition-colors leading-snug"
                >
                  <X className="w-4 h-4 shrink-0" />
                  <span>{t('close')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
