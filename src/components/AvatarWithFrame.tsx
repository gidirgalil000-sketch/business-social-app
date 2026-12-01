import React, { useEffect, useState } from 'react';
import { FrameId } from '../types/app';
import { Crown, Sparkles, ShieldCheck } from 'lucide-react';

interface AvatarWithFrameProps {
  src: string;
  name: string;
  frame?: FrameId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  showOfflineDot?: boolean;
  isOfficialSupport?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-9 h-9 text-xs',
  sm: 'w-11 h-11 text-sm',
  md: 'w-14 h-14 text-base',
  lg: 'w-20 h-20 text-xl',
  xl: 'w-24 h-24 text-2xl',
};

const BG_PALETTES = [
  'from-rose-400 to-pink-500',
  'from-amber-400 to-orange-500',
  'from-sky-400 to-indigo-500',
  'from-emerald-400 to-teal-500',
  'from-violet-400 to-purple-500',
];

function getPaletteForName(name: string) {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return BG_PALETTES[sum % BG_PALETTES.length];
}

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = ({
  src,
  name,
  frame = 'none',
  size = 'md',
  online = false,
  showOfflineDot = false,
  isOfficialSupport = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [src]);
  const isImageUrl = src.startsWith('/') || src.startsWith('http') || src.startsWith('data:');

  const frameRingClass = (() => {
    switch (frame) {
      case 'gold-crown':
        return 'p-[2.5px] bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-600 shadow-sm';
      case 'pink-rose':
        return 'p-[2.5px] bg-gradient-to-tr from-[#FF6B8B] via-pink-300 to-rose-500 shadow-sm';
      case 'royal-diamond':
        return 'p-[2.5px] bg-gradient-to-tr from-sky-400 via-cyan-200 to-indigo-500 shadow-sm';
      case 'emerald-glow':
        return 'p-[2.5px] bg-gradient-to-tr from-emerald-500 via-teal-300 to-green-500 shadow-sm';
      case 'flame-vip':
        return 'p-[2.5px] bg-gradient-to-tr from-orange-500 via-rose-400 to-red-600 shadow-sm';
      default:
        return 'p-[1.5px] bg-neutral-200 dark:bg-neutral-700';
    }
  })();

  const initials = name.trim().slice(0, 2);

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${className}`}>
      {frame === 'gold-crown' && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 text-amber-400 drop-shadow">
          <Crown className="w-4 h-4 fill-amber-400 stroke-amber-700" strokeWidth={1.8} />
        </span>
      )}
      {frame === 'royal-diamond' && !isOfficialSupport && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 text-sky-400 drop-shadow">
          <Sparkles className="w-3.5 h-3.5 fill-sky-300" />
        </span>
      )}

      <div className={`rounded-full ${frameRingClass}`}>
        <div
          className={`${SIZE_MAP[size]} rounded-full overflow-hidden bg-white dark:bg-[#1E1E1E] flex items-center justify-center`}
        >
          {isOfficialSupport ? (
            <div className="w-full h-full bg-gradient-to-br from-[#FF6B8B] to-rose-500 flex items-center justify-center text-white">
              <ShieldCheck className="w-1/2 h-1/2" strokeWidth={2.2} />
            </div>
          ) : isImageUrl && !imgError ? (
            <img
              src={src}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className={`w-full h-full bg-gradient-to-br ${getPaletteForName(
                name
              )} flex items-center justify-center text-white font-bold select-none`}
            >
              {initials}
            </div>
          )}
        </div>
      </div>

      {online === true ? (
        <span
          className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#1E1E1E]"
          title="متصل الآن"
        />
      ) : showOfflineDot ? (
        <span
          className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-neutral-400 border-2 border-white dark:border-[#1E1E1E]"
          title="غير متصل"
        />
      ) : null}
    </div>
  );
};
