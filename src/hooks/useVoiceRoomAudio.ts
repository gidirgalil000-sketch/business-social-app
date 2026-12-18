import { useState, useEffect, useRef, useCallback } from 'react';
import { ZegoExpressEngine } from 'zego-express-engine-webrtc';
import { CALLS_CONFIG, resolveCallToken } from '../config/callsConfig';

export type VoiceRoomAudioState = 'idle' | 'connecting' | 'connected' | 'error';

interface UseVoiceRoomAudioOptions {
  active: boolean;
  roomId?: string | null;
  localUserId?: string | null;
  localUserName?: string | null;
  isSeated: boolean;
  isMuted: boolean;
}

function sanitizeZegoId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
}

export function useVoiceRoomAudio({
  active,
  roomId,
  localUserId,
  localUserName,
  isSeated,
  isMuted,
}: UseVoiceRoomAudioOptions) {
  const [connectionState, setConnectionState] = useState<VoiceRoomAudioState>('idle');
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [micError, setMicError] = useState<string | null>(null);

  const zgRef = useRef<ZegoExpressEngine | null>(null);
  const joinedRoomRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const rawMicStreamRef = useRef<MediaStream | null>(null);
  const publishingInFlightRef = useRef<boolean>(false);
  const micAcquireFailedRef = useRef<boolean>(false);
  const publishedStreamIdRef = useRef<string | null>(null);
  const musicStreamRef = useRef<MediaStream | null>(null);
  const publishedMusicStreamIdRef = useRef<string | null>(null);
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const streamUserMapRef = useRef<Map<string, string>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const isSeatedRef = useRef(isSeated);
  isSeatedRef.current = isSeated;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const safeLocalUserId = localUserId ? sanitizeZegoId(localUserId) : '';

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const stopMusicBroadcast = useCallback(() => {
    const zg = zgRef.current;
    if (zg && publishedMusicStreamIdRef.current) {
      try {
        zg.stopPublishingStream(publishedMusicStreamIdRef.current);
      } catch {
        // ignore
      }
      publishedMusicStreamIdRef.current = null;
    }
    if (musicStreamRef.current) {
      if (zg) {
        try {
          zg.destroyStream(musicStreamRef.current);
        } catch {
          // ignore
        }
      }
      musicStreamRef.current = null;
    }
  }, []);

  const startMusicBroadcast = useCallback(
    async (sourceStream: MediaStream): Promise<boolean> => {
      const zg = zgRef.current;
      if (!zg || !joinedRoomRef.current || !isSeatedRef.current || !localUserId) {
        return false;
      }
      stopMusicBroadcast();
      try {
        const zegoMusicStream = await zg.createStream({
          custom: {
            source: sourceStream,
            audioBitrate: 64,
            channelCount: 2,
          },
        });

        if (!isSeatedRef.current || !zgRef.current || !joinedRoomRef.current) {
          try {
            zg.destroyStream(zegoMusicStream);
          } catch {
            // ignore
          }
          return false;
        }

        const streamId = `vrm_${safeLocalUserId}_${Date.now()}`.slice(0, 128);
        musicStreamRef.current = zegoMusicStream;
        publishedMusicStreamIdRef.current = streamId;
        zg.startPublishingStream(streamId, zegoMusicStream);
        return true;
      } catch {
        stopMusicBroadcast();
        return false;
      }
    },
    [localUserId, safeLocalUserId, stopMusicBroadcast]
  );

  const stopPublishingLocal = useCallback(() => {
    stopMusicBroadcast();
    stopAudioMeter();
    const zg = zgRef.current;
    if (zg && publishedStreamIdRef.current) {
      try {
        zg.stopPublishingStream(publishedStreamIdRef.current);
      } catch {
        // ignore
      }
      publishedStreamIdRef.current = null;
    }
    if (localStreamRef.current) {
      if (zg) {
        try {
          zg.destroyStream(localStreamRef.current);
        } catch {
          // ignore
        }
      }
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      localStreamRef.current = null;
    }
    if (rawMicStreamRef.current) {
      rawMicStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      rawMicStreamRef.current = null;
    }
    publishingInFlightRef.current = false;
    if (localUserId) {
      setSpeakingIds((prev) =>
        prev.filter((id) => id !== localUserId && id !== safeLocalUserId)
      );
    }
  }, [stopMusicBroadcast, stopAudioMeter, localUserId, safeLocalUserId]);

  const cleanupAll = useCallback(() => {
    stopPublishingLocal();
    const zg = zgRef.current;

    remoteAudiosRef.current.forEach((audioEl, streamId) => {
      if (zg) {
        try {
          zg.stopPlayingStream(streamId);
        } catch {
          // ignore
        }
      }
      audioEl.pause();
      audioEl.srcObject = null;
    });
    remoteAudiosRef.current.clear();
    streamUserMapRef.current.clear();

    if (zg && joinedRoomRef.current) {
      try {
        zg.logoutRoom(joinedRoomRef.current);
      } catch {
        // ignore
      }
      joinedRoomRef.current = null;
    }
    if (zg) {
      try {
        zg.destroyEngine?.();
      } catch {
        // ignore
      }
    }
    zgRef.current = null;
    micAcquireFailedRef.current = false;
    setSpeakingIds([]);
    setConnectionState('idle');
    setMicError(null);
  }, [stopPublishingLocal]);

  const startLocalAudioMeter = useCallback(
    (stream: MediaStream, uidRaw: string, uidSafe: string) => {
      stopAudioMeter();
      const tracks = stream.getAudioTracks();
      if (tracks.length === 0) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(new MediaStream([tracks[0]]));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        let lastActive = false;

        const tick = () => {
          if (!audioCtxRef.current) return;
          let speaking = false;
          if (!isMutedRef.current && isSeatedRef.current) {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length;
            speaking = avg > 10;
          }
          if (speaking !== lastActive) {
            lastActive = speaking;
            setSpeakingIds((prev) => {
              const filtered = prev.filter((id) => id !== uidRaw && id !== uidSafe);
              return speaking ? [...filtered, uidRaw, uidSafe] : filtered;
            });
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Ignore AudioContext restriction errors
      }
    },
    [stopAudioMeter]
  );

  const ensureLocalPublish = useCallback(async () => {
    const zg = zgRef.current;
    if (!zg || !joinedRoomRef.current || !localUserId || !isSeatedRef.current) return;
    if (localStreamRef.current && publishedStreamIdRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !isMutedRef.current;
      });
      rawMicStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !isMutedRef.current;
      });
      try {
        zg.mutePublishStreamAudio(localStreamRef.current, isMutedRef.current);
      } catch {
        // ignore
      }
      return;
    }
    if (publishingInFlightRef.current || micAcquireFailedRef.current) return;

    publishingInFlightRef.current = true;
    setMicError(null);

    let acquiredMicStream: MediaStream | null = null;
    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        micAcquireFailedRef.current = true;
        setMicError('المتصفح الحالي لا يدعم تشغيل الميكروفون');
        return;
      }

      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          const perm = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (perm.state === 'denied') {
            micAcquireFailedRef.current = true;
            setMicError('يرجى السماح بإذن الميكروفون للتحدث في الغرفة الصوتية');
            return;
          }
        } catch {
          // Permissions API query for microphone is optional on some WebViews/Safari
        }
      }

      try {
        acquiredMicStream = await navigator.mediaDevices.getUserMedia({
          audio: CALLS_CONFIG.mediaConstraints.audio,
          video: false,
        });
      } catch (mediaErr) {
        micAcquireFailedRef.current = true;
        const errName = mediaErr instanceof Error ? mediaErr.name : '';
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMicError('لم يتم العثور على ميكروفون متصل في الجهاز');
        } else {
          setMicError('يرجى السماح بإذن الميكروفون للتحدث في الغرفة الصوتية');
        }
        return;
      }

      if (!isSeatedRef.current || !zgRef.current || !joinedRoomRef.current) {
        acquiredMicStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }

      acquiredMicStream.getAudioTracks().forEach((t) => {
        t.enabled = !isMutedRef.current;
      });

      const stream = await zg.createStream({
        custom: {
          source: acquiredMicStream,
          audioBitrate: 48,
          channelCount: 1,
        },
      });

      if (!isSeatedRef.current || !zgRef.current || !joinedRoomRef.current) {
        try {
          zg.destroyStream(stream);
        } catch {
          // ignore
        }
        acquiredMicStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }

      stream.getAudioTracks().forEach((t) => {
        t.enabled = !isMutedRef.current;
      });
      rawMicStreamRef.current = acquiredMicStream;
      localStreamRef.current = stream;

      const streamId = `vr_${safeLocalUserId}_${Date.now()}`.slice(0, 128);
      zg.startPublishingStream(streamId, stream);
      publishedStreamIdRef.current = streamId;

      if (isMutedRef.current) {
        try {
          zg.mutePublishStreamAudio(stream, true);
        } catch {
          // ignore
        }
      }
      startLocalAudioMeter(stream, localUserId, safeLocalUserId);
    } catch (err) {
      if (acquiredMicStream) {
        acquiredMicStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
      }
      const errObj =
        err && typeof err === 'object' ? (err as { name?: unknown; code?: unknown; msg?: unknown }) : {};
      const errText = `${String(errObj.name || '')} ${String(errObj.msg || '')}`;
      const isDenied =
        errObj.code === 1103064 ||
        errObj.name === 'NotAllowedError' ||
        /NotAllowedError|not allowed|PermissionDenied/i.test(errText);
      micAcquireFailedRef.current = true;
      setMicError(
        isDenied
          ? 'يرجى السماح بإذن الميكروفون للتحدث في الغرفة الصوتية'
          : 'تعذر تشغيل الميكروفون على المقعد الصوتي'
      );
    } finally {
      publishingInFlightRef.current = false;
    }
  }, [localUserId, safeLocalUserId, startLocalAudioMeter]);

  // Connect to ZEGOCLOUD audio room when room modal opens
  useEffect(() => {
    if (!active || !roomId || !localUserId) {
      cleanupAll();
      return;
    }

    let cancelled = false;
    const zegoRoomId = `vr_${roomId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100)}`;

    const connectRoom = async () => {
      setConnectionState('connecting');
      setMicError(null);

      const tokenRes = await resolveCallToken(safeLocalUserId, zegoRoomId);
      if (cancelled) return;
      if (!tokenRes.ok) {
        setConnectionState('error');
        const detail =
          tokenRes.status === 503
            ? 'مفتاح ZEGO_SERVER_SECRET غير مُعدّ في بيئة الخادم'
            : tokenRes.reason;
        setMicError(`تعذر الاتصال بخدمة الصوت المباشر للغرفة (${detail})`);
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

        const playRemoteStream = async (streamID: string, publisherUserId?: string) => {
          if (cancelled || !streamID || remoteAudiosRef.current.has(streamID)) return;
          if (publisherUserId) {
            streamUserMapRef.current.set(streamID, publisherUserId);
          }
          try {
            const remoteStream = await zg.startPlayingStream(streamID);
            if (cancelled) {
              zg.stopPlayingStream(streamID);
              return;
            }
            const audioEl = new Audio();
            audioEl.autoplay = true;
            audioEl.setAttribute('playsinline', 'true');
            audioEl.srcObject = remoteStream;
            audioEl.volume = 1;
            remoteAudiosRef.current.set(streamID, audioEl);
            void audioEl.play().catch(() => {});
          } catch {
            // Retry silently on next update if browser blocked autoplay
          }
        };

        zg.on('roomStreamUpdate', async (_rId, updateType, streamList) => {
          if (cancelled) return;
          if (updateType === 'ADD') {
            for (const st of streamList) {
              if (
                st.streamID === publishedStreamIdRef.current ||
                st.streamID === publishedMusicStreamIdRef.current
              ) {
                continue;
              }
              const pubUid = (st as { user?: { userID?: string } }).user?.userID;
              await playRemoteStream(st.streamID, pubUid);
            }
          } else if (updateType === 'DELETE') {
            for (const st of streamList) {
              try {
                zg.stopPlayingStream(st.streamID);
              } catch {
                // ignore
              }
              const el = remoteAudiosRef.current.get(st.streamID);
              if (el) {
                el.pause();
                el.srcObject = null;
                remoteAudiosRef.current.delete(st.streamID);
              }
              const mappedUid = streamUserMapRef.current.get(st.streamID);
              streamUserMapRef.current.delete(st.streamID);
              if (mappedUid) {
                setSpeakingIds((prev) => prev.filter((id) => id !== mappedUid));
              }
            }
          }
        });

        try {
          zg.setSoundLevelDelegate?.(true, 500);
          zg.on('soundLevelUpdate', (soundLevelList) => {
            if (cancelled || !Array.isArray(soundLevelList)) return;
            const activeRemoteUids: string[] = [];
            soundLevelList.forEach((info) => {
              if (
                info.type === 'pull' &&
                !String(info.streamID || '').startsWith('vrm_') &&
                Number(info.soundLevel) > 6
              ) {
                const mappedUid = streamUserMapRef.current.get(info.streamID);
                if (mappedUid) activeRemoteUids.push(mappedUid);
              }
            });
            setSpeakingIds((prev) => {
              const keepLocal = prev.filter(
                (id) => id === localUserId || id === safeLocalUserId
              );
              return Array.from(new Set([...keepLocal, ...activeRemoteUids]));
            });
          });
        } catch {
          // Sound level delegate optional on some browsers
        }

        const loggedIn = await zg.loginRoom(
          zegoRoomId,
          tokenRes.token,
          { userID: safeLocalUserId, userName: localUserName || safeLocalUserId },
          { userUpdate: true }
        );

        if (cancelled) {
          zg.logoutRoom(zegoRoomId);
          return;
        }
        if (!loggedIn) {
          setConnectionState('error');
          setMicError('فشل الانضمام الصوتي إلى الغرفة في ZEGOCLOUD');
          return;
        }

        joinedRoomRef.current = zegoRoomId;
        setConnectionState('connected');
      } catch (err) {
        if (!cancelled) {
          setConnectionState('error');
          const detail =
            err && typeof err === 'object' && 'code' in err
              ? ` (${String((err as { code?: unknown }).code)})`
              : err instanceof Error && err.message
              ? ` (${err.message})`
              : '';
          setMicError(`تعذر الاتصال بالبث الصوتي للغرفة${detail}`);
        }
      }
    };

    void connectRoom();

    return () => {
      cancelled = true;
      cleanupAll();
    };
  }, [active, roomId, localUserId, safeLocalUserId, localUserName, cleanupAll]);

  // Publish or unpublish microphone seamlessly when user sits or steps off a seat
  useEffect(() => {
    if (!active || connectionState !== 'connected') return;
    if (isSeated) {
      void ensureLocalPublish();
    } else {
      micAcquireFailedRef.current = false;
      setMicError(null);
      stopPublishingLocal();
    }
  }, [active, connectionState, isSeated, ensureLocalPublish, stopPublishingLocal]);

  // Mute / unmute microphone track immediately (and allow retry if user explicitly unmutes)
  useEffect(() => {
    if (!localStreamRef.current) {
      if (!isMuted && active && connectionState === 'connected' && isSeated && micAcquireFailedRef.current) {
        micAcquireFailedRef.current = false;
        void ensureLocalPublish();
      }
      return;
    }
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !isMuted;
    });
    rawMicStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !isMuted;
    });
    if (zgRef.current) {
      try {
        zgRef.current.mutePublishStreamAudio(localStreamRef.current, isMuted);
      } catch {
        // ignore
      }
    }
    if (isMuted && localUserId) {
      setSpeakingIds((prev) =>
        prev.filter((id) => id !== localUserId && id !== safeLocalUserId)
      );
    }
  }, [isMuted, active, connectionState, isSeated, localUserId, safeLocalUserId, ensureLocalPublish]);

  const isUserSpeaking = useCallback(
    (userId?: string | null): boolean => {
      if (!userId) return false;
      const safe = sanitizeZegoId(userId);
      return speakingIds.includes(userId) || speakingIds.includes(safe);
    },
    [speakingIds]
  );

  return {
    connectionState,
    micError,
    isUserSpeaking,
    startMusicBroadcast,
    stopMusicBroadcast,
  };
}
