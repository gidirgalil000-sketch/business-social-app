import React, { useMemo, useState } from 'react';
import { LeaderboardEntry } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { RankCrown } from './GiftArt';
import { VipBadge } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { ArrowRight } from 'lucide-react';

interface GiftLeaderboardScreenProps {
  currentUserCountryCode: string;
  currentUserCountryFlag: string;
  currentUserCountryNameAr: string;
  leaderboardGlobal: LeaderboardEntry[];
  onBack: () => void;
  onSelectUserById: (userId: string) => void;
}

export const GiftLeaderboardScreen: React.FC<GiftLeaderboardScreenProps> = ({
  currentUserCountryCode,
  currentUserCountryFlag,
  currentUserCountryNameAr,
  leaderboardGlobal,
  onBack,
  onSelectUserById,
}) => {
  const [lbTimeframe, setLbTimeframe] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');
  const [lbScope, setLbScope] = useState<'global' | 'local'>('global');

  const leaderboardList = useMemo(() => {
    const multiplier = lbTimeframe === 'weekly' ? 1 : lbTimeframe === 'monthly' ? 3 : 12;
    let list = leaderboardGlobal.map((item) => ({
      ...item,
      totalPoints: item.totalPoints * multiplier,
    }));
    if (lbScope === 'local') {
      const localItems = list.filter((i) => i.countryCode === currentUserCountryCode);
      const others = list.filter((i) => i.countryCode !== currentUserCountryCode);
      list = [...localItems, ...others].slice(0, 20);
    }
    return list
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 20)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [leaderboardGlobal, lbTimeframe, lbScope, currentUserCountryCode]);

  return (
    <div className="fixed inset-0 z-[60] bg-white dark:bg-[#121212] flex flex-col max-w-[430px] mx-auto">
      <header className="bg-[#FF6B8B] text-white pt-safe shrink-0 shadow-sm">
        <div className="px-4 py-3 flex items-center justify-between">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
            aria-label="رجوع"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="text-center">
            <h2 className="text-base font-extrabold">ترتيب إرسال الهدايا</h2>
            <p className="text-[11px] text-white/90">
              {lbTimeframe === 'weekly'
                ? 'وقت النهاية: خلال 5 أيام'
                : lbTimeframe === 'monthly'
                ? 'وقت النهاية: خلال 18 يوماً'
                : 'وقت النهاية: 1 يناير 2027'}
            </p>
          </div>
          <div className="w-9" />
        </div>

        <div className="grid grid-cols-3 px-4 pb-2.5 gap-2">
          {[
            { id: 'weekly', label: 'أسبوع' },
            { id: 'monthly', label: 'شهر' },
            { id: 'yearly', label: 'سنة' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setLbTimeframe(t.id as typeof lbTimeframe)}
              className={`py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                lbTimeframe === t.id ? 'bg-white text-[#FF6B8B]' : 'bg-white/15 text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 pb-20">
        {leaderboardList.length === 0 ? (
          <div className="py-20 px-6 text-center space-y-2">
            <p className="text-sm font-bold text-neutral-700 dark:text-neutral-200">
              لا توجد هدايا مرسلة في لوحة الترتيب بعد
            </p>
            <p className="text-xs text-neutral-400">
              أرسل أول هدية لصديقك لتتصدر قائمة نجوم الهدايا!
            </p>
          </div>
        ) : (
          leaderboardList.map((entry) => (
            <button
              key={`${entry.userId}-${entry.rank}`}
              onClick={() => onSelectUserById(entry.userId)}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 text-right"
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
                  size="sm"
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-sm font-bold truncate max-w-[125px] ${
                        entry.vipTier === 'ultimate'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#FF6B8B]'
                      }`}
                    >
                      {entry.name}
                    </span>
                    <CountryFlag code={entry.countryCode} flag={entry.countryFlag} size="sm" />
                    <VipBadge tier={entry.vipTier} compact />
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

      {/* Bottom Switcher Bar: Global vs Local Country */}
      <div className="p-3 pb-safe bg-white dark:bg-[#1E1E1E] border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-2 gap-2 shrink-0">
        <button
          onClick={() => setLbScope('global')}
          className={`py-2.5 rounded-2xl text-xs font-extrabold transition-colors ${
            lbScope === 'global'
              ? 'bg-[#FF6B8B] text-white'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
          }`}
        >
          🌍 عالمي
        </button>
        <button
          onClick={() => setLbScope('local')}
          className={`py-2.5 rounded-2xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 ${
            lbScope === 'local'
              ? 'bg-[#FF6B8B] text-white'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <CountryFlag code={currentUserCountryCode} flag={currentUserCountryFlag} size="xs" />
          <span>{currentUserCountryNameAr}</span>
        </button>
      </div>
    </div>
  );
};
