// QAScreen – Screen 4: fixed header + input, single scrollable message list
import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Trash2, ChevronDown, ChevronUp, Loader2, AlertTriangle, Download } from 'lucide-react';
import { ChatMessage } from './ChatMessage';
import { Banner } from './Banner';
import { notesStats } from '../lib/utils';
import { askQuestion, exportNotes } from '../api/client';
import type { ExtractedNotes, ChatMessage as ChatMsg } from '../types';

interface Props {
  notes: ExtractedNotes;
  imageB64: string | null;
  chatHistory: ChatMsg[];
  onHistoryChange: (history: ChatMsg[]) => void;
  unconfirmedCount: number;
  onBackToNotes: () => void;
}

export function QAScreen({
  notes, imageB64, chatHistory, onHistoryChange, unconfirmedCount, onBackToNotes,
}: Props) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { total, confirmed } = notesStats(notes);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [chatHistory, loading]);

  const sendQuestion = useCallback(
    async (question: string, baseHistory?: ChatMsg[]) => {
      const trimmedQ = question.trim();
      if (!trimmedQ || loading) return;

      const priorHistory = baseHistory ?? chatHistory;
      setInput('');
      setLoading(true);

      const userMsg: ChatMsg = { role: 'user', content: trimmedQ };
      const nextHistory = [...priorHistory, userMsg];
      onHistoryChange(nextHistory);

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const ans = await askQuestion(
          trimmedQ,
          notes,
          imageB64,
          priorHistory.filter((m) => !m.error),
          ctrl.signal
        );
        const reply: ChatMsg = {
          role: 'assistant',
          response_type: ans.response_type ?? 'board',
          content: ans.answer,
          confidence: ans.confidence,
          answerable_from_board: ans.answerable_from_board,
          missing_context: ans.missing_context,
          evidence: ans.evidence,
          reasoning_steps: ans.reasoning_steps,
          how_to_verify: ans.how_to_verify,
        };
        onHistoryChange([...nextHistory, reply]);
      } catch (err: unknown) {
        if ((err as Error).name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
        const reply: ChatMsg = { role: 'assistant', content: '', error: msg };
        onHistoryChange([...nextHistory, reply]);
      } finally {
        setLoading(false);
        abortRef.current = null;
        textareaRef.current?.focus();
      }
    },
    [chatHistory, imageB64, loading, notes, onHistoryChange]
  );

  // Retry removes the failed assistant turn and the user turn before it, then re-sends once
  const handleRetry = (failedAssistantIdx: number) => {
    let userIdx = -1;
    for (let i = failedAssistantIdx - 1; i >= 0; i--) {
      if (chatHistory[i].role === 'user') {
        userIdx = i;
        break;
      }
    }
    if (userIdx === -1) return;
    const questionText = chatHistory[userIdx].content;
    const baseHistory = chatHistory.slice(0, userIdx);
    sendQuestion(questionText, baseHistory);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(input);
    }
  };

  const setFeedback = (idx: number, val: 'helpful' | 'not_helpful') => {
    const updated = [...chatHistory];
    updated[idx] = { ...updated[idx], feedback: val };
    onHistoryChange(updated);
  };

  const handleExport = async () => {
    setExportError(null);
    try {
      await exportNotes(notes);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not download text file.');
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 max-w-3xl mx-auto px-4 pt-3 pb-4 w-full overflow-hidden">
      {/* Fixed top bar */}
      <div className="flex-shrink-0 space-y-2 mb-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            onClick={() => setBoardOpen((o) => !o)}
            className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text transition-colors font-medium truncate max-w-[60%]"
            aria-expanded={boardOpen}
          >
            {boardOpen ? <ChevronUp className="w-3.5 h-3.5 flex-shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" />}
            <span className="truncate">Board: {notes.title || 'Whiteboard Notes'}</span>
            <span className="text-text-secondary/60 flex-shrink-0">({confirmed}/{total} confirmed)</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={handleExport}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary-hover font-medium transition-colors"
              aria-label="Download notes as plain text"
            >
              <Download className="w-3.5 h-3.5" /> Download notes (.txt)
            </button>
            <button
              onClick={() => onHistoryChange([])}
              disabled={chatHistory.length === 0}
              className="flex items-center gap-1 text-xs text-text-secondary hover:text-red-600 transition-colors disabled:opacity-40"
              aria-label="Clear chat history"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear chat
            </button>
          </div>
        </div>

        {exportError && (
          <Banner variant="red">
            <span>{exportError}</span>
          </Banner>
        )}

        {boardOpen && (
          <div className="bg-white border border-border rounded-xl p-3 flex gap-3 shadow-card">
            {imageB64 && (
              <img
                src={`data:image/jpeg;base64,${imageB64}`}
                alt="Whiteboard thumbnail"
                className="w-20 h-14 object-cover rounded-lg border border-border flex-shrink-0"
              />
            )}
            <div className="flex-1 min-w-0 text-xs text-text-secondary">
              <p className="font-semibold text-text truncate">{notes.title}</p>
              <p className="mt-0.5">
                {notes.equations.length} equations · {notes.key_terms.length} key terms · {notes.diagram_notes.length} diagrams · {notes.other_notes.length} other
              </p>
              <p className="mt-0.5">{confirmed}/{total} items confirmed</p>
            </div>
          </div>
        )}

        {unconfirmedCount > 0 && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800"
          >
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-amber-600" />
              {unconfirmedCount} note{unconfirmedCount !== 1 ? 's' : ''} unconfirmed. Answers may be less reliable.
            </span>
            <button
              onClick={onBackToNotes}
              className="font-medium text-amber-900 underline hover:no-underline flex-shrink-0"
            >
              Review notes →
            </button>
          </div>
        )}
      </div>

      {/* ONLY scrollable area: chat message list */}
      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto pr-1 py-2"
        aria-live="polite"
        aria-label="Chat history"
        data-testid="chat-message-list"
      >
        {chatHistory.length === 0 && !loading && (
          <div className="text-center py-10 px-4">
            <p className="text-sm font-medium text-text mb-1">Ask anything about this whiteboard</p>
            <p className="text-xs text-text-secondary">
              Answers are grounded in your reviewed notes and the board photo. Pick a starter question below or type your own.
            </p>
          </div>
        )}

        {chatHistory.map((msg, i) => (
          <ChatMessage
            key={i}
            message={msg}
            onFeedback={msg.role === 'assistant' ? (v) => setFeedback(i, v) : undefined}
            onRetry={msg.error ? () => handleRetry(i) : undefined}
          />
        ))}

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
      </div>

      {/* Fixed bottom: suggested starter chips (above input until first message) + chat input */}
      <div className="flex-shrink-0 pt-2">
        {chatHistory.length === 0 && notes.suggested_questions.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {notes.suggested_questions.map((q, i) => (
              <button
                key={i}
                onClick={() => sendQuestion(q)}
                disabled={loading}
                className="text-xs bg-primary/10 hover:bg-primary/15 border border-primary/20 text-primary rounded-full px-3 py-1.5 transition-colors disabled:opacity-50 text-left"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div className="bg-white border border-border rounded-2xl shadow-card flex items-end gap-2 px-4 py-2.5">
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

        <p className="text-center text-xs text-text-secondary mt-1.5">
          BoardWise AI is an AI tool — verify important answers.
        </p>
      </div>
    </div>
  );
}
