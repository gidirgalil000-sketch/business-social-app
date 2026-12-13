import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Coins,
  Cpu,
  Dices,
  Flame,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { UserProfile } from '../types/app';
import { AvatarWithFrame } from './AvatarWithFrame';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';

export type DiscoverMiniGameMode = null | 'dice' | 'quiz';

interface DiscoverMiniGamesModalProps {
  mode: DiscoverMiniGameMode;
  currentUser: UserProfile;
  pointsBalance: number;
  users: UserProfile[];
  onApplyPointsDelta: (delta: number) => Promise<number>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  fact: string;
}

interface DailyQuizStorageState {
  dayKey: string;
  answeredCount: number;
  correctCount: number;
  pointsEarned: number;
  bonusClaimed: boolean;
  askedIds: string[];
}

const DAILY_QUIZ_LIMIT = 5;
const QUIZ_POINTS_PER_CORRECT = 15;
const QUIZ_PERFECT_BONUS_THRESHOLD = 4;
const QUIZ_PERFECT_BONUS_POINTS = 25;
const DICE_STAKES = [0, 10, 25, 50] as const;

const QUIZ_BANK: QuizQuestion[] = [
  {
    id: 'q1',
    category: 'علوم وفضاء',
    question: 'ما هو الكوكب الأقرب إلى الشمس في مجموعتنا الشمسية؟',
    options: ['الزهرة', 'عطارد', 'المريخ', 'الأرض'],
    correctIndex: 1,
    fact: 'عطارد هو أصغر كواكب المجموعة الشمسية وأقربها للشمس، ويكمل دورته حولها خلال 88 يوماً فقط.',
  },
  {
    id: 'q2',
    category: 'جغرافيا',
    question: 'ما هي أكبر قارة في العالم من حيث المساحة وعدد السكان؟',
    options: ['أفريقيا', 'أوروبا', 'آسيا', 'أمريكا الشمالية'],
    correctIndex: 2,
    fact: 'تغطي قارة آسيا نحو 30% من مساحة اليابسة على كوكب الأرض وتضم أكثر من نصف سكان العالم.',
  },
  {
    id: 'q3',
    category: 'ألغاز وذكاء',
    question: 'ما الشيء الذي تملكه أنت، لكن يستخدمه الآخرون أكثر منك؟',
    options: ['ساعتك', 'اسمك', 'هاتفك', 'قلمك'],
    correctIndex: 1,
    fact: 'اسمك يخصك وحدك، لكن من حولك ينادونك به طوال اليوم أكثر مما تنطق به بنفسك.',
  },
  {
    id: 'q4',
    category: 'ثقافة عامة',
    question: 'كم عدد قلوب الأخطبوط؟',
    options: ['قلب واحد', 'قلبان', 'ثلاثة قلوب', 'أربعة قلوب'],
    correctIndex: 2,
    fact: 'يمتلك الأخطبوط ثلاثة قلوب: قلبان يضخان الدم إلى الخياشيم وقلب ثالث يضخه لبقية الجسم.',
  },
  {
    id: 'q5',
    category: 'تاريخ وحضارة',
    question: 'في أي دولة عربية تقع مدينة البتراء الأثرية الوردية؟',
    options: ['الأردن', 'لبنان', 'تونس', 'عُمان'],
    correctIndex: 0,
    fact: 'تقع مدينة البتراء جنوب الأردن وهي منحوتة في الصخر الوردي وتُعد من عجائب الدنيا السبع الجديدة.',
  },
  {
    id: 'q6',
    category: 'علوم وفضاء',
    question: 'ما هو العنصر الكيميائي الأكثر وفرة في الغلاف الجوي للأرض؟',
    options: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الهيدروجين'],
    correctIndex: 2,
    fact: 'يشكل غاز النيتروجين نحو 78% من هواء الغلاف الجوي مقابل 21% للأكسجين.',
  },
  {
    id: 'q7',
    category: 'ألغاز وذكاء',
    question: 'كلما أخذت منه كَبُر واتسع، فما هو؟',
    options: ['البحر', 'الحفرة', 'الجبل', 'النهر'],
    correctIndex: 1,
    fact: 'الحفرة يزداد حجمها واتساعها كلما أزلت منها التراب.',
  },
  {
    id: 'q8',
    category: 'جغرافيا',
    question: 'ما هي أطول سلسلة جبال على سطح اليابسة في العالم؟',
    options: ['جبال الألب', 'جبال الهيمالايا', 'جبال الأنديز', 'جبال أطلس'],
    correctIndex: 2,
    fact: 'تمتد جبال الأنديز في أمريكا الجنوبية لمسافة تتجاوز 7,000 كيلومتر عبر سبع دول.',
  },
  {
    id: 'q9',
    category: 'ثقافة عامة',
    question: 'ما الفيتامين الذي يُنتجه جسم الإنسان طبيعياً عند التعرّض لأشعة الشمس؟',
    options: ['فيتامين A', 'فيتامين C', 'فيتامين D', 'فيتامين K'],
    correctIndex: 2,
    fact: 'يُنتج جسم الإنسان فيتامين D طبيعياً عند تعرض الجلد لأشعة الشمس المعتدلة.',
  },
  {
    id: 'q10',
    category: 'رياضة وتسلية',
    question: 'كم عدد المربعات في رقعة الشطرنج القياسية؟',
    options: ['48 مربعاً', '56 مربعاً', '64 مربعاً', '72 مربعاً'],
    correctIndex: 2,
    fact: 'تتكون رقعة الشطرنج من شبكة 8 × 8 أي 64 مربعاً متناوبة بين الفاتح والداكن.',
  },
  {
    id: 'q11',
    category: 'ألغاز وذكاء',
    question: 'له أسنان كثيرة ولكنه لا يعض أبداً، فما هو؟',
    options: ['المنشار', 'المشط', 'المفتاح', 'العجلة'],
    correctIndex: 1,
    fact: 'المشط يملك أسناناً مرتبة لتمشيط الشعر دون أن يعض!',
  },
  {
    id: 'q12',
    category: 'علوم وفضاء',
    question: 'كم دقيقة تقريباً يستغرق ضوء الشمس للوصول إلى الأرض؟',
    options: ['دقيقتان', '8 دقائق', '25 دقيقة', '60 دقيقة'],
    correctIndex: 1,
    fact: 'يقطع ضوء الشمس المسافة إلى الأرض (نحو 150 مليون كم) في حوالي 8 دقائق و20 ثانية.',
  },
  {
    id: 'q13',
    category: 'جغرافيا',
    question: 'أي مدينة تُلقب بـ «مدينة الضباب»؟',
    options: ['باريس', 'لندن', 'فيينا', 'روما'],
    correctIndex: 1,
    fact: 'اشتهرت العاصمة البريطانية لندن تاريخياً بلقب مدينة الضباب لكثرة ضبابها الموسمي.',
  },
  {
    id: 'q14',
    category: 'ثقافة عامة',
    question: 'ما هو أسرع حيوان بري في العالم؟',
    options: ['الفهد (الشيتا)', 'الأسد', 'الغزال', 'النمر السيبيري'],
    correctIndex: 0,
    fact: 'يمكن للفهد الصياد الوصول إلى سرعة تفوق 110 كم/ساعة في انطلاقات قصيرة.',
  },
  {
    id: 'q15',
    category: 'تاريخ وحضارة',
    question: 'من هو العالم العربي المسلم الملقب بـ «أبي البصريات» ومؤلف كتاب المناظر؟',
    options: ['ابن سينا', 'الحسن بن الهيثم', 'الخوارزمي', 'الفارابي'],
    correctIndex: 1,
    fact: 'أسّس الحسن بن الهيثم علم البصريات الحديث وأوضح كيفية رؤية العين عبر انعكاس الضوء.',
  },
  {
    id: 'q16',
    category: 'ألغاز وذكاء',
    question: 'إذا كان لديك 3 تفاحات وأخذت منها تفاحتين، فكم تفاحة معك الآن؟',
    options: ['تفاحة واحدة', 'تفاحتان', '3 تفاحات', 'صفر'],
    correctIndex: 1,
    fact: 'أنت أخذت تفاحتين، لذا أصبحت تملك هاتين التفاحتين تحديداً!',
  },
  {
    id: 'q17',
    category: 'علوم وفضاء',
    question: 'ما هو المعدن الوحيد الذي يكون سائلاً في درجة حرارة الغرفة القياسية؟',
    options: ['الرصاص', 'الألمنيوم', 'الزئبق', 'الفضة'],
    correctIndex: 2,
    fact: 'الزئبق عنصر فلزي ينصهر عند درجة حرارة -38.8 مئوية، لذا يبقى سائلاً في الحرارة العادية.',
  },
  {
    id: 'q18',
    category: 'جغرافيا',
    question: 'ما هو أكبر محيط على كوكب الأرض؟',
    options: ['المحيط الأطلسي', 'المحيط الهندي', 'المحيط الهادئ', 'المحيط المتجمد الشمالي'],
    correctIndex: 2,
    fact: 'المحيط الهادئ أوسع من جميع مساحات اليابسة على الأرض مجتمعة.',
  },
  {
    id: 'q19',
    category: 'تكنولوجيا وذكاء',
    question: 'ماذا يعني الحرف «G» في تقنية شبكات الاتصالات 5G؟',
    options: ['Global (عالمي)', 'Generation (جيل)', 'Gigabyte (جيجابايت)', 'Gateway (بوابة)'],
    correctIndex: 1,
    fact: 'تشير 5G إلى الجيل الخامس (Fifth Generation) من شبكات الاتصال اللاسلكية.',
  },
  {
    id: 'q20',
    category: 'ألغاز وذكاء',
    question: 'يسير بلا أرجل، ويبكي بلا عيون، فما هو؟',
    options: ['الريح', 'السحاب', 'الوقت', 'الصدى'],
    correctIndex: 1,
    fact: 'السحاب يتحرك في السماء بلا أرجل، ويمطر ماءً كأنه يبكي بلا عيون.',
  },
  {
    id: 'q21',
    category: 'ثقافة عامة',
    question: 'أي عضو في جسم الإنسان يستهلك النسبة الأكبر من طاقة الأكسجين نسبةً لوزنه؟',
    options: ['القلب', 'الدماغ', 'الكبد', 'الرئتان'],
    correctIndex: 1,
    fact: 'رغم أن وزن الدماغ نحو 2% من وزن الجسم، فإنه يستهلك قرابة 20% من طاقة الجسم وأكسجينه.',
  },
  {
    id: 'q22',
    category: 'جغرافيا',
    question: 'أي دولة تمتلك أكبر عدد من الجزر في العالم؟',
    options: ['إندونيسيا', 'اليابان', 'السويد', 'الفلبين'],
    correctIndex: 2,
    fact: 'تضم السويد أكثر من 267 ألف جزيرة، مما يجعلها الأولى عالمياً في عدد الجزر.',
  },
  {
    id: 'q23',
    category: 'ألغاز وذكاء',
    question: 'رقم إذا ضربته في نفسه ثم أضفت إليه نفس الرقم يصبح الناتج 30، فما هو؟',
    options: ['4', '5', '6', '7'],
    correctIndex: 1,
    fact: '5 × 5 = 25، وعند إضافة 5 يصبح الناتج 30.',
  },
  {
    id: 'q24',
    category: 'ثقافة عامة',
    question: 'ما هو الطائر الوحيد القادر على الطيران إلى الخلف بمرونة؟',
    options: ['السنونو', 'الطنان', 'النسر', 'الببغاء'],
    correctIndex: 1,
    fact: 'طائر الطنان يرفرف بجناحيه عشرات المرات في الثانية مما يتيح له التوقف في الهواء والطيران للخلف.',
  },
  {
    id: 'q25',
    category: 'تاريخ وحضارة',
    question: 'ما هي أقدم جامعة ما تزال تمنح درجات علمية وتعمل حتى اليوم وفق اليونسكو؟',
    options: ['جامعة القرويين', 'جامعة أكسفورد', 'جامعة بولونيا', 'جامعة الأزهر'],
    correctIndex: 0,
    fact: 'تأسست جامعة القرويين في مدينة فاس بالمغرب عام 859م على يد فاطمة الفهرية.',
  },
];

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getQuizStorageKey(uid: string): string {
  return `linda_discover_quiz_daily_v1_${uid || 'guest'}`;
}

