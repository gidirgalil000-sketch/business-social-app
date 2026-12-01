import React, { useState, useMemo } from 'react';
import {
  NearbyGroup,
  SearchFilters,
  UserProfile,
  VipTierId,
} from '../types/app';
import { COUNTRIES, ZODIAC_SIGNS, RELATIONSHIP_OPTIONS } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { RankCrown } from './GiftArt';
import { CountryFlag } from './CountryFlag';
import { formatSmartLastSeen } from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { NativeFeedAdCard } from './NativeFeedAdCard';
import {
  User,
  Heart,
  Gem,
  Search,
  Plus,
  X,
  Check,
  Instagram,
  Share2,
  Crown,
  Delete,
  Sparkles,
  BadgeCheck,
  Users,
} from 'lucide-react';

interface NearbyScreenProps {
  users: UserProfile[];
  groups: NearbyGroup[];
  blockedIds: string[];
  currentUserTier: VipTierId;
  onSelectUser: (user: UserProfile) => void;
  onCreateGroup: (name: string, regionHeader: string, description: string) => void;
  onJoinGroup: (group: NearbyGroup) => void;
  onOpenVipCarousel: () => void;
}

export const NearbyScreen: React.FC<NearbyScreenProps> = ({
  users,
  groups,
  blockedIds,
  currentUserTier,
  onSelectUser,
  onCreateGroup,
  onJoinGroup,
  onOpenVipCarousel,
}) => {
  const [subTab, setSubTab] = useState<'people' | 'groups' | 'vip'>('people');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchTab, setSearchTab] = useState<'basic' | 'advanced' | 'id'>('basic');
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);

  useRegisterBackHandler(showSearchModal, () => setShowSearchModal(false), 46);
  useRegisterBackHandler(showCreateGroupModal, () => setShowCreateGroupModal(false), 46);

  // Create group state
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCity, setNewGroupCity] = useState('محافظة دمشق - 10km');
  const [newGroupDesc, setNewGroupDesc] = useState('');

  // Search filters
  const [filters, setFilters] = useState<SearchFilters>({
    gender: 'all',
    maxDistanceKm: null,
    lastActiveHours: null,
    photoVerifiedOnly: false,
    countryCode: '',
    zodiac: '',
    minHeight: null,
    relationship: '',
  });
  const [appliedFilters, setAppliedFilters] = useState<SearchFilters>(filters);
  const [idQuery, setIdQuery] = useState('');
  const [idError, setIdError] = useState('');

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => !blockedIds.includes(u.id))
      .filter((u) => {
        if (appliedFilters.gender !== 'all' && u.gender !== appliedFilters.gender) return false;
        if (
          appliedFilters.maxDistanceKm !== null &&
          u.distanceKm > appliedFilters.maxDistanceKm
        )
          return false;
        if (
          appliedFilters.lastActiveHours !== null &&
          u.lastActiveMinutes > appliedFilters.lastActiveHours * 60
        )
          return false;
        if (appliedFilters.photoVerifiedOnly && !u.photoVerified) return false;
        if (appliedFilters.countryCode && u.countryCode !== appliedFilters.countryCode)
          return false;
        if (appliedFilters.zodiac && u.zodiac !== appliedFilters.zodiac) return false;
        if (appliedFilters.minHeight && u.heightCm < appliedFilters.minHeight) return false;
        if (
          appliedFilters.relationship &&
          appliedFilters.relationship !== 'لا أفضلية' &&
          u.relationship !== appliedFilters.relationship
        )
          return false;
        return true;
      });
  }, [users, blockedIds, appliedFilters]);

  const vipUsers = useMemo(() => {
    const tierOrder: Record<VipTierId, number> = {
      ultimate: 3,
      svip: 2,
      vip: 1,
      none: 0,
    };
    return users
      .filter((u) => u.vipTier !== 'none' && !blockedIds.includes(u.id))
      .sort((a, b) => tierOrder[b.vipTier] - tierOrder[a.vipTier]);
  }, [users, blockedIds]);

  const groupedByRegion = useMemo(() => {
    const map: Record<string, NearbyGroup[]> = {};
    groups.forEach((g) => {
      if (!map[g.regionHeader]) map[g.regionHeader] = [];
      map[g.regionHeader].push(g);
    });
    return Object.entries(map);
  }, [groups]);

  const handleApplyFilters = () => {
    setAppliedFilters(filters);
    setShowSearchModal(false);
    setSubTab('people');
  };

  const handleResetFilters = () => {
    const clean: SearchFilters = {
      gender: 'all',
      maxDistanceKm: null,
      lastActiveHours: null,
      photoVerifiedOnly: false,
      countryCode: '',
      zodiac: '',
      minHeight: null,
      relationship: '',
    };
    setFilters(clean);
    setAppliedFilters(clean);
  };

  const handleKeypadPress = (key: string) => {
    setIdError('');
    if (key === '<') {
      setIdQuery((prev) => prev.slice(0, -1));
    } else if (key === 'OK') {
      if (!idQuery.trim()) {
        setIdError('أدخل رقم ID للبحث');
        return;
      }
      const match = users.find((u) => u.numericId === idQuery.trim());
      if (match) {
        setShowSearchModal(false);
        setIdQuery('');
        onSelectUser(match);
      } else {
        setIdError(`لم يتم العثور على مستخدم برقم ID: ${idQuery}`);
      }
    } else if (idQuery.length < 10) {
      setIdQuery((prev) => prev + key);
    }
  };

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    onCreateGroup(
      newGroupName.trim(),
      newGroupCity,
      newGroupDesc.trim() || 'مجموعة جديدة للتعارف وتبادل الآراء.'
    );
    setNewGroupName('');
    setNewGroupDesc('');
    setShowCreateGroupModal(false);
  };

  const hasActiveFilters =
    appliedFilters.gender !== 'all' ||
    appliedFilters.maxDistanceKm !== null ||
    appliedFilters.photoVerifiedOnly ||
    Boolean(appliedFilters.countryCode);

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Top Pink Header (#FF6B8B) */}
      <header className="bg-[#FF6B8B] text-white pt-safe sticky top-0 z-30 shadow-sm">
        <div className="h-[54px] px-3 flex items-center justify-between">
          {/* 3 Navigation Tabs (Right side in RTL) */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSubTab('people')}
              className={`min-w-[44px] h-10 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                subTab === 'people'
                  ? 'bg-white text-[#FF6B8B] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label="الأشخاص القريبون"
            >
              <User className="w-4 h-4" />
              <span className="text-xs font-bold">قريبون</span>
            </button>

            <button
              onClick={() => setSubTab('groups')}
              className={`min-w-[44px] h-10 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                subTab === 'groups'
                  ? 'bg-white text-[#FF6B8B] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label="المجموعات القريبة"
            >
              <div className="relative flex items-center">
                <Heart className="w-4 h-4 fill-current" />
                <Heart className="w-3 h-3 -mr-1.5 opacity-80" />
              </div>
              <span className="text-xs font-bold">مجموعات</span>
            </button>

            <button
              onClick={() => setSubTab('vip')}
              className={`min-w-[44px] h-10 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                subTab === 'vip'
                  ? 'bg-white text-[#FF6B8B] shadow-xs font-bold'
                  : 'text-white/85 hover:bg-white/15'
              }`}
              aria-label="أعضاء VIP"
            >
              <Gem className="w-4 h-4" />
              <span className="text-xs font-bold">VIP</span>
            </button>
          </div>

          {/* Search Icon on Far Left (in RTL = end) */}
          <button
            onClick={() => setShowSearchModal(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors relative shrink-0"
            aria-label="بحث متقدم وبحث ID"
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
        <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-100 dark:border-rose-900 flex items-center justify-between text-xs">
          <span className="text-[#FF6B8B] font-bold">نتائج البحث المصفّاة ({filteredUsers.length})</span>
          <button
            onClick={handleResetFilters}
            className="text-neutral-600 dark:text-neutral-300 underline font-semibold"
          >
            إعادة ضبط
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto pb-20">
        {subTab === 'people' && (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {filteredUsers.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <p className="text-sm font-bold text-neutral-500 dark:text-neutral-400">
                  {users.length === 0
                    ? 'لا يوجد أعضاء آخرون مسجلون في قاعدة البيانات حالياً'
                    : 'لا يوجد أشخاص مطابقون لمعايير البحث الحالية'}
                </p>
                {users.length > 0 && (
                  <button
                    onClick={handleResetFilters}
                    className="mt-3 px-5 py-2 rounded-xl bg-[#FF6B8B] text-white text-xs font-bold"
                  >
                    عرض جميع القريبين
                  </button>
                )}
              </div>
            ) : (
              filteredUsers.map((user, index) => (
                <React.Fragment key={user.id}>
                  <button
                    onClick={() => onSelectUser(user)}
                    className="w-full px-4 py-3.5 flex items-start gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors text-right"
                  >
                    <AvatarWithFrame
                      src={user.avatar}
                      name={user.name}
                      frame={user.frame}
                      size="md"
                      online={user.isOnline === true}
                      showOfflineDot
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="font-bold text-sm text-neutral-900 dark:text-white truncate max-w-[125px]">
                            {user.name}
                          </span>
                          <CountryFlag code={user.countryCode} flag={user.countryFlag} size="sm" />
                          <AgeGenderBadge gender={user.gender} age={user.age} />
                          {user.photoVerified && (
                            <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          )}
                          <VipBadge tier={user.vipTier} compact />
                        </div>

                        <span
                          className={`text-[11px] whitespace-nowrap shrink-0 tabular-nums font-semibold ${
                            user.isOnline === true
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {formatSmartLastSeen(user.isOnline, user.lastSeenMs)} • {user.distanceLabel}
                        </span>
                      </div>

                      {user.socialLinks.length > 0 && (
                        <div className="mt-1 flex items-center gap-2 text-neutral-400">
                          {user.socialLinks.map((s) => (
                            <span
                              key={s.platform}
                              className="inline-flex items-center gap-0.5 text-[10px] text-neutral-500 dark:text-neutral-400"
                            >
                              {s.platform === 'instagram' ? (
                                <Instagram className="w-3 h-3 text-pink-500" />
                              ) : (
                                <Share2 className="w-3 h-3 text-amber-500" />
                              )}
                              <span>{s.handle}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300 line-clamp-1">
                        {user.bio}
                      </p>
                    </div>
                  </button>
                  {index === 2 && (
                    <NativeFeedAdCard onInternalCtaClick={onOpenVipCarousel} />
                  )}
                </React.Fragment>
              ))
            )}
          </div>
        )}

        {subTab === 'groups' && (
          <div className="relative min-h-full pb-16">
            {groupedByRegion.map(([region, items]) => (
              <div key={region}>
                <div className="px-4 py-2 bg-neutral-100 dark:bg-[#161616] text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  {region}
                </div>
                <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
                  {items.map((grp) => (
                    <button
                      key={grp.id}
                      onClick={() => onJoinGroup(grp)}
                      className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors text-right"
                    >
                      <AvatarWithFrame src={grp.avatar} name={grp.name} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                            {grp.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full bg-[#FF6B8B]/10 text-[#FF6B8B] text-[11px] font-bold tabular-nums shrink-0 flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {grp.memberCount}/{grp.maxMembers}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
                          {grp.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Floating Action Button (+) at bottom-left */}
            <button
              onClick={() => setShowCreateGroupModal(true)}
              className="fixed bottom-[150px] left-5 sm:absolute sm:bottom-5 sm:left-5 z-20 w-13 h-13 rounded-full bg-[#FF6B8B] hover:bg-[#F55579] text-white shadow-lg shadow-[#FF6B8B]/35 flex items-center justify-center transition-transform active:scale-95"
              aria-label="إنشاء مجموعة جديدة"
            >
              <Plus className="w-6 h-6" strokeWidth={2.5} />
            </button>
          </div>
        )}

        {subTab === 'vip' && (
          <div className="p-3 space-y-3">
            {/* Top VIP Promo Banner */}
            <button
              onClick={onOpenVipCarousel}
              className="w-full p-4 rounded-2xl bg-gradient-to-l from-[#FF6B8B] via-[#FF85A1] to-amber-400 text-white text-right shadow-md flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold">
                  <Crown className="w-5 h-5 fill-amber-300 text-amber-100" />
                  <span>ارتقِ إلى عضوية VIP المميزة</span>
                </div>
                <p className="text-xs text-white/90 mt-1">
                  احصل على شارة التاج، البحث المتقدم المجاني، وأولوية الظهور
                </p>
              </div>
              <span className="px-3.5 py-1.5 rounded-xl bg-white text-[#FF6B8B] text-xs font-extrabold shrink-0">
                ترقية
              </span>
            </button>

            {/* VIP Numbered Leaderboard */}
            <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-100 dark:border-neutral-800">
              {vipUsers.map((user, index) => {
                const rank = index + 1;
                return (
                  <button
                    key={user.id}
                    onClick={() => onSelectUser(user)}
                    className="w-full px-3.5 py-3 flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors text-right"
                  >
                    <div className="w-7 flex items-center justify-center shrink-0">
                      {rank <= 3 ? (
                        <RankCrown rank={rank as 1 | 2 | 3} className="w-6 h-6" />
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
                      size="sm"
                      online={user.isOnline === true}
                      showOfflineDot
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-sm font-bold truncate ${
                            user.vipTier === 'ultimate'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#FF6B8B]'
                          }`}
                        >
                          {user.name}
                        </span>
                        <CountryFlag code={user.countryCode} flag={user.countryFlag} size="sm" />
                        <VipBadge tier={user.vipTier} />
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {user.city} · {user.distanceLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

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
            {/* Pink Modal Header with 3 Tabs (Right to Left) */}
            <div className="bg-[#FF6B8B] text-white px-4 pt-3 pb-2">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-extrabold">بحث وتصفية الأعضاء</h3>
                <button
                  onClick={() => setShowSearchModal(false)}
                  className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-white/15 p-1 rounded-xl">
                <button
                  onClick={() => setSearchTab('basic')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    searchTab === 'basic' ? 'bg-white text-[#FF6B8B]' : 'text-white'
                  }`}
                >
                  بحث عادي
                </button>
                <button
                  onClick={() => setSearchTab('advanced')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    searchTab === 'advanced' ? 'bg-white text-[#FF6B8B]' : 'text-white'
                  }`}
                >
                  بحث متقدم
                </button>
                <button
                  onClick={() => setSearchTab('id')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    searchTab === 'id' ? 'bg-white text-[#FF6B8B]' : 'text-white'
                  }`}
                >
                  بحث ID
                </button>
              </div>
            </div>

            <div className="p-4">
              {searchTab === 'basic' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1.5">
                      الجنس
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'female', label: 'أنثى' },
                        { id: 'male', label: 'ذكر' },
                        { id: 'all', label: 'لا أفضلية' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() =>
                            setFilters((f) => ({
                              ...f,
                              gender: opt.id as SearchFilters['gender'],
                            }))
                          }
                          className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                            filters.gender === opt.id
                              ? 'border-[#FF6B8B] bg-[#FF6B8B]/10 text-[#FF6B8B]'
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
                      المسافة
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
                      <option value="">لا افضلية</option>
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
                      آخر نشاط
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
                      <option value="">أي وقت</option>
                      <option value="0.25">على الإنترنت الآن</option>
                      <option value="1">خلال ساعة</option>
                      <option value="24">خلال 24 ساعة</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer py-1">
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((f) => ({
                          ...f,
                          photoVerifiedOnly: !f.photoVerifiedOnly,
                        }))
                      }
                      className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                        filters.photoVerifiedOnly
                          ? 'bg-[#FF6B8B] border-[#FF6B8B] text-white'
                          : 'border-neutral-300 dark:border-neutral-600'
                      }`}
                    >
                      {filters.photoVerifiedOnly && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <span className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                      تم التحقق من الصورة
                    </span>
                  </label>

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleApplyFilters}
                      className="flex-1 py-2.5 rounded-2xl bg-[#FF6B8B] text-white text-xs font-bold"
                    >
                      تطبيق البحث
                    </button>
                    <button
                      onClick={handleResetFilters}
                      className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-bold"
                    >
                      مسح
                    </button>
                  </div>
                </div>
              )}

              {searchTab === 'advanced' && (
                <div className="space-y-3">
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-[11px]">
                    <span className="text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      {currentUserTier === 'svip' || currentUserTier === 'ultimate'
                        ? 'مفتوح مجاناً لعضويتك المميزة!'
                        : 'خصم 50% لـ VIP — مجاني لـ SVIP و ultimate VIP'}
                    </span>
                    {currentUserTier === 'none' && (
                      <button
                        onClick={() => {
                          setShowSearchModal(false);
                          onOpenVipCarousel();
                        }}
                        className="text-[#FF6B8B] font-extrabold underline shrink-0"
                      >
                        ترقية
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                      الدولة / المدينة
                    </label>
                    <select
                      value={filters.countryCode}
                      onChange={(e) => setFilters((f) => ({ ...f, countryCode: e.target.value }))}
                      className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="">جميع الدول</option>
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code === 'SY' ? c.nameAr : `${c.flag} ${c.nameAr}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        البرج
                      </label>
                      <select
                        value={filters.zodiac}
                        onChange={(e) => setFilters((f) => ({ ...f, zodiac: e.target.value }))}
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">الكل</option>
                        {ZODIAC_SIGNS.map((z) => (
                          <option key={z} value={z}>
                            {z}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                        الحد الأدنى للطول
                      </label>
                      <select
                        value={filters.minHeight ?? ''}
                        onChange={(e) =>
                          setFilters((f) => ({
                            ...f,
                            minHeight: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                      >
                        <option value="">أي طول</option>
                        <option value="160">160+ سم</option>
                        <option value="170">170+ سم</option>
                        <option value="180">180+ سم</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                      هدف التواصل / العلاقة
                    </label>
                    <select
                      value={filters.relationship}
                      onChange={(e) => setFilters((f) => ({ ...f, relationship: e.target.value }))}
                      className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="">لا أفضلية</option>
                      {RELATIONSHIP_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={handleApplyFilters}
                    className="w-full py-2.5 rounded-2xl bg-[#FF6B8B] text-white text-xs font-bold mt-2"
                  >
                    بحث متقدم
                  </button>
                </div>
              )}

              {searchTab === 'id' && (
                <div>
                  <div className="mb-3 p-3 rounded-2xl bg-neutral-100 dark:bg-[#121212] text-center">
                    <span className="text-[11px] text-neutral-400 block">أدخل رقم ID العضو</span>
                    <div className="text-2xl font-extrabold tracking-widest text-neutral-900 dark:text-white mt-1 h-8 tabular-nums">
                      {idQuery || '------'}
                    </div>
                    <p className="text-[10px] text-neutral-400 mt-1">
                      مثال للتجربة: 482910 أو 309184 أو 771205
                    </p>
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
                            ? 'bg-[#FF6B8B] text-white shadow-sm'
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
            className="w-full max-w-[370px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                إنشاء مجموعة قريبة جديدة
              </h3>
              <button
                onClick={() => setShowCreateGroupModal(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateGroupSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  اسم المجموعة
                </label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="مثال: رواد الأعمال - دمشق"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  المنطقة
                </label>
                <select
                  value={newGroupCity}
                  onChange={(e) => setNewGroupCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                >
                  <option value="محافظة دمشق - 10km">محافظة دمشق - 10km</option>
                  <option value="الرياض والمنطقة الوسطى - 18km">الرياض والمنطقة الوسطى - 18km</option>
                  <option value="دبي والساحل - 25km">دبي والساحل - 25km</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  وصف المجموعة
                </label>
                <textarea
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  rows={2}
                  placeholder="اكتب نبذة قصيرة عن نشاط المجموعة..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-[#FF6B8B] text-white font-bold text-sm"
              >
                إنشاء المجموعة
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
