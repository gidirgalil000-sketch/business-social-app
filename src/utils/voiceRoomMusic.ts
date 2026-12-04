export type MusicCategoryId = 'dynamic' | 'happy' | 'relaxing';

export interface MusicPresetTrack {
  id: string;
  category: MusicCategoryId;
  title: string;
  subtitle: string;
  durationLabel: string;
  bpm: number;
  notesHz: number[];
  waveform: OscillatorType;
}

export interface MusicPlayerState {
  isPlaying: boolean;
  sourceType: 'preset' | 'local' | null;
  category: MusicCategoryId;
  trackId: string | null;
  trackTitle: string;
  localUrl: string | null;
}

export const INITIAL_MUSIC_PLAYER_STATE: MusicPlayerState = {
  isPlaying: false,
  sourceType: null,
  category: 'dynamic',
  trackId: null,
  trackTitle: '',
  localUrl: null,
};

export const MUSIC_CATEGORIES: { id: MusicCategoryId; label: string }[] = [
  { id: 'dynamic', label: 'ديناميكي' },
  { id: 'happy', label: 'سعيد' },
  { id: 'relaxing', label: 'مريح' },
];

export const PRESET_MUSIC_TRACKS: MusicPresetTrack[] = [
  // ديناميكي
  {
    id: 'dyn-pulse',
    category: 'dynamic',
    title: 'نبض السهرة الإيقاعي',
    subtitle: 'إيقاع حماس خفيف مناسب للجلسات الجماعية',
    durationLabel: 'مستمر',
    bpm: 118,
    notesHz: [220, 261.63, 329.63, 392, 329.63, 293.66],
    waveform: 'triangle',
  },
  {
    id: 'dyn-night',
    category: 'dynamic',
    title: 'إضاءة نيون',
    subtitle: 'نغمة إلكترونية ناعمة متجددة',
    durationLabel: 'مستمر',
    bpm: 124,
    notesHz: [246.94, 293.66, 369.99, 440, 369.99, 329.63],
    waveform: 'sawtooth',
  },
  {
    id: 'dyn-groove',
    category: 'dynamic',
    title: 'طاقة الأصدقاء',
    subtitle: 'بيس خفيف ونغمات متصاعدة',
    durationLabel: 'مستمر',
    bpm: 110,
    notesHz: [196, 246.94, 293.66, 392, 329.63, 246.94],
    waveform: 'triangle',
  },
  // سعيد
  {
    id: 'hap-sun',
    category: 'happy',
    title: 'صباح مشرق',
    subtitle: 'أوتار مبهجة ولحن دافئ',
    durationLabel: 'مستمر',
    bpm: 104,
    notesHz: [261.63, 329.63, 392, 523.25, 392, 329.63],
    waveform: 'sine',
  },
  {
    id: 'hap-smile',
    category: 'happy',
    title: 'ضحكة القهوة',
    subtitle: 'نغمة خفيفة ترفع المزاج العام',
    durationLabel: 'مستمر',
    bpm: 108,
    notesHz: [293.66, 369.99, 440, 587.33, 440, 369.99],
    waveform: 'triangle',
  },
  {
    id: 'hap-party',
    category: 'happy',
    title: 'أجواء احتفالية',
    subtitle: 'إيقاع لطيف للترحيب والهدايا',
    durationLabel: 'مستمر',
    bpm: 114,
    notesHz: [329.63, 392, 493.88, 659.25, 493.88, 392],
    waveform: 'sine',
  },
  // مريح
  {
    id: 'rel-rain',
    category: 'relaxing',
    title: 'هدوء المساء',
    subtitle: 'ترددات دافئة وهادئة للدردشة',
    durationLabel: 'مستمر',
    bpm: 64,
    notesHz: [196, 246.94, 293.66, 349.23, 293.66, 246.94],
    waveform: 'sine',
  },
  {
    id: 'rel-waves',
    category: 'relaxing',
    title: 'نسيم البحر',
    subtitle: 'خلفية صوتية هادئة ومريحة للأذن',
    durationLabel: 'مستمر',
    bpm: 58,
    notesHz: [174.61, 220, 261.63, 329.63, 261.63, 220],
    waveform: 'sine',
  },
  {
    id: 'rel-lofi',
    category: 'relaxing',
    title: 'جلسة لو فاي هادئة',
    subtitle: 'نغمات ناعمة للنقاشات الهادئة',
    durationLabel: 'مستمر',
    bpm: 70,
    notesHz: [220, 261.63, 329.63, 440, 329.63, 261.63],
    waveform: 'sine',
  },
];

export class VoiceRoomMusicEngine {
  private audioCtx: AudioContext | null = null;
  private loopTimerId: number | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private stepIdx = 0;

  stop(): void {
    if (this.loopTimerId !== null) {
      window.clearInterval(this.loopTimerId);
      this.loopTimerId = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.src = '';
      this.htmlAudio = null;
    }
    this.stepIdx = 0;
  }

  playPreset(track: MusicPresetTrack): void {
    this.stop();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.audioCtx = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const master = ctx.createGain();
    master.gain.value = track.category === 'relaxing' ? 0.08 : 0.095;
    master.connect(ctx.destination);

    const stepMs = Math.max(220, Math.round((60 / track.bpm) * 1000));

    const playStep = () => {
      if (!this.audioCtx || this.audioCtx !== ctx) return;
      const now = ctx.currentTime;
      const freq = track.notesHz[this.stepIdx % track.notesHz.length];
      this.stepIdx += 1;

      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = track.waveform;
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(track.category === 'relaxing' ? 900 : 1800, now);

      const durSec = Math.max(0.28, (stepMs / 1000) * (track.category === 'relaxing' ? 1.45 : 0.9));
      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.exponentialRampToValueAtTime(0.85, now + 0.04);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + durSec);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(master);

      osc.start(now);
      osc.stop(now + durSec + 0.02);

      // Add soft harmonic bass pad every 2 steps for dynamic/happy depth
      if (this.stepIdx % 2 === 1) {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(freq / 2, now);
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.exponentialRampToValueAtTime(0.45, now + 0.06);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + durSec * 1.3);
        sub.connect(subGain);
        subGain.connect(master);
        sub.start(now);
        sub.stop(now + durSec * 1.3 + 0.02);
      }
    };

    playStep();
    this.loopTimerId = window.setInterval(playStep, stepMs);
  }

  async playLocalUrl(url: string): Promise<boolean> {
    this.stop();
    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = 0.65;
      this.htmlAudio = audio;
      await audio.play();
      return true;
    } catch {
      this.stop();
      return false;
    }
  }
}
