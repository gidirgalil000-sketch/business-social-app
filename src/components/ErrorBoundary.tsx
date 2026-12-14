import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isFirestorePermissionError: boolean;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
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
      isFirestorePermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message || 'حدث خطأ غير متوقع';
    let isPerm = false;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        isPerm = parsed.error.toLowerCase().includes('permission');
        parsedMessage = isPerm
          ? `خطأ في صلاحيات الوصول لقاعدة البيانات (${parsed.operationType}: ${parsed.path || ''})`
          : parsed.error;
      }
    } catch {
      // Plain error message
    }
    return {
      hasError: true,
      errorMessage: parsedMessage,
      isFirestorePermissionError: isPerm,
    };
  }

  render() {
    if (this.state.hasError) {
      const activeDir =
        typeof document !== 'undefined' && document.documentElement?.dir === 'rtl' ? 'rtl' : 'ltr';
      return (
        <div
          dir={activeDir}
          className="fixed inset-0 z-[70] min-h-dvh w-full bg-neutral-50 dark:bg-[#121212] flex items-center justify-center p-6"
        >
          <div className="w-full max-w-[380px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-6 shadow-xl border border-neutral-100 dark:border-neutral-800 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#FF4D4F] flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white">
              {this.state.isFirestorePermissionError
                ? 'تعذّر إتمام العملية في السحابة'
                : 'حدث خطأ غير متوقع'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => {
                if (this.props.onDismiss) {
                  this.setState({
                    hasError: false,
                    errorMessage: '',
                    isFirestorePermissionError: false,
                  });
                  this.props.onDismiss();
                } else {
                  window.location.reload();
                }
              }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{this.props.dismissLabel || 'إعادة تحميل التطبيق'}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
