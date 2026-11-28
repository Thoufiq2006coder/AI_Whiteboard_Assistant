// ChatMessage – single chat bubble (user or assistant)
import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, ThumbsUp, ThumbsDown } from 'lucide-react';
import { InlineMath } from 'react-katex';
import 'katex/dist/katex.min.css';
import { ConfidencePill } from './ConfidencePill';
import { Banner } from './Banner';
import type { ChatMessage as ChatMsg } from '../types';

interface Props {
  message: ChatMsg;
  onFeedback?: (val: 'helpful' | 'not_helpful') => void;
  onRetry?: () => void;
}

/** Renders text with inline LaTeX ($...$) support. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const latex = part.slice(1, -1);
          try {
            return <InlineMath key={i} math={latex} />;
          } catch {
            return <span key={i}>{part}</span>;
          }
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export function ChatMessage({ message, onFeedback, onRetry }: Props) {
  const [whyOpen, setWhyOpen] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[80%] bg-indigo-100 text-indigo-900 rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }

  // Assistant message
  return (
    <div className="flex gap-3 mb-4">
      {/* Avatar */}
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <Sparkles className="w-4 h-4 text-white" />
      </div>

      <div className="flex-1 min-w-0">
        {/* Error state */}
        {message.error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl rounded-tl-sm px-4 py-3">
            <p className="text-sm text-red-700 font-medium mb-1">Could not answer</p>
            <p className="text-sm text-red-600">{message.error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="mt-2 text-xs text-red-700 underline hover:no-underline"
              >
                Try again
              </button>
            )}
          </div>
        )}

        {/* Normal answer */}
        {!message.error && (
          <div className="bg-white border border-border rounded-2xl rounded-tl-sm shadow-card px-4 py-3 border-l-4 border-l-primary/30">
            {/* Confidence pill */}
            {message.confidence && (
              <div className="mb-2">
                <ConfidencePill confidence={message.confidence} />
              </div>
            )}

            {/* Not-on-board banner */}
            {message.answerable_from_board === false && (
              <Banner variant="amber">
                <span>
                  <strong>Not on the board:</strong> This question can't be fully answered from the whiteboard alone.
                  {message.missing_context && (
                    <> Missing: {message.missing_context}</>
                  )}
                </span>
              </Banner>
            )}

            {/* Low confidence warning */}
            {message.confidence === 'Low' && (
              <Banner variant="red">
                ⚠️ <span><strong>Low confidence.</strong> The board is unclear for this question. Verify with your textbook or teacher before relying on it.</span>
              </Banner>
            )}

            {/* Answer text */}
            <p className="text-sm leading-relaxed text-text">
              <RichText text={message.content} />
            </p>

            {/* Why this answer? */}
            {((message.evidence?.length ?? 0) > 0 || (message.reasoning_steps?.length ?? 0) > 0) && (
              <div className="mt-3">
                <button
                  className="flex items-center gap-1 text-xs text-primary font-medium hover:text-primary-hover transition-colors"
                  onClick={() => setWhyOpen((o) => !o)}
                  aria-expanded={whyOpen}
                >
                  {whyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  Why this answer?
                </button>
                {whyOpen && (
                  <div className="mt-2 p-3 bg-surface rounded-lg border border-border text-xs space-y-3">
                    {(message.evidence?.length ?? 0) > 0 && (
                      <div>
                        <p className="font-semibold text-text-secondary mb-1">Evidence from the whiteboard</p>
                        <ul className="list-disc list-inside space-y-1 text-text-secondary">
                          {message.evidence!.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      </div>
                    )}
                    {(message.reasoning_steps?.length ?? 0) > 0 && (
                      <div>
                        <p className="font-semibold text-text-secondary mb-1">Reasoning steps</p>
                        <ol className="list-decimal list-inside space-y-1 text-text-secondary">
                          {message.reasoning_steps!.map((s, i) => <li key={i}>{s}</li>)}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* How to verify */}
            {message.how_to_verify && (
              <p className="mt-2 text-xs text-text-secondary italic">
                <span className="font-semibold not-italic">How to verify:</span> {message.how_to_verify}
              </p>
            )}

            {/* Feedback */}
            {!message.feedback ? (
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => onFeedback?.('helpful')}
                  className="flex items-center gap-1 text-xs text-text-secondary hover:text-emerald-700 transition-colors"
                  aria-label="Mark as helpful"
                >
                  <ThumbsUp className="w-3.5 h-3.5" /> Helpful
                </button>
                <button
                  onClick={() => onFeedback?.('not_helpful')}
                  className="flex items-center gap-1 text-xs text-text-secondary hover:text-red-700 transition-colors"
                  aria-label="Mark as not helpful"
                >
                  <ThumbsDown className="w-3.5 h-3.5" /> Not helpful
                </button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-text-secondary italic">Thanks for the feedback.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
