export type MusicCategoryId = 'dynamic' | 'happy' | 'relaxing';

export interface MusicPresetTrack {
  id: string;
  category: MusicCategoryId;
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

export const MUSIC_CATEGORIES: { id: MusicCategoryId; label: string }[] = [
  { id: 'dynamic', label: 'ديناميكي' },
  { id: 'happy', label: 'سعيد' },
  { id: 'relaxing', label: 'مريح' },
];

export const PRESET_MUSIC_TRACKS: MusicPresetTrack[] = [
  // ديناميكي
  {
    id: 'dyn-1',
    category: 'dynamic',
    title: 'نبض السهرة الإيقاعي',
    subtitle: 'موسيقى إلكترونية حماسية للجلسات الجماعية',
    durationLabel: '06:12',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  },
  {
    id: 'dyn-2',
    category: 'dynamic',
    title: 'إضاءة نيون ليلية',
    subtitle: 'إيقاع متجدد وأجواء سهرة حيوية',
    durationLabel: '05:02',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  },
  {
    id: 'dyn-3',
    category: 'dynamic',
    title: 'طاقة الأصدقاء',
    subtitle: 'إيقاعات حديثة ونبض متواصل',
    durationLabel: '07:00',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
  },
  // سعيد
  {
    id: 'hap-1',
    category: 'happy',
    title: 'صباح مشرق ومبهج',
    subtitle: 'ألحان مشرقة ومليئة بالحيوية',
    durationLabel: '07:05',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  },
  {
    id: 'hap-2',
    category: 'happy',
    title: 'ضحكة القهوة',
    subtitle: 'نغمات خفيفة ترفع المزاج العام',
    durationLabel: '05:54',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
  },
  {
    id: 'hap-3',
    category: 'happy',
    title: 'أجواء احتفالية',
    subtitle: 'مقطوعة مرحة للترحيب والهدايا',
    durationLabel: '05:25',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
  },
  // مريح
  {
    id: 'rel-1',
    category: 'relaxing',
    title: 'هدوء المساء',
    subtitle: 'مقطوعة هادئة ومريحة للأذن أثناء الحديث',
    durationLabel: '05:44',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  },
  {
    id: 'rel-2',
    category: 'relaxing',
    title: 'نسيم البحر الدافئ',
    subtitle: 'ألحان ناعمة للنقاشات الهادئة والسمر',
    durationLabel: '04:39',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
  },
  {
    id: 'rel-3',
    category: 'relaxing',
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

export function extractAudioTitleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const decoded = decodeURIComponent(segment).replace(/\.[^/.]+$/, '').trim();
    if (decoded.length >= 2) {
      return decoded.slice(0, 60);
    }
    return parsed.hostname || 'أغنية عبر الرابط';
  } catch {
    return 'أغنية عبر الرابط';
  }
}

export class VoiceRoomMusicEngine {
  private htmlAudio: HTMLAudioElement | null = null;
  private playGeneration = 0;

  stop(): void {
    this.playGeneration += 1;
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
  }

  pause(): boolean {
    if (!this.htmlAudio) return false;
    try {
      this.htmlAudio.pause();
      return true;
    } catch {
      return false;
    }
  }

  async resume(): Promise<boolean> {
    if (!this.htmlAudio) return false;
    try {
      await this.htmlAudio.play();
      return true;
    } catch {
      return false;
    }
  }

  async playUrl(
    url: string,
    options?: { volume?: number; loop?: boolean; onError?: () => void }
  ): Promise<boolean> {
    this.stop();
    const currentGen = this.playGeneration;

    try {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.loop = options?.loop ?? true;
      audio.volume = options?.volume ?? 0.72;
      audio.src = url;
      audio.onerror = () => {
        if (this.playGeneration === currentGen) {
          options?.onError?.();
        }
      };

      this.htmlAudio = audio;
      await audio.play();

      if (this.playGeneration !== currentGen) {
        try {
          audio.pause();
        } catch {
          // ignore
        }
        return false;
      }

      return true;
    } catch {
      if (this.playGeneration === currentGen) {
        this.stop();
      }
      return false;
    }
  }
}
