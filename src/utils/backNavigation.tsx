import React, { createContext, useContext, useEffect, useRef, useId, useCallback } from 'react';
import { MainTab } from '../types/app';

interface BackHandlerEntry {
  id: string;
  priority: number;
  order: number;
  onBack: () => void;
}

interface BackNavigationContextValue {
  register: (id: string, priority: number, onBack: () => void) => void;
  unregister: (id: string) => void;
}

const BackNavigationContext = createContext<BackNavigationContextValue | null>(null);

interface BackNavigationProviderProps {
  activeTab: MainTab;
  onReturnToNearby: () => void;
  onShowExitToast: () => void;
  children: React.ReactNode;
}

export const BackNavigationProvider: React.FC<BackNavigationProviderProps> = ({
  activeTab,
  onReturnToNearby,
  onShowExitToast,
  children,
}) => {
  const handlersRef = useRef<BackHandlerEntry[]>([]);
  const orderCounterRef = useRef(0);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const onReturnToNearbyRef = useRef(onReturnToNearby);
  onReturnToNearbyRef.current = onReturnToNearby;
  const onShowExitToastRef = useRef(onShowExitToast);
  onShowExitToastRef.current = onShowExitToast;

  const guardActiveRef = useRef(false);
  const exitArmedUntilRef = useRef(0);
  const rearmTimerRef = useRef<number | null>(null);

  const pushGuardState = useCallback(() => {
    if (guardActiveRef.current) return;
    try {
      window.history.pushState({ __bizGuard: true }, '', window.location.href);
      guardActiveRef.current = true;
    } catch {
      // Ignore history restriction errors
    }
  }, []);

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
      pushGuardState();
    },
    [pushGuardState]
  );

  const unregister = useCallback((id: string) => {
    handlersRef.current = handlersRef.current.filter((h) => h.id !== id);
  }, []);

  // Push guard whenever user switches away from root tab or interacts with the app
  useEffect(() => {
    if (activeTab !== 'nearby') {
      pushGuardState();
    }
  }, [activeTab, pushGuardState]);

  useEffect(() => {
    pushGuardState();

    const handleUserGesture = () => {
      if (Date.now() >= exitArmedUntilRef.current) {
        pushGuardState();
      }
    };

    const handlePopState = () => {
      // Browser just popped our guard entry
      guardActiveRef.current = false;

      // 1. If any modal, overlay, chat thread, or sub-screen is open -> close the topmost one
      if (handlersRef.current.length > 0) {
        const sorted = [...handlersRef.current].sort((a, b) =>
          b.priority !== a.priority ? b.priority - a.priority : b.order - a.order
        );
        const top = sorted[0];
        if (top) {
          top.onBack();
          pushGuardState();
          return;
        }
      }

      // 2. If on another main tab -> navigate back to 'nearby'
      if (activeTabRef.current !== 'nearby') {
        onReturnToNearbyRef.current();
        pushGuardState();
        return;
      }

      // 3. Already at 'nearby' root: check 2-second double-back exit confirmation
      const now = Date.now();
      if (now < exitArmedUntilRef.current) {
        // User pressed back twice within 2 seconds -> allow natural exit
        if (rearmTimerRef.current !== null) {
          window.clearTimeout(rearmTimerRef.current);
          rearmTimerRef.current = null;
        }
        return;
      }

      // First back press at root -> show subtle bottom message for 2s & arm exit
      exitArmedUntilRef.current = now + 2000;
      onShowExitToastRef.current();
      if (rearmTimerRef.current !== null) {
        window.clearTimeout(rearmTimerRef.current);
      }
      rearmTimerRef.current = window.setTimeout(() => {
        exitArmedUntilRef.current = 0;
        rearmTimerRef.current = null;
        pushGuardState();
      }, 2050);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      if (rearmTimerRef.current !== null) {
        window.clearTimeout(rearmTimerRef.current);
      }
    };
  }, [pushGuardState]);

  return (
    <BackNavigationContext.Provider value={{ register, unregister }}>
      {children}
    </BackNavigationContext.Provider>
  );
};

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
