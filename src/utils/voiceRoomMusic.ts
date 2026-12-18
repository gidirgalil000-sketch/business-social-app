export type MusicCategoryId = 'dynamic' | 'happy' | 'relaxing';

export interface MusicPresetTrack {
  id: string;
  category: MusicCategoryId;
  titleKey:
    | 'vrTrackDyn1Title'
    | 'vrTrackDyn2Title'
    | 'vrTrackDyn3Title'
    | 'vrTrackHap1Title'
    | 'vrTrackHap2Title'
    | 'vrTrackHap3Title'
    | 'vrTrackRel1Title'
    | 'vrTrackRel2Title'
    | 'vrTrackRel3Title';
  subtitleKey:
    | 'vrTrackDyn1Sub'
    | 'vrTrackDyn2Sub'
    | 'vrTrackDyn3Sub'
    | 'vrTrackHap1Sub'
    | 'vrTrackHap2Sub'
    | 'vrTrackHap3Sub'
    | 'vrTrackRel1Sub'
    | 'vrTrackRel2Sub'
    | 'vrTrackRel3Sub';
  title: string;
  subtitle: string;
  durationLabel: string;
  audioUrl: string;
}

export interface MusicPlayerState {
  hasTrack: boolean;
  isPlaying: boolean;
  sourceType: 'preset' | 'local' | 'url' | null;
  category: MusicCategoryId;
  trackId: string | null;
  trackTitle: string;
  audioUrl: string | null;
}

export const INITIAL_MUSIC_PLAYER_STATE: MusicPlayerState = {
  hasTrack: false,
  isPlaying: false,
  sourceType: null,
  category: 'dynamic',
  trackId: null,
  trackTitle: '',
  audioUrl: null,
};

export const MUSIC_CATEGORIES: {
  id: MusicCategoryId;
  label: string;
  labelKey: 'vrMusicCatDynamic' | 'vrMusicCatHappy' | 'vrMusicCatRelaxing';
}[] = [
  { id: 'dynamic', label: 'ديناميكي', labelKey: 'vrMusicCatDynamic' },
  { id: 'happy', label: 'سعيد', labelKey: 'vrMusicCatHappy' },
  { id: 'relaxing', label: 'مريح', labelKey: 'vrMusicCatRelaxing' },
];

export const PRESET_MUSIC_TRACKS: MusicPresetTrack[] = [
  // ديناميكي
  {
    id: 'dyn-1',
    category: 'dynamic',
    titleKey: 'vrTrackDyn1Title',
    subtitleKey: 'vrTrackDyn1Sub',
    title: 'نبض السهرة الإيقاعي',
    subtitle: 'موسيقى إلكترونية حماسية للجلسات الجماعية',
    durationLabel: '06:12',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  },
  {
    id: 'dyn-2',
    category: 'dynamic',
    titleKey: 'vrTrackDyn2Title',
    subtitleKey: 'vrTrackDyn2Sub',
    title: 'إضاءة نيون ليلية',
    subtitle: 'إيقاع متجدد وأجواء سهرة حيوية',
    durationLabel: '05:02',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  },
  {
    id: 'dyn-3',
    category: 'dynamic',
    titleKey: 'vrTrackDyn3Title',
    subtitleKey: 'vrTrackDyn3Sub',
    title: 'طاقة الأصدقاء',
    subtitle: 'إيقاعات حديثة ونبض متواصل',
    durationLabel: '07:00',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
  },
  // سعيد
  {
    id: 'hap-1',
    category: 'happy',
    titleKey: 'vrTrackHap1Title',
    subtitleKey: 'vrTrackHap1Sub',
    title: 'صباح مشرق ومبهج',
    subtitle: 'ألحان مشرقة ومليئة بالحيوية',
    durationLabel: '07:05',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  },
  {
    id: 'hap-2',
    category: 'happy',
    titleKey: 'vrTrackHap2Title',
    subtitleKey: 'vrTrackHap2Sub',
    title: 'ضحكة القهوة',
    subtitle: 'نغمات خفيفة ترفع المزاج العام',
    durationLabel: '05:54',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
  },
  {
    id: 'hap-3',
    category: 'happy',
    titleKey: 'vrTrackHap3Title',
    subtitleKey: 'vrTrackHap3Sub',
    title: 'أجواء احتفالية',
    subtitle: 'مقطوعة مرحة للترحيب والهدايا',
    durationLabel: '05:25',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
  },
  // مريح
  {
    id: 'rel-1',
    category: 'relaxing',
    titleKey: 'vrTrackRel1Title',
    subtitleKey: 'vrTrackRel1Sub',
    title: 'هدوء المساء',
    subtitle: 'مقطوعة هادئة ومريحة للأذن أثناء الحديث',
    durationLabel: '05:44',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  },
  {
    id: 'rel-2',
    category: 'relaxing',
    titleKey: 'vrTrackRel2Title',
    subtitleKey: 'vrTrackRel2Sub',
    title: 'نسيم البحر الدافئ',
    subtitle: 'ألحان ناعمة للنقاشات الهادئة والسمر',
    durationLabel: '04:39',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
  },
  {
    id: 'rel-3',
    category: 'relaxing',
    titleKey: 'vrTrackRel3Title',
    subtitleKey: 'vrTrackRel3Sub',
    title: 'جلسة استرخاء صافية',
    subtitle: 'موسيقى لطيفة للاستماع المتواصل',
    durationLabel: '06:29',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3',
  },
];

