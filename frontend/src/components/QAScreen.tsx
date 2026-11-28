// QAScreen – Screen 4: grounded chat with suggested questions
import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Trash2, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { ChatMessage } from './ChatMessage';
import { Banner } from './Banner';
import { notesStats } from '../lib/utils';
import { askQuestion } from '../api/client';
import type { ExtractedNotes, ChatMessage as ChatMsg } from '../types';

interface Props {
  notes: ExtractedNotes;      // the SAVED/reviewed notes used as ground truth
  imageB64: string | null;
  chatHistory: ChatMsg[];
  onHistoryChange: (history: ChatMsg[]) => void;
  hasUnsavedEdits: boolean;   // notes were edited after last save
  unconfirmedCount: number;
}

export function QAScreen({
  notes, imageB64, chatHistory, onHistoryChange, hasUnsavedEdits, unconfirmedCount,
}: Props) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { total, confirmed } = notesStats(notes);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  const sendQuestion = useCallback(
    async (question: string) => {
      if (!question.trim() || loading) return;
      setInput('');
      setLoading(true);
      setPendingQuestion(question.trim());

      const userMsg: ChatMsg = { role: 'user', content: question.trim() };
      const history = [...chatHistory, userMsg];
      onHistoryChange(history);

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const ans = await askQuestion(
          question.trim(),
          notes,
          imageB64,
          chatHistory.filter((m) => !m.error),
          ctrl.signal
        );
        const reply: ChatMsg = {
          role: 'assistant',
          content: ans.answer,
          confidence: ans.confidence,
          answerable_from_board: ans.answerable_from_board,
          missing_context: ans.missing_context,
          evidence: ans.evidence,
          reasoning_steps: ans.reasoning_steps,
          how_to_verify: ans.how_to_verify,
        };
        onHistoryChange([...history, reply]);
      } catch (err: unknown) {
        if ((err as Error).name === 'AbortError') return; // cancelled
        const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
        const reply: ChatMsg = { role: 'assistant', content: '', error: msg };
        onHistoryChange([...history, reply]);
      } finally {
        setLoading(false);
        setPendingQuestion(null);
        abortRef.current = null;
        textareaRef.current?.focus();
      }
    },
    [chatHistory, imageB64, loading, notes, onHistoryChange]
  );

  const handleRetry = (idx: number) => {
    // Find the user message before this error
    const userMsg = chatHistory.slice(0, idx).reverse().find((m) => m.role === 'user');
    if (userMsg) {
      const trimmed = chatHistory.slice(0, idx - 1); // remove the failed assistant msg and the user msg
      onHistoryChange(trimmed);
      sendQuestion(userMsg.content);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(input);
    }
  };

  const clearChat = () => onHistoryChange([]);

  const setFeedback = (idx: number, val: 'helpful' | 'not_helpful') => {
    const updated = [...chatHistory];
    updated[idx] = { ...updated[idx], feedback: val };
    onHistoryChange(updated);
  };

  return (
    <div className="flex flex-col h-full max-w-3xl mx-auto px-4 pt-4 pb-6 w-full">
      {/* Banners */}
      {hasUnsavedEdits && (
        <Banner variant="amber">
          You edited the notes after saving. Answers still use the <strong>last saved version</strong>.
        </Banner>
      )}
      {unconfirmedCount > 0 && (
        <Banner variant="amber">
          <strong>Notice:</strong> {unconfirmedCount} of {total} notes are unconfirmed. Answers may rely on handwriting the AI misread.
        </Banner>
      )}

      {/* Top bar */}
      <div className="flex items-start justify-between gap-4 mb-3 flex-wrap">
        {/* Collapsible board context */}
        <button
          onClick={() => setBoardOpen((o) => !o)}
          className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text transition-colors font-medium"
          aria-expanded={boardOpen}
        >
          {boardOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          Whiteboard and notes used for answers
        </button>
        <button
          onClick={clearChat}
          disabled={chatHistory.length === 0}
          className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-red-600 transition-colors disabled:opacity-40"
          aria-label="Clear chat history"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear chat
        </button>
      </div>

      {boardOpen && (
        <div className="bg-surface border border-border rounded-xl p-4 mb-4 flex gap-4">
          {imageB64 && (
            <img
              src={`data:image/jpeg;base64,${imageB64}`}
              alt="Whiteboard thumbnail"
              className="w-24 h-16 object-cover rounded-lg border border-border flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0 text-xs text-text-secondary overflow-hidden">
            <p className="font-semibold text-text mb-1 truncate">{notes.title}</p>
            <p>{notes.equations.length} equations · {notes.key_terms.length} key terms · {notes.diagram_notes.length} diagrams · {notes.other_notes.length} other notes</p>
            <p className="mt-1">{confirmed}/{total} items confirmed</p>
          </div>
        </div>
      )}

      {/* Suggested starter questions */}
      {chatHistory.length === 0 && notes.suggested_questions.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-semibold text-text-secondary mb-2">Suggested questions</p>
          <div className="flex flex-wrap gap-2">
            {notes.suggested_questions.map((q, i) => (
              <button
                key={i}
                onClick={() => sendQuestion(q)}
                disabled={loading}
                className="text-xs bg-primary/8 hover:bg-primary/15 border border-primary/20 text-primary rounded-full px-3 py-1.5 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat history */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-1" aria-live="polite" aria-label="Chat history">
        {chatHistory.length === 0 && !loading && (
          <p className="text-sm text-text-secondary text-center py-10">
            Ask a question about the whiteboard. Answers are grounded in your notes and the photo.
          </p>
        )}

        {chatHistory.map((msg, i) => (
          <ChatMessage
            key={i}
            message={msg}
            onFeedback={msg.role === 'assistant' ? (v) => setFeedback(i, v) : undefined}
            onRetry={msg.error ? () => handleRetry(i) : undefined}
          />
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex gap-3 mb-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            </div>
            <div className="bg-white border border-border rounded-2xl rounded-tl-sm shadow-card px-4 py-3 flex items-center gap-2">
              <span className="text-sm text-text-secondary italic">Reading the board and reasoning…</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Chat input (pinned bottom) */}
      <div className="bg-white border border-border rounded-2xl shadow-card flex items-end gap-2 px-4 py-3">
        <textarea
          ref={textareaRef}
          rows={1}
          className="flex-1 resize-none text-sm text-text focus:outline-none max-h-32 overflow-y-auto leading-relaxed placeholder:text-text-secondary/60"
          placeholder="Ask a question about the whiteboard… (Enter to send, Shift+Enter for new line)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
          aria-label="Question input"
        />
        <button
          onClick={() => sendQuestion(input)}
          disabled={loading || !input.trim()}
          className="flex-shrink-0 bg-primary hover:bg-primary-hover disabled:opacity-40 text-white w-8 h-8 rounded-xl flex items-center justify-center transition-colors"
          aria-label="Send question"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      <p className="text-center text-xs text-text-secondary mt-2">
        Ask about the whiteboard. This is an AI – verify important answers.
      </p>
    </div>
  );
}
