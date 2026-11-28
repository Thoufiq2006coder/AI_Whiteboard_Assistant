// ProcessingScreen – Screen 2: honest step-by-step progress with AbortController support
import { useEffect, useRef } from 'react';
import { Sparkles, XCircle } from 'lucide-react';
import { StepChecklist } from './StepChecklist';
import type { Step } from './StepChecklist';

interface Props {
  steps: Step[];
  error: string | null;
  onCancel: () => void;
  onRetry: () => void;
  onDifferentPhoto: () => void;
}

export function ProcessingScreen({ steps, error, onCancel, onRetry, onDifferentPhoto }: Props) {
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;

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
              : <Sparkles className={`w-7 h-7 text-primary ${!error && steps.some(s => s.status === 'active') ? 'animate-pulse' : ''}`} />
            }
          </div>
        </div>

        <h2 className="text-center font-semibold text-text mb-1">
          {error ? 'Something went wrong' : 'Analyzing your whiteboard…'}
        </h2>
        {!error && (
          <p className="text-center text-xs text-text-secondary mb-6">
            This usually takes 5–15 seconds
          </p>
        )}

        {/* Steps */}
        <div className="mb-6">
          <StepChecklist steps={steps} />
        </div>

        {/* Error display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-5">
            <p className="text-sm text-red-700 leading-relaxed">{error}</p>
          </div>
        )}

        {/* Actions */}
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