export function validateDirectAudioUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractAudioTitleFromUrl(url: string, fallbackTitle = 'Link Track'): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const decoded = decodeURIComponent(segment).replace(/\.[^/.]+$/, '').trim();
    if (decoded.length >= 2) {
      return decoded.slice(0, 60);
    }
    return parsed.hostname || fallbackTitle;
  } catch {
    return fallbackTitle;
  }
}

export interface MusicPlayResult {
  ok: boolean;
  broadcastStream: MediaStream | null;
  broadcastSupported: boolean;
}

const CATEGORY_CHORDS: Record<MusicCategoryId, number[][]> = {
  dynamic: [
    [220, 261.63, 329.63, 392],
    [196, 246.94, 293.66, 392],
    [174.61, 220, 261.63, 349.23],
    [164.81, 246.94, 293.66, 329.63],
  ],
  happy: [
    [261.63, 329.63, 392, 493.88],
    [293.66, 349.23, 440, 523.25],
    [196, 246.94, 293.66, 392],
    [261.63, 329.63, 392, 523.25],
  ],
  relaxing: [
    [174.61, 220, 261.63, 329.63],
    [164.81, 196, 246.94, 329.63],
    [146.83, 174.61, 220, 293.66],
    [130.81, 196, 246.94, 329.63],
  ],
};

export class VoiceRoomMusicEngine {
  private htmlAudio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private broadcastDest: MediaStreamAudioDestinationNode | null = null;
  private mediaElementSource: MediaElementAudioSourceNode | null = null;
  private synthTimer: number | null = null;
  private synthNodes: AudioNode[] = [];
  private volumeRatio = 0.7;
  private playGeneration = 0;

  setVolume(percent: number): void {
    const safePct = Math.min(100, Math.max(0, Math.round(percent)));
    const ratio = safePct / 100;
    this.volumeRatio = ratio;
    if (this.masterGain && this.audioCtx) {
      try {
        this.masterGain.gain.setTargetAtTime(ratio, this.audioCtx.currentTime, 0.03);
      } catch {
        this.masterGain.gain.value = ratio;
      }
    }
    if (this.htmlAudio && !this.mediaElementSource) {
      this.htmlAudio.volume = ratio;
    }
  }

  getBroadcastStream(): MediaStream | null {
    return this.broadcastDest?.stream ?? null;
  }

