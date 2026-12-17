import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Permission or data error (${parsed.operationType} on ${parsed.path}): ${parsed.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F7FF] dark:bg-[#0E0D16] p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#171525] border border-slate-200 dark:border-[#26233A] rounded-2xl p-8 shadow-sm">
            <h2 className="text-xl font-bold text-[#24213A] dark:text-[#F4F3FF] mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 break-words">
              {friendly}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#6C4CF1] text-white text-sm font-medium hover:bg-[#5B3CE0] transition-colors cursor-pointer"
            >
              Reload ReplyWala
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
