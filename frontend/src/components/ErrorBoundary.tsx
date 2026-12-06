import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected UI error.' };
  }

  componentDidCatch(error: Error) {
    console.error('[ECHOSENSE] Uncaught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] text-[#15171A] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2DFD7] rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A93520]">
              Something went wrong
            </div>
            <h1 className="text-[20px] font-semibold">We hit a rendering snag.</h1>
            <p className="text-[13px] text-[#5C6166] leading-relaxed">{this.state.message}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-[#173B34] text-white hover:bg-[#0F2A24]"
              >
                Reload page
              </button>
              <a
                href="/"
                className="px-4 py-2 rounded-lg text-[13px] font-medium border border-[#D4D0C6] text-[#15171A]"
              >
                Return home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
