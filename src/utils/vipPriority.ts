import { ChatThread, FrameId, UserProfile, VipTierId } from '../types/app';

export const VIP_TIER_RANK: Record<VipTierId, number> = {
  ultimate: 3,
  svip: 2,
  vip: 1,
  none: 0,
};

export const EXCLUSIVE_VIP_WING_FRAMES: readonly FrameId[] = [
  'vip-wings',
  'svip-wings',
  'ultimate-wings',
];

export function isExclusiveVipWingFrame(frame: FrameId | string | undefined | null): boolean {
  return frame === 'vip-wings' || frame === 'svip-wings' || frame === 'ultimate-wings';
}

export function getExclusiveVipFrameId(tier: VipTierId | undefined | null): FrameId {
  if (tier === 'ultimate') return 'ultimate-wings';
  if (tier === 'svip') return 'svip-wings';
  if (tier === 'vip') return 'vip-wings';
  return 'none';
}

export function isLegacyAutoVipFrame(
  frame: FrameId | string | undefined | null,
  vipTier: VipTierId | undefined | null
): boolean {
  if (!vipTier || vipTier === 'none' || !frame) return false;
  if (vipTier === 'ultimate') {
    return (
      frame === 'gold-crown' ||
      frame === 'flame-vip' ||
      frame === 'emerald-glow' ||
      frame === 'pink-rose'
    );
  }
  if (vipTier === 'svip') {
    return frame === 'flame-vip' || frame === 'emerald-glow' || frame === 'pink-rose';
  }
  if (vipTier === 'vip') {
    return frame === 'emerald-glow' || frame === 'pink-rose';
  }
  return false;
}

export function resolveEffectiveDisplayFrame(params: {
  frame?: FrameId;
  vipTier?: VipTierId;
  hasCustomStoreFrame?: boolean;
  isOfficialSupport?: boolean;
}): FrameId {
  const {
    frame = 'none',
    vipTier = 'none',
    hasCustomStoreFrame = false,
    isOfficialSupport = false,
  } = params;

  if (isOfficialSupport) {
    return frame || 'royal-diamond';
  }

  if (hasCustomStoreFrame && frame && frame !== 'none' && !isExclusiveVipWingFrame(frame)) {
    return frame;
  }

  if (vipTier && vipTier !== 'none') {
    if (
      !frame ||
      frame === 'none' ||
      isExclusiveVipWingFrame(frame) ||
      isLegacyAutoVipFrame(frame, vipTier)
    ) {
      return getExclusiveVipFrameId(vipTier);
    }
    return frame;
  }

  return frame || 'none';
}

export function getVipTierRank(tier: VipTierId | undefined | null): number {
  if (!tier) return 0;
  return VIP_TIER_RANK[tier] ?? 0;
}

/**
 * Returns the subscriber's counter for display and priority comparison.
 * Active subscribers without a persisted counter yet default to 1.
 */
export function getDisplaySubscriptionCount(
  tier: VipTierId | undefined | null,
  subscriptionCount?: number | null
): number {
  if (!tier || tier === 'none') return 0;
  if (typeof subscriptionCount === 'number' && Number.isFinite(subscriptionCount) && subscriptionCount >= 1) {
    return Math.round(subscriptionCount);
  }
  return 1;
}

/**
 * Computes the next persisted subscriptionCount when subscribing or renewing.
 * Starts at 1 on first subscription and increments by +1 on every renewal/new subscription.
 */
export function getNextSubscriptionCount(
  currentTier: VipTierId | undefined | null,
  currentCount?: number | null
): number {
  const hasStoredCount =
    typeof currentCount === 'number' && Number.isFinite(currentCount) && currentCount >= 1;
  if (hasStoredCount) {
    return Math.round(currentCount) + 1;
  }
  if (currentTier && currentTier !== 'none') {
    return 2;
  }
  return 1;
}

export type VipComparableUser = Pick<UserProfile, 'vipTier'> &
  Partial<
    Pick<
      UserProfile,
      | 'subscriptionCount'
      | 'privacySettings'
      | 'isOfficialSupport'
      | 'isOnline'
      | 'online'
      | 'lastSeenMs'
      | 'lastActiveMs'
      | 'lastSubscribedAtMs'
      | 'createdAtMs'
    >
  >;

