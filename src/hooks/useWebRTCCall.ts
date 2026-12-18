import { useState, useRef, useEffect, useCallback } from 'react';
import { ZegoExpressEngine } from 'zego-express-engine-webrtc';
import { CALLS_CONFIG, resolveCallToken } from '../config/callsConfig';

export type CallMediaMode = 'voice' | 'video';
export type CameraFacing = 'front' | 'back';
export type RoomConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

interface UseWebRTCCallOptions {
  active: boolean;
  mode: CallMediaMode;
  roomId?: string;
  localUserId?: string;
  localUserName?: string;
  connectToRoom?: boolean;
}

export function useWebRTCCall({
  active,
  mode,
  roomId,
  localUserId,
  localUserName,
  connectToRoom = false,
}: UseWebRTCCallOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('front');
  const [cameraEnabled, setCameraEnabled] = useState(mode === 'video');
  const [audioLevel, setAudioLevel] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [roomState, setRoomState] = useState<RoomConnectionState>('idle');
  const [remoteJoined, setRemoteJoined] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const speakerRef = useRef(true);

  // ZEGOCLOUD refs
  const zgRef = useRef<ZegoExpressEngine | null>(null);
  const publishedStreamIdRef = useRef<string | null>(null);
  const playingStreamIdsRef = useRef<string[]>([]);
  const joinedRoomIdRef = useRef<string | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    speakerRef.current = speaker;
  }, [speaker]);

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

  const stopZegoSession = useCallback(() => {
    const zg = zgRef.current;
    if (!zg) return;

    try {
      if (publishedStreamIdRef.current) {
        zg.stopPublishingStream(publishedStreamIdRef.current);
        publishedStreamIdRef.current = null;
      }
    } catch {
      // ignore stop publish error
    }

    playingStreamIdsRef.current.forEach((sid) => {
      try {
        zg.stopPlayingStream(sid);
      } catch {
        // ignore stop playing error
      }
    });
    playingStreamIdsRef.current = [];

    if (streamRef.current) {
      try {
        zg.destroyStream(streamRef.current);
      } catch {
        // ignore destroyStream error
      }
    }

    if (joinedRoomIdRef.current) {
      try {
        zg.logoutRoom(joinedRoomIdRef.current);
      } catch {
        // ignore logout error
      }
      joinedRoomIdRef.current = null;
    }

    try {
      zg.destroyEngine?.();
    } catch {
      // ignore destroyEngine error
    }

    zgRef.current = null;
    remoteStreamRef.current = null;
    setRemoteStream(null);
    setRemoteJoined(false);
    setRoomState('idle');
  }, []);

  const stopAllTracks = useCallback(() => {
    stopAudioMeter();
    stopZegoSession();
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
    if (localVideoElRef.current) {
      localVideoElRef.current.srcObject = null;
    }
    if (remoteVideoElRef.current) {
      remoteVideoElRef.current.srcObject = null;
    }
    if (remoteAudioElRef.current) {
      remoteAudioElRef.current.srcObject = null;
    }
    remoteStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
  }, [stopAudioMeter, stopZegoSession]);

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
        // Ignore audio meter setup errors
      }
    },
    [stopAudioMeter]
  );

  const attachLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoElRef.current = el;
    if (el && streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  const attachRemoteVideo = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoElRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  const attachRemoteAudio = useCallback((el: HTMLAudioElement | null) => {
    remoteAudioElRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
      el.volume = speakerRef.current ? 1 : 0.25;
      el.play().catch(() => {});
    }
  }, []);

  const acquireLocalPreview = useCallback(
    async (targetMode: CallMediaMode, facing: CameraFacing, keepMuted: boolean) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaError('متصفحك الحالي لا يدعم الوصول المباشر إلى الكاميرا والميكروفون (WebRTC).');
        return null;
      }

      setIsInitializing(true);
      setMediaError(null);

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
          if (targetMode === 'video') {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: CALLS_CONFIG.mediaConstraints.audio,
              video: true,
            });
          } else {
            throw err;
          }
        }

        stream.getAudioTracks().forEach((track) => {
          track.enabled = !keepMuted;
        });

        streamRef.current = stream;
        setLocalStream(stream);
        setCameraEnabled(stream.getVideoTracks().length > 0);
        if (localVideoElRef.current) {
          localVideoElRef.current.srcObject = stream;
          localVideoElRef.current.play().catch(() => {});
        }
        startAudioMeter(stream);
        return stream;
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'تم رفض إذن الكاميرا أو الميكروفون. يرجى السماح بالوصول من إعدادات المتصفح.'
            : err instanceof Error && err.name === 'NotFoundError'
            ? 'لم يتم العثور على كاميرا أو ميكروفون متصل بهذا الجهاز.'
            : 'تعذر تشغيل الكاميرا أو الميكروفون حالياً. يرجى المحاولة مجدداً.';
        setMediaError(message);
        setCameraEnabled(false);
        return null;
      } finally {
        setIsInitializing(false);
      }
    },
    [startAudioMeter]
  );

  // Acquire local media immediately when modal becomes active
  useEffect(() => {
    if (!active) {
      stopAllTracks();
      setMuted(false);
      setSpeaker(true);
      setCameraFacing('front');
      setMediaError(null);
      return;
    }

    void acquireLocalPreview(mode, 'front', false);

    return () => {
      stopAllTracks();
    };
  }, [active, mode, acquireLocalPreview, stopAllTracks]);

  // Connect to ZEGOCLOUD Room once accepted & roomId is provided
  useEffect(() => {
    if (!active || !connectToRoom || !roomId || !localUserId) {
      return;
    }

    let cancelled = false;

    const connectZego = async () => {
      setRoomState('connecting');
      const safeUserId = localUserId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      const tokenRes = await resolveCallToken(safeUserId, roomId);
      if (cancelled) return;

      if (!tokenRes.ok) {
        setRoomState('error');
        setMediaError(`تعذر توليد توكن الاتصال من الخادم (${tokenRes.reason})`);
        return;
      }

      try {
        const primaryWs = `wss://webliveroom${tokenRes.appId}-api.zegocloud.com/ws`;
        const backupWs = `wss://webliveroom${tokenRes.appId}-api-bak.zegocloud.com/ws`;
        const serverUrls = [
          primaryWs,
          backupWs,
          ...CALLS_CONFIG.serverUrls.filter((u) => u !== primaryWs && u !== backupWs),
        ];
        try {
          ZegoExpressEngine.presetLogConfig?.({
            logLevel: 'disable',
            remoteLogLevel: 'disable',
          });
        } catch {
          // ignore
        }
        const zg = new ZegoExpressEngine(tokenRes.appId, serverUrls);
        try {
          zg.setLogConfig?.({
            logLevel: 'disable',
            remoteLogLevel: 'disable',
          });
        } catch {
          // ignore
        }
        zgRef.current = zg;

        zg.on('roomStreamUpdate', async (_rId, updateType, streamList) => {
          if (cancelled) return;
          if (updateType === 'ADD') {
            for (const st of streamList) {
              if (!st.streamID || playingStreamIdsRef.current.includes(st.streamID)) continue;
              try {
                const rStream = await zg.startPlayingStream(st.streamID);
                if (cancelled) {
                  zg.stopPlayingStream(st.streamID);
                  return;
                }
                playingStreamIdsRef.current.push(st.streamID);
                remoteStreamRef.current = rStream;
                setRemoteStream(rStream);
                setRemoteJoined(true);
                if (remoteVideoElRef.current) {
                  remoteVideoElRef.current.srcObject = rStream;
                  remoteVideoElRef.current.play().catch(() => {});
                }
                if (remoteAudioElRef.current) {
                  remoteAudioElRef.current.srcObject = rStream;
                  remoteAudioElRef.current.volume = speakerRef.current ? 1 : 0.25;
                  remoteAudioElRef.current.play().catch(() => {});
                }
              } catch {
                // Ignore individual remote play failures and wait for stream retry
              }
            }
          } else if (updateType === 'DELETE') {
            for (const st of streamList) {
              try {
                zg.stopPlayingStream(st.streamID);
              } catch {
                // ignore
              }
              playingStreamIdsRef.current = playingStreamIdsRef.current.filter(
                (id) => id !== st.streamID
              );
            }
            if (playingStreamIdsRef.current.length === 0) {
              remoteStreamRef.current = null;
              setRemoteStream(null);
              setRemoteJoined(false);
            }
          }
        });

        const loggedIn = await zg.loginRoom(
          roomId,
          tokenRes.token,
          { userID: safeUserId, userName: localUserName || safeUserId },
          { userUpdate: true }
        );
        if (cancelled) {
          zg.logoutRoom(roomId);
          return;
        }
        if (!loggedIn) {
          setRoomState('error');
          setMediaError('فشل الانضمام إلى غرفة المكالمة. حاول مرة أخرى.');
          return;
        }
        joinedRoomIdRef.current = roomId;

        // Replace local preview tracks with ZEGOCLOUD-managed stream for reliable publish/mute/device switch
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

        const zegoStream = await zg.createStream({
          camera: {
            audio: true,
            video: mode === 'video',
            facingMode: 'user',
            ANS: true,
            AGC: true,
            AEC: true,
          },
        });
        if (cancelled) {
          zg.destroyStream(zegoStream);
          zg.logoutRoom(roomId);
          return;
        }

        zegoStream.getAudioTracks().forEach((track) => {
          track.enabled = !mutedRef.current;
        });

        streamRef.current = zegoStream;
        setLocalStream(zegoStream);
        setCameraEnabled(zegoStream.getVideoTracks().length > 0);
        if (localVideoElRef.current) {
          localVideoElRef.current.srcObject = zegoStream;
          localVideoElRef.current.play().catch(() => {});
        }
        startAudioMeter(zegoStream);

        const streamId = `s_${safeUserId}_${Date.now()}`.slice(0, 128);
        zg.startPublishingStream(streamId, zegoStream);
        publishedStreamIdRef.current = streamId;
        if (mutedRef.current) {
          zg.mutePublishStreamAudio(zegoStream, true);
        }
        setRoomState('connected');
      } catch (err) {
        if (cancelled) return;
        setRoomState('error');
        const errObj =
          err && typeof err === 'object' ? (err as { code?: unknown; msg?: unknown; name?: unknown; message?: unknown }) : {};
        const errText = `${String(errObj.name || '')} ${String(errObj.msg || '')} ${String(errObj.message || '')}`;
        const isDenied =
          errObj.code === 1103064 ||
          errObj.name === 'NotAllowedError' ||
          /NotAllowedError|not allowed|PermissionDenied/i.test(errText);
        setMediaError(
          isDenied
            ? 'يرجى السماح بإذن الميكروفون والكاميرا للمتابعة.'
            : err instanceof Error && err.message
            ? `تعذر الاتصال بغرفة المكالمة: ${err.message}`
            : 'تعذر الاتصال بغرفة المكالمة حالياً.'
        );
      }
    };

    void connectZego();

    return () => {
      cancelled = true;
      stopZegoSession();
    };
  }, [active, connectToRoom, roomId, localUserId, localUserName, mode, startAudioMeter, stopZegoSession]);

  // Real Mute / Unmute on live MediaStreamTrack & ZEGOCLOUD stream
  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
        if (zgRef.current) {
          try {
            zgRef.current.mutePublishStreamAudio(streamRef.current, next);
          } catch {
            // ignore
          }
        }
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

    if (navigator.mediaDevices?.enumerateDevices && streamRef.current) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === 'videoinput');
        const currentVideoTrack = streamRef.current.getVideoTracks()[0];
        const currentDeviceId = currentVideoTrack?.getSettings().deviceId;

        if (cameras.length > 1 && currentDeviceId) {
          const otherCamera = cameras.find((c) => c.deviceId !== currentDeviceId);
          if (otherCamera) {
            if (zgRef.current) {
              try {
                await zgRef.current.useVideoDevice(streamRef.current, otherCamera.deviceId);
                return;
              } catch {
                // fallback below
              }
            }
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
              if (localVideoElRef.current) {
                localVideoElRef.current.srcObject = combined;
                localVideoElRef.current.play().catch(() => {});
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

    await acquireLocalPreview('video', nextFacing, mutedRef.current);
  }, [mode, cameraFacing, acquireLocalPreview]);

  // Real Speaker Toggle
  const toggleSpeaker = useCallback(async () => {
    setSpeaker((prev) => {
      const next = !prev;
      const audioEl = remoteAudioElRef.current as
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
    void acquireLocalPreview(mode, cameraFacing, mutedRef.current);
  }, [acquireLocalPreview, mode, cameraFacing]);

  const endCall = useCallback(() => {
    stopAllTracks();
  }, [stopAllTracks]);

  return {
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
  };
}