  private clearSynthLoop(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.synthNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    });
    this.synthNodes = [];
  }

  stop(): void {
    this.playGeneration += 1;
    this.clearSynthLoop();

    if (this.mediaElementSource) {
      try {
        this.mediaElementSource.disconnect();
      } catch {
        // ignore
      }
      this.mediaElementSource = null;
    }

    if (this.htmlAudio) {
      this.htmlAudio.onended = null;
      this.htmlAudio.onerror = null;
      try {
        this.htmlAudio.pause();
        this.htmlAudio.currentTime = 0;
        this.htmlAudio.removeAttribute('src');
        this.htmlAudio.load();
      } catch {
        // ignore audio teardown errors
      }
      this.htmlAudio = null;
    }

    if (this.broadcastDest) {
      try {
        this.broadcastDest.stream.getTracks().forEach((tr) => {
          try {
            tr.stop();
          } catch {
            // ignore
          }
        });
        this.broadcastDest.disconnect();
      } catch {
        // ignore
      }
      this.broadcastDest = null;
    }

    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }

    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  pause(): boolean {
    if (this.audioCtx && this.audioCtx.state === 'running') {
      void this.audioCtx.suspend().catch(() => {});
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        return true;
      } catch {
        return false;
      }
    }
    return Boolean(this.audioCtx);
  }

  async resume(): Promise<boolean> {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      try {
        await this.audioCtx.resume();
      } catch {
        // ignore
      }
    }
    if (this.htmlAudio) {
      try {
        await this.htmlAudio.play();
        return true;
      } catch {
        return false;
      }
    }
    return Boolean(this.audioCtx && this.synthTimer !== null);
  }

  private ensureAudioGraph(): {
    ctx: AudioContext;
    gain: GainNode;
    dest: MediaStreamAudioDestinationNode;
  } | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.gain.value = this.volumeRatio;
    const dest = ctx.createMediaStreamDestination();
    gain.connect(ctx.destination);
    gain.connect(dest);

    this.audioCtx = ctx;
    this.masterGain = gain;
    this.broadcastDest = dest;
    return { ctx, gain, dest };
  }

  private startMelodicPresetLoop(
    category: MusicCategoryId,
    trackId: string | undefined,
    ctx: AudioContext,
    masterGain: GainNode
  ): void {
    this.clearSynthLoop();
    const chords = CATEGORY_CHORDS[category] || CATEGORY_CHORDS.dynamic;
    const tempoMs = category === 'dynamic' ? 520 : category === 'happy' ? 620 : 900;
    const seedOffset = trackId
      ? trackId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 4
      : 0;
    let step = 0;

    const triggerStep = () => {
      if (!this.audioCtx || !this.masterGain || this.audioCtx.state === 'closed') return;
      const now = ctx.currentTime;
      const chordIdx = (Math.floor(step / 4) + seedOffset) % chords.length;
      const chord = chords[chordIdx];

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(category === 'relaxing' ? 780 : 1200, now);
      filter.connect(masterGain);

      if (step % 4 === 0) {
        chord.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const noteGain = ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);
          const dur = (tempoMs * 3.8) / 1000;
          noteGain.gain.setValueAtTime(0.0001, now);
          noteGain.gain.exponentialRampToValueAtTime(i === 0 ? 0.14 : 0.08, now + 0.08);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          osc.connect(noteGain);
          noteGain.connect(filter);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        });
      }

      const arpNote = chord[step % chord.length] * (category === 'happy' ? 2 : 1);
      const pluckOsc = ctx.createOscillator();
      const pluckGain = ctx.createGain();
      pluckOsc.type = 'sine';
      pluckOsc.frequency.setValueAtTime(arpNote, now);
      const pluckDur = (tempoMs * 0.9) / 1000;
      pluckGain.gain.setValueAtTime(0.0001, now);
      pluckGain.gain.exponentialRampToValueAtTime(0.09, now + 0.025);
      pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + pluckDur);
      pluckOsc.connect(pluckGain);
      pluckGain.connect(filter);
      pluckOsc.start(now);
      pluckOsc.stop(now + pluckDur + 0.04);

      step += 1;
    };

    triggerStep();
    this.synthTimer = window.setInterval(triggerStep, tempoMs);
  }

  async playUrl(
    url: string,
    options?: {
      volume?: number;
      loop?: boolean;
      sourceType?: 'preset' | 'local' | 'url';
      presetCategory?: MusicCategoryId;
      presetTrackId?: string;
      onError?: () => void;
    }
  ): Promise<MusicPlayResult> {
    this.stop();
    const currentGen = this.playGeneration;

    if (typeof options?.volume === 'number' && Number.isFinite(options.volume)) {
      this.volumeRatio = Math.min(1, Math.max(0, options.volume));
    }

    const graph = this.ensureAudioGraph();
    if (graph && graph.ctx.state === 'suspended') {
      await graph.ctx.resume().catch(() => {});
    }

    const isSameOriginBlob = url.startsWith('blob:') || url.startsWith('data:');

    if (graph && (isSameOriginBlob || options?.sourceType === 'local' || options?.sourceType === 'url')) {
      try {
        const audio = new Audio();
        audio.preload = 'auto';
        audio.loop = options?.loop ?? true;
        audio.volume = 1;
        if (!isSameOriginBlob) {
          audio.crossOrigin = 'anonymous';
        }
        audio.src = url;
        audio.onerror = () => {
          if (this.playGeneration === currentGen && isSameOriginBlob) {
            options?.onError?.();
          }
        };

        const elementSource = graph.ctx.createMediaElementSource(audio);
        elementSource.connect(graph.gain);
        this.mediaElementSource = elementSource;
        this.htmlAudio = audio;

        await audio.play();
        if (this.playGeneration !== currentGen) {
          this.stop();
          return { ok: false, broadcastStream: null, broadcastSupported: false };
        }

        return {
          ok: true,
          broadcastStream: graph.dest.stream,
          broadcastSupported: true,
        };
      } catch {
        if (this.playGeneration !== currentGen) {
          return { ok: false, broadcastStream: null, broadcastSupported: false };
        }
        if (this.mediaElementSource) {
          try {
            this.mediaElementSource.disconnect();
          } catch {
            // ignore
          }
          this.mediaElementSource = null;
        }
        if (this.htmlAudio) {
          try {
            this.htmlAudio.pause();
            this.htmlAudio.removeAttribute('src');
            this.htmlAudio.load();
          } catch {
            // ignore
          }
          this.htmlAudio = null;
        }
        if (isSameOriginBlob) {
          this.stop();
          return { ok: false, broadcastStream: null, broadcastSupported: false };
        }
      }
    }

    // For built-in preset tracks: try CORS if enabled, otherwise start guaranteed broadcast-ready preset synth
    if (options?.sourceType === 'preset' && graph) {
      this.startMelodicPresetLoop(
        options.presetCategory || 'dynamic',
        options.presetTrackId,
        graph.ctx,
        graph.gain
      );
      return {
        ok: true,
        broadcastStream: graph.dest.stream,
        broadcastSupported: true,
      };
    }

    // Fallback for external custom URLs without CORS headers (local playback only)
    try {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.loop = options?.loop ?? true;
      audio.volume = this.volumeRatio;
      audio.src = url;
      audio.onerror = () => {
        if (this.playGeneration === currentGen) {
          options?.onError?.();
        }
      };

      this.htmlAudio = audio;
      await audio.play();

      if (this.playGeneration !== currentGen) {
        this.stop();
        return { ok: false, broadcastStream: null, broadcastSupported: false };
      }

      return {
        ok: true,
        broadcastStream: null,
        broadcastSupported: false,
      };
    } catch {
      if (this.playGeneration === currentGen) {
        this.stop();
      }
      return {
        ok: false,
        broadcastStream: null,
        broadcastSupported: false,
      };
    }
  }
}
