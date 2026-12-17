import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  NearbyGroup,
  PermissionState,
  SearchFilters,
  UserProfile,
  VipTierId,
} from '../types/app';
import { isValidCoordinates } from '../utils/geolocation';
import { COUNTRIES, ZODIAC_SIGNS, RELATIONSHIP_OPTIONS } from '../data/mockData';
import { getLocalizedCountryName } from '../data/countries';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { RankCrown } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import {
  CreateGroupResult,
  CustomLocationUpdateResult,
  formatSmartLastSeen,
  getMaxNearbyGroupsForTier,
  isOnlineStatusHidden,
  isUserActivelyOnline,
} from '../services/firebaseService';
import { useHasActiveBackHandlers, useRegisterBackHandler } from '../utils/backNavigation';
import { compareUsersByVipPriority } from '../utils/vipPriority';
import { NativeFeedAdCard } from './NativeFeedAdCard';
import { LocationPickerModal } from './LocationPickerModal';
import { useI18n } from '../i18n';
import { translateLocationLabel, translateProfileValue } from '../i18n/profileValues';
import {
  User,
  Heart,
  Gem,
  Search,
  Plus,
  X,
  Instagram,
  Share2,
  Crown,
  Delete,
  Users,
  AlertCircle,
  Globe,
  Lock,
  MapPin,
  Loader2,
  RefreshCw,
} from 'lucide-react';

const SocialPlatformIcon: React.FC<{ platform: 'instagram' | 'snapchat' | 'tiktok' | 'x' }> = ({
  platform,
}) => {
  if (platform === 'instagram') {
    return <Instagram className="w-3.5 h-3.5 text-pink-500 shrink-0" />;
  }
  if (platform === 'snapchat') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-amber-500 shrink-0" fill="currentColor">
        <path d="M12 2.5c-3.1 0-5.4 2.2-5.4 5.4v1.7c-.6.2-1.3.1-1.7.5-.3.4-.1 1 .4 1.3.7.4 1.2.8.8 1.7-.5 1.1-1.9 2.2-3.4 2.6-.4.1-.6.5-.5.9.2.6.9.9 1.9 1.1.4.1.6.4.7.8.2.5.7.6 1.3.5.9-.2 1.7.2 2.7.9 1 .7 2 1.4 3.2 1.4s2.2-.7 3.2-1.4c1-.7 1.8-1.1 2.7-.9.6.1 1.1 0 1.3-.5.1-.4.3-.7.7-.8 1-.2 1.7-.5 1.9-1.1.1-.4-.1-.8-.5-.9-1.5-.4-2.9-1.5-3.4-2.6-.4-.9.1-1.3.8-1.7.5-.3.7-.9.4-1.3-.4-.4-1.1-.3-1.7-.5V7.9c0-3.2-2.3-5.4-5.4-5.4z" />
      </svg>
    );
  }
  if (platform === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-neutral-800 dark:text-neutral-200 shrink-0" fill="currentColor">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06A6.34 6.34 0 0 0 3.14 15.7 6.34 6.34 0 0 0 9.48 22a6.34 6.34 0 0 0 6.34-6.34V8.81a8.26 8.26 0 0 0 4.77 1.5V6.86c-.34 0-.67-.06-1-.17z" />
      </svg>
    );
  }
  if (platform === 'x') {
    return (
      <svg viewBox="0 0 24 24" className="w-3 h-3 text-neutral-700 dark:text-neutral-300 shrink-0" fill="currentColor">
        <path d="M18.24 2H21l-6.56 7.5L22 22h-6.06l-4.74-6.2L5.77 22H3l7.02-8.02L2 2h6.21l4.29 5.66L18.24 2zm-1.06 18h1.52L7.1 3.9H5.47L17.18 20z" />
      </svg>
    );
  }
  return <Share2 className="w-3 h-3 text-amber-500 shrink-0" />;
};

interface NearbyScreenProps {
  currentUser: UserProfile;
  pointsBalance: number;
  users: UserProfile[];
  groups: NearbyGroup[];
  blockedIds: string[];
  currentUserTier: VipTierId;
  locationPermission?: PermissionState['location'];
  isSyncingLocation?: boolean;
  onRequestLocationPermission?: () => void;
  onRefreshNearby?: () => Promise<void> | void;
  onConfirmCustomLocation?: (coords: {
    latitude: number;
    longitude: number;
    city?: string;
    countryCode?: string;
    countryNameAr?: string;
    countryFlag?: string;
  }) => Promise<CustomLocationUpdateResult | void>;
  onResetToRealGps?: () => Promise<void> | void;
  onSelectUser: (user: UserProfile) => void;
  onCreateGroup: (
    name: string,
    regionHeader: string,
    description: string,
    isPublic: boolean
  ) => Promise<CreateGroupResult>;
  onJoinGroup: (group: NearbyGroup) => void;
  onOpenGroup?: (group: NearbyGroup) => void;
  onOpenVipCarousel: () => void;
  onDeductAdvancedSearchPoints: (cost: number) => Promise<boolean>;
  activeSubTab?: 'people' | 'groups' | 'vip';
  onSubTabChange?: (tab: 'people' | 'groups' | 'vip') => void;
  hasMoreUsers?: boolean;
  loadingMoreUsers?: boolean;
  onLoadMoreUsers?: () => void;
  hasMoreGroups?: boolean;
  loadingMoreGroups?: boolean;
  onLoadMoreGroups?: () => void;
}

const EDUCATION_OPTIONS = [
  'الثانوية العليا',
  'دبلوم',
  'بكالوريوس',
  'ماجستير',
  'دكتوراه',
];

const DEFAULT_FILTERS: SearchFilters = {
  gender: 'all',
  minAge: null,
  maxAge: null,
  maxDistanceKm: null,
  lastActiveHours: null,
  photoVerifiedOnly: false,
  locationScope: 'all',
  countryCode: '',
  city: '',
  zodiac: '',
  minHeight: null,
  relationship: '',
  education: '',
  jobQuery: '',
};

