import React, { useEffect, useRef, useState } from 'react';
import { Crown, ExternalLink, Sparkles, VolumeX } from 'lucide-react';
import { useI18n } from '../i18n';

interface NativeFeedAdCardProps {
  onInternalCtaClick: () => void;
}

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

export const NativeFeedAdCard: React.FC<NativeFeedAdCardProps> = ({
  onInternalCtaClick,
}) => {
  const { t, dir } = useI18n();
  const feedAdScriptUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_SCRIPT);
  const feedAdVideoUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_VIDEO_URL);
  const feedAdImageUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_IMAGE_URL);
  const feedAdLinkUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_LINK);

  const scriptSlotRef = useRef<HTMLDivElement | null>(null);
  const [scriptStatus, setScriptStatus] = useState<'idle' | 'loaded' | 'failed'>(
    feedAdScriptUrl ? 'idle' : 'failed'
  );
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    if (!feedAdScriptUrl || !scriptSlotRef.current) return;
    const container = scriptSlotRef.current;
    container.innerHTML = '';
    setScriptStatus('idle');

    const script = document.createElement('script');
    script.src = feedAdScriptUrl;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.onload = () => {
      // Confirm the external network injected visible ad markup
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
  }, [feedAdScriptUrl]);

  const showExternalScriptSlot = Boolean(feedAdScriptUrl) && scriptStatus !== 'failed';
  const showExternalVideo = !showExternalScriptSlot && Boolean(feedAdVideoUrl) && !mediaFailed;
  const showExternalImage =
    !showExternalScriptSlot && !showExternalVideo && Boolean(feedAdImageUrl) && !mediaFailed;

  return (
    <div
      dir={dir}
      className="px-4 py-3.5 bg-white dark:bg-[#1E1E1E]"
      aria-label={t('nativeAdAria')}
    >
      <div className="rounded-2xl bg-neutral-50 dark:bg-[#161616] border border-neutral-200/80 dark:border-neutral-800 p-3.5 space-y-3">
        {/* Header row: Advertiser Logo + Short Title + Required Ad Disclosure Badge */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FF6B8B] to-amber-400 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Crown className="w-5 h-5 fill-amber-100/40" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white truncate leading-snug">
                {showExternalVideo || showExternalImage
                  ? t('nativeAdPartnerTitle')
                  : t('nativeAdVipTitle')}
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5 leading-snug">
                {showExternalVideo || showExternalImage
                  ? t('nativeAdPartnerDesc')
                  : t('nativeAdVipDesc')}
              </p>
            </div>
          </div>

          <span className="px-2 py-0.5 rounded-md bg-neutral-200/80 dark:bg-neutral-800 text-[10px] font-extrabold text-neutral-600 dark:text-neutral-300 border border-neutral-300/70 dark:border-neutral-700 shrink-0 leading-snug">
            {t('nativeAdBadge')}
          </span>
        </div>

        {/* External Ad Script Slot (when VITE_FEED_AD_SCRIPT is configured) */}
        {showExternalScriptSlot && (
          <div
            ref={scriptSlotRef}
            className="w-full min-h-[140px] rounded-xl overflow-hidden bg-neutral-100 dark:bg-[#121212] flex items-center justify-center"
          />
        )}

        {/* Video / Image / Guaranteed Internal Creative */}
        {!showExternalScriptSlot && (
          <div className="relative w-full h-36 rounded-xl overflow-hidden bg-gradient-to-l from-[#FF6B8B] via-[#FF85A1] to-amber-400">
            {showExternalVideo ? (
              <>
                <video
                  src={feedAdVideoUrl!}
                  muted
                  autoPlay
                  loop
                  playsInline
                  onError={() => setMediaFailed(true)}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 left-2 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center pointer-events-none">
                  <VolumeX className="w-3.5 h-3.5" />
                </span>
              </>
            ) : showExternalImage ? (
              <img
                src={feedAdImageUrl!}
                alt={t('nativeAdImageAlt')}
                referrerPolicy="no-referrer"
                onError={() => setMediaFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full p-4 flex items-center justify-between gap-2 text-white relative">
                <div className="space-y-1.5 max-w-[68%] relative z-10">
                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-100 leading-snug">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('nativeAdExclusiveTag')}</span>
                  </div>
                  <p className="text-sm sm:text-base font-black leading-snug">
                    {t('nativeAdBannerHeadline')}
                  </p>
                </div>

                <div className="w-20 h-20 rounded-2xl bg-white/18 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0 relative z-10">
                  <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" aria-hidden="true">
                    <path
                      d="M12 44L16 20L27 30L32 16L37 30L48 20L52 44H12Z"
                      fill="#FFD166"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <rect x="14" y="47" width="36" height="5" rx="2.5" fill="#FFFFFF" />
                  </svg>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom CTA Row */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 truncate leading-snug">
            {feedAdLinkUrl ? t('nativeAdSponsoredFooter') : t('nativeAdOffersFooter')}
          </span>

          {feedAdLinkUrl ? (
            <a
              href={feedAdLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#FF6B8B] hover:bg-[#F55579] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors leading-snug"
            >
              <span>{t('nativeAdDiscoverMore')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onInternalCtaClick}
              className="px-4 py-2 rounded-xl bg-[#FF6B8B] hover:bg-[#F55579] text-white text-xs font-extrabold shrink-0 transition-colors active:scale-95 leading-snug"
            >
              {t('nativeAdDiscoverMore')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
