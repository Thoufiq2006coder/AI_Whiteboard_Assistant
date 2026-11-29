// App.tsx – Main application orchestrator
// State-driven single-page app: upload → processing → notes / qa / about

import { useState, useEffect, useRef, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { UploadScreen } from './components/UploadScreen';
import { ProcessingScreen } from './components/ProcessingScreen';
import { NotesScreen } from './components/NotesScreen';
import { QAScreen } from './components/QAScreen';
import { AboutScreen } from './components/AboutScreen';
import { ConfirmReplaceModal } from './components/ConfirmReplaceModal';
import { Banner } from './components/Banner';
import { extractNotes, checkHealth, exportNotes } from './api/client';
import { notesStats } from './lib/utils';
import {
  loadNotesFromStorage,
  saveNotesToStorage,
  loadChatFromStorage,
  saveChatToStorage,
  loadImageFromStorage,
  saveImageToStorage,
  clearAllBoardStorage,
} from './lib/storage';
import type { ExtractedNotes, ChatMessage, AppScreen } from './types';

type FailureKind = 'backend_unreachable' | 'missing_key' | null;
type ScreenState = AppScreen | 'about';

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [notes, setNotes] = useState<ExtractedNotes | null>(() => loadNotesFromStorage());
  const [screen, setScreen] = useState<ScreenState>(() => (loadNotesFromStorage() ? 'notes' : 'upload'));
  const [failure, setFailure] = useState<FailureKind>(null);
  const [healthChecked, setHealthChecked] = useState(false);

  const [imageB64, setImageB64] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => loadChatFromStorage());
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  // Autosave indicator state
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const isFirstRender = useRef(true);

  // Confirmation modal when replacing an existing board
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  // Processing state
  const [processStage, setProcessStage] = useState<'uploading' | 'reading'>('uploading');
  const [processError, setProcessError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load persisted board image from IndexedDB on mount
  useEffect(() => {
    loadImageFromStorage().then((b64) => {
      if (b64) setImageB64(b64);
    });
  }, []);

  // Health check on mount (ignores AbortError from StrictMode double-mount)
  useEffect(() => {
    let stopped = false;
    let attempts = 0;
    const ctrl = new AbortController();

    const attempt = async () => {
      if (stopped) return;
      attempts += 1;
      try {
        const h = await checkHealth(ctrl.signal);
        if (stopped) return;
        setHealthChecked(true);
        setFailure(h.key_configured ? null : 'missing_key');
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return;
        if (attempts < 5) {
          window.setTimeout(attempt, 500);
        } else if (!stopped) {
          setHealthChecked(true);
          setFailure('backend_unreachable');
        }
      }
    };

    attempt();
    return () => { stopped = true; ctrl.abort(); };
  }, []);

  // Debounced autosave (~400ms) for notes
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (notes === null) return;

    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      const ok = saveNotesToStorage(notes);
      if (ok) {
        setSaveStatus('saved');
        setLastSavedTime(formatTime(new Date()));
      } else {
        setSaveStatus('error');
        setStorageWarning('Browser storage is full or unavailable. Changes are kept in memory only.');
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [notes]);

  // Persist chatHistory whenever it changes
  const handleHistoryChange = useCallback((history: ChatMessage[]) => {
    setChatHistory(history);
    const ok = saveChatToStorage(history);
    if (!ok) {
      setStorageWarning('Could not save chat history to browser storage.');
    }
  }, []);

  const resetToUpload = async () => {
    abortRef.current?.abort();
    await clearAllBoardStorage();
    setNotes(null);
    setImageB64(null);
    setChatHistory([]);
    setScreen('upload');
    setProcessStage('uploading');
    setProcessError(null);
    setPendingFile(null);
    setConfirmReplaceOpen(false);
  };

  const startExtraction = async (file: File) => {
    setPendingFile(file);
    setProcessError(null);
    setProcessStage('reading');
    setScreen('processing');

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const result = await extractNotes(file, ctrl.signal);
      const extracted = result.notes;

      setNotes(extracted);
      setImageB64(result.image_b64);
      setChatHistory([]);
      saveNotesToStorage(extracted);
      saveChatToStorage([]);
      const imgSaved = await saveImageToStorage(result.image_b64);
      if (!imgSaved) {
        setStorageWarning('Board photo could not be cached in browser storage; refreshing may lose the photo.');
      } else {
        setStorageWarning(null);
      }
      setSaveStatus('saved');
      setLastSavedTime(formatTime(new Date()));

      setScreen('notes');
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setProcessError(msg);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setScreen('upload');
    setProcessStage('uploading');
    setProcessError(null);
    setPendingFile(null);
  };

  const handleRetryExtraction = () => {
    if (pendingFile) startExtraction(pendingFile);
  };

  const requestNewBoard = () => {
    if (notes !== null) {
      setConfirmReplaceOpen(true);
    } else {
      resetToUpload();
    }
  };

  // ---- Failure screens ----
  if (!healthChecked) {
    return (
      <div className="h-screen h-dvh overflow-hidden bg-surface flex items-center justify-center">
        <div className="text-text-secondary text-sm">Connecting to BoardWise server…</div>
      </div>
    );
  }

  if (failure === 'backend_unreachable') {
    return (
      <div className="h-screen h-dvh overflow-hidden bg-surface flex items-center justify-center px-6">
        <div className="bg-white border border-border rounded-card shadow-card max-w-md w-full p-8 text-center">
          <div className="text-4xl mb-4">🔌</div>
          <h1 className="font-bold text-lg text-text mb-2">Cannot reach the BoardWise server</h1>
          <p className="text-sm text-text-secondary mb-4">
            Make sure the backend is running. From the project root, run:
          </p>
          <code className="block bg-surface border border-border rounded-lg px-4 py-3 text-xs text-left font-mono mb-5 select-all">
            npm run dev
          </code>
          <button
            onClick={() => { setFailure(null); setHealthChecked(false); window.location.reload(); }}
            className="bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (failure === 'missing_key') {
    return (
      <div className="h-screen h-dvh overflow-hidden bg-surface flex items-center justify-center px-6">
        <div className="bg-white border border-border rounded-card shadow-card max-w-lg w-full p-8">
          <div className="text-4xl mb-4 text-center">🔑</div>
          <h1 className="font-bold text-lg text-text mb-2 text-center">API key needed</h1>
          <p className="text-sm text-text-secondary mb-5 text-center">
            BoardWise AI needs a Google Gemini API key to work. Here's how to set it up:
          </p>
          <ol className="text-sm text-text space-y-3 mb-6 list-decimal list-inside">
            <li>
              Get a free API key from{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                aistudio.google.com/app/apikey
              </a>
            </li>
            <li>
              Open the file{' '}
              <code className="bg-surface border border-border rounded px-1.5 py-0.5 text-xs font-mono">
                backend/.env
              </code>
            </li>
            <li>
              Replace{' '}
              <code className="bg-surface border border-border rounded px-1.5 py-0.5 text-xs font-mono">
                PASTE_YOUR_KEY_HERE
              </code>{' '}
              with your actual key
            </li>
            <li>Save the file and restart the backend server</li>
          </ol>
          <div className="bg-surface border border-border rounded-lg px-4 py-3 text-xs font-mono mb-5">
            GOOGLE_API_KEY=your_api_key
          </div>
          <button
            onClick={() => { setFailure(null); setHealthChecked(false); window.location.reload(); }}
            className="bg-primary hover:bg-primary-hover text-white w-full py-2 rounded-lg text-sm font-medium transition-colors"
          >
            I've added my key – retry
          </button>
        </div>
      </div>
    );
  }

  const { needsReview: unconfirmedCount } = notes ? notesStats(notes) : { needsReview: 0 };

  return (
    <div className="h-screen h-dvh overflow-hidden flex flex-col lg:flex-row bg-surface">
      <Sidebar
        currentScreen={screen}
        hasNotes={notes !== null}
        onNav={(dest) => {
          if (dest === 'upload') {
            requestNewBoard();
          } else if (dest === 'about') {
            setScreen('about');
          } else if (notes) {
            setScreen(dest);
          }
        }}
        onNewBoard={requestNewBoard}
      />

      <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {storageWarning && (
          <div className="px-4 pt-2 flex-shrink-0">
            <Banner variant="amber">
              <span>{storageWarning}</span>
            </Banner>
          </div>
        )}

        {screen === 'upload' && (
          <div className="flex-1 min-h-0 overflow-y-auto" data-testid="screen-scroll-area">
            <UploadScreen onExtract={startExtraction} />
          </div>
        )}

        {screen === 'processing' && (
          <div className="flex-1 min-h-0 overflow-y-auto">
            <ProcessingScreen
              stage={processStage}
              error={processError}
              onCancel={handleCancel}
              onRetry={handleRetryExtraction}
              onDifferentPhoto={handleCancel}
            />
          </div>
        )}

        {screen === 'about' && (
          <div className="flex-1 min-h-0 overflow-y-auto" data-testid="screen-scroll-area">
            <AboutScreen />
          </div>
        )}

        {screen === 'notes' && notes && (
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <NotesScreen
              notes={notes}
              imageB64={imageB64 ?? ''}
              saveStatus={saveStatus}
              lastSavedTime={lastSavedTime}
              onNotesChange={setNotes}
              onContinueToQA={() => setScreen('qa')}
            />
          </div>
        )}

        {screen === 'qa' && notes && (
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <QAScreen
              notes={notes}
              imageB64={imageB64}
              chatHistory={chatHistory}
              onHistoryChange={handleHistoryChange}
              unconfirmedCount={unconfirmedCount}
              onBackToNotes={() => setScreen('notes')}
            />
          </div>
        )}
      </main>

      <ConfirmReplaceModal
        open={confirmReplaceOpen}
        onCancel={() => setConfirmReplaceOpen(false)}
        onDownload={() => { if (notes) exportNotes(notes).catch(() => {}); }}
        onReplace={resetToUpload}
      />
    </div>
  );
}
