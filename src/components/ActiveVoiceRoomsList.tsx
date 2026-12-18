import React, { useEffect, useRef } from 'react';
import { UserProfile, VoiceChatRoom } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { useI18n } from '../i18n';
import { MapPin, Users, Mic, Radio, Plus, Loader2 } from 'lucide-react';

interface ActiveVoiceRoomsListProps {
  rooms: VoiceChatRoom[];
  users?: UserProfile[];
  onJoinRoom: (room: VoiceChatRoom) => void;
  onCreateRoom: () => void;
  hasMoreRooms?: boolean;
  loadingMoreRooms?: boolean;
  onLoadMoreRooms?: () => void;
  scrollRootRef?: React.RefObject<HTMLDivElement | null>;
}

export const ActiveVoiceRoomsList: React.FC<ActiveVoiceRoomsListProps> = ({
  rooms,
  users = [],
  onJoinRoom,
  onCreateRoom,
  hasMoreRooms = false,
  loadingMoreRooms = false,
  onLoadMoreRooms,
  scrollRootRef,
}) => {
  const { t } = useI18n();
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasMoreRooms || loadingMoreRooms || !onLoadMoreRooms) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreRooms();
        }
      },
      {
        root: scrollRootRef?.current ?? null,
        rootMargin: '220px 0px',
        threshold: 0,
      }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreRooms, loadingMoreRooms, onLoadMoreRooms, scrollRootRef]);

  return (
    <section className="mt-6">
      <div className="flex items-center justify-between mb-3 px-0.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-[#FB176C]/15 text-[#FB176C] flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-snug">
              {t('activeVoiceRoomsTitle')}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {rooms.length > 0 && (
            <button
              type="button"
              onClick={onCreateRoom}
              className="px-2.5 py-1.5 rounded-full bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-[11px] font-extrabold flex items-center gap-1 shadow-xs active:scale-95 transition-all leading-snug"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span>{t('createRoomShortBtn')}</span>
            </button>
          )}
          <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#FB176C] text-[11px] font-extrabold tabular-nums">
            {rooms.length}
          </span>
        </div>
      </div>

      {rooms.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 px-5 py-8 text-center shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center mb-3">
            <Mic className="w-7 h-7" />
          </div>
          <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white leading-relaxed max-w-[260px] mx-auto">
            {t('noVoiceRoomsYet')}
          </h3>
          <button
            type="button"
            onClick={onCreateRoom}
            className="mt-4 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 active:scale-95 text-white text-xs font-extrabold shadow-md shadow-[#FB176C]/25 inline-flex items-center gap-2 transition-all leading-snug"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t('createRoomShortBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="rounded-3xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 p-3.5 shadow-xs flex items-center justify-between gap-3"
            >
              {/* Room Avatar & Info */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="relative shrink-0">
                  {(() => {
                    const hostProfile = users.find((u) => u.id === room.hostId);
                    return (
                      <AvatarWithFrame
                        src={room.avatar}
                        name={room.hostName}
                        frame={hostProfile?.frame || (room.isHot ? 'pink-rose' : 'none')}
                        vipTier={hostProfile?.vipTier}
                        hasCustomStoreFrame={hostProfile?.hasCustomStoreFrame}
                        size="md"
                        online
                      />
                    );
                  })()}
                  {room.isHot && (
                    <span className="absolute -top-1.5 -right-1.5 z-30 px-1.5 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[9px] font-black border border-white dark:border-[#1E1E1E] shadow-md pointer-events-none">
                      HOT
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white truncate">
                    {room.name}
                  </h3>

                  {/* Region Title */}
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                    <MapPin className="w-3.5 h-3.5 text-[#FB176C] shrink-0" />
                    <CountryFlag code={room.countryCode} flag={room.countryFlag} size="xs" />
                    <span className="truncate font-semibold">{room.regionTitle}</span>
                  </div>

                  {/* Active Users Count */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <Users className="w-3 h-3" />
                      <span>{room.activeCount}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Instant Join CTA Button */}
              <button
                onClick={() => onJoinRoom(room)}
                className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 active:scale-95 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 shrink-0 transition-all leading-snug"
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>{t('joinRoomBtn')}</span>
              </button>
            </div>
          ))}

          {(hasMoreRooms || loadingMoreRooms) && (
            <div
              ref={sentinelRef}
              aria-hidden="true"
              className="py-4 flex items-center justify-center min-h-[32px]"
            >
              {loadingMoreRooms && <Loader2 className="w-5 h-5 animate-spin text-[#FB176C]" />}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
