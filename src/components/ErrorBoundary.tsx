import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#061812] p-6 text-[#F4EFE6]"
        >
          <div className="max-w-md rounded-2xl border border-[#C8A24E]/40 bg-[#0B261D] p-7 text-center">
            <h1 className="font-amiri text-2xl font-bold text-[#E4CA88]">
              تنبيه من منصة المهر
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#CFC7B7]">
              تعذر إتمام أحد العمليات مؤقتاً. يمكنك إعادة تحميل الصفحة للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-[#C8A24E] px-5 py-2.5 text-sm font-bold text-[#061812]"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
