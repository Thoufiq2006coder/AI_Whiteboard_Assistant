// ChatMessage – single chat bubble (user or assistant)
import { useState, Fragment } from 'react';
import { ChevronDown, ChevronUp, Sparkles, ThumbsUp, ThumbsDown, BookOpen } from 'lucide-react';
import { InlineMath, BlockMath } from 'react-katex';
import 'katex/dist/katex.min.css';
import { ConfidencePill } from './ConfidencePill';
import { Banner } from './Banner';
import { splitMathSegments } from '../lib/richText';
import type { ChatMessage as ChatMsg } from '../types';

interface Props {
  message: ChatMsg;
  onFeedback?: (val: 'helpful' | 'not_helpful') => void;
  onRetry?: () => void;
}

/** Renders inline bold (**...**) and italic (*...*) inside plain text spans. */
function InlineMarkdown({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <strong key={i} className="font-semibold text-text">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** Renders a line or paragraph with inline/block LaTeX and basic Markdown. */
function RichLine({ text }: { text: string }) {
  const segments = splitMathSegments(text);
  return (
    <>
      {segments.map((seg, i) => {
        if (seg.type === 'block-math') {
          return (
            <div key={i} className="my-2 overflow-x-auto">
              <BlockMath
                math={seg.value}
                renderError={() => <code className="text-xs font-mono bg-surface px-1.5 py-0.5 rounded">{`$$${seg.value}$$`}</code>}
              />
            </div>
          );
        }
        if (seg.type === 'inline-math') {
          return (
            <InlineMath
              key={i}
              math={seg.value}
              renderError={() => <code className="text-xs font-mono bg-surface px-1 py-0.5 rounded">{`$${seg.value}$`}</code>}
            />
          );
        }
        return <InlineMarkdown key={i} text={seg.value} />;
      })}
    </>
  );
}

/** Renders paragraphs, line breaks, bullet lists, and LaTeX math safely. */
export function RichText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: Array<{ kind: 'list'; items: string[] } | { kind: 'para'; lines: string[] }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
    if (bulletMatch) {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'list') {
        last.items.push(bulletMatch[1]);
      } else {
        blocks.push({ kind: 'list', items: [bulletMatch[1]] });
      }
    } else if (line.trim() === '') {
      // Blank line starts a new paragraph
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'para' && last.lines.length > 0) {
        blocks.push({ kind: 'para', lines: [] });
      }
    } else {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === 'para') {
        last.lines.push(line);
      } else {
        blocks.push({ kind: 'para', lines: [line] });
      }
    }
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed text-text">
      {blocks.map((block, idx) => {
        if (block.kind === 'list') {
          return (
            <ul key={idx} className="list-disc list-inside space-y-1 pl-1">
              {block.items.map((item, j) => (
                <li key={j}><RichLine text={item} /></li>
              ))}
            </ul>
          );
        }
        if (block.lines.length === 0) return null;
        return (
          <p key={idx}>
            {block.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <RichLine text={l} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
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

  const responseType = message.response_type ?? 'board';
  const isSmalltalk = responseType === 'smalltalk';
  const isRelatedConcept = responseType === 'related_concept';
  const isOffTopic = responseType === 'off_topic';
  const showMissingBanner =
    message.answerable_from_board === false &&
    !isSmalltalk &&
    !isRelatedConcept &&
    !isOffTopic;

  // Assistant message
  return (
    <div className="flex gap-3 mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <Sparkles className="w-4 h-4 text-white" />
      </div>

      <div className="flex-1 min-w-0">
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

        {!message.error && (
          <div className="bg-white border border-border rounded-2xl rounded-tl-sm shadow-card px-4 py-3 border-l-4 border-l-primary/30">
            {/* Smalltalk: render text only, no badges/panels/verify/feedback */}
            {!isSmalltalk && (message.confidence || isRelatedConcept) && (
              <div className="mb-2 flex items-center gap-2 flex-wrap">
                {message.confidence && <ConfidencePill confidence={message.confidence} />}
                {isRelatedConcept && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                    General knowledge, not from the board
                  </span>
                )}
              </div>
            )}

            {showMissingBanner && (
              <Banner variant="amber">
                <span>
                  <strong>Not on the board:</strong> This question can't be fully answered from the whiteboard alone.
                  {message.missing_context && <> Missing: {message.missing_context}</>}
                </span>
              </Banner>
            )}

            {!isSmalltalk && !isOffTopic && message.confidence === 'Low' && (
              <Banner variant="red">
                ⚠️ <span><strong>Low confidence.</strong> The board is unclear for this question. Verify with your textbook or teacher before relying on it.</span>
              </Banner>
            )}

            <RichText text={message.content} />

            {!isSmalltalk && ((message.evidence?.length ?? 0) > 0 || (message.reasoning_steps?.length ?? 0) > 0) && (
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
                          {message.evidence!.map((e, i) => <li key={i}><RichLine text={e} /></li>)}
                        </ul>
                      </div>
                    )}
                    {(message.reasoning_steps?.length ?? 0) > 0 && (
                      <div>
                        <p className="font-semibold text-text-secondary mb-1">Reasoning steps</p>
                        <ol className="list-decimal list-inside space-y-1 text-text-secondary">
                          {message.reasoning_steps!.map((s, i) => <li key={i}><RichLine text={s} /></li>)}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {!isSmalltalk && message.how_to_verify && message.how_to_verify.trim() !== '' && (
              <p className="mt-2 text-xs text-text-secondary italic">
                <span className="font-semibold not-italic">How to verify:</span> <RichLine text={message.how_to_verify} />
              </p>
            )}

            {!isSmalltalk && (
              !message.feedback ? (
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
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
