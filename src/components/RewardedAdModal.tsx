import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Lock,
  Radio,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useRegisterBackHandler } from '../utils/backNavigation';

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

const FALLBACK_SLIDES = [
  {
    title: 'ارتقِ بحسابك إلى VIP الملكية',
    subtitle: 'شارة التاج الذهبية، الظهور في الصدارة، وبحث متقدم غير محدود',
    badge: 'عضوية VIP',
    gradient: 'from-[#FF6B8B] via-[#E63962] to-amber-500',
    icon: <Crown className="w-14 h-14 text-amber-200 fill-amber-300/30" />,
  },
  {
    title: 'انضم لغرف الصوت المباشرة',
    subtitle: 'تحدث مع أصدقاء جدد من مختلف الدول العربية بجودة صوت نقية',
    badge: 'بث صوتي حي',
    gradient: 'from-violet-600 via-[#FF6B8B] to-rose-500',
    icon: <Radio className="w-14 h-14 text-white" />,
  },
  {
    title: 'ادعُ أصدقاءك واربح +200P',
    subtitle: 'شارك رابط دعوتك واحصل على 200 نقطة لكل صديق + 50 نقطة ترحيبية لصديقك',
    badge: 'مكافآت بزنس',
    gradient: 'from-emerald-600 via-teal-500 to-[#FF6B8B]',
    icon: <Gift className="w-14 h-14 text-amber-200" />,
  },
];

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  open,
  rewardPoints = 20,
  onCompleteReward,
  onClose,
}) => {
  const rewardedScriptUrl = getSafeHttpsUrl(import.meta.env.VITE_REWARDED_AD_SCRIPT);
  const rewardedVideoUrl = getSafeHttpsUrl(import.meta.env.VITE_REWARDED_AD_VIDEO_URL);

  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);
  const [isMuted, setIsMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const [scriptStatus, setScriptStatus] = useState<'idle' | 'loaded' | 'failed'>(
    rewardedScriptUrl ? 'idle' : 'failed'
  );
  const [completing, setCompleting] = useState(false);

  const scriptContainerRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onCompleteReward);
  onCompleteRef.current = onCompleteReward;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Block Android hardware/gesture back while rewarded ad countdown is running
  useRegisterBackHandler(open, () => {}, 95);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(AD_DURATION_SECONDS);
    setIsMuted(true);
    setVideoFailed(false);
    setCompleting(false);
    completedRef.current = false;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [open]);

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

  useEffect(() => {
    if (!open || secondsLeft !== 0 || completedRef.current) return;
    completedRef.current = true;
    setCompleting(true);

    const finalize = async () => {
      try {
        await onCompleteRef.current();
      } finally {
        setCompleting(false);
        onCloseRef.current();
      }
    };
    void finalize();
  }, [open, secondsLeft]);

  if (!open) return null;

  const elapsed = AD_DURATION_SECONDS - secondsLeft;
  const progressRatio = Math.min(1, Math.max(0, elapsed / AD_DURATION_SECONDS));
  const slideIdx = Math.min(FALLBACK_SLIDES.length - 1, Math.floor(elapsed / 5));
  const activeSlide = FALLBACK_SLIDES[slideIdx];

  const showExternalScript = Boolean(rewardedScriptUrl) && scriptStatus !== 'failed';
  const showExternalVideo = !showExternalScript && Boolean(rewardedVideoUrl) && !videoFailed;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="إعلان مكافئ"
    >
      <div className="w-full max-w-[390px] rounded-3xl overflow-hidden bg-[#161616] text-white border border-white/10 shadow-2xl flex flex-col">
        {/* Top Ad Bar: Mandatory Disclosure + Non-skippable Countdown */}
        <div className="px-4 py-3 bg-black/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-extrabold text-white/90">
              إعلان مكافئ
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
                aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <div className="px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tabular-nums flex items-center gap-1.5">
              {secondsLeft > 0 ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                  <span>يتبقى {secondsLeft}ث</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{completing ? 'جاري إضافة النقاط...' : 'اكتمل الإعلان!'}</span>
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
              className="h-full bg-[#FF6B8B] origin-right transition-transform duration-1000 ease-linear"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>

        {/* Bottom Locked Footer */}
        <div className="px-4 py-3.5 bg-[#1C1C1C] flex items-center justify-between gap-3">
          <div className="text-[11px] text-neutral-300 leading-relaxed">
            {secondsLeft > 0
              ? `لا يمكن إغلاق النافذة قبل انتهاء العدّاد للحصول على +${rewardPoints} نقطة`
              : `تمت مشاهدة الإعلان بنجاح، تُضاف +${rewardPoints} نقطة الآن...`}
          </div>
          <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center font-black text-sm text-[#FF6B8B] tabular-nums shrink-0">
            {secondsLeft}
          </div>
        </div>
      </div>
    </div>
  );
};
