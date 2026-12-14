import React, { useEffect, useRef, useState } from 'react';
import { CallStatus, UserProfile } from '../types/app';
import { buildCallRoomId } from '../config/callsConfig';
import { CallMediaMode, useWebRTCCall } from '../hooks/useWebRTCCall';
import { AvatarWithFrame } from './AvatarWithFrame';
import { CountryFlag } from './CountryFlag';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw,
  PhoneOff,
  Video,
  RefreshCw,
  Maximize2,
  Minimize2,
  MessageCircle,
  SkipForward,
} from 'lucide-react';

interface RealTimeCallModalProps {
  open: boolean;
  mode: CallMediaMode;
  remoteUser: UserProfile | null;
  localUserId: string;
  localUserName?: string;
  roomId?: string;
  callStatus?: CallStatus;
  isCaller?: boolean;
  isSearching?: boolean;
  onEndCall: () => void;
  onNextMatch?: () => void;
  onOpenTextChat?: () => void;
}

export const RealTimeCallModal: React.FC<RealTimeCallModalProps> = ({
  open,
  mode,
  remoteUser,
  localUserId,
  localUserName,
  roomId,
  callStatus = 'accepted',
  isCaller = true,
  isSearching = false,
  onEndCall,
  onNextMatch,
  onOpenTextChat,
}) => {
  const [seconds, setSeconds] = useState(0);
  const [localExpanded, setLocalExpanded] = useState(false);

  const ringAudioCtxRef = useRef<AudioContext | null>(null);
  const ringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const channelId =
    roomId || (remoteUser ? buildCallRoomId(localUserId, remoteUser.id) : 'random_stage');

  const {
    localStream,
    remoteStream,
    muted,
    speaker,
    cameraFacing,
    cameraEnabled,
    audioLevel,
    mediaError,
    isInitializing,
    roomState,
    remoteJoined,
    attachLocalVideo,
    attachRemoteVideo,
    attachRemoteAudio,
    toggleMute,
    switchCamera,
    toggleSpeaker,
    retryMedia,
    endCall,
  } = useWebRTCCall({
    active: open,
    mode,
    roomId: channelId,
    localUserId,
    localUserName,
    connectToRoom: Boolean(open && !isSearching && remoteUser && callStatus === 'accepted'),
  });

  // Active call duration timer starts only once accepted/connected
  useEffect(() => {
    if (!open || isSearching || !remoteUser || callStatus !== 'accepted') {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [open, isSearching, remoteUser?.id, callStatus]);

  // Subtle outgoing ringback tone while caller waits for receiver to accept
  useEffect(() => {
    const shouldRingback = Boolean(
      open && !isSearching && remoteUser && isCaller && callStatus === 'ringing'
    );

    if (!shouldRingback) {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
      if (ringAudioCtxRef.current) {
        ringAudioCtxRef.current.close().catch(() => {});
        ringAudioCtxRef.current = null;
      }
      return;
    }

    const playRingback = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;

        if (!ringAudioCtxRef.current || ringAudioCtxRef.current.state === 'closed') {
          ringAudioCtxRef.current = new AudioCtx();
        }
        const ctx = ringAudioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(425, now);
        osc2.frequency.setValueAtTime(450, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.04, now + 0.05);
        gain.gain.setValueAtTime(0.04, now + 0.85);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.0);
        osc2.stop(now + 1.0);
      } catch {
        // Ignore audio blocks
      }
    };

    playRingback();
    ringIntervalRef.current = setInterval(playRingback, 2800);

    return () => {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
      if (ringAudioCtxRef.current) {
        ringAudioCtxRef.current.close().catch(() => {});
        ringAudioCtxRef.current = null;
      }
    };
  }, [open, isSearching, remoteUser?.id, isCaller, callStatus]);

  if (!open) return null;

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleHangup = () => {
    endCall();
    onEndCall();
  };

  const hasRemoteVideo = Boolean(
    mode === 'video' &&
      remoteStream &&
      remoteStream.getVideoTracks().length > 0 &&
      !localExpanded
  );

  const showFullScreenLocal = Boolean(
    mode === 'video' && (localExpanded || isSearching) && localStream && !mediaError && !hasRemoteVideo
  );

  const getStatusLabel = () => {
    if (isSearching) return 'جارٍ البحث...';
    if (callStatus === 'ringing') return 'جارٍ الرنين... في انتظار الرد';
    if (roomState === 'connecting') return 'جارٍ الاتصال بالغرفة...';
    if (roomState === 'error') return 'تعذر الاتصال بالغرفة';
    if (remoteJoined) return `${remoteUser?.city || ''} · متصل الآن`;
    if (roomState === 'connected') return 'بانتظار انضمام الطرف الآخر...';
    return 'جارٍ الاتصال...';
  };

  return (
    <div
      data-call-channel={channelId}
      className="fixed inset-0 z-[70] bg-gradient-to-b from-neutral-900 via-neutral-950 to-black text-white flex flex-col justify-between max-w-[430px] mx-auto overflow-hidden"
    >
      {/* Hidden audio output element for remote audio track routing */}
      <audio ref={attachRemoteAudio} autoPlay playsInline className="hidden" />

      {/* Full-Screen Remote Partner Video Stream */}
      {hasRemoteVideo && (
        <video
          ref={attachRemoteVideo}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Full-Screen Live Self Camera Backdrop when expanded or during random video search */}
      {showFullScreenLocal && (
        <video
          ref={attachLocalVideo}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover ${
            cameraFacing === 'front' ? '-scale-x-100' : ''
          }`}
        />
      )}

      {/* Subtle Dark Overlay when video is full-screen so controls & text stay crisp */}
      {(hasRemoteVideo || showFullScreenLocal) && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/75 pointer-events-none" />
      )}

      {/* Top Call Bar */}
      <div className="relative z-10 pt-safe-4 px-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold flex items-center gap-1.5">
            {mode === 'video' ? (
              <Video className="w-3.5 h-3.5 text-[#FB176C]" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#FB176C]" />
            )}
            <span>{mode === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'}</span>
          </span>
        </div>

        <span className="px-3 py-1 rounded-full bg-black/35 backdrop-blur-xs text-xs font-bold tabular-nums text-emerald-400">
          {isSearching
            ? 'جارٍ البحث...'
            : callStatus === 'ringing'
            ? 'يرن الآن...'
            : formatTimer(seconds)}
        </span>
      </div>

      {/* Main Call Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5">
        {isSearching || !remoteUser ? (
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center mb-4">
              <RefreshCw className="w-9 h-9 text-[#FB176C] animate-spin" />
            </div>
            <h3 className="text-lg font-extrabold">جارٍ البحث عن شريك متصل...</h3>
            <p className="text-xs text-white/75 mt-1.5 max-w-[260px]">
              {mode === 'video'
                ? 'الكاميرا والميكروفون يعملان الآن، سيتم توصيلك فور العثور على شريك.'
                : 'الميكروفون جاهز الآن، سيتم توصيلك فور العثور على شريك صوتي.'}
            </p>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center relative">
            {/* Remote User Avatar (hidden when live remote video or full-screen self-view is active) */}
            {!hasRemoteVideo && !(mode === 'video' && localExpanded && localStream && !mediaError) && (
              <>
                <div className="relative">
                  {callStatus === 'ringing' && (
                    <span className="absolute -inset-3 rounded-full bg-[#FB176C]/25 animate-ping" />
                  )}
                  <div
                    className="rounded-full transition-transform duration-150 relative z-10"
                    style={{
                      boxShadow:
                        !muted && audioLevel > 12
                          ? `0 0 0 ${Math.min(14, Math.round(audioLevel / 7))}px rgba(251, 23, 108, 0.35)`
                          : 'none',
                    }}
                  >
                    <AvatarWithFrame
                      src={remoteUser.avatar}
                      name={remoteUser.name}
                      frame={remoteUser.frame}
                      vipTier={remoteUser.vipTier}
                      hasCustomStoreFrame={remoteUser.hasCustomStoreFrame}
                      size="xl"
                      online
                    />
                  </div>
                </div>

                <h3 className="text-2xl font-extrabold mt-4 flex items-center justify-center gap-2">
                  <span>{remoteUser.name}</span>
                  <CountryFlag
                    code={remoteUser.countryCode}
                    flag={remoteUser.countryFlag}
                    size="md"
                  />
                </h3>
                <p className="text-xs text-white/80 mt-1">{getStatusLabel()}</p>
              </>
            )}

            {/* Compact partner label overlay when remote video is playing */}
            {hasRemoteVideo && (
              <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none">
                <div className="px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-xs text-xs font-bold flex items-center gap-2">
                  <span>{remoteUser.name}</span>
                  <CountryFlag
                    code={remoteUser.countryCode}
                    flag={remoteUser.countryFlag}
                    size="xs"
                  />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </div>
              </div>
            )}

            {/* Real-Time Microphone Audio Meter (shown when audio-only or waiting for remote video) */}
            {!hasRemoteVideo && (
              <div className="mt-5 flex flex-col items-center gap-1.5">
                <div className="flex items-end justify-center gap-1 h-7">
                  {[0.35, 0.65, 1, 0.85, 0.55, 0.9, 0.45].map((factor, idx) => {
                    const barHeight = muted
                      ? 4
                      : Math.max(5, Math.min(26, Math.round((audioLevel / 100) * 26 * factor) + 4));
                    return (
                      <span
                        key={idx}
                        style={{ height: `${barHeight}px` }}
                        className={`w-1.5 rounded-full transition-all duration-100 ${
                          muted ? 'bg-white/25' : 'bg-gradient-to-t from-[#FB176C] to-[#FEA804]'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-[11px] font-semibold text-white/70">
                  {muted ? 'الميكروفون مكتوم' : 'الميكروفون نشط'}
                </span>
              </div>
            )}

            {/* Live Self-Camera Picture-in-Picture Preview (Video Mode) */}
            {mode === 'video' && !localExpanded && (
              <div
                className={
                  hasRemoteVideo
                    ? 'absolute bottom-3 left-2 z-20'
                    : 'mt-6'
                }
              >
                {mediaError ? (
                  <div className="w-56 p-4 rounded-2xl bg-neutral-800/90 border border-rose-400/40 text-center">
                    <p className="text-xs text-rose-200 leading-relaxed">{mediaError}</p>
                    <button
                      onClick={retryMedia}
                      className="mt-3 px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold transition-all"
                    >
                      إعادة المحاولة
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLocalExpanded(true)}
                    className={`relative rounded-2xl overflow-hidden bg-neutral-800 border-2 border-white/40 shadow-2xl group block ${
                      hasRemoteVideo ? 'w-24 h-36' : 'w-32 h-44'
                    }`}
                    aria-label="تكبير الكاميرا"
                  >
                    {localStream && cameraEnabled ? (
                      <video
                        ref={attachLocalVideo}
                        autoPlay
                        playsInline
                        muted
                        className={`w-full h-full object-cover ${
                          cameraFacing === 'front' ? '-scale-x-100' : ''
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-xs text-white/70 p-2">
                        <Video className="w-6 h-6 mb-1 animate-pulse text-[#FB176C]" />
                        <span>{isInitializing ? 'جارٍ تشغيل الكاميرا...' : 'الكاميرا متوقفة'}</span>
                      </div>
                    )}
                    <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/45 flex items-center justify-center">
                      <Maximize2 className="w-3 h-3 text-white" />
                    </span>
                    <span className="absolute bottom-1.5 inset-x-1.5 py-0.5 rounded-lg bg-black/55 text-[10px] font-bold text-white">
                      {cameraFacing === 'front' ? 'كاميرا أمامية' : 'كاميرا خلفية'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Minimize button when Local Camera is Full-Screen */}
            {mode === 'video' && localExpanded && localStream && !mediaError && (
              <button
                type="button"
                onClick={() => setLocalExpanded(false)}
                className="mt-4 px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-xs text-xs font-bold flex items-center gap-1.5"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>{hasRemoteVideo ? 'عرض فيديو المتصل' : 'تصغير معاينة الكاميرا'}</span>
              </button>
            )}

            {/* Voice Mode Media Error Fallback */}
            {mode === 'voice' && mediaError && (
              <div className="mt-5 w-64 p-3.5 rounded-2xl bg-neutral-800/90 border border-rose-400/40 text-center">
                <p className="text-xs text-rose-200 leading-relaxed">{mediaError}</p>
                <button
                  onClick={retryMedia}
                  className="mt-2.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold transition-all"
                >
                  السماح بالميكروفون
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Real-Time Call Controls */}
      <div className="relative z-10 px-4 pb-6 pb-safe space-y-4">
        {/* Optional Quick Actions for Random Match / Voice Mate */}
        {!isSearching && remoteUser && (onNextMatch || onOpenTextChat) && (
          <div className="flex items-center justify-center gap-3">
            {onNextMatch && (
              <button
                type="button"
                onClick={onNextMatch}
                className="px-4 py-2 rounded-2xl bg-white/15 backdrop-blur-xs text-white text-xs font-bold flex items-center gap-1.5 hover:bg-white/25 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>التالي</span>
              </button>
            )}
            {onOpenTextChat && (
              <button
                type="button"
                onClick={() => {
                  endCall();
                  onOpenTextChat();
                }}
                className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>فتح الدردشة</span>
              </button>
            )}
          </div>
        )}

        {/* Primary Hardware Controls: Mute, Speaker, Flip Camera, End Call */}
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={toggleMute}
            className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
              muted ? 'bg-white text-neutral-900' : 'bg-white/15 backdrop-blur-xs text-white'
            }`}
            aria-label={muted ? 'إلغاء كتم المايك' : 'كتم المايك'}
            title={muted ? 'إلغاء كتم المايك' : 'كتم المايك'}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={toggleSpeaker}
            className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
              speaker ? 'bg-white text-neutral-900' : 'bg-white/15 backdrop-blur-xs text-white'
            }`}
            aria-label={speaker ? 'إيقاف مكبر الصوت' : 'تشغيل مكبر الصوت'}
            title={speaker ? 'إيقاف مكبر الصوت' : 'تشغيل مكبر الصوت'}
          >
            {speaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          {mode === 'video' && (
            <button
              type="button"
              onClick={switchCamera}
              className="w-13 h-13 rounded-full bg-white/15 backdrop-blur-xs text-white flex items-center justify-center hover:bg-white/25 transition-colors"
              aria-label="تبديل الكاميرا الأمامية والخلفية"
              title="تبديل الكاميرا"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleHangup}
            className="w-14 h-14 rounded-full bg-[#FF4D4F] hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-colors"
            aria-label="إنهاء المكالمة"
            title="إنهاء المكالمة"
          >
            <PhoneOff className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
