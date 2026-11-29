import React, { useEffect, useState } from 'react';
import { UserProfile } from '../types/app';
import { buildCallRoomId, fetchCallToken } from '../config/callsConfig';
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
  isSearching = false,
  onEndCall,
  onNextMatch,
  onOpenTextChat,
}) => {
  const [seconds, setSeconds] = useState(0);
  const [localExpanded, setLocalExpanded] = useState(false);

  const {
    localStream,
    muted,
    speaker,
    cameraFacing,
    cameraEnabled,
    audioLevel,
    mediaError,
    isInitializing,
    attachLocalVideo,
    attachRemoteAudio,
    toggleMute,
    switchCamera,
    toggleSpeaker,
    retryMedia,
    endCall,
  } = useWebRTCCall({
    active: open,
    mode,
  });

  useEffect(() => {
    if (!open || isSearching) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [open, isSearching, remoteUser?.id]);

  const channelId = remoteUser ? buildCallRoomId(localUserId, remoteUser.id) : 'random_stage';

  useEffect(() => {
    if (!open || isSearching || !remoteUser) return;
    let cancelled = false;
    fetchCallToken(localUserId, channelId).then((res) => {
      if (cancelled || !res?.configured) return;
      // Token ready for ZEGOCLOUD / Agora SDK room join
    });
    return () => {
      cancelled = true;
    };
  }, [open, isSearching, remoteUser, localUserId, channelId]);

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

  return (
    <div
      data-call-channel={channelId}
      className="fixed inset-0 z-[70] bg-gradient-to-b from-neutral-900 via-neutral-950 to-black text-white flex flex-col justify-between max-w-[430px] mx-auto overflow-hidden"
    >
      {/* Hidden audio output element ready for remote audio track routing */}
      <audio ref={attachRemoteAudio} autoPlay playsInline className="hidden" />

      {/* Full-Screen Live Self Camera Backdrop when expanded or during random video search */}
      {mode === 'video' && (localExpanded || isSearching) && localStream && !mediaError && (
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

      {/* Subtle Dark Overlay when video is full-screen so text stays crisp */}
      {mode === 'video' && (localExpanded || isSearching) && localStream && !mediaError && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/75 pointer-events-none" />
      )}

      {/* Top Call Bar */}
      <div className="relative z-10 pt-safe px-5 pt-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold flex items-center gap-1.5">
            {mode === 'video' ? (
              <Video className="w-3.5 h-3.5 text-[#FF6B8B]" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#FF6B8B]" />
            )}
            <span>{mode === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'}</span>
          </span>
        </div>

        <span className="px-3 py-1 rounded-full bg-black/35 backdrop-blur-xs text-xs font-bold tabular-nums text-emerald-400">
          {isSearching ? 'جارٍ البحث...' : formatTimer(seconds)}
        </span>
      </div>

      {/* Main Call Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5">
        {isSearching || !remoteUser ? (
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center mb-4">
              <RefreshCw className="w-9 h-9 text-[#FF6B8B] animate-spin" />
            </div>
            <h3 className="text-lg font-extrabold">جارٍ البحث عن شريك متصل...</h3>
            <p className="text-xs text-white/75 mt-1.5 max-w-[260px]">
              {mode === 'video'
                ? 'الكاميرا والميكروفون يعملان الآن، سيتم توصيلك فور العثور على شريك.'
                : 'الميكروفون جاهز الآن، سيتم توصيلك فور العثور على شريك صوتي.'}
            </p>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center text-center">
            {/* Remote User Avatar (kept visible when not expanded full-screen self-view) */}
            {!(mode === 'video' && localExpanded && localStream && !mediaError) && (
              <>
                <div className="relative">
                  <div
                    className="rounded-full transition-transform duration-150"
                    style={{
                      boxShadow:
                        !muted && audioLevel > 12
                          ? `0 0 0 ${Math.min(14, Math.round(audioLevel / 7))}px rgba(255, 107, 139, 0.35)`
                          : 'none',
                    }}
                  >
                    <AvatarWithFrame
                      src={remoteUser.avatar}
                      name={remoteUser.name}
                      frame={remoteUser.frame}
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
                <p className="text-xs text-white/75 mt-1">
                  {seconds < 2 ? 'جارٍ الاتصال...' : `${remoteUser.city} · متصل الآن`}
                </p>
              </>
            )}

            {/* Real-Time Microphone Audio Meter (Active in Voice & Video Calls) */}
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
                        muted ? 'bg-white/25' : 'bg-[#FF6B8B]'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-white/70">
                {muted ? 'الميكروفون مكتوم' : 'الميكروفون نشط'}
              </span>
            </div>

            {/* Live Self-Camera Picture-in-Picture Preview (Video Mode) */}
            {mode === 'video' && !localExpanded && (
              <div className="mt-6">
                {mediaError ? (
                  <div className="w-56 p-4 rounded-2xl bg-neutral-800/90 border border-rose-400/40 text-center">
                    <p className="text-xs text-rose-200 leading-relaxed">{mediaError}</p>
                    <button
                      onClick={retryMedia}
                      className="mt-3 px-4 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-xs font-bold"
                    >
                      إعادة المحاولة
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLocalExpanded(true)}
                    className="relative w-32 h-44 rounded-2xl overflow-hidden bg-neutral-800 border-2 border-white/35 shadow-2xl group block"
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
                        <Video className="w-6 h-6 mb-1 animate-pulse text-[#FF6B8B]" />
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
                <span>تصغير معاينة الكاميرا</span>
              </button>
            )}

            {/* Voice Mode Media Error Fallback */}
            {mode === 'voice' && mediaError && (
              <div className="mt-5 w-64 p-3.5 rounded-2xl bg-neutral-800/90 border border-rose-400/40 text-center">
                <p className="text-xs text-rose-200 leading-relaxed">{mediaError}</p>
                <button
                  onClick={retryMedia}
                  className="mt-2.5 px-4 py-1.5 rounded-xl bg-[#FF6B8B] text-white text-xs font-bold"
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
                className="px-4 py-2 rounded-2xl bg-[#FF6B8B] text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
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