const VIP_ONLINE_ACTIVE_WINDOW_MS = 2 * 60 * 1000;

export function getUserPriorityRecencyMs(
  user: VipComparableUser,
  nowMs = Date.now()
): number {
  const isSubscriber =
    user.vipTier === 'vip' || user.vipTier === 'svip' || user.vipTier === 'ultimate';
  const hideOnline =
    !user.isOfficialSupport && isSubscriber && user.privacySettings?.showOnline === false;

  const subTs =
    typeof user.lastSubscribedAtMs === 'number' && Number.isFinite(user.lastSubscribedAtMs)
      ? user.lastSubscribedAtMs
      : 0;
  const createdTs =
    typeof user.createdAtMs === 'number' && Number.isFinite(user.createdAtMs)
      ? user.createdAtMs
      : 0;

  if (hideOnline) {
    return Math.max(subTs, createdTs);
  }

  const seenTs =
    typeof user.lastActiveMs === 'number' && Number.isFinite(user.lastActiveMs)
      ? user.lastActiveMs
      : typeof user.lastSeenMs === 'number' && Number.isFinite(user.lastSeenMs)
      ? user.lastSeenMs
      : 0;
  const isVisiblyOnline =
    (user.isOnline === true || user.online === true) &&
    seenTs > 0 &&
    seenTs <= nowMs + 5 * 60 * 1000 &&
    nowMs - seenTs <= VIP_ONLINE_ACTIVE_WINDOW_MS;

  if (isVisiblyOnline) {
    return Math.max(nowMs, seenTs, subTs, createdTs);
  }

  return Math.max(seenTs, subTs, createdTs);
}

/**
 * Priority comparator:
 * 1. Subscription tier rank: ultimate (3) > svip (2) > vip (1) > none (0)
 * 2. Subscription/renewal count (descending)
 * 3. Most recently active or most recently subscribed (descending)
 */
export function compareUsersByVipPriority(
  a: VipComparableUser,
  b: VipComparableUser,
  nowMs = Date.now()
): number {
  const tierDiff = getVipTierRank(b.vipTier) - getVipTierRank(a.vipTier);
  if (tierDiff !== 0) return tierDiff;

  const countDiff =
    getDisplaySubscriptionCount(b.vipTier, b.subscriptionCount) -
    getDisplaySubscriptionCount(a.vipTier, a.subscriptionCount);
  if (countDiff !== 0) return countDiff;

  const recencyDiff = getUserPriorityRecencyMs(b, nowMs) - getUserPriorityRecencyMs(a, nowMs);
  if (recencyDiff !== 0) return recencyDiff;

  return 0;
}

/**
 * Chat list ordering priority:
 * 1. Official Support thread always stays pinned at the top
 * 2. Ultimate VIP subscribers (sorted among themselves by newest message)
 * 3. SVIP subscribers (sorted among themselves by newest message)
 * 4. Regular VIP and free users (sorted among themselves by newest message)
 */
export function getChatThreadPriorityRank(thread: ChatThread): number {
  if (thread.user.isOfficialSupport || thread.id === 'c-support') {
    return 3;
  }
  if (thread.user.vipTier === 'ultimate') {
    return 2;
  }
  if (thread.user.vipTier === 'svip') {
    return 1;
  }
  return 0;
}

export function sortChatThreadsByPriority(threads: ChatThread[]): ChatThread[] {
  return threads
    .map((thread, index) => ({ thread, index }))
    .sort((a, b) => {
      const rankDiff =
        getChatThreadPriorityRank(b.thread) - getChatThreadPriorityRank(a.thread);
      if (rankDiff !== 0) return rankDiff;

      const timeA =
        typeof a.thread.updatedAtMs === 'number' && Number.isFinite(a.thread.updatedAtMs)
          ? a.thread.updatedAtMs
          : 0;
      const timeB =
        typeof b.thread.updatedAtMs === 'number' && Number.isFinite(b.thread.updatedAtMs)
          ? b.thread.updatedAtMs
          : 0;
      if (timeB !== timeA) return timeB - timeA;

      return a.index - b.index;
    })
    .map((entry) => entry.thread);
}