export const NearbyScreen: React.FC<NearbyScreenProps> = ({
  currentUser,
  pointsBalance,
  users,
  groups,
  blockedIds,
  currentUserTier,
  locationPermission = 'prompt',
  isSyncingLocation = false,
  onRequestLocationPermission,
  onRefreshNearby,
  onConfirmCustomLocation,
  onResetToRealGps,
  onSelectUser,
  onCreateGroup,
  onJoinGroup,
  onOpenGroup,
  onOpenVipCarousel,
  onDeductAdvancedSearchPoints,
  activeSubTab,
  onSubTabChange,
  hasMoreUsers = false,
  loadingMoreUsers = false,
  onLoadMoreUsers,
  hasMoreGroups = false,
  loadingMoreGroups = false,
  onLoadMoreGroups,
}) => {
  const { t, isRtl, language } = useI18n();
  const [internalSubTab, setInternalSubTab] = useState<'people' | 'groups' | 'vip'>('people');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: 'people' | 'groups' | 'vip') => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };
  const prevSubTabRef = useRef<'people' | 'groups' | 'vip'>(subTab);
  const [subTabSlideDir, setSubTabSlideDir] = useState<'from-left' | 'from-right' | null>(null);

  useEffect(() => {
    const prev = prevSubTabRef.current;
    if (prev !== subTab) {
      const order: ('people' | 'groups' | 'vip')[] = ['people', 'groups', 'vip'];
      const advancing = order.indexOf(subTab) > order.indexOf(prev);
      setSubTabSlideDir(
        isRtl
          ? advancing
            ? 'from-left'
            : 'from-right'
          : advancing
          ? 'from-right'
          : 'from-left'
      );
      prevSubTabRef.current = subTab;
    }
  }, [subTab, isRtl]);

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchTab, setSearchTab] = useState<'basic' | 'advanced' | 'id'>('basic');
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [locationBannerDismissed, setLocationBannerDismissed] = useState(false);
  const [nearbyLocationPickerOpen, setNearbyLocationPickerOpen] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const hasActiveBackHandlers = useHasActiveBackHandlers();

  // Pull-to-refresh state across (قريبون، مجموعات، VIP)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pullTouchRef = useRef<{
    startX: number;
    startY: number;
    locked: 'pull' | 'ignore' | null;
  } | null>(null);
  const [pullDistancePx, setPullDistancePx] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const triggerPullRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setPullDistancePx(58);
    setPresenceNowMs(Date.now());
    try {
      await Promise.all([
        Promise.resolve(onRefreshNearby?.()),
        new Promise((resolve) => window.setTimeout(resolve, 650)),
      ]);
    } catch {
      // ignore refresh failures
    } finally {
      setPresenceNowMs(Date.now());
      setIsRefreshing(false);
      setPullDistancePx(0);
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Automatic Infinite Scroll sentinels (People & Groups)
  const usersSentinelRef = useRef<HTMLDivElement | null>(null);
  const groupsSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (subTab !== 'people' || !hasMoreUsers || loadingMoreUsers || !onLoadMoreUsers) return;
    const sentinel = usersSentinelRef.current;
    const rootEl = scrollContainerRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreUsers();
        }
      },
      { root: rootEl, rootMargin: '220px 0px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [subTab, hasMoreUsers, loadingMoreUsers, onLoadMoreUsers]);

  useEffect(() => {
    if (subTab !== 'groups' || !hasMoreGroups || loadingMoreGroups || !onLoadMoreGroups) return;
    const sentinel = groupsSentinelRef.current;
    const rootEl = scrollContainerRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreGroups();
        }
      },
      { root: rootEl, rootMargin: '220px 0px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [subTab, hasMoreGroups, loadingMoreGroups, onLoadMoreGroups]);

  useRegisterBackHandler(showSearchModal, () => setShowSearchModal(false), 46);
  useRegisterBackHandler(showCreateGroupModal, () => setShowCreateGroupModal(false), 46);

  // Create group state
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupIsPublic, setNewGroupIsPublic] = useState(true);
  const [createGroupError, setCreateGroupError] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Search filters
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [advancedError, setAdvancedError] = useState('');
  const [applyingAdvanced, setApplyingAdvanced] = useState(false);
  const [idQuery, setIdQuery] = useState('');
  const [idError, setIdError] = useState('');

  const advancedSearchCost =
    currentUserTier === 'svip' || currentUserTier === 'ultimate'
      ? 0
      : currentUserTier === 'vip'
      ? 1
      : 2;

  const maxGroupsAllowed = getMaxNearbyGroupsForTier(currentUserTier);
  const createdGroupsCount = useMemo(
    () => groups.filter((g) => g.creatorId === currentUser.id).length,
    [groups, currentUser.id]
  );
  const isAtGroupLimit = createdGroupsCount >= maxGroupsAllowed;
  const canUpgradeGroupLimit = currentUserTier === 'none' || currentUserTier === 'vip';

  const availableCities = useMemo(() => {
    const citySet = new Set<string>();
    if (filters.countryCode) {
      const selectedCountry = COUNTRIES.find((c) => c.code === filters.countryCode);
      selectedCountry?.cities.forEach((city) => citySet.add(city));
      users
        .filter((u) => u.countryCode === filters.countryCode && u.city)
        .forEach((u) => citySet.add(u.city.trim()));
      if (currentUser.countryCode === filters.countryCode && currentUser.city) {
        citySet.add(currentUser.city.trim());
      }
    } else {
      if (currentUser.city) citySet.add(currentUser.city.trim());
      users.forEach((u) => {
        if (u.city) citySet.add(u.city.trim());
      });
    }
    return Array.from(citySet).filter(Boolean);
  }, [filters.countryCode, users, currentUser.countryCode, currentUser.city]);

  const filteredUsers = useMemo(() => {
    const nowMs = Date.now();
    return users
      .filter((u) => !blockedIds.includes(u.id))
      .filter((u) => {
        if (appliedFilters.gender !== 'all' && u.gender !== appliedFilters.gender) return false;

        if (appliedFilters.minAge !== null && u.age < appliedFilters.minAge) return false;
        if (appliedFilters.maxAge !== null && u.age > appliedFilters.maxAge) return false;

        if (appliedFilters.maxDistanceKm !== null) {
          if (u.privacySettings?.showDistance === false) return false;
          if (u.distanceKm > appliedFilters.maxDistanceKm) {
            return false;
          }
        }

        if (appliedFilters.lastActiveHours !== null) {
          const hideOnline = isOnlineStatusHidden(u);
          if (hideOnline) return false;
          const activeTs = u.lastActiveMs ?? u.lastSeenMs;
          if (appliedFilters.lastActiveHours <= 0.25) {
            const isRecentOnline =
              isUserActivelyOnline(u, nowMs) ||
              (typeof activeTs === 'number' && nowMs - activeTs <= 15 * 60 * 1000) ||
              (activeTs == null && u.lastActiveMinutes <= 15);
            if (!isRecentOnline) return false;
          } else {
            const maxAgeMs = appliedFilters.lastActiveHours * 60 * 60 * 1000;
            const isWithinWindow =
              isUserActivelyOnline(u, nowMs) ||
              (typeof activeTs === 'number' && nowMs - activeTs <= maxAgeMs) ||
              (activeTs == null && u.lastActiveMinutes <= appliedFilters.lastActiveHours * 60);
            if (!isWithinWindow) return false;
          }
        }

        if (appliedFilters.locationScope === 'same-city') {
          const targetCity = currentUser.city.trim();
          const userCity = (u.city || '').trim();
          if (
            (currentUser.countryCode && u.countryCode !== currentUser.countryCode) ||
            (targetCity && userCity !== targetCity)
          ) {
            return false;
          }
        } else if (appliedFilters.locationScope === 'same-country') {
          if (currentUser.countryCode && u.countryCode !== currentUser.countryCode) {
            return false;
          }
        } else {
          if (appliedFilters.countryCode && u.countryCode !== appliedFilters.countryCode) {
            return false;
          }
          if (
            appliedFilters.city &&
            (u.city || '').trim() !== appliedFilters.city.trim()
          ) {
            return false;
          }
        }

        if (appliedFilters.zodiac && u.zodiac !== appliedFilters.zodiac) return false;

        if (
          appliedFilters.minHeight !== null &&
          (u.heightCm <= 0 || u.heightCm < appliedFilters.minHeight)
        ) {
          return false;
        }

        if (
          appliedFilters.relationship &&
          appliedFilters.relationship !== 'لا أفضلية' &&
          u.relationship !== appliedFilters.relationship
        ) {
          return false;
        }

        if (appliedFilters.education) {
          const edu = (u.education || '').trim().toLowerCase();
          if (!edu.includes(appliedFilters.education.trim().toLowerCase())) {
            return false;
          }
        }

        if (appliedFilters.jobQuery.trim()) {
          const job = (u.jobTitle || '').trim().toLowerCase();
          if (!job.includes(appliedFilters.jobQuery.trim().toLowerCase())) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const priorityDiff = compareUsersByVipPriority(a, b, nowMs);
        if (priorityDiff !== 0) return priorityDiff;
        const aHidden = a.privacySettings?.showDistance === false;
        const bHidden = b.privacySettings?.showDistance === false;
        if (aHidden !== bHidden) return aHidden ? 1 : -1;
        if (!aHidden && a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        return 0;
      });
  }, [users, blockedIds, appliedFilters, currentUser.city, currentUser.countryCode]);

  const vipUsers = useMemo(() => {
    const nowMs = Date.now();
    return users
      .filter((u) => u.vipTier !== 'none' && !blockedIds.includes(u.id))
      .sort((a, b) => compareUsersByVipPriority(a, b, nowMs));
  }, [users, blockedIds]);

  const groupedByRegion = useMemo(() => {
    const map: Record<string, { minDistanceKm: number; items: NearbyGroup[] }> = {};
    groups.forEach((g) => {
      const key = g.regionHeader || t('nearbyGroupsTab');
      const dist = Number.isFinite(g.distanceKm) ? Math.max(0, g.distanceKm) : 0;
      if (!map[key]) {
        map[key] = { minDistanceKm: dist, items: [] };
      } else {
        map[key].minDistanceKm = Math.min(map[key].minDistanceKm, dist);
      }
      map[key].items.push(g);
    });
    return Object.entries(map)
      .map(([region, bucket]) => ({
        region,
        minDistanceKm: bucket.minDistanceKm,
        items: [...bucket.items].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)),
      }))
      .sort((a, b) => a.minDistanceKm - b.minDistanceKm);
  }, [groups, t]);

  const handleApplyBasicFilters = () => {
    setAppliedFilters(filters);
    setShowSearchModal(false);
    setSubTab('people');
  };

  const handleApplyAdvancedFilters = async () => {
    if (applyingAdvanced) return;
    setAdvancedError('');

    if (advancedSearchCost > 0 && pointsBalance < advancedSearchCost) {
      setAdvancedError(
        t('nearbyAdvInsufficientErr', {
          cost: advancedSearchCost,
          balance: pointsBalance,
        })
      );
      return;
    }

    setApplyingAdvanced(true);
    try {
      const ok = await onDeductAdvancedSearchPoints(advancedSearchCost);
      if (!ok) {
        setAdvancedError(t('nearbyAdvDeductErr', { cost: advancedSearchCost }));
        return;
      }
      setAppliedFilters(filters);
      setShowSearchModal(false);
      setSubTab('people');
    } catch (err) {
      setAdvancedError(
        err instanceof Error ? err.message : t('nearbyAdvFallbackErr')
      );
    } finally {
      setApplyingAdvanced(false);
    }
  };

  const handleResetFilters = () => {
    setAdvancedError('');
    setFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
  };

  const handleKeypadPress = (key: string) => {
    setIdError('');
    if (key === '<') {
      setIdQuery((prev) => prev.slice(0, -1));
    } else if (key === 'OK') {
      if (!idQuery.trim()) {
        setIdError(t('nearbyIdMissingErr'));
        return;
      }
      const match = users.find((u) => u.numericId === idQuery.trim());
      if (match) {
        setShowSearchModal(false);
        setIdQuery('');
        onSelectUser(match);
      } else {
        setIdError(t('nearbyIdNotFoundErr', { id: idQuery }));
      }
    } else if (idQuery.length < 10) {
      setIdQuery((prev) => prev + key);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAtGroupLimit) {
      const limitText =
        maxGroupsAllowed === 1
          ? t('nearbyGroupLimitOne')
          : t('nearbyGroupLimitMany', { count: maxGroupsAllowed });
      setCreateGroupError(t('nearbyGroupLimitErr', { limit: limitText }));
      return;
    }
    const cleanName = newGroupName.trim();
    const cleanDesc = newGroupDesc.trim();
    if (cleanName.length < 3) {
      setCreateGroupError(t('nearbyGroupNameShortErr'));
      return;
    }
    if (cleanDesc.length < 6) {
      setCreateGroupError(t('nearbyGroupDescShortErr'));
      return;
    }

    const fallbackCountryName = getLocalizedCountryName(
      currentUser.countryCode,
      currentUser.countryNameAr,
      isRtl
    );
    const fallbackRegion = currentUser.city
      ? `${currentUser.city} - ${fallbackCountryName}`
      : fallbackCountryName || t('nearbyGroupsTab');

    setCreateGroupError('');
    setCreatingGroup(true);
    try {
      const result = await onCreateGroup(cleanName, fallbackRegion, cleanDesc, newGroupIsPublic);
      if (!result.ok) {
        if (result.reason === 'limit_reached') {
          const allowed = result.maxAllowed ?? maxGroupsAllowed;
          const limitText =
            allowed === 1
              ? t('nearbyGroupLimitOne')
              : t('nearbyGroupLimitMany', { count: allowed });
          setCreateGroupError(t('nearbyGroupLimitErr', { limit: limitText }));
        } else {
          setCreateGroupError(t('nearbyGroupCreateErr'));
        }
        return;
      }
      setNewGroupName('');
      setNewGroupDesc('');
      setNewGroupIsPublic(true);
      setCreateGroupError('');
      setShowCreateGroupModal(false);
    } finally {
      setCreatingGroup(false);
    }
  };

  const hasActiveFilters =
    appliedFilters.gender !== 'all' ||
    appliedFilters.minAge !== null ||
    appliedFilters.maxAge !== null ||
    appliedFilters.maxDistanceKm !== null ||
    appliedFilters.lastActiveHours !== null ||
    appliedFilters.locationScope !== 'all' ||
    Boolean(appliedFilters.countryCode) ||
    Boolean(appliedFilters.city) ||
    Boolean(appliedFilters.zodiac) ||
    appliedFilters.minHeight !== null ||
    Boolean(appliedFilters.relationship) ||
    Boolean(appliedFilters.education) ||
    Boolean(appliedFilters.jobQuery.trim());

  return (
    <div className="relative flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Brand Gradient Header */}
      <header
        data-nearby-header="true"
        className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 sticky top-0 z-30 shadow-sm"
      >
        <div className="min-h-[54px] py-1.5 px-3 flex items-center justify-between gap-2">
          {/* 3 Navigation Tabs */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              onClick={() => setSubTab('people')}
              className={`min-w-[44px] min-h-[40px] py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all leading-snug text-center ${
                subTab === 'people'
                  ? 'bg-white text-[#FB176C] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label={t('nearbyPeopleTab')}
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">{t('nearbyPeopleTab')}</span>
            </button>

            <button
              onClick={() => setSubTab('groups')}
              className={`min-w-[44px] min-h-[40px] py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all leading-snug text-center ${
                subTab === 'groups'
                  ? 'bg-white text-[#FB176C] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label={t('nearbyGroupsTab')}
            >
              <div className="relative flex items-center shrink-0">
                <Heart className="w-4 h-4 fill-current" />
                <Heart className="w-3 h-3 -mr-1.5 opacity-80" />
              </div>
              <span className="text-xs font-bold">{t('nearbyGroupsTab')}</span>
            </button>

            <button
              onClick={() => setSubTab('vip')}
              className={`min-w-[44px] min-h-[40px] py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all leading-snug text-center ${
                subTab === 'vip'
                  ? 'bg-white text-[#FB176C] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label={t('nearbyVipTab')}
            >
              <Gem className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">{t('nearbyVipTab')}</span>
            </button>
          </div>

          {/* Search Icon */}
          <button
            onClick={() => setShowSearchModal(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors relative shrink-0"
            aria-label={t('nearbySearchTitle')}
          >
            <Search className="w-5 h-5" />
            {hasActiveFilters && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-yellow-300" />
            )}
          </button>
        </div>
      </header>

      {/* Active filter indicator */}
      {hasActiveFilters && subTab === 'people' && (
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-100 dark:border-rose-900 flex items-center justify-between text-xs gap-2">
          <span className="text-[#FB176C] font-bold">{t('nearbyFilterResults', { count: filteredUsers.length })}</span>
          <button
            onClick={handleResetFilters}
            className="text-neutral-600 dark:text-neutral-300 underline font-semibold shrink-0"
          >
            {t('nearbyResetFilters')}
          </button>
        </div>
      )}

      {/* Main Content with Pull-to-Refresh */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden pb-20"
        onTouchStart={(e) => {
          if (e.touches.length !== 1 || isRefreshing) {
            pullTouchRef.current = null;
            return;
          }
          const scrollEl = scrollContainerRef.current;
          if (!scrollEl || scrollEl.scrollTop > 2) {
            pullTouchRef.current = null;
            return;
          }
          const touch = e.touches[0];
          pullTouchRef.current = {
            startX: touch.clientX,
            startY: touch.clientY,
            locked: null,
          };
        }}
        onTouchMove={(e) => {
          const pull = pullTouchRef.current;
          if (!pull || isRefreshing || e.touches.length !== 1) return;
          const scrollEl = scrollContainerRef.current;
          if (!scrollEl || scrollEl.scrollTop > 2) {
            pull.locked = 'ignore';
            setPullDistancePx(0);
            return;
          }
          const touch = e.touches[0];
          const dx = touch.clientX - pull.startX;
          const dy = touch.clientY - pull.startY;
          if (!pull.locked) {
            if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
            if (dy > 8 && dy > Math.abs(dx) * 1.15) {
              pull.locked = 'pull';
            } else {
              pull.locked = 'ignore';
              return;
            }
          }
          if (pull.locked !== 'pull') return;
          if (dy <= 0) {
            setPullDistancePx(0);
            return;
          }
          const damped = Math.min(84, Math.round(dy * 0.48));
          setPullDistancePx(damped);
        }}
        onTouchEnd={() => {
          const pull = pullTouchRef.current;
          pullTouchRef.current = null;
          if (isRefreshing) return;
          if (pull?.locked === 'pull' && pullDistancePx >= 52) {
            void triggerPullRefresh();
          } else {
            setPullDistancePx(0);
          }
        }}
        onTouchCancel={() => {
          pullTouchRef.current = null;
          if (!isRefreshing) setPullDistancePx(0);
        }}
      >
        {(pullDistancePx > 0 || isRefreshing) && (
          <div
            className="flex flex-col items-center justify-center overflow-hidden bg-[#FAFAFA] dark:bg-[#121212] transition-[height,opacity] duration-200 ease-out"
            style={{
              height: `${isRefreshing ? 58 : pullDistancePx}px`,
              opacity: isRefreshing ? 1 : Math.min(1, pullDistancePx / 36),
            }}
          >
            <div className="flex items-center gap-2 py-2">
              {isRefreshing ? (
                <span
                  aria-label="جاري التحديث"
                  className="w-5 h-5 rounded-full border-2 border-[#FB176C]/25 border-t-[#FB176C] animate-spin"
                />
              ) : (
                <RefreshCw
                  className="w-4 h-4 text-[#FB176C] transition-transform duration-100"
                  style={{ transform: `rotate(${Math.min(320, pullDistancePx * 4)}deg)` }}
                />
              )}
              <span className="text-[11px] font-bold text-[#FB176C]">
                {isRefreshing
                  ? 'جاري تحديث القائمة...'
                  : pullDistancePx >= 52
                  ? 'اتركه للتحديث'
                  : 'اسحب للأسفل للتحديث'}
              </span>
            </div>
          </div>
        )}
        <div
          key={subTab}
          className={`min-h-full ${
            subTabSlideDir === 'from-left'
              ? 'animate-tab-from-left'
              : subTabSlideDir === 'from-right'
              ? 'animate-tab-from-right'
              : ''
          }`}
        >
        {subTab === 'people' && (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {currentUser.isCustomLocation && (
              <div className="px-4 py-2.5 bg-[#FB176C]/8 dark:bg-[#FB176C]/14 border-b border-[#FB176C]/20 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-[#FB176C] shrink-0" />
                  <span className="text-[11px] font-extrabold text-neutral-800 dark:text-neutral-100 truncate">
                    {t('nearbyCustomLocationActive')}{' '}
                    {[
                      translateLocationLabel(currentUser.city, t, language),
                      getLocalizedCountryName(
                        currentUser.countryCode,
                        currentUser.countryNameAr,
                        isRtl
                      ),
                    ]
                      .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
                      .join(', ')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onConfirmCustomLocation && (
                    <button
                      type="button"
                      onClick={() => setNearbyLocationPickerOpen(true)}
                      className="px-2.5 py-1 rounded-xl bg-[#FB176C]/15 hover:bg-[#FB176C]/25 text-[#FB176C] text-[11px] font-extrabold transition-colors leading-snug"
                    >
                      {t('change')}
                    </button>
                  )}
                  {onResetToRealGps && (
                    <button
                      type="button"
                      disabled={isSyncingLocation}
                      onClick={() => {
                        void Promise.resolve(onResetToRealGps()).catch(() => {});
                      }}
                      className="px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60 leading-snug"
                    >
                      {isSyncingLocation && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                      <span>GPS</span>
                    </button>
                  )}
                </div>
              </div>
            )}
            {locationPermission !== 'granted' && !currentUser.isCustomLocation && !locationBannerDismissed && (
              <div className="px-4 py-3 bg-[#FB176C]/8 dark:bg-[#FB176C]/12 border-b border-[#FB176C]/20 flex items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#FB176C]/15 text-[#FB176C] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-neutral-800 dark:text-neutral-100 leading-relaxed">
                      {locationPermission === 'denied'
                        ? isValidCoordinates(currentUser.latitude, currentUser.longitude)
                          ? t('nearbyLocDeniedSaved')
                          : t('nearbyLocDeniedCity', {
                              city:
                                translateLocationLabel(currentUser.city?.trim(), t, language) ||
                                getLocalizedCountryName(
                                  currentUser.countryCode,
                                  currentUser.countryNameAr,
                                  isRtl
                                ) ||
                                t('nearbyLocRegisteredFallback'),
                            })
                        : t('nearbyLocPromptEnable')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onRequestLocationPermission && (
                    <button
                      type="button"
                      disabled={isSyncingLocation}
                      onClick={onRequestLocationPermission}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-all shadow-xs"
                    >
                      {isSyncingLocation && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>{t('confirm')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLocationBannerDismissed(true)}
                    className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 flex items-center justify-center"
                    aria-label={t('hide')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {filteredUsers.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <p className="text-sm font-bold text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {t('nearbyNoUsers')}
                </p>
                {users.length > 0 && (
                  <button
                    onClick={handleResetFilters}
                    className="mt-3 px-5 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-bold leading-snug"
                  >
                    {t('nearbyResetFilters')}
                  </button>
                )}
              </div>
            ) : (
              filteredUsers.map((user, index) => (
                <React.Fragment key={user.id}>
                  <button
                    onClick={() => onSelectUser(user)}
                    className={`w-full px-5 py-3.5 flex items-start gap-3.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    {(() => {
                      const hideOnline = isOnlineStatusHidden(user);
                      const activeTs = user.lastActiveMs ?? user.lastSeenMs;
                      const visibleOnline = isUserActivelyOnline(user, presenceNowMs);
                      const showDistance = user.privacySettings?.showDistance !== false;
                      return (
                        <>
                          <AvatarWithFrame
                            src={user.avatar}
                            name={user.name}
                            frame={user.frame}
                            vipTier={user.vipTier}
                            hasCustomStoreFrame={user.hasCustomStoreFrame}
                            size="md"
                            online={visibleOnline}
                            showOfflineDot
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                                  {user.name}
                                </span>
                                <VipBadge
                                  tier={user.vipTier}
                                  subscriptionCount={user.subscriptionCount}
                                  compact
                                />
                              </div>

                              <span
                                className={`text-[11px] whitespace-nowrap shrink-0 tabular-nums font-semibold ${
                                  visibleOnline
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-neutral-400 dark:text-neutral-500'
                                }`}
                              >
                                {formatSmartLastSeen(
                                  user.isOnline,
                                  activeTs,
                                  hideOnline,
                                  presenceNowMs,
                                  language
                                )}
                                {showDistance
                                  ? ` • ${translateLocationLabel(user.distanceLabel, t, language)}`
                                  : ''}
                              </span>
                            </div>

                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <CountryFlag code={user.countryCode} flag={user.countryFlag} size="sm" />
                        <AgeGenderBadge gender={user.gender} age={user.age} />
                      </div>

                      {(() => {
                        const socialItems = [...(user.socialLinks || [])];
                        if (
                          user.linkedAccounts?.tiktokHandle &&
                          !socialItems.some((s) => s.platform === 'tiktok')
                        ) {
                          socialItems.push({
                            platform: 'tiktok',
                            handle: user.linkedAccounts.tiktokHandle,
                          });
                        }
                        if (socialItems.length === 0) return null;
                        return (
                          <div className="mt-1.5 flex items-center gap-2.5 flex-wrap text-neutral-500 dark:text-neutral-400">
                            {socialItems.map((s) => (
                              <span
                                key={`${s.platform}-${s.handle}`}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold"
                              >
                                <SocialPlatformIcon platform={s.platform} />
                                <span className="truncate max-w-[95px]">{s.handle}</span>
                              </span>
                            ))}
                          </div>
                        );
                      })()}

                      <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300 line-clamp-1">
                        {user.isOfficialSupport ? t('supportBioOfficial') : user.bio}
                      </p>
                          </div>
                        </>
                      );
                    })()}
                  </button>
                  {index === 2 && (
                    <NativeFeedAdCard
                      onInternalCtaClick={onOpenVipCarousel}
                      bannerVisibleAllowed={subTab === 'people' && !hasActiveBackHandlers}
                    />
                  )}
                </React.Fragment>
              ))
            )}
            {(hasMoreUsers || loadingMoreUsers) && (
              <div
                ref={usersSentinelRef}
                aria-hidden="true"
                className="py-4 flex items-center justify-center min-h-[32px]"
              >
                {loadingMoreUsers && <Loader2 className="w-5 h-5 animate-spin text-[#FB176C]" />}
              </div>
            )}
          </div>
        )}

        {subTab === 'groups' && (
          <div className="relative min-h-full pb-16 flex flex-col">
            {/* Created Groups Quota Bar */}
            <div className="px-4 py-2.5 bg-white dark:bg-[#1E1E1E] border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-neutral-600 dark:text-neutral-300 tabular-nums">
                {t('nearbyCreatedGroupsLabel')}{' '}
                <span className="text-[#FB176C] font-extrabold">{createdGroupsCount}</span> /{' '}
                {maxGroupsAllowed}
              </span>
              {isAtGroupLimit && canUpgradeGroupLimit ? (
                <button
                  type="button"
                  onClick={onOpenVipCarousel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 font-extrabold hover:bg-amber-500/25 transition-colors"
                >
                  <Crown className="w-3 h-3" />
                  <span>{t('nearbyUpgradeMoreGroups')}</span>
                </button>
              ) : (
                <span className="text-neutral-400 dark:text-neutral-500 font-semibold">
                  {currentUserTier === 'none'
                    ? t('nearbyGroupsQuotaFree')
                    : currentUserTier === 'vip'
                    ? t('nearbyGroupsQuotaVip')
                    : t('nearbyGroupsQuotaHigh', {
                        tier: currentUserTier === 'ultimate' ? 'ultimate VIP' : 'SVIP',
                      })}
                </span>
              )}
            </div>

            {groupedByRegion.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#FB176C]/10 text-[#FB176C] flex items-center justify-center mb-3">
                  <Users className="w-7 h-7" />
                </div>
                <p className="text-sm font-bold text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-[260px]">
                  {t('nearbyNoGroups')}
                </p>
              </div>
            ) : (
              groupedByRegion.map(({ region, minDistanceKm, items }) => {
                const distanceLabel =
                  minDistanceKm < 1
                    ? '< 1 km'
                    : `${Math.round(minDistanceKm * 10) / 10} km`;
                return (
                <div key={region}>
                  <div className="px-4 py-2 bg-neutral-100/95 dark:bg-[#171717] border-y border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between gap-2 text-xs font-bold text-neutral-700 dark:text-neutral-200">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#FB176C] shrink-0" />
                      <span className="truncate">{translateLocationLabel(region, t, language)}</span>
                    </div>
                    <span className="text-[11px] font-extrabold text-[#FB176C] tabular-nums whitespace-nowrap shrink-0">
                      {distanceLabel}
                    </span>
                  </div>
                  <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
                    {items.map((grp) => {
                      const isGrpPublic = grp.isPublic !== false;
                      const isBannedFromGroup = Boolean(grp.bannedIds?.includes(currentUser.id));
                      return (
                        <button
                          type="button"
                          key={grp.id}
                          onClick={() => (onOpenGroup ? onOpenGroup(grp) : onJoinGroup(grp))}
                          className={`w-full px-4 py-3.5 flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors cursor-pointer ${isRtl ? 'text-right' : 'text-left'} ${
                            isBannedFromGroup ? 'opacity-65' : ''
                          }`}
                        >
                          <AvatarWithFrame src={grp.avatar} name={grp.name} size="md" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h4 className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                                  {grp.name}
                                </h4>
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 inline-flex items-center gap-0.5 ${
                                    isGrpPublic
                                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-neutral-200/80 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                                  }`}
                                >
                                  {isGrpPublic ? (
                                    <Globe className="w-2.5 h-2.5" />
                                  ) : (
                                    <Lock className="w-2.5 h-2.5" />
                                  )}
                                  <span>{isGrpPublic ? t('nearbyGroupPublic') : t('nearbyGroupPrivate')}</span>
                                </span>
                                {isBannedFromGroup && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-rose-500/10 text-rose-500 text-[10px] font-bold shrink-0">
                                    {t('nearbyGroupBannedBadge')}
                                  </span>
                                )}
                              </div>
                              <span className="text-[#FB176C] text-xs font-extrabold tabular-nums shrink-0 flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{grp.memberCount}/{grp.maxMembers}</span>
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
                              {grp.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                );
              })
            )}
            {(hasMoreGroups || loadingMoreGroups) && (
              <div
                ref={groupsSentinelRef}
                aria-hidden="true"
                className="py-4 flex items-center justify-center min-h-[32px]"
              >
                {loadingMoreGroups && <Loader2 className="w-5 h-5 animate-spin text-[#FB176C]" />}
              </div>
            )}
          </div>
        )}

        {subTab === 'vip' && (
          <div className="p-3 space-y-3">
            {/* Top VIP Promo Banner */}
            <button
              onClick={onOpenVipCarousel}
              className={`w-full p-4 rounded-2xl bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] text-white shadow-md flex items-center justify-between gap-3 ${isRtl ? 'text-right' : 'text-left'}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-extrabold leading-snug">
                  <Crown className="w-5 h-5 fill-amber-300 text-amber-100 shrink-0" />
                  <span>{t('nearbyVipMembersTitle')}</span>
                </div>
                <p className="text-xs text-white/90 mt-1 leading-relaxed">
                  {t('meVipCardSubtitle')}
                </p>
              </div>
              <span className="px-3.5 py-1.5 rounded-xl bg-white text-[#FB176C] text-xs font-extrabold shrink-0 leading-snug">
                VIP
              </span>
            </button>

            {/* VIP Numbered Leaderboard */}
            <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-100 dark:border-neutral-800">
              {vipUsers.map((user, index) => {
                const rank = index + 1;
                const isTopThree = rank <= 3;
                const topRankTint =
                  rank === 1
                    ? 'bg-gradient-to-l from-amber-50/90 via-amber-50/35 to-transparent dark:from-amber-950/30 dark:via-amber-950/10 dark:to-transparent'
                    : rank === 2
                    ? 'bg-gradient-to-l from-slate-100/90 via-slate-50/40 to-transparent dark:from-slate-800/35 dark:via-slate-900/15 dark:to-transparent'
                    : rank === 3
                    ? 'bg-gradient-to-l from-orange-50/85 via-orange-50/30 to-transparent dark:from-orange-950/25 dark:via-orange-950/10 dark:to-transparent'
                    : '';
                const rankNumColor =
                  rank === 1
                    ? 'text-amber-500 dark:text-amber-400'
                    : rank === 2
                    ? 'text-slate-500 dark:text-slate-300'
                    : 'text-amber-700 dark:text-orange-400';

                return (
                  <button
                    key={user.id}
                    onClick={() => onSelectUser(user)}
                    className={`w-full px-4 ${isTopThree ? 'py-4' : 'py-3'} first:rounded-t-2xl last:rounded-b-2xl flex items-center gap-3.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors ${topRankTint} ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <div className="w-10 flex flex-col items-center justify-center shrink-0">
                      {isTopThree ? (
                        <div className="flex flex-col items-center leading-none">
                          <RankCrown rank={rank as 1 | 2 | 3} className="w-7 h-7 drop-shadow-xs" />
                          <span className={`text-xl font-black tabular-nums -mt-1 ${rankNumColor}`}>
                            {rank}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm font-extrabold text-neutral-400 tabular-nums">
                          {rank}
                        </span>
                      )}
                    </div>

                    <AvatarWithFrame
                      src={user.avatar}
                      name={user.name}
                      frame={user.frame}
                      vipTier={user.vipTier}
                      hasCustomStoreFrame={user.hasCustomStoreFrame}
                      animatedVipFrame
                      size={isTopThree ? 'md' : 'sm'}
                      online={isUserActivelyOnline(user, presenceNowMs)}
                      showOfflineDot
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`${isTopThree ? 'text-base' : 'text-sm'} font-extrabold truncate ${
                            user.vipTier === 'ultimate'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#FB176C]'
                          }`}
                        >
                          {user.name}
                        </span>
                        <VipBadge
                          tier={user.vipTier}
                          subscriptionCount={user.subscriptionCount}
                          compact={!isTopThree}
                        />
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <CountryFlag code={user.countryCode} flag={user.countryFlag} size="sm" />
                        <AgeGenderBadge gender={user.gender} age={user.age} />
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-1">
                        {[
                          user.city ? translateLocationLabel(user.city, t, language) : '',
                          user.privacySettings?.showDistance !== false && user.distanceLabel
                            ? translateLocationLabel(user.distanceLabel, t, language)
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </div>

      {subTab === 'groups' && (
        <button
          onClick={() => {
            setCreateGroupError('');
            setShowCreateGroupModal(true);
          }}
          className={`fixed bottom-[145px] ${isRtl ? 'left-5 sm:left-5' : 'right-5 sm:right-5'} sm:absolute sm:bottom-5 z-20 w-13 h-13 rounded-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] hover:brightness-105 text-white shadow-lg shadow-[#FB176C]/35 flex items-center justify-center transition-all active:scale-95`}
          aria-label={t('nearbyCreateGroupBtn')}
        >
          <Plus className="w-6 h-6" strokeWidth={2.5} />
        </button>
      )}

      {/* Search & ID Lookup Modal */}
      {showSearchModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSearchModal(false)}
        >
          <div
            className="w-full max-w-[390px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Brand Gradient Modal Header with 3 Tabs */}
            <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 pt-3 pb-2">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-extrabold leading-snug">{t('nearbySearchTitle')}</h3>
                <button
                  onClick={() => setShowSearchModal(false)}
                  aria-label={t('close')}
                  className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-white/15 p-1 rounded-xl">
                <button
                  onClick={() => setSearchTab('basic')}
                  className={`py-1.5 px-1 text-xs font-bold rounded-lg transition-colors leading-snug text-center ${
                    searchTab === 'basic' ? 'bg-white text-[#FB176C]' : 'text-white'
                  }`}
                >
                  {t('search')}
                </button>
                <button
                  onClick={() => setSearchTab('advanced')}
                  className={`py-1.5 px-1 text-xs font-bold rounded-lg transition-colors leading-snug text-center ${
                    searchTab === 'advanced' ? 'bg-white text-[#FB176C]' : 'text-white'
                  }`}
                >
                  VIP / {t('apply')}
                </button>
                <button
                  onClick={() => setSearchTab('id')}
                  className={`py-1.5 px-1 text-xs font-bold rounded-lg transition-colors leading-snug text-center ${
                    searchTab === 'id' ? 'bg-white text-[#FB176C]' : 'text-white'
                  }`}
                >
                  ID
                </button>
              </div>
            </div>

            <div className="p-4 max-h-[76dvh] overflow-y-auto">
              {searchTab === 'basic' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                      {t('genderLabel')}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'female', label: t('female') },
                        { id: 'male', label: t('male') },
                        { id: 'all', label: t('nearbyAllGenders') },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setFilters((f) => ({
                              ...f,
                              gender: opt.id as SearchFilters['gender'],
                            }))
                          }
                          className={`py-2 px-1 rounded-xl text-xs font-bold border transition-colors leading-snug text-center ${
                            filters.gender === opt.id
                              ? 'border-[#FB176C] bg-[#FB176C]/10 text-[#FB176C]'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                      {t('nearbyDistanceLabel')}
                    </label>
                    <select
                      value={filters.maxDistanceKm ?? ''}
                      onChange={(e) =>
                        setFilters((f) => ({
                          ...f,
                          maxDistanceKm: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                      className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="">{t('nearbyNoPreference')}</option>
                      <option value="0.2">200 m</option>
                      <option value="2">2 km</option>
                      <option value="5">5 km</option>
                      <option value="10">10 km</option>
                      <option value="25">25 km</option>
                      <option value="50">50 km</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                      {t('nearbyLastActiveLabel')}
                    </label>
                    <select
                      value={filters.lastActiveHours ?? ''}
                      onChange={(e) =>
                        setFilters((f) => ({
                          ...f,
                          lastActiveHours: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                      className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="">{t('nearbyNoPreference')}</option>
                      <option value="0.25">{t('nearbyOnlineFilterNow')}</option>
                      <option value="1">{t('nearbyWithin1Hour')}</option>
                      <option value="24">{t('nearbyWithin24Hours')}</option>
                    </select>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleApplyBasicFilters}
                      className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold transition-all leading-snug"
                    >
                      {t('nearbyApplyFilters')}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold leading-snug"
                    >
                      {t('nearbyResetFilters')}
                    </button>
                  </div>
                </div>
              )}

              {searchTab === 'advanced' && (
                <div className="space-y-4">
                  {/* 1. Membership Pricing & Upgrade Banner */}
                  <div className="p-3 rounded-2xl bg-[#FB176C]/10 dark:bg-[#FB176C]/15 border border-[#FB176C]/30 flex items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-extrabold text-neutral-900 dark:text-white leading-relaxed">
                        {t('nearbySearchPricingBanner')}
                      </p>
                      <p className="text-[11px] font-bold text-[#FB176C] tabular-nums">
                        {t('nearbySearchBalanceCost', { balance: pointsBalance })}{' '}
                        {advancedSearchCost === 0
                          ? t('nearbyFreeLabel')
                          : t('nearbyCostPoints', { cost: advancedSearchCost })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSearchModal(false);
                        onOpenVipCarousel();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold shrink-0 transition-all"
                    >
                      {t('nearbyUpgradeBtn')}
                    </button>
                  </div>

                  {advancedError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{advancedError}</span>
                    </div>
                  )}

                  {/* 2A. Gender */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                      {t('genderLabel')}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'female', label: t('female') },
                        { id: 'male', label: t('male') },
                        { id: 'all', label: t('nearbyNoPreference') },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setFilters((f) => ({
                              ...f,
                              gender: opt.id as SearchFilters['gender'],
                            }))
                          }
                          className={`py-2 px-1 rounded-xl text-xs font-bold border transition-colors leading-snug ${
                            filters.gender === opt.id
                              ? 'border-[#FB176C] bg-[#FB176C]/10 text-[#FB176C]'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2B. Age Slider with "No preference" */}
                  <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#161616] border border-neutral-100 dark:border-neutral-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                        {t('nearbyAgeLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#FB176C] tabular-nums">
                          {filters.minAge === null && filters.maxAge === null
                            ? t('nearbyNoPreference')
                            : t('nearbyAgeRangeValue', {
                                min: filters.minAge ?? 18,
                                max: filters.maxAge ?? 65,
                              })}
                        </span>
                        {(filters.minAge !== null || filters.maxAge !== null) && (
                          <button
                            type="button"
                            onClick={() =>
                              setFilters((f) => ({ ...f, minAge: null, maxAge: null }))
                            }
                            className="px-2 py-0.5 rounded-lg bg-neutral-200/80 dark:bg-neutral-800 text-[10px] font-bold text-neutral-700 dark:text-neutral-300"
                          >
                            {t('nearbyNoPreference')}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1 tabular-nums">
                          <span>{t('nearbyMinAgeLabel')}</span>
                          <span>{filters.minAge ?? 18}</span>
                        </div>
                        <input
                          type="range"
                          min={18}
                          max={65}
                          value={filters.minAge ?? 18}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setFilters((f) => ({
                              ...f,
                              minAge: val,
                              maxAge: Math.max(val, f.maxAge ?? 65),
                            }));
                          }}
                          className="w-full accent-[#FB176C] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1 tabular-nums">
                          <span>{t('nearbyMaxAgeLabel')}</span>
                          <span>{filters.maxAge ?? 65}</span>
                        </div>
                        <input
                          type="range"
                          min={18}
                          max={65}
                          value={filters.maxAge ?? 65}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setFilters((f) => ({
                              ...f,
                              minAge: Math.min(val, f.minAge ?? 18),
                              maxAge: val,
                            }));
                          }}
                          className="w-full accent-[#FB176C] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2C. Location: Quick Options + Country + City */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                      {t('nearbyLocationLabel')}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'all' as const, label: t('nearbyNoPreference') },
                        { id: 'same-city' as const, label: t('nearbySameCity') },
                        { id: 'same-country' as const, label: t('nearbySameCountry') },
                      ].map((locOpt) => {
                        const active = filters.locationScope === locOpt.id;
                        return (
                          <button
                            key={locOpt.id}
                            type="button"
                            onClick={() => {
                              if (locOpt.id === 'same-city') {
                                setFilters((f) => ({
                                  ...f,
                                  locationScope: 'same-city',
                                  countryCode: currentUser.countryCode || '',
                                  city: currentUser.city || '',
                                }));
                              } else if (locOpt.id === 'same-country') {
                                setFilters((f) => ({
                                  ...f,
                                  locationScope: 'same-country',
                                  countryCode: currentUser.countryCode || '',
                                  city: '',
                                }));
                              } else {
                                setFilters((f) => ({
                                  ...f,
                                  locationScope: 'all',
                                  countryCode: '',
                                  city: '',
                                }));
                              }
                            }}
                            className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-colors leading-snug ${
                              active
                                ? 'border-[#FB176C] bg-[#FB176C]/10 text-[#FB176C]'
                                : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {locOpt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={filters.countryCode}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            locationScope: 'all',
                            countryCode: e.target.value,
                            city: '',
                          }))
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">{t('nearbyAllCountries')}</option>
                        {COUNTRIES.map((c) => {
                          const label = isRtl ? c.nameAr : c.nameEn;
                          return (
                            <option key={c.code} value={c.code}>
                              {c.code === 'SY' ? label : `${c.flag} ${label}`}
                            </option>
                          );
                        })}
                      </select>

                      <select
                        value={filters.city}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            locationScope: 'all',
                            city: e.target.value,
                          }))
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">{t('nearbyNoPreference')}</option>
                        {availableCities.map((city) => (
                          <option key={city} value={city}>
                            {translateLocationLabel(city, t, language)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 2D. Last Active */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                      {t('nearbyLastActiveLabel')}
                    </label>
                    <select
                      value={filters.lastActiveHours ?? ''}
                      onChange={(e) =>
                        setFilters((f) => ({
                          ...f,
                          lastActiveHours: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                      className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="">{t('nearbyNoPreference')}</option>
                      <option value="0.25">{t('nearbyOnlineFilterNow')}</option>
                      <option value="1">{t('nearbyWithin1Hour')}</option>
                      <option value="24">{t('nearbyWithin24Hours')}</option>
                      <option value="168">{t('nearbyWithinWeek')}</option>
                    </select>
                  </div>

                  {/* 3A. Minimum Height Slider */}
                  <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-[#161616] border border-neutral-100 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                        {t('nearbyMinHeightLabel')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#FB176C] tabular-nums">
                          {filters.minHeight === null
                            ? t('nearbyNoPreference')
                            : `${filters.minHeight}+ ${t('profileCmUnit')}`}
                        </span>
                        {filters.minHeight !== null && (
                          <button
                            type="button"
                            onClick={() => setFilters((f) => ({ ...f, minHeight: null }))}
                            className="px-2 py-0.5 rounded-lg bg-neutral-200/80 dark:bg-neutral-800 text-[10px] font-bold text-neutral-700 dark:text-neutral-300"
                          >
                            {t('nearbyNoPreference')}
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={210}
                      step={1}
                      value={filters.minHeight ?? 140}
                      onChange={(e) =>
                        setFilters((f) => ({
                          ...f,
                          minHeight: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#FB176C] cursor-pointer"
                    />
                  </div>

                  {/* 3B & 3C. Relationship & Zodiac */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        {t('nearbyRelationshipGoalLabel')}
                      </label>
                      <select
                        value={filters.relationship}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, relationship: e.target.value }))
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">{t('nearbyNoPreference')}</option>
                        {RELATIONSHIP_OPTIONS.filter((r) => r !== 'لا أفضلية').map((r) => (
                          <option key={r} value={r}>
                            {translateProfileValue(r, t)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        {t('nearbyZodiacLabel')}
                      </label>
                      <select
                        value={filters.zodiac}
                        onChange={(e) => setFilters((f) => ({ ...f, zodiac: e.target.value }))}
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">{t('nearbyNoPreference')}</option>
                        {ZODIAC_SIGNS.map((z) => (
                          <option key={z} value={z}>
                            {translateProfileValue(z, t)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 3D. Education & Job Title */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        {t('nearbyEducationLabel')}
                      </label>
                      <select
                        value={filters.education}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, education: e.target.value }))
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">{t('nearbyNoPreference')}</option>
                        {EDUCATION_OPTIONS.map((edu) => (
                          <option key={edu} value={edu}>
                            {translateProfileValue(edu, t)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        {t('nearbyJobLabel')}
                      </label>
                      <input
                        type="text"
                        value={filters.jobQuery}
                        onChange={(e) =>
                          setFilters((f) => ({ ...f, jobQuery: e.target.value }))
                        }
                        placeholder={t('nearbyNoPreference')}
                        maxLength={60}
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:border-[#FB176C]"
                      />
                    </div>
                  </div>

                  {/* 4. Bottom Action Bar: Apply & Clear */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      disabled={applyingAdvanced}
                      onClick={() => void handleApplyAdvancedFilters()}
                      className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white text-xs font-extrabold transition-all leading-snug"
                    >
                      {applyingAdvanced
                        ? t('loading')
                        : advancedSearchCost === 0
                        ? t('nearbyApplyFilters')
                        : `${t('nearbyApplyFilters')} (${advancedSearchCost}P)`}
                    </button>
                    <button
                      type="button"
                      disabled={applyingAdvanced}
                      onClick={handleResetFilters}
                      className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold disabled:opacity-50 leading-snug"
                    >
                      {t('nearbyResetFilters')}
                    </button>
                  </div>
                </div>
              )}

              {searchTab === 'id' && (
                <div>
                  <div className="mb-3 p-3 rounded-2xl bg-neutral-100 dark:bg-[#121212] text-center">
                    <span className="text-[11px] text-neutral-400 block">{t('nearbySearchByIdPlaceholder')}</span>
                    <div className="text-2xl font-extrabold tracking-widest text-neutral-900 dark:text-white mt-1 h-8 tabular-nums">
                      {idQuery || '------'}
                    </div>
                  </div>

                  {idError && (
                    <p className="text-xs text-[#FF4D4F] text-center font-semibold mb-2">
                      {idError}
                    </p>
                  )}

                  {/* Custom Circular Numeric Keypad: 9,8,7 / 6,5,4 / 3,2,1 / OK,0,< */}
                  <div dir="ltr" className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                    {['9', '8', '7', '6', '5', '4', '3', '2', '1', 'OK', '0', '<'].map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleKeypadPress(key)}
                        className={`h-14 rounded-full font-extrabold text-base flex items-center justify-center transition-transform active:scale-95 ${
                          key === 'OK'
                            ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-sm'
                            : key === '<'
                            ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200'
                            : 'bg-neutral-100 dark:bg-[#121212] text-neutral-900 dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {key === '<' ? <Delete className="w-5 h-5" /> : key}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateGroupModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowCreateGroupModal(false)}
        >
          <div
            className="w-full max-w-[370px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white leading-snug">
                {t('nearbyCreateGroupModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateGroupModal(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Short Guideline & Group Quota Info */}
            <div className="mb-3 p-3 rounded-2xl bg-[#FB176C]/8 dark:bg-[#FB176C]/12 border border-[#FB176C]/20 text-[11px] leading-relaxed text-neutral-700 dark:text-neutral-200 space-y-1">
              <div className="flex items-center justify-between gap-2 font-extrabold text-[#FB176C]">
                <span>{t('nearbyGroupsTab')}</span>
                <span className="tabular-nums">
                  {createdGroupsCount} / {maxGroupsAllowed}
                </span>
              </div>
              <p>{t('vipGroupLimitVip')}</p>
            </div>

            {(isAtGroupLimit || createGroupError) && (
              <div className="mb-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2.5">
                <div className="flex items-start gap-2 text-xs font-bold text-amber-800 dark:text-amber-200 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    {createGroupError ||
                      (currentUserTier === 'none'
                        ? t('vipGroupLimitVip')
                        : currentUserTier === 'vip'
                        ? t('vipGroupLimitSvip')
                        : t('vipGroupLimitUltimate'))}
                  </span>
                </div>
                {canUpgradeGroupLimit && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateGroupModal(false);
                      onOpenVipCarousel();
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm hover:brightness-105 transition-all leading-snug"
                  >
                    <Crown className="w-4 h-4 fill-amber-200 text-amber-100 shrink-0" />
                    <span>{t('subscribeVipNow')}</span>
                  </button>
                )}
              </div>
            )}

            <form onSubmit={(e) => void handleCreateGroupSubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('nearbyGroupNamePlaceholder')}
                </label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => {
                    setNewGroupName(e.target.value);
                    if (createGroupError) setCreateGroupError('');
                  }}
                  placeholder={t('nearbyGroupNamePlaceholder')}
                  maxLength={80}
                  disabled={isAtGroupLimit || creatingGroup}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('nearbyGroupDescPlaceholder')}
                </label>
                <textarea
                  value={newGroupDesc}
                  onChange={(e) => {
                    setNewGroupDesc(e.target.value);
                    if (createGroupError) setCreateGroupError('');
                  }}
                  rows={2}
                  maxLength={400}
                  disabled={isAtGroupLimit || creatingGroup}
                  required
                  placeholder={t('nearbyGroupDescPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white disabled:opacity-50"
                />
              </div>

              <div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isAtGroupLimit || creatingGroup}
                    onClick={() => setNewGroupIsPublic(true)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors leading-snug ${
                      newGroupIsPublic
                        ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white border-[#FB176C] shadow-xs'
                        : 'bg-neutral-50 dark:bg-[#121212] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('nearbyGroupPublic')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAtGroupLimit || creatingGroup}
                    onClick={() => setNewGroupIsPublic(false)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors leading-snug ${
                      !newGroupIsPublic
                        ? 'bg-gradient-to-r from-[#FB176C] to-[#FD7B13] text-white border-[#FB176C] shadow-xs'
                        : 'bg-neutral-50 dark:bg-[#121212] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('nearbyGroupPrivate')}</span>
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={creatingGroup}
                className={`w-full py-3 px-3 rounded-2xl font-bold text-sm transition-all leading-snug ${
                  isAtGroupLimit
                    ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                    : 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white shadow-md shadow-[#FB176C]/25'
                } disabled:opacity-60`}
              >
                {creatingGroup ? t('saving') : t('nearbyCreateGroupBtn')}
              </button>
            </form>
          </div>
        </div>
      )}

      {nearbyLocationPickerOpen && onConfirmCustomLocation && (
        <LocationPickerModal
          open={nearbyLocationPickerOpen}
          onClose={() => setNearbyLocationPickerOpen(false)}
          currentUser={currentUser}
          isSyncingLocation={isSyncingLocation}
          onConfirmLocation={onConfirmCustomLocation}
          onResetToRealGps={async () => {
            if (onResetToRealGps) {
              await onResetToRealGps();
            }
          }}
          onOpenVipCarousel={() => {
            setNearbyLocationPickerOpen(false);
            onOpenVipCarousel();
          }}
        />
      )}
    </div>
  );
};
