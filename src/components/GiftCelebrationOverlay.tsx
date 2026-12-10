import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { VirtualGift } from '../types/app';
import { GiftIllustration } from './GiftArt';
import { useI18n } from '../i18n';
import { translateGiftName } from '../i18n/profileValues';

export interface ActiveGiftCelebration {
  id: string;
  gift: VirtualGift;
  senderName: string;
  receiverName: string;
}

export interface IncomingGiftCelebrationPayload {
  eventId?: string;
  giftId?: string;
  giftName?: string;
  giftCost?: number;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  isLocalSend?: boolean;
}

interface GiftCelebrationOverlayProps {
  celebration: ActiveGiftCelebration | null;
  onComplete: () => void;
}

type ParticleKind = 'petal' | 'heart' | 'steam' | 'mist' | 'diamond' | 'speed' | 'wave' | 'star';

interface GiftMotionTheme {
  particleKind: ParticleKind;
  motionClass: string;
  auraBgClass: string;
  haloBorderClass: string;
  cardBorderClass: string;
  kickerTextClass: string;
  particleColorPrimary: string;
  particleColorSecondary: string;
}

function getGiftMotionTheme(giftId: string): GiftMotionTheme {
  switch (giftId) {
    case 'gift-rose':
    case 'gift-bouquet':
      return {
        particleKind: 'petal',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-rose-400/25 dark:bg-rose-500/25',
        haloBorderClass: 'border-rose-300/60 dark:border-rose-400/40',
        cardBorderClass: 'border-rose-200/80 dark:border-rose-500/35',
        kickerTextClass: 'text-rose-600 dark:text-rose-300',
        particleColorPrimary: 'text-rose-500',
        particleColorSecondary: 'text-pink-400',
      };
    case 'gift-heart':
      return {
        particleKind: 'heart',
        motionClass: 'animate-gift-heartbeat',
        auraBgClass: 'bg-pink-500/25 dark:bg-pink-500/30',
        haloBorderClass: 'border-pink-300/65 dark:border-pink-400/40',
        cardBorderClass: 'border-pink-200/85 dark:border-pink-500/35',
        kickerTextClass: 'text-[#FF6B8B] dark:text-pink-300',
        particleColorPrimary: 'text-[#FF6B8B]',
        particleColorSecondary: 'text-rose-400',
      };
    case 'gift-coffee':
      return {
        particleKind: 'steam',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-amber-400/25 dark:bg-amber-500/25',
        haloBorderClass: 'border-amber-300/65 dark:border-amber-400/40',
        cardBorderClass: 'border-amber-200/85 dark:border-amber-500/35',
        kickerTextClass: 'text-amber-700 dark:text-amber-300',
        particleColorPrimary: 'text-amber-500',
        particleColorSecondary: 'text-orange-400',
      };
    case 'gift-perfume':
      return {
        particleKind: 'mist',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-purple-400/25 dark:bg-purple-500/25',
        haloBorderClass: 'border-purple-300/65 dark:border-purple-400/40',
        cardBorderClass: 'border-purple-200/85 dark:border-purple-500/35',
        kickerTextClass: 'text-purple-600 dark:text-purple-300',
        particleColorPrimary: 'text-purple-500',
        particleColorSecondary: 'text-fuchsia-400',
      };
    case 'gift-ring':
      return {
        particleKind: 'diamond',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-sky-400/25 dark:bg-sky-500/25',
        haloBorderClass: 'border-sky-300/70 dark:border-sky-400/40',
        cardBorderClass: 'border-sky-200/85 dark:border-sky-500/35',
        kickerTextClass: 'text-sky-600 dark:text-sky-300',
        particleColorPrimary: 'text-sky-400',
        particleColorSecondary: 'text-amber-400',
      };
    case 'gift-watch':
    case 'gift-crown':
      return {
        particleKind: 'diamond',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-yellow-400/25 dark:bg-amber-500/25',
        haloBorderClass: 'border-amber-300/75 dark:border-amber-400/45',
        cardBorderClass: 'border-amber-200/90 dark:border-amber-500/40',
        kickerTextClass: 'text-amber-600 dark:text-amber-300',
        particleColorPrimary: 'text-amber-400',
        particleColorSecondary: 'text-yellow-500',
      };
    case 'gift-car':
      return {
        particleKind: 'speed',
        motionClass: 'animate-gift-cruise',
        auraBgClass: 'bg-red-500/22 dark:bg-red-500/25',
        haloBorderClass: 'border-red-300/65 dark:border-red-400/40',
        cardBorderClass: 'border-red-200/85 dark:border-red-500/35',
        kickerTextClass: 'text-red-600 dark:text-red-300',
        particleColorPrimary: 'text-red-500',
        particleColorSecondary: 'text-amber-400',
      };
    case 'gift-yacht':
      return {
        particleKind: 'wave',
        motionClass: 'animate-gift-cruise',
        auraBgClass: 'bg-cyan-400/25 dark:bg-cyan-500/25',
        haloBorderClass: 'border-cyan-300/65 dark:border-cyan-400/40',
        cardBorderClass: 'border-cyan-200/85 dark:border-cyan-500/35',
        kickerTextClass: 'text-sky-600 dark:text-cyan-300',
        particleColorPrimary: 'text-sky-400',
        particleColorSecondary: 'text-cyan-300',
      };
    case 'gift-palace':
      return {
        particleKind: 'star',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-violet-400/25 dark:bg-violet-500/25',
        haloBorderClass: 'border-violet-300/70 dark:border-violet-400/45',
        cardBorderClass: 'border-violet-200/85 dark:border-violet-500/35',
        kickerTextClass: 'text-violet-600 dark:text-violet-300',
        particleColorPrimary: 'text-violet-500',
        particleColorSecondary: 'text-amber-400',
      };
    case 'gift-rocket':
      return {
        particleKind: 'star',
        motionClass: 'animate-gift-rocket',
        auraBgClass: 'bg-rose-400/25 dark:bg-rose-500/25',
        haloBorderClass: 'border-amber-300/70 dark:border-amber-400/40',
        cardBorderClass: 'border-rose-200/85 dark:border-rose-500/35',
        kickerTextClass: 'text-[#FF6B8B] dark:text-pink-300',
        particleColorPrimary: 'text-amber-400',
        particleColorSecondary: 'text-[#FF6B8B]',
      };
    default:
      return {
        particleKind: 'star',
        motionClass: 'animate-gift-sway',
        auraBgClass: 'bg-pink-400/25 dark:bg-pink-500/25',
        haloBorderClass: 'border-pink-300/65 dark:border-pink-400/40',
        cardBorderClass: 'border-pink-200/85 dark:border-pink-500/35',
        kickerTextClass: 'text-[#FF6B8B] dark:text-pink-300',
        particleColorPrimary: 'text-[#FF6B8B]',
        particleColorSecondary: 'text-amber-400',
      };
  }
}

