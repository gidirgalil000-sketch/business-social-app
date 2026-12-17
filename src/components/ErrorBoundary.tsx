import React from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import appBrandIcon from '../../assets/icon-only.png';
import { logSystemError } from '../services/firebaseService';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  logoFailed: boolean;
  retryKey: number;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  contextLabel?: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      logoFailed: false,
      retryKey: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    let parsedMessage = error?.message || 'حدث خطأ غير متوقع';
    try {
      const parsed = JSON.parse(parsedMessage);
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        parsedMessage = parsed.error;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      errorMessage: parsedMessage,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const stackSnippet =
      typeof errorInfo?.componentStack === 'string'
        ? errorInfo.componentStack.trim().split('\n').slice(0, 3).join(' | ')
        : '';
    const detailError = stackSnippet
      ? `${error?.message || String(error)} (${stackSnippet})`
      : error;

    void logSystemError({
      operation: this.props.contextLabel || 'خطأ في واجهة التطبيق (UI Crash)',
      error: detailError,
      source: 'ui',
    });
  }

  private handleRetry = () => {
    if (this.props.onDismiss) {
      this.setState((prev) => ({
        hasError: false,
        errorMessage: '',
        retryKey: prev.retryKey + 1,
      }));
      this.props.onDismiss();
      return;
    }

    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      retryKey: prev.retryKey + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      const activeDir =
        typeof document !== 'undefined' && document.documentElement?.dir === 'ltr'
          ? 'ltr'
          : 'rtl';
      return (
        <div
          dir={activeDir}
          className="fixed inset-0 z-[80] min-h-dvh w-full bg-[#FAFAFA] dark:bg-[#121212] flex items-center justify-center p-6"
        >
          <div className="w-full max-w-[380px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-7 shadow-xl border border-neutral-100 dark:border-neutral-800 text-center space-y-5">
            <div className="flex flex-col items-center gap-2.5">
              {!this.state.logoFailed ? (
                <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-md border border-neutral-100 dark:border-neutral-700 bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] mx-auto">
                  <img
                    src={appBrandIcon}
                    alt="شعار التطبيق"
                    className="w-full h-full object-cover select-none"
                    draggable={false}
                    onError={() => this.setState({ logoFailed: true })}
                  />
                </div>
              ) : (
                <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white flex items-center justify-center shadow-md">
                  <ShieldAlert className="w-8 h-8" />
                </div>
              )}
              <span className="text-xs font-extrabold tracking-wide text-[#FB176C]">
                بزنس
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-base font-extrabold text-neutral-900 dark:text-white leading-relaxed">
                حدث خلل تقني بسيط، تم إبلاغ الفريق التقني تلقائياً
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                نعتذر عن هذا الإزعاج، يمكنك استئناف استخدام التطبيق فوراً من الزر أدناه.
              </p>
            </div>

            <button
              type="button"
              onClick={this.handleRetry}
              className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 active:scale-[0.98] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-[#FB176C]/20"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{this.props.dismissLabel || 'إعادة المحاولة الآن'}</span>
            </button>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
