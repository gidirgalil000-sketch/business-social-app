import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { I18nProvider } from './i18n/index.tsx';
import { logSystemError } from './services/firebaseService.ts';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const msg = String(event?.message || '');
    if (
      !msg ||
      msg === 'Script error.' ||
      msg.includes('ResizeObserver loop') ||
      msg.includes('WebSocket')
    ) {
      return;
    }
    void logSystemError({
      operation: 'خطأ غير متوقع في التشغيل',
      error: event.error || msg,
      source: 'runtime',
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = reason instanceof Error ? reason.message : String(reason || '');
    if (!msg || msg.includes('ResizeObserver') || msg.includes('WebSocket')) {
      return;
    }
    void logSystemError({
      operation: 'عملية غير مكتملة في الخلفية',
      error: reason,
      source: 'runtime',
    });
  });
}

if (Capacitor.isNativePlatform()) {
  void CapacitorUpdater.notifyAppReady().catch(() => {});
  void CapacitorUpdater.getLatest().catch(() => {});
  void (async () => {
    try {
      await StatusBar.setBackgroundColor({ color: '#FB176C' });
    } catch {
      // Ignored on Android 15+ where edge-to-edge is enforced
    }
    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
    } catch {
      // Ignored when edge-to-edge is already enforced by the OS
    }
    try {
      await StatusBar.setStyle({ style: Style.Dark });
    } catch {
      // Ignore style fallback errors
    }
    try {
      await SystemBars.setStyle({
        style: SystemBarsStyle.Dark,
        bar: SystemBarType.StatusBar,
      });
    } catch {
      // Ignore if SystemBars plugin is unavailable
    }
    try {
      const info = await StatusBar.getInfo();
      if (typeof info?.height === 'number' && info.height > 0) {
        document.documentElement.style.setProperty(
          '--status-bar-height',
          `${Math.ceil(info.height)}px`
        );
      }
    } catch {
      // Ignore height probe failures
    }
  })();
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <I18nProvider>
      <App />
    </I18nProvider>
  </ErrorBoundary>
);