const ParticleGlyph: React.FC<{ kind: ParticleKind; className?: string }> = ({ kind, className }) => {
  switch (kind) {
    case 'petal':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
          <path d="M10 2C14 5 16 10 13 15C10 18 5 16 4 11C3 6 7 3 10 2Z" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
          <path d="M10 17C10 17 3 12.2 3 7.4C3 4.8 5 3 7.3 3C8.7 3 9.7 3.8 10 4.8C10.3 3.8 11.3 3 12.7 3C15 3 17 4.8 17 7.4C17 12.2 10 17 10 17Z" />
        </svg>
      );
    case 'steam':
      return (
        <svg viewBox="0 0 20 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M10 20C6 16 14 11 9 6C7 4 8 2 10 2" />
        </svg>
      );
    case 'mist':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="10" cy="10" r="4.5" opacity="0.7" />
          <circle cx="10" cy="10" r="8" opacity="0.25" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
          <path d="M10 1L12.4 7.6L19 10L12.4 12.4L10 19L7.6 12.4L1 10L7.6 7.6L10 1Z" />
        </svg>
      );
    case 'speed':
      return (
        <svg viewBox="0 0 24 16" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 8H18M13 3L19 8L13 13" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 24 14" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M2 8C5 4 9 4 12 8C15 12 19 12 22 8" />
        </svg>
      );
    case 'star':
    default:
      return (
        <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
          <path d="M10 1.5L12.2 7.2L18.2 7.5L13.5 11.3L15.1 17.2L10 13.8L4.9 17.2L6.5 11.3L1.8 7.5L7.8 7.2L10 1.5Z" />
        </svg>
      );
  }
};

const DISPLAY_DURATION_MS = 12500;
const EXIT_FADE_MS = 700;

