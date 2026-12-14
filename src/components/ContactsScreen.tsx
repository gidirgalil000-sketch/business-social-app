import React, { useState, useEffect, useRef } from 'react';
import { NearbyGroup, UserProfile } from '../types/app';
import { OFFICIAL_SUPPORT_USER } from '../data/mockData';
import { AvatarWithFrame } from './AvatarWithFrame';
import { AgeGenderBadge, VipBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { isUserActivelyOnline } from '../services/firebaseService';
import { compareUsersByVipPriority } from '../utils/vipPriority';
import { useI18n } from '../i18n';
import { translateLocationLabel } from '../i18n/profileValues';
import { useRegisterBackHandler } from '../utils/backNavigation';
import {
  MoreVertical,
  UserPlus,
  Ban,
  Search,
  MessageCircle,
  Users,
  X,
  Globe,
  Lock,
} from 'lucide-react';

interface ContactsScreenProps {
  friends: UserProfile[];
  groups: NearbyGroup[];
  blockedUsers: UserProfile[];
  onSelectUser: (user: UserProfile) => void;
  onStartChat: (user: UserProfile) => void;
  onJoinGroup: (group: NearbyGroup) => void;
  onOpenGroup?: (group: NearbyGroup) => void;
  onInviteFriends: () => void;
  onUnblockUser: (userId: string) => void;
  activeSubTab?: 'friends' | 'groups';
  onSubTabChange?: (tab: 'friends' | 'groups') => void;
}

export const ContactsScreen: React.FC<ContactsScreenProps> = ({
  friends,
  groups,
  blockedUsers,
  onSelectUser,
  onStartChat,
  onJoinGroup,
  onOpenGroup,
  onInviteFriends,
  onUnblockUser,
  activeSubTab,
  onSubTabChange,
}) => {
  const { t, isRtl, language } = useI18n();
  const [internalSubTab, setInternalSubTab] = useState<'friends' | 'groups'>('friends');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: 'friends' | 'groups') => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };
  const prevSubTabRef = useRef<'friends' | 'groups'>(subTab);
  const [subTabSlideDir, setSubTabSlideDir] = useState<'from-left' | 'from-right' | null>(null);

  useEffect(() => {
    const prev = prevSubTabRef.current;
    if (prev !== subTab) {
      const advancing = prev === 'friends' && subTab === 'groups';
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

  const [showMenu, setShowMenu] = useState(false);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);

  useRegisterBackHandler(showBlockedModal, () => setShowBlockedModal(false), 53);
  useRegisterBackHandler(showMenu, () => setShowMenu(false), 52);
  useRegisterBackHandler(
    showSearchBar,
    () => {
      setSearchQuery('');
      setShowSearchBar(false);
    },
    46
  );

  const filteredFriends = friends
    .filter((f) => f.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .slice()
    .sort((a, b) => compareUsersByVipPriority(a, b));

  const joinedGroups = groups.filter((g) => g.joined);

  return (
    <div className="flex flex-col h-full bg-[#FAFAFA] dark:bg-[#121212]">
      {/* Brand Gradient Header */}
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 sticky top-0 z-30 shadow-sm">
        <div className="min-h-[54px] py-1.5 px-3 flex items-center justify-between gap-2 relative">
          {/* 2 Tabs */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              onClick={() => setSubTab('friends')}
              className={`min-h-[40px] py-1.5 px-3.5 rounded-xl text-xs font-extrabold transition-all leading-snug text-center ${
                subTab === 'friends'
                  ? 'bg-white text-[#FB176C] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              {t('contactsFriendsTab', { count: friends.length })}
            </button>
            <button
              onClick={() => setSubTab('groups')}
              className={`min-h-[40px] py-1.5 px-3.5 rounded-xl text-xs font-extrabold transition-all leading-snug text-center ${
                subTab === 'groups'
                  ? 'bg-white text-[#FB176C] shadow-xs'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              {t('contactsGroupsTab', { count: joinedGroups.length })}
            </button>
          </div>

          {/* 3-dots menu */}
          <button
            onClick={() => setShowMenu((v) => !v)}
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors shrink-0"
            aria-label={t('contactsOptionsAria')}
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {showMenu && (
            <div className={`absolute ${isRtl ? 'left-3' : 'right-3'} top-14 w-56 bg-white dark:bg-[#1E1E1E] rounded-2xl shadow-xl border border-neutral-100 dark:border-neutral-800 py-1.5 z-40 text-neutral-800 dark:text-neutral-100`}>
              <button
                onClick={() => {
                  setShowMenu(false);
                  onInviteFriends();
                }}
                className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 leading-snug ${isRtl ? 'text-right' : 'text-left'}`}
              >
                <UserPlus className="w-4 h-4 text-[#FB176C] shrink-0" />
                <span>{t('contactsInviteFriends')}</span>
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setShowSearchBar((v) => !v);
                }}
                className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 leading-snug ${isRtl ? 'text-right' : 'text-left'}`}
              >
                <Search className="w-4 h-4 text-neutral-500 shrink-0" />
                <span>{t('contactsSearchFriends')}</span>
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  setShowBlockedModal(true);
                }}
                className={`w-full px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 leading-snug ${isRtl ? 'text-right' : 'text-left'}`}
              >
                <Ban className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{t('contactsBlockedList', { count: blockedUsers.length })}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {showSearchBar && (
        <div className="px-4 py-2 bg-white dark:bg-[#1E1E1E] border-b border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('contactsSearchPlaceholder')}
            className="flex-1 text-xs py-1 bg-transparent text-neutral-900 dark:text-white focus:outline-none"
          />
          <button
            onClick={() => {
              setSearchQuery('');
              setShowSearchBar(false);
            }}
            aria-label={t('close')}
          >
            <X className="w-4 h-4 text-neutral-400" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto overflow-x-hidden pb-20">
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
        {subTab === 'friends' ? (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {/* Pinned Official Support Account */}
            <button
              onClick={() => onStartChat(OFFICIAL_SUPPORT_USER)}
              className={`w-full px-4 py-3.5 bg-emerald-50/40 dark:bg-emerald-950/15 flex items-start gap-3 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/25 transition-colors ${isRtl ? 'text-right' : 'text-left'}`}
            >
              <AvatarWithFrame
                src={OFFICIAL_SUPPORT_USER.avatar}
                name="Support"
                frame="royal-diamond"
                size="md"
                isOfficialSupport
                online
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-neutral-900 dark:text-white">
                      Support
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-bold leading-snug">
                      {t('contactsOfficialBadge')}
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                    {t('contactsPinnedBadge')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {t('supportGreetingShort')}
                </p>
              </div>
            </button>

            {/* Friends List */}
            {filteredFriends.length === 0 ? (
              <div className="py-14 text-center px-6">
                <p className="text-sm font-bold text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {t('contactsNoFriends')}
                </p>
              </div>
            ) : (
              filteredFriends.map((friend) => (
                <div
                  key={friend.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                >
                  <button
                    onClick={() => onSelectUser(friend)}
                    className={`flex items-center gap-3.5 flex-1 min-w-0 ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <AvatarWithFrame
                      src={friend.avatar}
                      name={friend.name}
                      frame={friend.frame}
                      vipTier={friend.vipTier}
                      hasCustomStoreFrame={friend.hasCustomStoreFrame}
                      size="md"
                      online={isUserActivelyOnline(friend)}
                      showOfflineDot
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                          {friend.name}
                        </span>
                        <VipBadge
                          tier={friend.vipTier}
                          subscriptionCount={friend.subscriptionCount}
                          compact
                        />
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <CountryFlag code={friend.countryCode} flag={friend.countryFlag} size="sm" />
                        <AgeGenderBadge gender={friend.gender} age={friend.age} />
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-1">
                        {friend.bio}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => onStartChat(friend)}
                    className="w-10 h-10 rounded-full bg-[#FB176C]/10 text-[#FB176C] flex items-center justify-center shrink-0 hover:bg-gradient-to-r hover:from-[#FB176C] hover:to-[#FD7B13] hover:text-white transition-all"
                    aria-label={friend.name}
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1E1E1E] divide-y divide-neutral-100 dark:divide-neutral-800">
            {joinedGroups.length === 0 ? (
              <div className="py-14 text-center px-6">
                <p className="text-sm font-bold text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {t('contactsNoGroups')}
                </p>
              </div>
            ) : (
              joinedGroups.map((grp) => {
                const isGrpPublic = grp.isPublic !== false;
                return (
                  <button
                    type="button"
                    key={grp.id}
                    onClick={() => (onOpenGroup ? onOpenGroup(grp) : onJoinGroup(grp))}
                    className={`w-full px-4 py-3.5 flex items-center gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 cursor-pointer ${isRtl ? 'text-right' : 'text-left'}`}
                  >
                    <AvatarWithFrame src={grp.avatar} name={grp.name} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                            {grp.name}
                          </span>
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
                        </div>
                        <span className="text-[11px] font-bold text-[#FB176C] flex items-center gap-1 tabular-nums">
                          <Users className="w-3.5 h-3.5" />
                          {grp.memberCount}/{grp.maxMembers}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {translateLocationLabel(grp.regionHeader, t, language)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
        </div>
      </div>

      {/* Blocked Users Modal */}
      {showBlockedModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowBlockedModal(false)}
        >
          <div
            className="w-full max-w-[370px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {t('contactsBlockedList', { count: blockedUsers.length })}
              </h3>
              <button
                onClick={() => setShowBlockedModal(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-3 space-y-2 max-h-[60dvh] overflow-y-auto">
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-center text-neutral-500 py-6">
                  {t('contactsNoBlocked')}
                </p>
              ) : (
                blockedUsers.map((u) => (
                  <div key={u.id} className="flex items-center justify-between py-2 gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarWithFrame
                        src={u.avatar}
                        name={u.name}
                        frame={u.frame}
                        vipTier={u.vipTier}
                        size="xs"
                      />
                      <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                        {u.name}
                      </span>
                    </div>
                    <button
                      onClick={() => onUnblockUser(u.id)}
                      className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-[#FB176C] leading-snug shrink-0"
                    >
                      {t('contactsUnblock')}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