function loadDailyQuizState(uid: string): DailyQuizStorageState {
  const today = getTodayKey();
  try {
    const raw = window.localStorage.getItem(getQuizStorageKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyQuizStorageState>;
      if (parsed.dayKey === today) {
        return {
          dayKey: today,
          answeredCount: Math.max(0, Math.min(DAILY_QUIZ_LIMIT, Number(parsed.answeredCount) || 0)),
          correctCount: Math.max(0, Math.min(DAILY_QUIZ_LIMIT, Number(parsed.correctCount) || 0)),
          pointsEarned: Math.max(0, Number(parsed.pointsEarned) || 0),
          bonusClaimed: Boolean(parsed.bonusClaimed),
          askedIds: Array.isArray(parsed.askedIds)
            ? parsed.askedIds.filter((id): id is string => typeof id === 'string')
            : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    dayKey: today,
    answeredCount: 0,
    correctCount: 0,
    pointsEarned: 0,
    bonusClaimed: false,
    askedIds: [],
  };
}

function saveDailyQuizState(uid: string, state: DailyQuizStorageState): void {
  try {
    window.localStorage.setItem(getQuizStorageKey(uid), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function shuffleQuestions(excludeIds: string[], count: number): QuizQuestion[] {
  const preferred = QUIZ_BANK.filter((q) => !excludeIds.includes(q.id));
  const fallback = QUIZ_BANK.filter((q) => excludeIds.includes(q.id));
  const shuffle = (arr: QuizQuestion[]) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const pool = [...shuffle(preferred), ...shuffle(fallback)];
  return pool.slice(0, count);
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75],
  ],
};

const DiceFaceSvg: React.FC<{
  value: number;
  rolling?: boolean;
  accent?: 'blue' | 'amber' | 'emerald';
}> = ({ value, rolling = false, accent = 'blue' }) => {
  const safeValue = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_POSITIONS[safeValue] || PIP_POSITIONS[1];
  const pipColor =
    safeValue === 1
      ? '#EF4444'
      : accent === 'amber'
        ? '#B45309'
        : accent === 'emerald'
          ? '#047857'
          : '#1E3A8A';

  return (
    <div
      className={`w-14 h-14 rounded-2xl bg-white shadow-[0_6px_18px_rgba(15,23,42,0.22)] border border-white/80 flex items-center justify-center transition-transform duration-150 ${
        rolling ? 'animate-bounce scale-105' : 'scale-100'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-12 h-12" aria-hidden="true">
        <rect x="6" y="6" width="88" height="88" rx="18" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="3" />
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={safeValue === 1 ? 12 : 9.5} fill={pipColor} />
        ))}
      </svg>
    </div>
  );
};

export const DiscoverMiniGamesModal: React.FC<DiscoverMiniGamesModalProps> = ({
  mode,
  currentUser,
  pointsBalance,
  users,
  onApplyPointsDelta,
  onToast,
  onClose,
}) => {
  const { dir } = useI18n();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useRegisterBackHandler(Boolean(mode), onClose, 52);

  const playTone = useCallback(
    (type: 'roll' | 'win' | 'lose' | 'tap') => {
      if (!soundEnabled) return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const now = ctx.currentTime;

        if (type === 'tap') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(540, now);
          osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
          return;
        }

        if (type === 'roll') {
          [0, 0.08, 0.16, 0.25].forEach((offset, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220 + i * 45, now + offset);
            gain.gain.setValueAtTime(0.07, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.065);
          });
          return;
        }

        if (type === 'win') {
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.08);
            gain.gain.setValueAtTime(0.1, now + i * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.18);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 0.2);
          });
          return;
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.22);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } catch {
        // Ignore audio errors on restricted devices
      }
    },
    [soundEnabled]
  );

  // ---------------- DICE GAME STATE ----------------
  const [diceOpponentMode, setDiceOpponentMode] = useState<'ai' | 'friend'>('ai');
  const [selectedFriendId, setSelectedFriendId] = useState<string>('');
  const [customFriendName, setCustomFriendName] = useState<string>('صديقي المنافس');
  const [diceStake, setDiceStake] = useState<number>(10);
  const [playerDice, setPlayerDice] = useState<[number, number]>([6, 4]);
  const [opponentDice, setOpponentDice] = useState<[number, number]>([3, 5]);
  const [dicePhase, setDicePhase] = useState<
    'idle' | 'rolling-player' | 'awaiting-friend' | 'rolling-opponent' | 'result'
  >('idle');
  const [diceOutcome, setDiceOutcome] = useState<'win' | 'lose' | 'draw' | null>(null);
  const [diceLastDelta, setDiceLastDelta] = useState<number>(0);
  const [diceStats, setDiceStats] = useState({ wins: 0, draws: 0, losses: 0 });
  const [settlingDice, setSettlingDice] = useState(false);

  const friendCandidates = useMemo(
    () =>
      users
        .filter((u) => u.id !== currentUser.id && !u.isOfficialSupport && !u.isBanned)
        .slice(0, 12),
    [users, currentUser.id]
  );

  const selectedFriend = useMemo(
    () => friendCandidates.find((u) => u.id === selectedFriendId) || null,
    [friendCandidates, selectedFriendId]
  );

  const diceTimersRef = useRef<number[]>([]);
  const clearDiceTimers = useCallback(() => {
    diceTimersRef.current.forEach((id) => window.clearTimeout(id));
    diceTimersRef.current = [];
  }, []);

  useEffect(() => {
    if (!mode) {
      clearDiceTimers();
      setDicePhase('idle');
      setDiceOutcome(null);
    }
    return () => {
      clearDiceTimers();
    };
  }, [mode, clearDiceTimers]);

  // Keep stake within available balance if user drops below stake between rounds
  useEffect(() => {
    if (dicePhase === 'idle' && diceStake > pointsBalance) {
      const affordable = [...DICE_STAKES].reverse().find((s) => s <= pointsBalance) ?? 0;
      setDiceStake(affordable);
    }
  }, [dicePhase, diceStake, pointsBalance]);

  const settleDiceMatch = useCallback(
    async (pDice: [number, number], oDice: [number, number], stake: number) => {
      const pSum = pDice[0] + pDice[1];
      const oSum = oDice[0] + oDice[1];
      let outcome: 'win' | 'lose' | 'draw' = 'draw';
      let delta = 0;

      if (pSum > oSum) {
        outcome = 'win';
        delta = stake;
      } else if (oSum > pSum) {
        outcome = 'lose';
        delta = -stake;
      }

      setDiceOutcome(outcome);
      setDiceStats((prev) => ({
        wins: prev.wins + (outcome === 'win' ? 1 : 0),
        draws: prev.draws + (outcome === 'draw' ? 1 : 0),
        losses: prev.losses + (outcome === 'lose' ? 1 : 0),
      }));

      if (delta !== 0) {
        setSettlingDice(true);
        try {
          await onApplyPointsDelta(delta);
          setDiceLastDelta(delta);
          if (delta > 0) {
            playTone('win');
            onToast(`مبروك الفوز! تمت إضافة +${delta}P لرصيدك فوراً 🎉`);
          } else {
            playTone('lose');
          }
        } catch (err) {
          setDiceLastDelta(0);
          onToast(err instanceof Error ? err.message : 'تعذّر تحديث الرصيد لهذه الجولة.');
        } finally {
          setSettlingDice(false);
        }
      } else {
        setDiceLastDelta(0);
        playTone('tap');
      }

      setDicePhase('result');
    },
    [onApplyPointsDelta, onToast, playTone]
  );

  const rollOpponentTurn = useCallback(
    (lockedPlayerDice: [number, number], stakeForRound: number) => {
      setDicePhase('rolling-opponent');
      playTone('roll');

      const finalOpp: [number, number] = [
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ];

      const spinTicks = [120, 240, 360, 480];
      spinTicks.forEach((ms) => {
        const tid = window.setTimeout(() => {
          setOpponentDice([
            Math.floor(Math.random() * 6) + 1,
            Math.floor(Math.random() * 6) + 1,
          ]);
        }, ms);
        diceTimersRef.current.push(tid);
      });

      const doneTid = window.setTimeout(() => {
        setOpponentDice(finalOpp);
        void settleDiceMatch(lockedPlayerDice, finalOpp, stakeForRound);
      }, 620);
      diceTimersRef.current.push(doneTid);
    },
    [playTone, settleDiceMatch]
  );

  const handleStartDiceRoll = () => {
    if (dicePhase !== 'idle' && dicePhase !== 'result') return;
    if (settlingDice) return;
    if (diceStake > pointsBalance) {
      onToast(`رصيدك الحالي (${pointsBalance}P) غير كافٍ لرهان ${diceStake}P.`);
      return;
    }

    clearDiceTimers();
    setDiceOutcome(null);
    setDiceLastDelta(0);
    setDicePhase('rolling-player');
    playTone('roll');

    const finalPlayer: [number, number] = [
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
    ];

    const spinTicks = [110, 220, 330, 440];
    spinTicks.forEach((ms) => {
      const tid = window.setTimeout(() => {
        setPlayerDice([
          Math.floor(Math.random() * 6) + 1,
          Math.floor(Math.random() * 6) + 1,
        ]);
      }, ms);
      diceTimersRef.current.push(tid);
    });

    const doneTid = window.setTimeout(() => {
      setPlayerDice(finalPlayer);
      if (diceOpponentMode === 'ai') {
        const aiStartTid = window.setTimeout(() => {
          rollOpponentTurn(finalPlayer, diceStake);
        }, 280);
        diceTimersRef.current.push(aiStartTid);
      } else {
        setDicePhase('awaiting-friend');
        playTone('tap');
      }
    }, 580);
    diceTimersRef.current.push(doneTid);
  };

  const handleFriendRoll = () => {
    if (dicePhase !== 'awaiting-friend' || settlingDice) return;
    rollOpponentTurn(playerDice, diceStake);
  };

  const handleResetDice = () => {
    if (dicePhase === 'rolling-player' || dicePhase === 'rolling-opponent' || settlingDice) return;
    clearDiceTimers();
    setDiceOutcome(null);
    setDiceLastDelta(0);
    setDicePhase('idle');
  };

  // ---------------- TRIVIA & PUZZLES STATE ----------------
  const [dailyQuiz, setDailyQuiz] = useState<DailyQuizStorageState>(() =>
    loadDailyQuizState(currentUser.id)
  );
  const [quizDeck, setQuizDeck] = useState<QuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionPointsEarned, setSessionPointsEarned] = useState(0);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  const initQuizSession = useCallback(
    (forcePractice = false) => {
      const latest = loadDailyQuizState(currentUser.id);
      setDailyQuiz(latest);
      const remainingDaily = Math.max(0, DAILY_QUIZ_LIMIT - latest.answeredCount);
      const isPractice = forcePractice || remainingDaily === 0;
      const deckSize = isPractice ? DAILY_QUIZ_LIMIT : remainingDaily;
      setPracticeMode(isPractice);
      setQuizDeck(shuffleQuestions(latest.askedIds, deckSize));
      setQuizIndex(0);
      setSelectedOption(null);
      setSessionCorrect(0);
      setSessionPointsEarned(0);
      setQuizCompleted(!forcePractice && remainingDaily === 0);
    },
    [currentUser.id]
  );

  useEffect(() => {
    if (mode === 'quiz') {
      initQuizSession(false);
    }
  }, [mode, initQuizSession]);

  const activeQuestion = quizDeck[quizIndex] || null;

  const handleSelectQuizOption = async (optionIdx: number) => {
    if (!activeQuestion || selectedOption !== null || submittingAnswer) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === activeQuestion.correctIndex;

    if (practiceMode) {
      if (isCorrect) {
        setSessionCorrect((prev) => prev + 1);
        playTone('win');
      } else {
        playTone('lose');
      }
      return;
    }

    setSubmittingAnswer(true);
    try {
      const nextAnswered = Math.min(DAILY_QUIZ_LIMIT, dailyQuiz.answeredCount + 1);
      const nextCorrect = dailyQuiz.correctCount + (isCorrect ? 1 : 0);
      const earnedNow = isCorrect ? QUIZ_POINTS_PER_CORRECT : 0;
      const reachedEnd = nextAnswered >= DAILY_QUIZ_LIMIT;
      const qualifiesForBonus =
        reachedEnd &&
        !dailyQuiz.bonusClaimed &&
        nextCorrect >= QUIZ_PERFECT_BONUS_THRESHOLD;
      const bonusNow = qualifiesForBonus ? QUIZ_PERFECT_BONUS_POINTS : 0;
      const totalAward = earnedNow + bonusNow;

      if (totalAward > 0) {
        await onApplyPointsDelta(totalAward);
        setSessionPointsEarned((prev) => prev + totalAward);
        playTone('win');
        if (bonusNow > 0) {
          onToast(`أحسنت! +${earnedNow}P للإجابة + ${bonusNow}P مكافأة التفوق اليومي!`);
        } else {
          onToast(`إجابة صحيحة! تمت إضافة +${earnedNow}P إلى رصيدك 🎉`);
        }
      } else if (!isCorrect) {
        playTone('lose');
      }

      if (isCorrect) {
        setSessionCorrect((prev) => prev + 1);
      }

      const updated: DailyQuizStorageState = {
        dayKey: getTodayKey(),
        answeredCount: nextAnswered,
        correctCount: nextCorrect,
        pointsEarned: dailyQuiz.pointsEarned + totalAward,
        bonusClaimed: dailyQuiz.bonusClaimed || bonusNow > 0,
        askedIds: [...dailyQuiz.askedIds, activeQuestion.id].slice(-40),
      };
      setDailyQuiz(updated);
      saveDailyQuizState(currentUser.id, updated);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذّر احتساب النقاط حالياً.');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNextQuestion = () => {
    playTone('tap');
    if (quizIndex + 1 >= quizDeck.length) {
      setQuizCompleted(true);
      return;
    }
    setQuizIndex((prev) => prev + 1);
    setSelectedOption(null);
  };

  if (!mode) return null;

  const isDice = mode === 'dice';
  const opponentLabel =
    diceOpponentMode === 'ai'
      ? 'الذكاء الاصطناعي'
      : selectedFriend?.name || customFriendName.trim() || 'الصديق المنافس';

  const playerTotal = playerDice[0] + playerDice[1];
  const opponentTotal = opponentDice[0] + opponentDice[1];
  const canChangeSetup =
    dicePhase === 'idle' || dicePhase === 'result';

  const optionLetters = ['أ', 'ب', 'ج', 'د'];

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 max-w-[430px] mx-auto bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-3"
    >
      <div className="w-full max-h-[94dvh] bg-white dark:bg-[#18181B] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-white/15">
        {/* Header */}
        <div
          className="px-4 py-3.5 text-white flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundImage: isDice
              ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 55%, #3730A3 100%)'
              : 'linear-gradient(135deg, #10B981 0%, #059669 55%, #047857 100%)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              {isDice ? (
                <Dices className="w-5 h-5 text-white" />
              ) : (
                <Brain className="w-5 h-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold leading-snug truncate">
                {isDice ? 'تحدي النرد الملكي' : 'مسابقة الألغاز والثقافة'}
              </h2>
              <p className="text-[11px] text-white/85 leading-snug truncate">
                {isDice
                  ? 'ارمِ النرد وتفوّق لتربح نقاطاً فورية'
                  : `اكسب +${QUIZ_POINTS_PER_CORRECT}P لكل إجابة صحيحة يومياً`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-xl bg-black/25 backdrop-blur-xs flex items-center gap-1 text-xs font-black tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>{pointsBalance.toLocaleString()}P</span>
            </div>
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-white" />
              ) : (
                <VolumeX className="w-4 h-4 text-white/75" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {isDice ? (
            <>
              {/* Opponent Mode Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-neutral-100 dark:bg-neutral-800/80">
                <button
                  type="button"
                  disabled={!canChangeSetup}
                  onClick={() => {
                    playTone('tap');
                    setDiceOpponentMode('ai');
                    handleResetDice();
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    diceOpponentMode === 'ai'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-white/60 dark:hover:bg-neutral-700/60'
                  } disabled:opacity-60`}
                >
                  <Cpu className="w-4 h-4" />
                  <span>ضد الذكاء الاصطناعي</span>
                </button>
                <button
                  type="button"
                  disabled={!canChangeSetup}
                  onClick={() => {
                    playTone('tap');
                    setDiceOpponentMode('friend');
                    handleResetDice();
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    diceOpponentMode === 'friend'
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-white/60 dark:hover:bg-neutral-700/60'
                  } disabled:opacity-60`}
                >
                  <Users className="w-4 h-4" />
                  <span>تحدي صديق</span>
                </button>
              </div>

              {/* Friend Selection Strip */}
              {diceOpponentMode === 'friend' && (
                <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-blue-900 dark:text-blue-200">
                      اختر الصديق أو اكتب اسمه للمباراة الثنائية:
                    </span>
                  </div>
                  {friendCandidates.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {friendCandidates.map((u) => {
                        const active = selectedFriendId === u.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            disabled={!canChangeSetup}
                            onClick={() => setSelectedFriendId(active ? '' : u.id)}
                            className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                              active
                                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                                : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700'
                            }`}
                          >
                            <img
                              src={u.avatar}
                              alt={u.name}
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span className="max-w-[76px] truncate">{u.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {!selectedFriend && (
                    <input
                      type="text"
                      maxLength={24}
                      disabled={!canChangeSetup}
                      value={customFriendName}
                      onChange={(e) => setCustomFriendName(e.target.value)}
                      placeholder="اكتب اسم الصديق المنافس..."
                      className="w-full h-10 px-3 rounded-xl bg-white dark:bg-neutral-800 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  )}
                </div>
              )}

              {/* Stake Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-700 dark:text-neutral-300">
                    قيمة التحدي (النقاط الفورية عند الفوز):
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                    فوز {diceStats.wins} · تعادل {diceStats.draws} · خسارة {diceStats.losses}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {DICE_STAKES.map((stake) => {
                    const selected = diceStake === stake;
                    const cantAfford = stake > pointsBalance;
                    return (
                      <button
                        key={stake}
                        type="button"
                        disabled={!canChangeSetup || cantAfford}
                        onClick={() => {
                          playTone('tap');
                          setDiceStake(stake);
                        }}
                        className={`min-h-[44px] rounded-xl text-xs font-black tabular-nums border transition-all ${
                          selected
                            ? 'bg-gradient-to-br from-[#2563EB] to-[#3730A3] text-white border-transparent shadow-md'
                            : cantAfford
                              ? 'bg-neutral-100 dark:bg-neutral-800/40 text-neutral-400 dark:text-neutral-600 border-neutral-200 dark:border-neutral-800 cursor-not-allowed'
                              : 'bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 border-neutral-200 dark:border-neutral-700 hover:border-blue-400'
                        }`}
                      >
                        {stake === 0 ? 'مجاني' : `${stake}P`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Arena Board */}
              <div
                className="rounded-3xl p-4 text-white relative overflow-hidden shadow-lg"
                style={{
                  backgroundImage:
                    'linear-gradient(160deg, #1E3A8A 0%, #1D4ED8 48%, #312E81 100%)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-white/10"
                />

                <div className="relative grid grid-cols-2 gap-3 items-stretch">
                  {/* Player Side */}
                  <div className="rounded-2xl bg-white/12 backdrop-blur-xs p-3 flex flex-col items-center text-center border border-white/15">
                    <AvatarWithFrame
                      src={currentUser.avatar}
                      name={currentUser.name}
                      frame={currentUser.frame}
                      size="sm"
                    />
                    <span className="mt-1.5 text-xs font-extrabold truncate max-w-full">
                      {currentUser.name}
                    </span>
                    <span className="text-[10px] text-blue-100/90 mt-0.5">مجموعك</span>
                    <span className="text-xl font-black tabular-nums text-amber-300 leading-tight mb-2">
                      {playerTotal}
                    </span>
                    <div className="flex items-center justify-center gap-2">
                      <DiceFaceSvg
                        value={playerDice[0]}
                        rolling={dicePhase === 'rolling-player'}
                        accent="blue"
                      />
                      <DiceFaceSvg
                        value={playerDice[1]}
                        rolling={dicePhase === 'rolling-player'}
                        accent="blue"
                      />
                    </div>
                  </div>

                  {/* Opponent Side */}
                  <div className="rounded-2xl bg-white/12 backdrop-blur-xs p-3 flex flex-col items-center text-center border border-white/15">
                    {diceOpponentMode === 'ai' ? (
                      <div className="w-10 h-10 rounded-full bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
                        <Cpu className="w-5 h-5 text-amber-200" />
                      </div>
                    ) : selectedFriend ? (
                      <AvatarWithFrame
                        src={selectedFriend.avatar}
                        name={selectedFriend.name}
                        frame={selectedFriend.frame}
                        size="sm"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-sky-400/20 border border-sky-300/50 flex items-center justify-center">
                        <Users className="w-5 h-5 text-sky-200" />
                      </div>
                    )}
                    <span className="mt-1.5 text-xs font-extrabold truncate max-w-full">
                      {opponentLabel}
                    </span>
                    <span className="text-[10px] text-blue-100/90 mt-0.5">المجموع</span>
                    <span className="text-xl font-black tabular-nums text-sky-200 leading-tight mb-2">
                      {dicePhase === 'rolling-player' || dicePhase === 'awaiting-friend'
                        ? '—'
                        : opponentTotal}
                    </span>
                    <div className="flex items-center justify-center gap-2">
                      <DiceFaceSvg
                        value={opponentDice[0]}
                        rolling={dicePhase === 'rolling-opponent'}
                        accent="amber"
                      />
                      <DiceFaceSvg
                        value={opponentDice[1]}
                        rolling={dicePhase === 'rolling-opponent'}
                        accent="amber"
                      />
                    </div>
                  </div>
                </div>

                {/* Result / Turn Status Banner */}
                <div className="relative mt-3 rounded-2xl bg-black/25 px-3 py-2.5 text-center">
                  {dicePhase === 'idle' && (
                    <p className="text-xs font-bold text-blue-100">
                      اضغط «ارمِ النرد الآن» لبدء التحدي {diceStake > 0 ? `على +${diceStake}P` : 'الودي'}!
                    </p>
                  )}
                  {dicePhase === 'rolling-player' && (
                    <p className="text-xs font-extrabold text-amber-200">
                      جارٍ رمي نرد {currentUser.name}...
                    </p>
                  )}
                  {dicePhase === 'awaiting-friend' && (
                    <p className="text-xs font-extrabold text-emerald-200">
                      سجّلت {playerTotal} نقطة! الآن دور {opponentLabel} لرمي النرد
                    </p>
                  )}
                  {dicePhase === 'rolling-opponent' && (
                    <p className="text-xs font-extrabold text-sky-200">
                      جارٍ رمي نرد {opponentLabel}...
                    </p>
                  )}
                  {dicePhase === 'result' && diceOutcome === 'win' && (
                    <p className="text-xs font-black text-emerald-300 flex items-center justify-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        فزت {playerTotal} مقابل {opponentTotal}!
                        {diceLastDelta > 0 ? ` (+${diceLastDelta}P لرصيدك)` : ' (جولة ودية)'}
                      </span>
                    </p>
                  )}
                  {dicePhase === 'result' && diceOutcome === 'lose' && (
                    <p className="text-xs font-black text-rose-200">
                      تقدّم {opponentLabel} ({opponentTotal} مقابل {playerTotal})
                      {diceLastDelta < 0 ? ` (${diceLastDelta}P)` : ''}
                    </p>
                  )}
                  {dicePhase === 'result' && diceOutcome === 'draw' && (
                    <p className="text-xs font-black text-amber-200">
                      تعادل متكافئ {playerTotal} - {opponentTotal}! لم يتغير رصيدك
                    </p>
                  )}
                </div>
              </div>

              {/* Action CTA */}
              {dicePhase === 'awaiting-friend' ? (
                <button
                  type="button"
                  onClick={handleFriendRoll}
                  className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-95 active:scale-[0.98] text-white text-sm font-black shadow-md flex items-center justify-center gap-2 transition-all whitespace-nowrap"
                >
                  <Dices className="w-5 h-5" />
                  <span>رمي نرد {opponentLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    dicePhase === 'rolling-player' ||
                    dicePhase === 'rolling-opponent' ||
                    settlingDice ||
                    (diceStake > pointsBalance && dicePhase !== 'result')
                  }
                  onClick={handleStartDiceRoll}
                  className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#3730A3] hover:opacity-95 active:scale-[0.98] text-white text-sm font-black shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-55 whitespace-nowrap"
                >
                  {dicePhase === 'result' ? (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>العب جولة جديدة</span>
                    </>
                  ) : (
                    <>
                      <Dices className="w-5 h-5" />
                      <span>
                        {dicePhase === 'rolling-player' || dicePhase === 'rolling-opponent'
                          ? 'النرد يتدحرج...'
                          : diceStake > 0
                            ? `ارمِ النرد الآن (${diceStake}P)`
                            : 'ارمِ النرد مجاناً'}
                      </span>
                    </>
                  )}
                </button>
              )}
            </>
          ) : (
            /* ---------------- QUIZ GAME UI ---------------- */
            <>
              {/* Daily Reward Summary Bar */}
              <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Flame className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200 truncate">
                    {practiceMode
                      ? 'وضع التدريب الحر (للمتعة)'
                      : `مكافآت اليوم: ${dailyQuiz.answeredCount} / ${DAILY_QUIZ_LIMIT} أسئلة`}
                  </span>
                </div>
                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                  ربح اليوم: +{dailyQuiz.pointsEarned}P
                </span>
              </div>

              {quizCompleted ? (
                <div className="rounded-3xl p-5 bg-gradient-to-br from-emerald-500 to-teal-700 text-white text-center space-y-3 shadow-lg">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-white/20 flex items-center justify-center">
                    <Trophy className="w-8 h-8 text-amber-300" />
                  </div>
                  <h3 className="text-lg font-black leading-snug">
                    {practiceMode
                      ? 'انتهت جولة التدريب!'
                      : 'أكملت تحدي الألغاز اليومي!'}
                  </h3>
                  <p className="text-xs text-white/90 leading-relaxed">
                    {practiceMode
                      ? `أجبت إجابة صحيحة على ${sessionCorrect} من ${quizDeck.length} أسئلة.`
                      : `أجبت بشكل صحيح على ${dailyQuiz.correctCount} من ${DAILY_QUIZ_LIMIT} أسئلة اليوم وربحت +${dailyQuiz.pointsEarned}P في رصيدك!`}
                  </p>
                  {!practiceMode && (
                    <div className="rounded-2xl bg-black/20 px-3 py-2 text-[11px] font-semibold text-emerald-100">
                      {dailyQuiz.bonusClaimed
                        ? `تم استلام مكافأة الإتقان اليومية (+${QUIZ_PERFECT_BONUS_POINTS}P إضافية)!`
                        : `أجب عن ${QUIZ_PERFECT_BONUS_THRESHOLD}+ إجابات صحيحة غداً لربح +${QUIZ_PERFECT_BONUS_POINTS}P إضافية!`}
                    </div>
                  )}
                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playTone('tap');
                        initQuizSession(true);
                      }}
                      className="w-full min-h-[48px] rounded-2xl bg-white text-emerald-800 text-sm font-black shadow-md hover:bg-emerald-50 active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>تدريب حر (أسئلة إضافية)</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full min-h-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      العودة لصفحة مزايا
                    </button>
                  </div>
                </div>
              ) : activeQuestion ? (
                <div className="space-y-3">
                  {/* Question Progress */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {activeQuestion.category}
                      </span>
                      <span className="tabular-nums">
                        السؤال {quizIndex + 1} من {quizDeck.length}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-300"
                        style={{
                          width: `${((quizIndex + (selectedOption !== null ? 1 : 0)) / Math.max(1, quizDeck.length)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Question Card */}
                  <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-800 p-4">
                    <h3 className="text-sm sm:text-[15px] font-extrabold text-neutral-900 dark:text-white leading-relaxed">
                      {activeQuestion.question}
                    </h3>
                  </div>

                  {/* 4 Choices */}
                  <div className="space-y-2">
                    {activeQuestion.options.map((opt, idx) => {
                      const answered = selectedOption !== null;
                      const isCorrectOpt = idx === activeQuestion.correctIndex;
                      const isPicked = idx === selectedOption;

                      let btnStyle =
                        'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:border-emerald-400';
                      if (answered) {
                        if (isCorrectOpt) {
                          btnStyle =
                            'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-100';
                        } else if (isPicked) {
                          btnStyle =
                            'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-100';
                        } else {
                          btnStyle =
                            'bg-neutral-50 dark:bg-neutral-800/40 border-neutral-200/60 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered || submittingAnswer}
                          onClick={() => void handleSelectQuizOption(idx)}
                          className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-right flex items-center justify-between gap-2.5 transition-all ${btnStyle}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${
                                answered && isCorrectOpt
                                  ? 'bg-emerald-500 text-white'
                                  : answered && isPicked
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200'
                              }`}
                            >
                              {optionLetters[idx]}
                            </span>
                            <span className="text-xs sm:text-sm font-bold leading-snug">
                              {opt}
                            </span>
                          </div>
                          {answered && isCorrectOpt && (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                          {answered && isPicked && !isCorrectOpt && (
                            <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Explanation + Next Button */}
                  {selectedOption !== null && (
                    <div className="space-y-2.5 pt-1">
                      <div
                        className={`rounded-2xl p-3 text-xs leading-relaxed border ${
                          selectedOption === activeQuestion.correctIndex
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200'
                            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        <p className="font-extrabold mb-0.5">
                          {selectedOption === activeQuestion.correctIndex
                            ? practiceMode
                              ? 'إجابة صحيحة!'
                              : `إجابة صحيحة! +${QUIZ_POINTS_PER_CORRECT}P`
                            : 'معلومة سريعة:'}
                        </p>
                        <p className="font-medium opacity-90">{activeQuestion.fact}</p>
                      </div>

                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#10B981] to-[#047857] hover:opacity-95 active:scale-[0.98] text-white text-sm font-black shadow-md transition-all whitespace-nowrap"
                      >
                        {quizIndex + 1 >= quizDeck.length
                          ? 'عرض النتيجة النهائية'
                          : 'السؤال التالي'}
                      </button>
                    </div>
                  )}

                  {sessionPointsEarned > 0 && !practiceMode && (
                    <p className="text-center text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      مجموع نقاط هذه الجلسة: +{sessionPointsEarned}P
                    </p>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
