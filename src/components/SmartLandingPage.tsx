import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  MapPin,
  Mic,
  Crown,
  Share,
  PlusSquare,
  Smartphone,
  ShieldCheck,
  FileText,
  ExternalLink,
} from 'lucide-react';
import appBrandIcon from '../../assets/icon-only.png';
import { isCapacitorNative } from '../utils/apiBase';
import { LegalDocKind, LegalDocModal } from './SharedModals';
import { useRegisterBackHandler } from '../utils/backNavigation';

// ضع رابط متجر Google Play هنا لاحقاً ليتحول زر التحميل تلقائياً إلى «متوفر على Google Play»
export const GOOGLE_PLAY_URL = '';
export const APK_DOWNLOAD_URL =
  'https://github.com/gidirgalil000-sketch/business-social-app/releases/latest/download/app-debug.apk';

const LANDING_DISMISSED_KEY = 'business_landing_dismissed';

export type VisitorDevice = 'android' | 'ios' | 'desktop';

function isRunningStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const matchesDisplayMode = (mode: string) =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia(`(display-mode: ${mode})`).matches;

    if (
      matchesDisplayMode('standalone') ||
      matchesDisplayMode('fullscreen') ||
      matchesDisplayMode('minimal-ui')
    ) {
      return true;
    }

    if ((window.navigator as unknown as { standalone?: boolean }).standalone === true) {
      return true;
    }

    if (document.referrer && document.referrer.startsWith('android-app://')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function shouldShowSmartLandingPage(): boolean {
  if (typeof window === 'undefined') return false;
  if (isCapacitorNative()) return false;
  if (isRunningStandalonePwa()) return false;
  try {
    if (window.sessionStorage.getItem(LANDING_DISMISSED_KEY) === '1') {
      return false;
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
  return true;
}

export function dismissSmartLandingPage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(LANDING_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage access errors
  }
}

function detectVisitorDevice(): VisitorDevice {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent || '';
  const isAndroid = /android/i.test(ua);
  if (isAndroid) return 'android';

  const isIosUa = /iphone|ipad|ipod/i.test(ua);
  const isIpadOs =
    window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints || 0) > 1;
  if (isIosUa || isIpadOs) return 'ios';

  return 'desktop';
}

const FEATURES = [
  {
    id: 'nearby',
    number: '01',
    title: 'اكتشف القريبين منك',
    description: 'تعرّف على أشخاص جدد حولك وابدأ محادثات فورية بالرسائل والصور والصوت والفيديو.',
    icon: MapPin,
    accentClass: 'text-[#FB176C] bg-[#FB176C]/10',
  },
  {
    id: 'voice',
    number: '02',
    title: 'غرف صوتية تفاعلية',
    description: 'انضم إلى جلسات صوتية مباشرة، شارك الميكروفون مع الأصدقاء، وتبادل الهدايا لحظياً.',
    icon: Mic,
    accentClass: 'text-[#FB4E36] bg-[#FB4E36]/10',
  },
  {
    id: 'vip',
    number: '03',
    title: 'عضويات VIP وإطارات حصرية',
    description: 'ميّز ملفك الشخصي بإطارات وأجنحة أنيقة ومزايا خصوصية وأولوية ظهور متقدمة.',
    icon: Crown,
    accentClass: 'text-[#D97706] bg-[#F59E0B]/12',
  },
] as const;

interface SmartLandingPageProps {
  onContinueInBrowser: () => void;
}

export const SmartLandingPage: React.FC<SmartLandingPageProps> = ({
  onContinueInBrowser,
}) => {
  const [legalDoc, setLegalDoc] = useState<LegalDocKind | null>(null);
  const [iconError, setIconError] = useState(false);

  const device = useMemo(() => detectVisitorDevice(), []);
  const googlePlayUrl = GOOGLE_PLAY_URL.trim();
  const hasGooglePlay = googlePlayUrl.length > 0;
  const androidTargetUrl = hasGooglePlay ? googlePlayUrl : APK_DOWNLOAD_URL;

  useRegisterBackHandler(legalDoc !== null, () => setLegalDoc(null), 90);

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#FAFAFA] dark:bg-[#0D0D0F] text-neutral-900 dark:text-neutral-100 flex flex-col justify-between relative overflow-x-hidden"
    >
      {/* Subtle brand gradient header wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[340px] bg-gradient-to-br from-[#FB176C]/16 via-[#FB4E36]/10 to-[#FD7B13]/14 dark:from-[#FB176C]/22 dark:via-[#FB4E36]/12 dark:to-[#FD7B13]/10"
      />

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Primary Hero & Smart Download Column */}
          <section className="lg:col-span-6 flex flex-col justify-center text-center lg:text-right">
            <div className="flex flex-col items-center lg:items-start gap-5">
              {/* Official App Icon */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] overflow-hidden bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] border-2 border-white dark:border-neutral-800 shadow-[0_18px_40px_rgba(251,23,108,0.28)] shrink-0 flex items-center justify-center">
                {!iconError ? (
                  <img
                    src={appBrandIcon}
                    alt="أيقونة تطبيق بزنس - Business"
                    className="w-full h-full object-cover select-none"
                    draggable={false}
                    onError={() => setIconError(true)}
                  />
                ) : (
                  <span className="text-3xl font-extrabold text-white">B</span>
                )}
              </div>

              <div className="space-y-3 max-w-lg">
                <h1 className="text-[clamp(2rem,4.5vw,3.1rem)] font-extrabold tracking-tight leading-[1.2] text-neutral-950 dark:text-white [text-wrap:balance]">
                  بزنس -{' '}
                  <span className="bg-gradient-to-l from-[#FB176C] via-[#FB4E36] to-[#FD7B13] bg-clip-text text-transparent">
                    Business
                  </span>
                </h1>
                <p className="text-base sm:text-lg font-medium text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  تواصل اجتماعي، دردشة قريبة، وغرف صوتية مباشرة
                </p>
              </div>
            </div>

            {/* Device-Specific Smart Download Area */}
            <div className="mt-8 w-full max-w-md mx-auto lg:mx-0 space-y-4">
              {device === 'ios' ? (
                <div className="rounded-3xl bg-white dark:bg-[#17171B] border border-neutral-200/85 dark:border-neutral-800 p-5 text-right shadow-sm">
                  <div className="flex items-center gap-2.5 mb-3.5">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <h2 className="text-base font-extrabold text-neutral-900 dark:text-white leading-snug">
                      ثبّت التطبيق على الآيفون مجاناً
                    </h2>
                  </div>

                  <ol className="space-y-3 text-sm text-neutral-700 dark:text-neutral-300">
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#FB176C]/12 text-[#FB176C] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        1
                      </span>
                      <span className="flex items-center gap-1.5 flex-wrap leading-relaxed">
                        <span>اضغط على أيقونة المشاركة بالأسفل</span>
                        <Share className="w-4 h-4 text-[#FB176C] shrink-0" aria-hidden="true" />
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#FB4E36]/12 text-[#FB4E36] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        2
                      </span>
                      <span className="flex items-center gap-1.5 flex-wrap leading-relaxed">
                        <span>اختر «إضافة إلى الشاشة الرئيسية»</span>
                        <PlusSquare className="w-4 h-4 text-[#FB4E36] shrink-0" aria-hidden="true" />
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <a
                    href={androidTargetUrl}
                    target={hasGooglePlay ? '_blank' : undefined}
                    rel={hasGooglePlay ? 'noopener noreferrer' : undefined}
                    download={hasGooglePlay ? undefined : true}
                    className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 active:scale-[0.99] text-white font-extrabold text-[15px] shadow-[0_12px_28px_rgba(251,23,108,0.28)] flex items-center justify-center gap-2.5 transition-all whitespace-nowrap"
                  >
                    {hasGooglePlay ? (
                      <>
                        <ExternalLink className="w-5 h-5 shrink-0" />
                        <span>متوفر على Google Play</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-5 h-5 shrink-0" />
                        <span>تحميل التطبيق للأندرويد</span>
                      </>
                    )}
                  </a>

                  {device === 'android' && !hasGooglePlay && (
                    <div className="rounded-2xl bg-white dark:bg-[#17171B] border border-neutral-200/80 dark:border-neutral-800 p-4 text-right space-y-2">
                      <h2 className="text-xs font-extrabold text-neutral-900 dark:text-white">
                        خطوات التثبيت السريعة على أندرويد
                      </h2>
                      <ol className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        <li className="flex items-start gap-2">
                          <span className="font-extrabold text-[#FB176C] tabular-nums shrink-0">
                            1.
                          </span>
                          <span>اضغط على زر التحميل بالأعلى وانتظر اكتمال ملف APK.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-extrabold text-[#FB4E36] tabular-nums shrink-0">
                            2.
                          </span>
                          <span>افتح الملف من الإشعارات واضغط «تثبيت».</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-extrabold text-[#FD7B13] tabular-nums shrink-0">
                            3.
                          </span>
                          <span>إذا طُلب الإذن، فعّل خيار «السماح من هذا المصدر» ثم افتح التطبيق.</span>
                        </li>
                      </ol>
                    </div>
                  )}

                  {device === 'desktop' && (
                    <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400 flex items-center justify-center lg:justify-start gap-2 leading-relaxed">
                      <Smartphone className="w-4 h-4 text-[#FB176C] shrink-0" aria-hidden="true" />
                      <span>افتح هذا الرابط من هاتفك للحصول على أفضل تجربة استخدام.</span>
                    </p>
                  )}
                </div>
              )}

              {/* Quick Bypass Link to Login / Browser App */}
              <div className="pt-1 flex justify-center lg:justify-start">
                <button
                  type="button"
                  onClick={onContinueInBrowser}
                  className="inline-flex items-center gap-1.5 py-2 px-1 text-sm font-bold text-neutral-700 dark:text-neutral-200 hover:text-[#FB176C] dark:hover:text-[#FB4E36] underline decoration-neutral-300 dark:decoration-neutral-700 hover:decoration-[#FB176C] underline-offset-4 transition-colors"
                >
                  <span>أو المتابعة والدخول عبر المتصفح مباشرة</span>
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* 3 Feature Highlight Cards */}
          <section
            aria-label="أبرز مميزات التطبيق"
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                const isLead = idx === 0;
                return (
                  <article
                    key={feat.id}
                    className={`rounded-3xl bg-white dark:bg-[#17171B] border border-neutral-200/80 dark:border-neutral-800 p-5 sm:p-6 flex flex-col justify-between gap-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                      isLead ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${feat.accentClass}`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold text-neutral-400 dark:text-neutral-500 tabular-nums">
                        {feat.number}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white leading-snug">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Legal Footer for Google Play Console Compliance */}
      <footer className="relative z-10 w-full border-t border-neutral-200/80 dark:border-neutral-800 bg-white/75 dark:bg-[#111114]/80 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-neutral-800 dark:text-neutral-200">
              بزنس - Business
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">© 2026</span>
          </div>

          <nav className="flex items-center gap-4 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="inline-flex items-center gap-1.5 font-bold hover:text-[#FB176C] transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>سياسة الخصوصية</span>
            </button>
            <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setLegalDoc('eula')}
              className="inline-flex items-center gap-1.5 font-bold hover:text-[#FB176C] transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>شروط الاستخدام</span>
            </button>
          </nav>
        </div>
      </footer>

      <LegalDocModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
};
