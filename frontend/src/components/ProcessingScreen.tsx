// ProcessingScreen – Screen 2: honest progress (Uploading -> Reading the board) with elapsed timer
import { useEffect, useRef, useState } from 'react';
import { Sparkles, XCircle, Loader2, Check } from 'lucide-react';

interface Props {
  stage: 'uploading' | 'reading';
  error: string | null;
  onCancel: () => void;
  onRetry: () => void;
  onDifferentPhoto: () => void;
}

export function ProcessingScreen({ stage, error, onCancel, onRetry, onDifferentPhoto }: Props) {
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  const [elapsed, setElapsed] = useState(0);

  // Elapsed seconds counter while processing
  useEffect(() => {
    if (error) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [error]);

  // ESC key cancels
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') cancelRef.current(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="flex items-start justify-center min-h-[70vh] px-6 pt-16">
      <div className="bg-white border border-border rounded-card shadow-card w-full max-w-sm p-8">
        {/* Icon */}
        <div className="flex justify-center mb-5">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center ${error ? 'bg-red-100' : 'bg-primary/10'}`}>
            {error
              ? <XCircle className="w-7 h-7 text-red-500" />
              : <Sparkles className="w-7 h-7 text-primary animate-pulse" />
            }
          </div>
        </div>

        <h2 className="text-center font-semibold text-text mb-1">
          {error ? 'Something went wrong' : 'Reading your whiteboard…'}
        </h2>
        {!error && (
          <p className="text-center text-xs text-text-secondary mb-6">
            This usually takes 5–15 seconds · {elapsed}s elapsed
          </p>
        )}

        {/* Honest 2-stage indicator */}
        <ol className="space-y-3 mb-6" aria-label="Processing progress">
          <li className="flex items-center gap-3">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
              stage === 'reading' ? 'bg-emerald-500' : 'bg-primary'
            }`}>
              {stage === 'reading'
                ? <Check className="w-3.5 h-3.5 text-white" />
                : <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />}
            </span>
            <span className={`text-sm font-medium ${stage === 'reading' ? 'text-emerald-700' : 'text-text'}`}>
              Uploading photo
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
              error ? 'bg-red-500' : stage === 'reading' ? 'bg-primary' : 'bg-border'
            }`}>
              {error
                ? <XCircle className="w-3.5 h-3.5 text-white" />
                : stage === 'reading'
                ? <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                : <span className="w-2 h-2 rounded-full bg-text-secondary/40" />}
            </span>
            <span className={`text-sm font-medium ${stage === 'reading' && !error ? 'text-text' : 'text-text-secondary'}`}>
              Reading the board
            </span>
          </li>
        </ol>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-3 mb-5">
            <p className="text-sm text-red-700 leading-relaxed">{error}</p>
          </div>
        )}

        {error ? (
          <div className="flex flex-col gap-2">
            <button
              onClick={onRetry}
              className="bg-primary hover:bg-primary-hover text-white w-full py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Try again
            </button>
            <button
              onClick={onDifferentPhoto}
              className="border border-border text-text-secondary hover:text-text w-full py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Upload a different photo
            </button>
          </div>
        ) : (
          <button
            onClick={onCancel}
            className="border border-border text-text-secondary hover:text-text w-full py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Cancel (Esc)
          </button>
        )}
      </div>
    </div>
  );
}
