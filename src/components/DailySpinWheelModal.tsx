import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Coins, Crown, Clock, Sparkles, CheckCircle2, Loader2 } from 'lucide-react';
import {
  DAILY_SPIN_COOLDOWN_MS,
  DailySpinClaimResult,
} from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';

export interface SpinWheelSegment {
  index: number;
  points: number;
  weight: number;
  isJackpot?: boolean;
  fill: string;
  textColor: string;
  coinBg: string;
  coinText: string;
}

/**
 * 8 Segments (Coins/Points ONLY — no gems):
 * 5P, 10P, 5P, 15P, 10P, 20P, 5P, 100P (Grand Prize)
 * Total weights = 100:
 * - Small (5P, 10P): 54% + 30% = 84%
 * - Medium (15P, 20P): 10% + 5% = 15%
 * - Grand Prize (100P): 1%
 */
export const DAILY_SPIN_SEGMENTS: SpinWheelSegment[] = [
  {
    index: 0,
    points: 5,
    weight: 18,
    fill: '#FFF0F4',
    textColor: '#9D174D',
    coinBg: '#FB176C',
    coinText: '#FFFFFF',
  },
  {
    index: 1,
    points: 10,
    weight: 15,
    fill: '#FB4E36',
    textColor: '#FFFFFF',
    coinBg: '#FFFFFF',
    coinText: '#FB176C',
  },
  {
    index: 2,
    points: 5,
    weight: 18,
    fill: '#FFE1E9',
    textColor: '#881337',
    coinBg: '#FB176C',
    coinText: '#FFFFFF',
  },
  {
    index: 3,
    points: 15,
    weight: 10,
    fill: '#FB176C',
    textColor: '#FFFFFF',
    coinBg: '#FEF08A',
    coinText: '#854D0E',
  },
  {
    index: 4,
    points: 10,
    weight: 15,
    fill: '#FFF0F4',
    textColor: '#9D174D',
    coinBg: '#FB176C',
    coinText: '#FFFFFF',
  },
  {
    index: 5,
    points: 20,
    weight: 5,
    fill: '#C2185B',
    textColor: '#FFFFFF',
    coinBg: '#FEF08A',
    coinText: '#854D0E',
  },
  {
    index: 6,
    points: 5,
    weight: 18,
    fill: '#FFE1E9',
    textColor: '#881337',
    coinBg: '#FB176C',
    coinText: '#FFFFFF',
  },
  {
    index: 7,
    points: 100,
    weight: 1,
    isJackpot: true,
    fill: 'url(#businessJackpotGrad)',
    textColor: '#78350F',
    coinBg: '#78350F',
    coinText: '#FDE047',
  },
];