export const GiftCelebrationOverlay: React.FC<GiftCelebrationOverlayProps> = ({
  celebration,
  onComplete,
}) => {
  const { t, dir, isRtl } = useI18n();
  const [isExiting, setIsExiting] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!celebration) {
      setIsExiting(false);
      return;
    }

    setIsExiting(false);
    const fadeTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, DISPLAY_DURATION_MS - EXIT_FADE_MS);

    const endTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, DISPLAY_DURATION_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
    };
  }, [celebration?.id]);

  if (!celebration) return null;

  const { gift, senderName, receiverName } = celebration;
  const theme = getGiftMotionTheme(gift.id);
  const localizedGiftName = translateGiftName(gift.id, t, gift.nameAr);

  return (
    <div
      key={celebration.id}
      dir={dir}
      aria-live="polite"
      className="fixed inset-0 z-[80] pointer-events-none flex items-center justify-center px-4"
    >
      <div
        className={`relative w-[288px] sm:w-[316px] rounded-3xl bg-white/94 dark:bg-[#1A1A1F]/94 backdrop-blur-xl border ${theme.cardBorderClass} shadow-2xl px-5 pt-4 pb-5 flex flex-col items-center text-center overflow-hidden ${
          isExiting ? 'animate-gift-card-exit' : 'animate-gift-card-enter'
        }`}
      >
        {/* Dismiss button (small interactive affordance only) */}
        <button
          type="button"
          onClick={() => {
            setIsExiting(true);
            window.setTimeout(onComplete, 220);
          }}
          aria-label={t('close')}
          className="pointer-events-auto absolute top-2.5 end-2.5 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100/80 dark:hover:bg-white/10 transition-colors z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Quiet Kicker */}
        <div
          className={`flex items-center justify-center gap-1.5 text-[11px] font-bold ${theme.kickerTextClass} leading-snug`}
        >
          <span>{t('giftAnimSentLabel')}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{gift.cost} P</span>
        </div>

        {/* Animated Centerpiece Arena */}
        <div className="relative w-36 h-36 my-2 flex items-center justify-center">
          {/* Soft Breathing Aura */}
          <div
            className={`absolute inset-3 rounded-full blur-xl animate-gift-aura ${theme.auraBgClass}`}
          />

          {/* Slow Rotating Sparkle Ring */}
          <div
            className={`absolute inset-2 rounded-full border border-dashed ${theme.haloBorderClass} animate-gift-halo`}
          />

          {/* Gift-Type Floating / Twinkling Particles */}
          <span
            className={`absolute top-2 start-4 animate-gift-particle-rise [animation-delay:0ms] ${theme.particleColorPrimary}`}
          >
            <ParticleGlyph kind={theme.particleKind} className="w-4 h-4" />
          </span>
          <span
            className={`absolute top-3 end-4 animate-gift-particle-twinkle [animation-delay:350ms] ${theme.particleColorSecondary}`}
          >
            <ParticleGlyph kind={theme.particleKind} className="w-3.5 h-3.5" />
          </span>
          <span
            className={`absolute bottom-5 start-2 animate-gift-particle-rise [animation-delay:750ms] ${theme.particleColorSecondary}`}
          >
            <ParticleGlyph kind={theme.particleKind} className="w-3.5 h-3.5" />
          </span>
          <span
            className={`absolute bottom-4 end-2 animate-gift-particle-rise [animation-delay:1150ms] ${theme.particleColorPrimary}`}
          >
            <ParticleGlyph kind={theme.particleKind} className="w-4 h-4" />
          </span>
          <span
            className={`absolute top-12 start-0 animate-gift-particle-twinkle [animation-delay:550ms] ${theme.particleColorPrimary}`}
          >
            <ParticleGlyph kind="diamond" className="w-3 h-3" />
          </span>
          <span
            className={`absolute top-10 end-0 animate-gift-particle-twinkle [animation-delay:950ms] ${theme.particleColorSecondary}`}
          >
            <ParticleGlyph kind="diamond" className="w-3 h-3" />
          </span>

          {/* Animated Gift Graphic */}
          <div className={`relative z-10 ${theme.motionClass}`}>
            <GiftIllustration giftId={gift.id} className="w-24 h-24 drop-shadow-md" />
          </div>
        </div>

        {/* Gift Name */}
        <h3 className="text-base font-extrabold text-neutral-900 dark:text-white leading-snug max-w-full break-words">
          {localizedGiftName}
        </h3>

        {/* Sender & Receiver Details */}
        <div className="w-full mt-3 pt-3 border-t border-neutral-200/70 dark:border-neutral-800 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="min-w-0 text-center">
            <div className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 leading-tight">
              {t('giftAnimFromLabel')}
            </div>
            <div className="text-xs font-extrabold text-neutral-800 dark:text-neutral-100 truncate mt-0.5">
              {senderName}
            </div>
          </div>

          <div className="flex items-center justify-center text-neutral-400 dark:text-neutral-500">
            {isRtl ? (
              <ArrowLeft className="w-3.5 h-3.5" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5" />
            )}
          </div>

          <div className="min-w-0 text-center">
            <div className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 leading-tight">
              {t('giftAnimToLabel')}
            </div>
            <div className="text-xs font-extrabold text-[#FF6B8B] truncate mt-0.5">
              {receiverName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
