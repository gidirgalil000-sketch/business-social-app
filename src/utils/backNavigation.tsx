import React, { createContext, useContext, useEffect, useRef, useId, useCallback, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { MainTab } from '../types/app';
import { isCapacitorNative } from './apiBase';

interface BackHandlerEntry {
  id: string;
  priority: number;
  order: number;
  onBack: () => void;
}

interface BackNavigationContextValue {
  register: (id: string, priority: number, onBack: () => void) => void;
  unregister: (id: string) => void;
  hasActiveHandlers: boolean;
}

const BackNavigationContext = createContext<BackNavigationContextValue | null>(null);

interface BackNavigationProviderProps {
  activeTab: MainTab;
  onReturnToNearby: () => void;
  onShowExitToast: () => void;
  children: React.ReactNode;
}

const DOUBLE_BACK_EXIT_WINDOW_MS = 2000;

function isRunningCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform() || isCapacitorNative();
  } catch {
    return isCapacitorNative();
  }
}

export const BackNavigationProvider: React.FC<BackNavigationProviderProps> = ({
  activeTab,
  onReturnToNearby,
  onShowExitToast,
  children,
}) => {
  const handlersRef = useRef<BackHandlerEntry[]>([]);
  const orderCounterRef = useRef(0);
  const [hasActiveHandlers, setHasActiveHandlers] = useState(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const syncHasActiveHandlers = useCallback(() => {
    const next = handlersRef.current.length > 0;
    setHasActiveHandlers((prev) => (prev === next ? prev : next));
  }, []);

  const onReturnToNearbyRef = useRef(onReturnToNearby);
  onReturnToNearbyRef.current = onReturnToNearby;
  const onShowExitToastRef = useRef(onShowExitToast);
  onShowExitToastRef.current = onShowExitToast;

  const guardActiveRef = useRef(false);
  const exitArmedUntilRef = useRef(0);
  const rearmTimerRef = useRef<number | null>(null);

  const clearExitArming = useCallback(() => {
    exitArmedUntilRef.current = 0;
    if (rearmTimerRef.current !== null) {
      window.clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }
  }, []);

  const pushGuardState = useCallback(() => {
    if (isRunningCapacitorNative() || guardActiveRef.current) return;
    try {
      window.history.pushState({ __bizGuard: true }, '', window.location.href);
      guardActiveRef.current = true;
    } catch {
      // Ignore history restriction errors
    }
  }, []);

  const handleBackStep = useCallback((): boolean => {
    // 1. If any modal, voice room, chat, or sub-page is open -> close the topmost one
    if (handlersRef.current.length > 0) {
      const sorted = [...handlersRef.current].sort((a, b) =>
        b.priority !== a.priority ? b.priority - a.priority : b.order - a.order
      );
      const top = sorted[0];
      if (top) {
        clearExitArming();
        top.onBack();
        return true;
      }
    }

    // 2. If on another main tab -> navigate back to 'nearby'
    if (activeTabRef.current !== 'nearby') {
      clearExitArming();
      onReturnToNearbyRef.current();
      return true;
    }

    // 3. Already at 'nearby' root: require 2 presses within 2 seconds to exit
    const now = Date.now();
    if (now < exitArmedUntilRef.current) {
      clearExitArming();
      if (isRunningCapacitorNative()) {
        void CapacitorApp.exitApp().catch(() => {
          // Ignore exit failures outside native Android
        });
      }
      return false;
    }

    // First back press at root -> show exit toast & arm 2-second window
    exitArmedUntilRef.current = now + DOUBLE_BACK_EXIT_WINDOW_MS;
    onShowExitToastRef.current();
    if (rearmTimerRef.current !== null) {
      window.clearTimeout(rearmTimerRef.current);
    }
    rearmTimerRef.current = window.setTimeout(() => {
      exitArmedUntilRef.current = 0;
      rearmTimerRef.current = null;
      pushGuardState();
    }, DOUBLE_BACK_EXIT_WINDOW_MS + 50);

    return true;
  }, [clearExitArming, pushGuardState]);

  const register = useCallback(
    (id: string, priority: number, onBack: () => void) => {
      const existingIdx = handlersRef.current.findIndex((h) => h.id === id);
      if (existingIdx >= 0) {
        handlersRef.current[existingIdx] = {
          ...handlersRef.current[existingIdx],
          priority,
          onBack,
        };
      } else {
        orderCounterRef.current += 1;
        handlersRef.current.push({
          id,
          priority,
          order: orderCounterRef.current,
          onBack,
        });
      }
      syncHasActiveHandlers();
      pushGuardState();
    },
    [pushGuardState, syncHasActiveHandlers]
  );

  const unregister = useCallback(
    (id: string) => {
      handlersRef.current = handlersRef.current.filter((h) => h.id !== id);
      syncHasActiveHandlers();
    },
    [syncHasActiveHandlers]
  );

  // Push guard whenever user switches away from root tab on web
  useEffect(() => {
    if (activeTab !== 'nearby') {
      pushGuardState();
    }
  }, [activeTab, pushGuardState]);

  // Native Android hardware Back button handling via @capacitor/app
  useEffect(() => {
    if (!isRunningCapacitorNative()) return;

    let disposed = false;
    let listenerHandle: PluginListenerHandle | null = null;

    void CapacitorApp.addListener('backButton', () => {
      handleBackStep();
    })
      .then((handle) => {
        if (disposed) {
          void handle.remove();
        } else {
          listenerHandle = handle;
        }
      })
      .catch(() => {
        // Ignore plugin registration errors outside Capacitor runtime
      });

    return () => {
      disposed = true;
      if (listenerHandle) {
        void listenerHandle.remove();
      }
      clearExitArming();
    };
  }, [handleBackStep, clearExitArming]);

  // Browser / PWA history popstate fallback (web only)
  useEffect(() => {
    if (isRunningCapacitorNative()) return;

    pushGuardState();

    const handleUserGesture = () => {
      if (Date.now() >= exitArmedUntilRef.current) {
        pushGuardState();
      }
    };

    const handlePopState = () => {
      guardActiveRef.current = false;
      const shouldKeepGuard = handleBackStep();
      if (shouldKeepGuard && Date.now() >= exitArmedUntilRef.current) {
        pushGuardState();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      clearExitArming();
    };
  }, [pushGuardState, handleBackStep, clearExitArming]);

  return (
    <BackNavigationContext.Provider value={{ register, unregister, hasActiveHandlers }}>
      {children}
    </BackNavigationContext.Provider>
  );
};

export function useHasActiveBackHandlers(): boolean {
  const ctx = useContext(BackNavigationContext);
  return Boolean(ctx?.hasActiveHandlers);
}

export function useRegisterBackHandler(
  active: boolean,
  onBack: () => void,
  priority = 50
) {
  const ctx = useContext(BackNavigationContext);
  const id = useId();
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!ctx || !active) return;
    ctx.register(id, priority, () => onBackRef.current());
    return () => {
      ctx.unregister(id);
    };
  }, [ctx, id, active, priority]);
}
