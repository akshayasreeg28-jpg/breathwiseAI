import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this view.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Access was restricted by security rules. Please verify you are signed in with your verified Google account.';
      }
      return (
        <div className="min-h-screen bg-[#F5F8F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#164E3B]/15 p-8 shadow-sm text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E76F51]/15 text-[#E76F51] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-semibold text-[#202B27] mb-2">Unable to complete request</h2>
            <p className="text-sm text-[#5A6B64] mb-6 leading-relaxed">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-medium hover:bg-[#123F30] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
