import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected UI error.' };
  }

  componentDidCatch(error, info) {
    console.error('Scoutly UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#090D18] text-[#0F172A] dark:text-[#F8FAFC] p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] p-6 text-center space-y-4">
            <div className="w-10 h-10 mx-auto rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold">Something went wrong</h1>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">{this.state.message}</p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#635BDB] dark:bg-[#7567F8] text-white text-xs font-semibold inline-flex items-center space-x-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
