import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crown, ExternalLink, Sparkles, VolumeX } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  hideNearbyBanner,
  isAdMobNativeSupported,
  removeNearbyBanner,
  resumeNearbyBanner,
  showNearbyMediumRectangleBanner,
  subscribeAndPrepareNearbyBanner,
} from '../services/admobService';

interface NativeFeedAdCardProps {
  onInternalCtaClick: () => void;
  bannerVisibleAllowed?: boolean;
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

function readSafeAreaInsetsCss(): { top: number; bottom: number } {
  if (typeof document === 'undefined') return { top: 0, bottom: 0 };
  try {
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.top = '0';
    probe.style.left = '0';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
    probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
    document.body.appendChild(probe);
    const styles = window.getComputedStyle(probe);
    const top = Number.parseFloat(styles.paddingTop || '0') || 0;
    const bottom = Number.parseFloat(styles.paddingBottom || '0') || 0;
    document.body.removeChild(probe);
    return { top, bottom };
  } catch {
    return { top: 0, bottom: 0 };
  }
}

export const NativeFeedAdCard: React.FC<NativeFeedAdCardProps> = ({
  onInternalCtaClick,
  bannerVisibleAllowed = true,
}) => {
  const { t, dir } = useI18n();
  const isCapacitorApp = isAdMobNativeSupported();
  const [admobStatus, setAdmobStatus] = useState<'idle' | 'loading' | 'loaded' | 'failed'>(
    isCapacitorApp ? 'loading' : 'failed'
  );

  const feedAdScriptUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_SCRIPT);
  const feedAdVideoUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_VIDEO_URL);
  const feedAdImageUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_IMAGE_URL);
  const feedAdLinkUrl = getSafeHttpsUrl(import.meta.env.VITE_FEED_AD_LINK);

  const scriptSlotRef = useRef<HTMLDivElement | null>(null);
  const [scriptStatus, setScriptStatus] = useState<'idle' | 'loaded' | 'failed'>(
    feedAdScriptUrl ? 'idle' : 'failed'
  );
  const [mediaFailed, setMediaFailed] = useState(false);

  const admobSlotRef = useRef<HTMLDivElement | null>(null);
  const desiredBannerStateRef = useRef<{ visible: boolean; margin: number }>({
    visible: false,
    margin: 0,
  });
  const appliedBannerStateRef = useRef<{
    created: boolean;
    visible: boolean;
    margin: number;
  }>({
    created: false,
    visible: false,
    margin: -1,
  });
  const flushingBannerRef = useRef(false);
  const dirtyBannerRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Load AdMob MEDIUM_RECTANGLE Banner on Android Capacitor; fallback seamlessly to VIP card on error or web
  useEffect(() => {
    if (!isCapacitorApp) {
      setAdmobStatus('failed');
      return;
    }

    let cancelled = false;
    let cleanupListeners: (() => void) | null = null;
    setAdmobStatus('loading');
    appliedBannerStateRef.current = { created: false, visible: false, margin: -1 };
    desiredBannerStateRef.current = { visible: false, margin: 0 };

    void subscribeAndPrepareNearbyBanner({
      onLoaded: () => {
        if (!cancelled) {
          setAdmobStatus('loaded');
        }
      },
      onFailed: () => {
        if (!cancelled) {
          setAdmobStatus('failed');
        }
      },
    }).then((cleanup) => {
      if (cancelled) {
        cleanup();
      } else {
        cleanupListeners = cleanup;
      }
    });

    return () => {
      cancelled = true;
      cleanupListeners?.();
      void removeNearbyBanner();
      appliedBannerStateRef.current = { created: false, visible: false, margin: -1 };
    };
  }, [isCapacitorApp]);

  const flushBannerState = useCallback(async () => {
    if (flushingBannerRef.current) {
      dirtyBannerRef.current = true;
      return;
    }
    flushingBannerRef.current = true;

    try {
      do {
        dirtyBannerRef.current = false;
        if (!mountedRef.current) break;

        const desired = { ...desiredBannerStateRef.current };
        const applied = appliedBannerStateRef.current;

        if (!desired.visible) {
          if (applied.created && applied.visible) {
            await hideNearbyBanner();
            appliedBannerStateRef.current.visible = false;
          }
          continue;
        }

        if (!applied.created) {
          try {
            await showNearbyMediumRectangleBanner(desired.margin);
            appliedBannerStateRef.current = {
              created: true,
              visible: true,
              margin: desired.margin,
            };
          } catch {
            if (mountedRef.current) {
              setAdmobStatus('failed');
            }
            break;
          }
        } else {
          if (!applied.visible) {
            await resumeNearbyBanner();
            appliedBannerStateRef.current.visible = true;
          }
          if (Math.abs(applied.margin - desired.margin) >= 2) {
            try {
              await showNearbyMediumRectangleBanner(desired.margin);
              appliedBannerStateRef.current.margin = desired.margin;
            } catch {
              // Ignore transient layout update failure
            }
          }
        }
      } while (dirtyBannerRef.current && mountedRef.current);
    } finally {
      flushingBannerRef.current = false;
    }
  }, []);

  const syncNativeBannerPlacement = useCallback(() => {
    if (!isCapacitorApp || admobStatus !== 'loaded') return;

    const slotEl = admobSlotRef.current;
    if (!bannerVisibleAllowed || !slotEl) {
      desiredBannerStateRef.current = { ...desiredBannerStateRef.current, visible: false };
      void flushBannerState();
      return;
    }

    const rect = slotEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      desiredBannerStateRef.current = { ...desiredBannerStateRef.current, visible: false };
      void flushBannerState();
      return;
    }

    const { top: safeTop, bottom: safeBottom } = readSafeAreaInsetsCss();
    const headerRect = document
      .querySelector('[data-nearby-header="true"]')
      ?.getBoundingClientRect();
    const bottomNavRect = document.querySelector('nav')?.getBoundingClientRect();

    const safeTopBound = headerRect ? headerRect.bottom : safeTop + 104;
    const safeBottomBound = bottomNavRect
      ? bottomNavRect.top
      : window.innerHeight - 60 - safeBottom;

    const isInsideSafeViewport =
      rect.top >= safeTopBound - 4 && rect.bottom <= safeBottomBound + 4;

    if (!isInsideSafeViewport) {
      desiredBannerStateRef.current = { ...desiredBannerStateRef.current, visible: false };
      void flushBannerState();
      return;
    }

    const marginTopDp = Math.max(0, Math.round(rect.top - safeTop));
    desiredBannerStateRef.current = {
      visible: true,
      margin: marginTopDp,
    };
    void flushBannerState();
  }, [isCapacitorApp, admobStatus, bannerVisibleAllowed, flushBannerState]);

  useEffect(() => {
    if (!isCapacitorApp || admobStatus !== 'loaded') return;

    let rafId: number | null = null;
    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncNativeBannerPlacement();
      });
    };

    scheduleSync();

    const scrollContainer = admobSlotRef.current?.closest('.overflow-y-auto') || null;
    scrollContainer?.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && admobSlotRef.current) {
      resizeObserver = new ResizeObserver(scheduleSync);
      resizeObserver.observe(admobSlotRef.current);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      scrollContainer?.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      resizeObserver?.disconnect();
    };
  }, [isCapacitorApp, admobStatus, syncNativeBannerPlacement]);

  useEffect(() => {
    if (isCapacitorApp && admobStatus === 'loaded') {
      syncNativeBannerPlacement();
    }
  }, [isCapacitorApp, admobStatus, bannerVisibleAllowed, syncNativeBannerPlacement]);

  // Web external ad script fallback (when configured)
  useEffect(() => {
    if (isCapacitorApp || !feedAdScriptUrl || !scriptSlotRef.current) return;
    const container = scriptSlotRef.current;
    container.innerHTML = '';
    setScriptStatus('idle');

    const script = document.createElement('script');
    script.src = feedAdScriptUrl;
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
  }, [isCapacitorApp, feedAdScriptUrl]);

  // Render native Google AdMob MEDIUM_RECTANGLE (300x250) slot when loaded inside Capacitor Android
  if (isCapacitorApp && admobStatus === 'loaded') {
    return (
      <div
        dir={dir}
        className="px-4 py-3.5 bg-white dark:bg-[#1E1E1E]"
        aria-label={t('nativeAdAria')}
      >
        <div className="rounded-2xl bg-neutral-50 dark:bg-[#161616] border border-neutral-200/80 dark:border-neutral-800 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
              {t('nativeAdSponsoredFooter')}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-neutral-200/80 dark:bg-neutral-800 text-[10px] font-extrabold text-neutral-600 dark:text-neutral-300 border border-neutral-300/70 dark:border-neutral-700 shrink-0 leading-snug">
              {t('nativeAdBadge')}
            </span>
          </div>

          <div
            ref={admobSlotRef}
            className="w-[300px] h-[250px] mx-auto rounded-xl bg-neutral-100/80 dark:bg-[#121212] flex items-center justify-center overflow-hidden"
          />
        </div>
      </div>
    );
  }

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
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white flex items-center justify-center shrink-0 shadow-xs">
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

        {/* Video / Image / Guaranteed Internal VIP Creative */}
        {!showExternalScriptSlot && (
          <div className="relative w-full h-36 rounded-xl overflow-hidden bg-gradient-to-l from-[#FB176C] via-[#FB4E36] to-[#FEA804]">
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
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-all leading-snug shadow-xs"
            >
              <span>{t('nativeAdDiscoverMore')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onInternalCtaClick}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold shrink-0 transition-all active:scale-95 leading-snug shadow-xs"
            >
              {t('nativeAdDiscoverMore')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
