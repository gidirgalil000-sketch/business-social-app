import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n';

export const PWAInstallButton: React.FC<{ onInstalledToast?: (msg: string) => void }> = ({
  onInstalledToast,
}) => {
  const { dir } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-pink-50 dark:bg-pink-950/30 text-[#FB176C] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-neutral-900 dark:text-white">
              تثبيت تطبيق بزنس
            </div>
            <div className="text-xs text-neutral-500 truncate">
              أضف التطبيق إلى شاشتك الرئيسية لتجربة أسرع
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            const ok = await install();
            if (ok) {
              onInstalledToast?.('تم تثبيت تطبيق بزنس على جهازك بنجاح!');
            }
          }}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-all shadow-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تثبيت</span>
        </button>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-pink-50 dark:bg-pink-950/30 text-[#FB176C] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-neutral-900 dark:text-white">
                تثبيت على iPhone / iPad
              </div>
              <div className="text-xs text-neutral-500 truncate">
                أضف بزنس إلى الشاشة الرئيسية عبر Safari
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-extrabold shrink-0 transition-all shadow-xs"
          >
            الطريقة
          </button>
        </div>

        {showIOSGuide && (
          <div
            dir={dir}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-[340px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                  تثبيت بزنس على iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-neutral-600 dark:text-neutral-300 space-y-2 leading-relaxed">
                <li>1. اضغط على زر <strong>مشاركة (Share)</strong> في شريط Safari بالأسفل.</li>
                <li>2. مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>3. اضغط <strong>إضافة (Add)</strong> لفتح التطبيق كـ تطبيق مستقل.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white text-xs font-bold transition-all shadow-sm"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const { dir } = useI18n();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      dir={dir}
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-2 rounded-full bg-amber-500 px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>لا يوجد اتصال بالإنترنت حالياً</span>
    </div>
  );
};
