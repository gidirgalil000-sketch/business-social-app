import React, { useEffect, useRef } from 'react';
import { CallSession } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import { useI18n } from '../i18n';
import { Phone, PhoneOff, Video } from 'lucide-react';

interface IncomingCallModalProps {
  call: CallSession | null;
  soundEnabled?: boolean;
  onAccept: (call: CallSession) => void;
  onReject: (call: CallSession) => void;
}

export const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
  call,
  soundEnabled = true,
  onAccept,
  onReject,
}) => {
  const { dir } = useI18n();
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!call || call.status !== 'ringing' || !soundEnabled) {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    const playRingBurst = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        const now = ctx.currentTime;
        const scheduleTone = (startOffset: number, dur: number) => {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();
          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(440, now + startOffset);
          osc2.frequency.setValueAtTime(480, now + startOffset);

          gain.gain.setValueAtTime(0.0001, now + startOffset);
          gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.04);
          gain.gain.setValueAtTime(0.08, now + startOffset + dur - 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);

          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ctx.destination);
          osc1.start(now + startOffset);
          osc2.start(now + startOffset);
          osc1.stop(now + startOffset + dur + 0.02);
          osc2.stop(now + startOffset + dur + 0.02);
        };

        scheduleTone(0, 0.35);
        scheduleTone(0.45, 0.35);
      } catch {
        // Ignore audio autoplay blocks cleanly
      }
    };

    playRingBurst();
    ringIntervalRef.current = setInterval(playRingBurst, 2200);

    return () => {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [call?.id, call?.status, soundEnabled]);

  if (!call || call.status !== 'ringing') return null;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[85] bg-gradient-to-b from-neutral-900/95 via-neutral-950/95 to-black/95 backdrop-blur-md text-white flex flex-col justify-between max-w-[430px] mx-auto px-6 pt-safe-10 pb-10 pb-safe"
    >
      {/* Top badge */}
      <div className="flex justify-center">
        <span className="px-4 py-1.5 rounded-full bg-white/15 text-xs font-extrabold flex items-center gap-2 animate-pulse">
          {call.type === 'video' ? (
            <Video className="w-4 h-4 text-[#FB176C]" />
          ) : (
            <Phone className="w-4 h-4 text-emerald-400" />
          )}
          <span>{call.type === 'video' ? 'مكالمة فيديو واردة...' : 'مكالمة صوتية واردة...'}</span>
        </span>
      </div>

      {/* Caller details with ringing halo */}
      <div className="flex flex-col items-center text-center my-auto">
        <div className="relative flex items-center justify-center">
          <span className="absolute w-36 h-36 rounded-full bg-[#FB176C]/25 animate-ping" />
          <span className="absolute w-32 h-32 rounded-full bg-[#FB4E36]/30" />
          <AvatarWithFrame
            src={call.callerAvatar}
            name={call.callerName}
            size="xl"
            online
          />
        </div>

        <h2 className="mt-6 text-2xl font-black flex items-center justify-center gap-2">
          <span>{call.callerName}</span>
          <CountryFlag code={call.callerCountryCode} flag={call.callerCountryFlag} size="md" />
        </h2>
        <p className="mt-1.5 text-xs font-semibold text-white/75">
          يدعوك للانضمام إلى {call.type === 'video' ? 'مكالمة فيديو مباشرة' : 'مكالمة صوتية مباشرة'}
        </p>
      </div>

      {/* Accept / Reject Controls */}
      <div className="flex items-center justify-around pb-4">
        <button
          type="button"
          onClick={() => onReject(call)}
          className="flex flex-col items-center gap-2 group focus:outline-none"
        >
          <span className="w-16 h-16 rounded-full bg-[#FF4D4F] group-hover:bg-red-600 shadow-lg shadow-red-500/35 flex items-center justify-center active:scale-95 transition-transform">
            <PhoneOff className="w-7 h-7 text-white" />
          </span>
          <span className="text-xs font-bold text-white/90">رفض</span>
        </button>

        <button
          type="button"
          onClick={() => onAccept(call)}
          className="flex flex-col items-center gap-2 group focus:outline-none"
        >
          <span className="w-16 h-16 rounded-full bg-emerald-500 group-hover:bg-emerald-600 shadow-lg shadow-emerald-500/35 flex items-center justify-center active:scale-95 transition-transform animate-bounce">
            {call.type === 'video' ? (
              <Video className="w-7 h-7 text-white" />
            ) : (
              <Phone className="w-7 h-7 text-white" />
            )}
          </span>
          <span className="text-xs font-bold text-white/90">قبول</span>
        </button>
      </div>
    </div>
  );
};
