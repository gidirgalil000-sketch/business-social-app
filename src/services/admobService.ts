import {
  AdMob,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
  type AdMobError,
  type AdMobRewardItem,
} from '@capacitor-community/admob';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { isCapacitorNative } from '../utils/apiBase';

export const ADMOB_APP_ID = 'ca-app-pub-8982974867252484~8989960234';
export const ADMOB_NEARBY_BANNER_AD_ID = 'ca-app-pub-8982974867252484/4304609765';
export const ADMOB_REWARDED_VIDEO_AD_ID = 'ca-app-pub-8982974867252484/2646371174';

let initPromise: Promise<boolean> | null = null;
let initializedSuccessfully = false;

export function isAdMobNativeSupported(): boolean {
  try {
    return Capacitor.isNativePlatform() || isCapacitorNative();
  } catch {
    return isCapacitorNative();
  }
}

export function isAndroidNativeAdMobSupported(): boolean {
  try {
    const platform =
      typeof Capacitor?.getPlatform === 'function' ? Capacitor.getPlatform() : '';
    if (platform) {
      return platform === 'android';
    }
    return isCapacitorNative() && /android/i.test(navigator.userAgent || '');
  } catch {
    return false;
  }
}

export async function ensureAdMobInitialized(): Promise<boolean> {
  if (!isAdMobNativeSupported()) return false;
  if (initializedSuccessfully) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await AdMob.initialize();
      initializedSuccessfully = true;
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export interface BannerAdCallbacks {
  onLoaded: () => void;
  onFailed: (message?: string) => void;
}

export async function subscribeAndPrepareNearbyBanner(
  callbacks: BannerAdCallbacks
): Promise<() => void> {
  if (!isAdMobNativeSupported()) {
    callbacks.onFailed('Not running inside Capacitor native platform');
    return () => {};
  }

  let disposed = false;
  const handles: PluginListenerHandle[] = [];

  const cleanup = () => {
    disposed = true;
    const toRemove = handles.splice(0, handles.length);
    for (const handle of toRemove) {
      void handle.remove().catch(() => {});
    }
  };

  try {
    const ready = await ensureAdMobInitialized();
    if (!ready || disposed) {
      if (!disposed) callbacks.onFailed('AdMob SDK initialization failed');
      cleanup();
      return () => {};
    }

    const loadedHandle = await AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
      if (!disposed) callbacks.onLoaded();
    });
    const failedHandle = await AdMob.addListener(
      BannerAdPluginEvents.FailedToLoad,
      (err: AdMobError) => {
        if (!disposed) callbacks.onFailed(err?.message);
      }
    );

    if (disposed) {
      void loadedHandle.remove().catch(() => {});
      void failedHandle.remove().catch(() => {});
      return () => {};
    }

    handles.push(loadedHandle, failedHandle);

    await AdMob.prepareBanner({
      adId: ADMOB_NEARBY_BANNER_AD_ID,
      adSize: BannerAdSize.MEDIUM_RECTANGLE,
      position: BannerAdPosition.TOP_CENTER,
    });
  } catch (err) {
    if (!disposed) {
      callbacks.onFailed(err instanceof Error ? err.message : undefined);
    }
  }

  return cleanup;
}

export async function showNearbyMediumRectangleBanner(marginTopDp: number): Promise<void> {
  if (!isAdMobNativeSupported()) return;
  await AdMob.showBanner({
    adId: ADMOB_NEARBY_BANNER_AD_ID,
    adSize: BannerAdSize.MEDIUM_RECTANGLE,
    position: BannerAdPosition.TOP_CENTER,
    margin: Math.max(0, Math.round(marginTopDp)),
  });
}

export async function hideNearbyBanner(): Promise<void> {
  if (!isAdMobNativeSupported()) return;
  await AdMob.hideBanner().catch(() => {});
}

export async function resumeNearbyBanner(): Promise<void> {
  if (!isAdMobNativeSupported()) return;
  await AdMob.resumeBanner().catch(() => {});
}

export async function removeNearbyBanner(): Promise<void> {
  if (!isAdMobNativeSupported()) return;
  await AdMob.removeBanner().catch(() => {});
}

export interface RewardedVideoAdResult {
  rewarded: boolean;
  reason?: 'rewarded' | 'dismissed' | 'failed';
  rewardItem?: AdMobRewardItem;
  errorMessage?: string;
}

export async function showAdMobRewardedVideoAd(): Promise<RewardedVideoAdResult> {
  if (!isAdMobNativeSupported()) {
    return {
      rewarded: false,
      reason: 'failed',
      errorMessage: 'Not running in Capacitor native environment',
    };
  }

  const ready = await ensureAdMobInitialized();
  if (!ready) {
    return {
      rewarded: false,
      reason: 'failed',
      errorMessage: 'AdMob initialization failed',
    };
  }

  const handles: PluginListenerHandle[] = [];
  let earnedRewardItem: AdMobRewardItem | undefined;
  let earnedRewardEventFired = false;
  let failureMessage = '';

  const removeListeners = () => {
    const list = handles.splice(0, handles.length);
    for (const h of list) {
      void h.remove().catch(() => {});
    }
  };

  try {
    const rewardHandle = await AdMob.addListener(
      RewardAdPluginEvents.Rewarded,
      (item: AdMobRewardItem) => {
        earnedRewardEventFired = true;
        earnedRewardItem = item;
      }
    );
    const failedLoadHandle = await AdMob.addListener(
      RewardAdPluginEvents.FailedToLoad,
      (err: AdMobError) => {
        if (err?.message) failureMessage = err.message;
      }
    );
    const failedShowHandle = await AdMob.addListener(
      RewardAdPluginEvents.FailedToShow,
      (err: AdMobError) => {
        if (err?.message) failureMessage = err.message;
      }
    );
    handles.push(rewardHandle, failedLoadHandle, failedShowHandle);

    await AdMob.prepareRewardVideoAd({
      adId: ADMOB_REWARDED_VIDEO_AD_ID,
      immersiveMode: true,
    });

    const showResult = await AdMob.showRewardVideoAd({
      adId: ADMOB_REWARDED_VIDEO_AD_ID,
    });

    // Ensure reward is granted ONLY when onRewardedVideoAdReward fired (or returned reward item from the same show lifecycle)
    if (earnedRewardEventFired) {
      return {
        rewarded: true,
        reason: 'rewarded',
        rewardItem: earnedRewardItem || showResult,
      };
    }

    return {
      rewarded: false,
      reason: 'dismissed',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : failureMessage;
    const lower = (msg || '').toLowerCase();
    if (lower.includes('dismiss') || lower.includes('cancel')) {
      return {
        rewarded: false,
        reason: 'dismissed',
      };
    }
    return {
      rewarded: false,
      reason: 'failed',
      errorMessage: msg || failureMessage || undefined,
    };
  } finally {
    removeListeners();
  }
}
