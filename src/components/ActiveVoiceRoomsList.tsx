import React from 'react';
import { VoiceChatRoom } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { MapPin, Users, Mic, Radio } from 'lucide-react';

interface ActiveVoiceRoomsListProps {
  rooms: VoiceChatRoom[];
  onJoinRoom: (room: VoiceChatRoom) => void;
}

export const ActiveVoiceRoomsList: React.FC<ActiveVoiceRoomsListProps> = ({
  rooms,
  onJoinRoom,
}) => {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-[#FF6B8B]/15 text-[#FF6B8B] flex items-center justify-center">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-neutral-900 dark:text-white">
              غرف الدردشة الصوتية النشطة
            </h2>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              انضم فوراً للاستماع والتحدث مع المتواجدين
            </p>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#FF6B8B] text-[11px] font-extrabold tabular-nums">
          {rooms.length} غرف نشطة
        </span>
      </div>

      <div className="space-y-3">
        {rooms.map((room) => (
          <div
            key={room.id}
            className="rounded-3xl bg-white dark:bg-[#1E1E1E] border border-neutral-100 dark:border-neutral-800 p-3.5 shadow-xs flex items-center justify-between gap-3"
          >
            {/* Room Avatar & Info */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative shrink-0">
                <AvatarWithFrame
                  src={room.avatar}
                  name={room.hostName}
                  frame={room.isHot ? 'pink-rose' : 'none'}
                  size="md"
                  online
                />
                {room.isHot && (
                  <span className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded-full bg-[#FF4D4F] text-white text-[9px] font-black shadow-xs">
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
                  <MapPin className="w-3.5 h-3.5 text-[#FF6B8B] shrink-0" />
                  <CountryFlag code={room.countryCode} flag={room.countryFlag} size="xs" />
                  <span className="truncate font-semibold">{room.regionTitle}</span>
                </div>

                {/* Active Users Count */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <Users className="w-3 h-3" />
                    <span>{room.activeCount} متواجد حالياً</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Instant Join CTA Button */}
            <button
              onClick={() => onJoinRoom(room)}
              className="px-3.5 py-2.5 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] active:scale-95 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 shrink-0 transition-all"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>انضمام فوري</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
