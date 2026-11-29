// Top-level ErrorBoundary so unexpected UI errors offer a safe reset
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearAllBoardStorage } from '../lib/storage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BoardWise UI error:', error, info);
  }

  handleReset = async () => {
    await clearAllBoardStorage();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen h-dvh overflow-hidden bg-surface flex items-center justify-center px-6">
          <div className="bg-white border border-border rounded-card shadow-card max-w-md w-full p-8 text-center">
            <div className="text-4xl mb-3">⚠️</div>
            <h1 className="font-bold text-lg text-text mb-2">Something went wrong</h1>
            <p className="text-sm text-text-secondary mb-5">
              BoardWise AI ran into an unexpected display error. Resetting will clear saved board data and reload the app.
            </p>
            <button
              onClick={this.handleReset}
              className="bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Reset app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
