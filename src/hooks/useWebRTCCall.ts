import { useState, useRef, useEffect, useCallback } from 'react';
import { CALLS_CONFIG } from '../config/callsConfig';

export type CallMediaMode = 'voice' | 'video';
export type CameraFacing = 'front' | 'back';

interface UseWebRTCCallOptions {
  active: boolean;
  mode: CallMediaMode;
}

export function useWebRTCCall({ active, mode }: UseWebRTCCallOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('front');
  const [cameraEnabled, setCameraEnabled] = useState(mode === 'video');
  const [audioLevel, setAudioLevel] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mutedRef = useRef(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopAllTracks = useCallback(() => {
    stopAudioMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    if (audioElRef.current) {
      audioElRef.current.srcObject = null;
    }
    setLocalStream(null);
  }, [stopAudioMeter]);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!audioCtxRef.current) return;
          if (mutedRef.current) {
            setAudioLevel(0);
          } else {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length;
            setAudioLevel(Math.min(100, Math.round((avg / 90) * 100)));
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Ignore audio meter setup errors on restricted browsers
      }
    },
    [stopAudioMeter]
  );

  const attachLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    videoElRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  const attachRemoteAudio = useCallback((el: HTMLAudioElement | null) => {
    audioElRef.current = el;
  }, []);

  const acquireMedia = useCallback(
    async (targetMode: CallMediaMode, facing: CameraFacing, keepMuted: boolean) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaError('متصفحك الحالي لا يدعم الوصول المباشر إلى الكاميرا والميكروفون (WebRTC).');
        return;
      }

      setIsInitializing(true);
      setMediaError(null);

      // Stop previous tracks before acquiring fresh stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        streamRef.current = null;
      }

      try {
        const videoConstraint =
          targetMode === 'video'
            ? facing === 'front'
              ? CALLS_CONFIG.mediaConstraints.videoFront
              : CALLS_CONFIG.mediaConstraints.videoBack
            : false;

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: CALLS_CONFIG.mediaConstraints.audio,
            video: videoConstraint,
          });
        } catch (err) {
          // If video fails (e.g., no camera hardware), fallback gracefully to audio-only in voice or surface camera error
          if (targetMode === 'video') {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: CALLS_CONFIG.mediaConstraints.audio,
              video: true,
            });
          } else {
            throw err;
          }
        }

        // Apply current mute state to acquired audio tracks
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !keepMuted;
        });

        streamRef.current = stream;
        setLocalStream(stream);
        setCameraEnabled(stream.getVideoTracks().length > 0);
        if (videoElRef.current) {
          videoElRef.current.srcObject = stream;
          videoElRef.current.play().catch(() => {});
        }
        startAudioMeter(stream);
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'تم رفض إذن الكاميرا أو الميكروفون. يرجى السماح بالوصول من إعدادات المتصفح.'
            : err instanceof Error && err.name === 'NotFoundError'
            ? 'لم يتم العثور على كاميرا أو ميكروفون متصل بهذا الجهاز.'
            : 'تعذر تشغيل الكاميرا أو الميكروفون حالياً. يرجى المحاولة مجدداً.';
        setMediaError(message);
        setCameraEnabled(false);
      } finally {
        setIsInitializing(false);
      }
    },
    [startAudioMeter]
  );

  // Start / stop media automatically when active or mode changes
  useEffect(() => {
    if (!active) {
      stopAllTracks();
      setMuted(false);
      setSpeaker(true);
      setCameraFacing('front');
      setMediaError(null);
      return;
    }

    acquireMedia(mode, 'front', false);

    return () => {
      stopAllTracks();
    };
  }, [active, mode, acquireMedia, stopAllTracks]);

  // Real Mute / Unmute on live MediaStreamTrack
  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
      }
      if (next) setAudioLevel(0);
      return next;
    });
  }, []);

  // Real Front / Back Camera Switch
  const switchCamera = useCallback(async () => {
    if (mode !== 'video') return;
    const nextFacing: CameraFacing = cameraFacing === 'front' ? 'back' : 'front';
    setCameraFacing(nextFacing);

    // Try switching via deviceId if multiple cameras exist and facingMode constraint is identical
    if (navigator.mediaDevices?.enumerateDevices && streamRef.current) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === 'videoinput');
        const currentVideoTrack = streamRef.current.getVideoTracks()[0];
        const currentDeviceId = currentVideoTrack?.getSettings().deviceId;

        if (cameras.length > 1 && currentDeviceId) {
          const otherCamera = cameras.find((c) => c.deviceId !== currentDeviceId);
          if (otherCamera) {
            streamRef.current.getVideoTracks().forEach((t) => t.stop());
            const newVideoStream = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: otherCamera.deviceId } },
              audio: false,
            });
            const newTrack = newVideoStream.getVideoTracks()[0];
            if (newTrack && streamRef.current) {
              const combined = new MediaStream([
                ...streamRef.current.getAudioTracks(),
                newTrack,
              ]);
              streamRef.current = combined;
              setLocalStream(combined);
              if (videoElRef.current) {
                videoElRef.current.srcObject = combined;
                videoElRef.current.play().catch(() => {});
              }
              setCameraEnabled(true);
              return;
            }
          }
        }
      } catch {
        // Fallback to standard facingMode re-acquisition below
      }
    }

    await acquireMedia('video', nextFacing, mutedRef.current);
  }, [mode, cameraFacing, acquireMedia]);

  // Real Speaker Toggle (routes HTMLMediaElement sink & volume when supported)
  const toggleSpeaker = useCallback(async () => {
    setSpeaker((prev) => {
      const next = !prev;
      const audioEl = audioElRef.current as
        | (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> })
        | null;
      if (audioEl) {
        audioEl.volume = next ? 1 : 0.25;
        if (typeof audioEl.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
          navigator.mediaDevices
            .enumerateDevices()
            .then((devices) => {
              const outputs = devices.filter((d) => d.kind === 'audiooutput');
              if (outputs.length > 1) {
                const target = next ? outputs[0] : outputs[1];
                audioEl.setSinkId?.(target.deviceId).catch(() => {});
              }
            })
            .catch(() => {});
        }
      }
      return next;
    });
  }, []);

  const retryMedia = useCallback(() => {
    acquireMedia(mode, cameraFacing, mutedRef.current);
  }, [acquireMedia, mode, cameraFacing]);

  const endCall = useCallback(() => {
    stopAllTracks();
  }, [stopAllTracks]);

  return {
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
  };
}
