import React, { useMemo, useState } from 'react';
import { LeaderboardEntry } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RankCrown } from './GiftArt';
import { VipBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { useI18n } from '../i18n';
import { ArrowRight } from 'lucide-react';

interface GiftLeaderboardScreenProps {
  leaderboardGlobal: LeaderboardEntry[];
  leaderboardByTimeframe?: {
    weekly: LeaderboardEntry[];
    monthly: LeaderboardEntry[];
    yearly: LeaderboardEntry[];
  };
  onBack: () => void;
  onSelectUserById: (userId: string) => void;
}

export const GiftLeaderboardScreen: React.FC<GiftLeaderboardScreenProps> = ({
  leaderboardGlobal,
  leaderboardByTimeframe,
  onBack,
  onSelectUserById,
}) => {
  const { t, dir, isRtl } = useI18n();
  const [lbTimeframe, setLbTimeframe] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');

  const formatDaysRemaining = (days: number): string => {
    if (days <= 1) return t('leaderboardDaysRemainingSingular');
    if (days === 2) return t('leaderboardDaysRemainingTwo');
    if (days <= 10) return t('leaderboardDaysRemainingFew', { days });
    return t('leaderboardDaysRemainingMany', { days });
  };

  const periodEndLabel = useMemo(() => {
    const now = new Date();
    if (lbTimeframe === 'weekly') {
      const dayOfWeek = now.getDay();
      const daysUntilEnd = 7 - dayOfWeek;
      return formatDaysRemaining(daysUntilEnd);
    }
    if (lbTimeframe === 'monthly') {
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const daysUntilEnd = Math.max(1, lastDay - now.getDate() + 1);
      return formatDaysRemaining(daysUntilEnd);
    }
    return t('leaderboardYearEndLabel', { year: now.getFullYear() + 1 });
  }, [lbTimeframe, t]);

  const leaderboardList = useMemo(() => {
    const sourceList = leaderboardByTimeframe
      ? leaderboardByTimeframe[lbTimeframe]
      : leaderboardGlobal;
    return sourceList
      .map((item) => ({ ...item }))
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 20)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [leaderboardByTimeframe, leaderboardGlobal, lbTimeframe]);

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[60] bg-white dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto"
    >
      <header className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white pt-safe-2 shrink-0 shadow-sm">
        <div className="px-4 py-3 flex items-center justify-between">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors shrink-0"
            aria-label={t('back')}
          >
            <ArrowRight className={`w-5 h-5 ${!isRtl ? 'rotate-180' : ''}`} />
          </button>
          <div className="text-center min-w-0 px-2">
            <h2 className="text-base font-extrabold leading-snug">{t('leaderboardTitle')}</h2>
            <p className="text-[11px] text-white/90 leading-snug">{periodEndLabel}</p>
          </div>
          <div className="w-9 shrink-0" />
        </div>

        <div className="grid grid-cols-3 px-4 pb-2.5 gap-2">
          {[
            { id: 'weekly', label: t('leaderboardWeek') },
            { id: 'monthly', label: t('leaderboardMonth') },
            { id: 'yearly', label: t('leaderboardYear') },
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              onClick={() => setLbTimeframe(tabItem.id as typeof lbTimeframe)}
              className={`py-1.5 px-2 rounded-xl text-xs font-extrabold transition-colors leading-snug text-center ${
                lbTimeframe === tabItem.id ? 'bg-white text-[#FB176C]' : 'bg-white/15 text-white'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 pb-20">
        {leaderboardList.length === 0 ? (
          <div className="py-20 px-6 text-center space-y-2">
            <p className="text-sm font-bold text-neutral-700 dark:text-neutral-200 leading-relaxed">
              {t('leaderboardEmptyTitle')}
            </p>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {t('leaderboardEmptySubtitle')}
            </p>
          </div>
        ) : (
          leaderboardList.map((entry) => (
            <button
              key={`${entry.userId}-${entry.rank}`}
              onClick={() => onSelectUserById(entry.userId)}
              className={`w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 ${isRtl ? 'text-right' : 'text-left'}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 flex items-center justify-center shrink-0">
                  {entry.rank <= 3 ? (
                    <div className="flex flex-col items-center">
                      <RankCrown rank={entry.rank as 1 | 2 | 3} className="w-6 h-6" />
                      <span className="text-[11px] font-black text-neutral-700 dark:text-neutral-200 tabular-nums -mt-1">
                        {entry.rank}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm font-extrabold text-neutral-400 tabular-nums">
                      {entry.rank}
                    </span>
                  )}
                </div>

                <AvatarWithFrame
                  src={entry.avatar}
                  name={entry.name}
                  frame={entry.frame}
                  vipTier={entry.vipTier}
                  size="sm"
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-sm font-bold truncate max-w-[140px] ${
                        entry.vipTier === 'ultimate'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#FB176C]'
                      }`}
                    >
                      {entry.name}
                    </span>
                    <VipBadge
                      tier={entry.vipTier}
                      subscriptionCount={entry.subscriptionCount}
                      compact
                    />
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <CountryFlag code={entry.countryCode} flag={entry.countryFlag} size="sm" />
                  </div>
                </div>
              </div>

              <div className="text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                {entry.totalPoints.toLocaleString('en-US')}P
              </div>
            </button>
          ))
        )}
      </div>

      {/* Bottom Scope Bar: Global Only */}
      <div className="p-3 pb-safe bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-center shrink-0">
        <div className="w-full max-w-[220px] py-2.5 px-5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-xs font-extrabold text-center shadow-xs leading-snug">
          {t('leaderboardGlobalScope')}
        </div>
      </div>
    </div>
  );
};