function pickWeightedSegment(): SpinWheelSegment {
  const totalWeight = DAILY_SPIN_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (const seg of DAILY_SPIN_SEGMENTS) {
    r -= seg.weight;
    if (r <= 0) return seg;
  }
  return DAILY_SPIN_SEGMENTS[0];
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function createWedgePath(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const start = polarToCartesian(cx, cy, radius, endAngleDeg);
  const end = polarToCartesian(cx, cy, radius, startAngleDeg);
  const largeArc = endAngleDeg - startAngleDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function formatCooldownHms(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

interface DailySpinWheelModalProps {
  open: boolean;
  pointsBalance: number;
  lastDailySpinAtMs: number | null;
  onClaimDailySpinReward: (points: number) => Promise<DailySpinClaimResult>;
  onClose: () => void;
}

const SPIN_DURATION_MS = 4400;

export const DailySpinWheelModal: React.FC<DailySpinWheelModalProps> = ({
  open,
  pointsBalance,
  lastDailySpinAtMs,
  onClaimDailySpinReward,
  onClose,
}) => {
  const { t, dir } = useI18n();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [wonPoints, setWonPoints] = useState<number | null>(null);
  const [statusError, setStatusError] = useState('');
  const spinTimerRef = useRef<number | null>(null);

  const formatCooldownHuman = (ms: number): string => {
    const totalMin = Math.max(1, Math.ceil(ms / 60000));
    const hours = Math.floor(totalMin / 60);
    const minutes = totalMin % 60;
    if (hours > 0 && minutes > 0) {
      return t('cooldownDurationHoursMins', { hours, minutes });
    }
    if (hours > 0) {
      return t('cooldownDurationHours', { hours });
    }
    return t('cooldownDurationMins', { minutes });
  };

  useRegisterBackHandler(open && !isSpinning && !isSaving, onClose, 62);

  useEffect(() => {
    if (!open) {
      setWonPoints(null);
      setStatusError('');
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  const remainingMs = useMemo(() => {
    if (!lastDailySpinAtMs) return 0;
    return Math.max(0, lastDailySpinAtMs + DAILY_SPIN_COOLDOWN_MS - nowMs);
  }, [lastDailySpinAtMs, nowMs]);

  const canSpin = remainingMs === 0 && !isSpinning && !isSaving;

  if (!open) return null;

  const handleStartSpin = () => {
    if (!canSpin) return;
    setStatusError('');
    setWonPoints(null);

    const winner = pickWeightedSegment();
    const sliceDeg = 360 / DAILY_SPIN_SEGMENTS.length; // 45
    const sliceCenterDeg = winner.index * sliceDeg + sliceDeg / 2;
    // Small safe jitter within the inner +/- 9 deg of the 45 deg wedge so pointer lands cleanly inside
    const jitterDeg = (Math.random() - 0.5) * 18;
    const targetModDeg = (((360 - sliceCenterDeg + jitterDeg) % 360) + 360) % 360;
    const currentModDeg = ((rotationDeg % 360) + 360) % 360;
    const deltaDeg = (targetModDeg - currentModDeg + 360) % 360;
    const extraTurns = 6 * 360;
    const nextRotation = rotationDeg + extraTurns + deltaDeg;

    setIsSpinning(true);
    setRotationDeg(nextRotation);

    spinTimerRef.current = window.setTimeout(async () => {
      setIsSpinning(false);
      setIsSaving(true);
      try {
        const res = await onClaimDailySpinReward(winner.points);
        if (res.awarded) {
          setWonPoints(res.pointsAwarded);
        } else {
          setStatusError(
            t('spinWheelAlreadyClaimed', {
              remaining: formatCooldownHuman(Math.max(0, res.nextEligibleAtMs - Date.now())),
            })
          );
        }
      } catch (err) {
        setStatusError(
          err instanceof Error && err.message.trim()
            ? err.message
            : t('spinWheelErrorFallback')
        );
      } finally {
        setIsSaving(false);
      }
    }, SPIN_DURATION_MS + 100);
  };

  const rimBulbCount = 16;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isSpinning && !isSaving) onClose();
      }}
    >
      <div
        className="w-full max-w-[390px] rounded-[32px] overflow-hidden bg-gradient-to-b from-[#FB176C] via-[#FB4E36] to-[#E85D04] text-white shadow-2xl border border-white/25 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Glows */}
        <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-amber-200/20 blur-3xl" />

        {/* Header */}
        <div className="relative z-10 px-5 pt-4 pb-2 flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-extrabold tabular-nums">
            <Coins className="w-3.5 h-3.5 text-amber-200" />
            <span>{pointsBalance.toLocaleString('en-US')}P</span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isSpinning && !isSaving) onClose();
            }}
            disabled={isSpinning || isSaving}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 disabled:opacity-50 flex items-center justify-center transition-colors"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title */}
        <div className="relative z-10 text-center px-5 pb-3">
          <div className="inline-flex items-center gap-1.5 text-amber-200 text-[11px] font-black leading-snug">
            <Sparkles className="w-3.5 h-3.5 fill-amber-200 shrink-0" />
            <span>{t('spinWheelBadge')}</span>
            <Sparkles className="w-3.5 h-3.5 fill-amber-200 shrink-0" />
          </div>
          <h3 className="text-xl font-black mt-0.5 tracking-tight drop-shadow-xs leading-snug">
            {t('spinWheelTitle')}
          </h3>
          <p className="text-[11px] text-white/90 mt-0.5 leading-relaxed">
            {t('spinWheelSubtitle')}{' '}
            <span className="font-black text-amber-200">100P</span>
          </p>
        </div>

        {/* Wheel Stage */}
        <div className="relative z-10 flex flex-col items-center px-4 py-2">
          <div className="relative w-[290px] h-[290px] flex items-center justify-center">
            {/* Fixed Top Pointer Arrow (12 o'clock) */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]">
              <svg width="36" height="40" viewBox="0 0 36 40" fill="none">
                <path
                  d="M18 39L3.5 13C1.2 8.8 4.2 3 9 3H27C31.8 3 34.8 8.8 32.5 13L18 39Z"
                  fill="#FBBF24"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
                <circle cx="18" cy="12" r="4.5" fill="#BE185D" />
              </svg>
            </div>

            {/* Outer Golden-Rose Bezel Ring with Decorative Bulbs */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-rose-700 p-[6px] shadow-[0_14px_35px_rgba(0,0,0,0.35)]">
              <div className="w-full h-full rounded-full bg-[#9D174D] relative">
                {Array.from({ length: rimBulbCount }).map((_, idx) => {
                  const angle = (idx * 360) / rimBulbCount;
                  const rad = ((angle - 90) * Math.PI) / 180;
                  const r = 135;
                  const left = 139 + r * Math.cos(rad);
                  const top = 139 + r * Math.sin(rad);
                  return (
                    <span
                      key={idx}
                      style={{ left: `${left - 4}px`, top: `${top - 4}px` }}
                      className={`absolute w-2 h-2 rounded-full ${
                        idx % 2 === 0
                          ? 'bg-amber-200 shadow-[0_0_6px_#fde047]'
                          : 'bg-white/90'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Rotating Wheel SVG */}
            <div
              className="relative z-10 w-[260px] h-[260px] rounded-full overflow-hidden shadow-inner"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition: isSpinning
                  ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.12, 0.85, 0.18, 1)`
                  : 'none',
              }}
            >
              <svg viewBox="0 0 320 320" className="w-full h-full">
                <defs>
                  <linearGradient id="businessJackpotGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FDE047" />
                    <stop offset="55%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                </defs>

                {DAILY_SPIN_SEGMENTS.map((seg) => {
                  const startAngle = seg.index * 45;
                  const endAngle = startAngle + 45;
                  const midAngle = startAngle + 22.5;
                  const pathD = createWedgePath(160, 160, 158, startAngle, endAngle);

                  return (
                    <g key={seg.index}>
                      <path
                        d={pathD}
                        fill={seg.fill}
                        stroke={seg.isJackpot ? '#FEF08A' : 'rgba(255,255,255,0.75)'}
                        strokeWidth={seg.isJackpot ? 2.5 : 1.5}
                      />

                      <g transform={`rotate(${midAngle} 160 160)`}>
                        {/* Jackpot crown or standard coin badge */}
                        {seg.isJackpot ? (
                          <text
                            x="160"
                            y="45"
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="900"
                            fill="#78350F"
                          >
                            {t('spinWheelJackpotLabel')}
                          </text>
                        ) : null}

                        <circle
                          cx="160"
                          cy={seg.isJackpot ? 72 : 62}
                          r={seg.isJackpot ? 15 : 13}
                          fill={seg.coinBg}
                          stroke={seg.isJackpot ? '#FEF08A' : 'rgba(255,255,255,0.4)'}
                          strokeWidth="1.5"
                        />
                        <text
                          x="160"
                          y={seg.isJackpot ? 77 : 67}
                          textAnchor="middle"
                          fontSize={seg.isJackpot ? '13' : '12'}
                          fontWeight="900"
                          fill={seg.coinText}
                        >
                          P
                        </text>

                        <text
                          x="160"
                          y={seg.isJackpot ? 105 : 94}
                          textAnchor="middle"
                          fontSize={seg.isJackpot ? '19' : '17'}
                          fontWeight="900"
                          fill={seg.textColor}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {seg.points}P
                        </text>
                      </g>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Center Spin Hub Button */}
            <button
              type="button"
              onClick={handleStartSpin}
              disabled={!canSpin}
              className={`absolute z-20 w-20 h-20 rounded-full border-4 border-white shadow-[0_6px_20px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center transition-transform ${
                canSpin
                  ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-amber-950 hover:scale-105 active:scale-95 cursor-pointer'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed opacity-95'
              }`}
              aria-label={t('spinWheelAria')}
            >
              {isSpinning || isSaving ? (
                <Loader2 className="w-6 h-6 animate-spin text-amber-950" />
              ) : remainingMs > 0 ? (
                <>
                  <Clock className="w-5 h-5 text-neutral-500" />
                  <span className="text-[10px] font-black mt-0.5">✓</span>
                </>
              ) : (
                <>
                  <span className="text-sm font-black leading-tight text-center px-1">{t('spinWheelStart')}</span>
                  <span className="text-[9px] font-extrabold opacity-80 mt-0.5">GO!</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer Result / Cooldown / Action */}
        <div className="relative z-10 px-5 pb-5 pt-2 space-y-2.5">
          {wonPoints !== null && (
            <div className="p-3.5 rounded-2xl bg-white text-neutral-900 shadow-lg flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-emerald-700 tabular-nums leading-snug">
                  {t('spinWheelWonTitle', { points: wonPoints })}
                </div>
                <div className="text-[11px] font-semibold text-neutral-500 mt-0.5 leading-snug">
                  {t('spinWheelWonDesc')}
                </div>
              </div>
            </div>
          )}

          {statusError && (
            <div className="p-3 rounded-2xl bg-black/25 border border-white/20 text-xs font-bold text-amber-100 text-center leading-relaxed">
              {statusError}
            </div>
          )}

          {remainingMs > 0 ? (
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/20 text-center space-y-1">
              <div className="text-[11px] font-bold text-white/90 flex items-center justify-center gap-1.5 leading-snug">
                <Clock className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>{t('spinWheelNextIn')}</span>
              </div>
              <div
                dir="ltr"
                className="text-lg font-black text-amber-200 tracking-wider tabular-nums"
              >
                {formatCooldownHms(remainingMs)}
              </div>
              <div className="text-[10px] text-white/80">
                ({formatCooldownHuman(remainingMs)})
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStartSpin}
              disabled={!canSpin}
              className="w-full py-3.5 px-3 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 hover:brightness-105 disabled:opacity-60 text-amber-950 font-black text-sm shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2 leading-snug"
            >
              {isSpinning ? (
                <span>{t('spinWheelSpinning')}</span>
              ) : isSaving ? (
                <span>{t('spinWheelCrediting')}</span>
              ) : (
                <>
                  <Crown className="w-4 h-4 fill-amber-900 shrink-0" />
                  <span>{t('spinWheelCtaFree')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
