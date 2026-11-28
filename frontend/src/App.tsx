// App.tsx – Main application orchestrator
// State-driven single-page app: upload → processing → notes/qa

import { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { UploadScreen } from './components/UploadScreen';
import { ProcessingScreen } from './components/ProcessingScreen';
import { NotesScreen } from './components/NotesScreen';
import { QAScreen } from './components/QAScreen';
import { Banner } from './components/Banner';
import type { Step } from './components/StepChecklist';
import { extractNotes, checkHealth } from './api/client';
import { persistNotes, loadPersistedNotes, notesStats } from './lib/utils';
import type { ExtractedNotes, ChatMessage, AppScreen } from './types';

// Failure-state screens that need their own full-page UI
type FailureKind =
  | 'backend_unreachable'
  | 'missing_key'
  | null;

const INITIAL_STEPS: Step[] = [
  { label: 'Image uploaded', status: 'pending' },
  { label: 'Extracting content', status: 'pending' },
  { label: 'Organizing notes', status: 'pending' },
  { label: 'Preparing Q&A', status: 'pending' },
];

export default function App() {
  // ---- Global app state ----
  const [screen, setScreen] = useState<AppScreen>('upload');
  const [activeTab, setActiveTab] = useState<'notes' | 'qa'>('notes');
  const [failure, setFailure] = useState<FailureKind>(null);
  const [healthChecked, setHealthChecked] = useState(false);

  // ---- Notes & image state ----
  const [notes, setNotes] = useState<ExtractedNotes | null>(() => loadPersistedNotes());
  const [savedNotes, setSavedNotes] = useState<ExtractedNotes | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);

  // ---- Processing state ----
  const [steps, setSteps] = useState<Step[]>(INITIAL_STEPS);
  const [processError, setProcessError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const abortRef = useRef<AbortController | null>(null);

    // ---- Health check on mount ----
  useEffect(() => {
    const ctrl = new AbortController();
    checkHealth(ctrl.signal)
      .then((h) => {
        setHealthChecked(true);
        setFailure(h.key_configured ? null : 'missing_key');
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return; // cancelled by StrictMode cleanup, not a real failure
        setHealthChecked(true);
        setFailure('backend_unreachable');
      });
    return () => ctrl.abort();
  }, []);

  // ---- Helpers ----
  const setStep = (idx: number, status: Step['status']) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, status } : s)));
  };

  const resetToUpload = () => {
    abortRef.current?.abort();
    setScreen('upload');
    setSteps(INITIAL_STEPS);
    setProcessError(null);
    setPendingFile(null);
  };

  const startExtraction = async (file: File) => {
    setPendingFile(file);
    setProcessError(null);
    setSteps([
      { label: 'Image uploaded', status: 'done' },      // validated client-side
      { label: 'Extracting content', status: 'active' },
      { label: 'Organizing notes', status: 'pending' },
      { label: 'Preparing Q&A', status: 'pending' },
    ]);
    setScreen('processing');

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const result = await extractNotes(file, ctrl.signal);

      setStep(1, 'done');
      setStep(2, 'active');

      // Organize (synchronous, happens fast)
      const extracted = result.notes;
      setStep(2, 'done');
      setStep(3, 'active');

      // Setup Q&A context
      setNotes(extracted);
      setSavedNotes(null);
      setImageB64(result.image_b64);
      setChatHistory([]);
      persistNotes(extracted);
      setStep(3, 'done');

      // Navigate to notes review
      setActiveTab('notes');
      setScreen('notes');
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setProcessError(msg);
    }
  };

  const handleExtract = (file: File) => {
    startExtraction(file);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    resetToUpload();
  };

  const handleRetryExtraction = () => {
    if (pendingFile) startExtraction(pendingFile);
  };

  const handleSave = (updated: ExtractedNotes) => {
    setSavedNotes(updated);
    setNotes(updated);
    persistNotes(updated);
  };

  const handleSaveAndAsk = (updated: ExtractedNotes) => {
    handleSave(updated);
    setActiveTab('qa');
  };

  // ---- Sidebar nav ----
  const sidebarNav: 'upload' | 'notes' = screen === 'upload' || screen === 'processing' ? 'upload' : 'notes';

  // ---- Failure screens ----
  if (!healthChecked) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="text-text-secondary text-sm">Connecting to BoardWise server…</div>
      </div>
    );
  }

  if (failure === 'backend_unreachable') {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-6">
        <div className="bg-white border border-border rounded-card shadow-card max-w-md w-full p-8 text-center">
          <div className="text-4xl mb-4">🔌</div>
          <h1 className="font-bold text-lg text-text mb-2">Cannot reach the BoardWise server</h1>
          <p className="text-sm text-text-secondary mb-4">
            Make sure the backend is running. Open a terminal and run:
          </p>
          <code className="block bg-surface border border-border rounded-lg px-4 py-3 text-xs text-left font-mono mb-5 select-all">
            cd backend<br />
            uvicorn main:app --reload --port 8000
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
      <div className="min-h-screen bg-surface flex items-center justify-center px-6">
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
            GOOGLE_API_KEY=AIzaSy…your_key_here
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

  // ---- Computed values for notes/qa screens ----
  const activeNotes = savedNotes ?? notes;
  const hasUnsavedEdits = savedNotes !== null && notes !== null && savedNotes !== notes;
  const { needsReview: unconfirmedCount } = activeNotes ? notesStats(activeNotes) : { needsReview: 0 };

  // ---- Main layout ----
  return (
    <div className="flex min-h-screen bg-surface">
      {/* Sidebar */}
      <Sidebar
        currentNav={sidebarNav}
        hasNotes={notes !== null}
        onNav={(nav) => {
          if (nav === 'upload') {
            resetToUpload();
          } else if (nav === 'notes' && notes) {
            setScreen('notes');
            setActiveTab('notes');
          }
        }}
      />

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Upload screen */}
        {screen === 'upload' && (
          <UploadScreen onExtract={handleExtract} />
        )}

        {/* Processing screen */}
        {screen === 'processing' && (
          <ProcessingScreen
            steps={steps}
            error={processError}
            onCancel={handleCancel}
            onRetry={handleRetryExtraction}
            onDifferentPhoto={resetToUpload}
          />
        )}

        {/* Notes / Q&A workspace */}
        {(screen === 'notes' || screen === 'qa') && notes && (
          <div className="flex flex-col h-screen">
            {/* Tab bar */}
            <div className="flex items-center justify-between border-b border-border bg-white px-6 py-3 flex-shrink-0">
              <div className="flex gap-1">
                <TabButton
                  active={activeTab === 'notes'}
                  onClick={() => { setScreen('notes'); setActiveTab('notes'); }}
                >
                  📝 Notes
                </TabButton>
                <TabButton
                  active={activeTab === 'qa'}
                  onClick={() => { setScreen('qa'); setActiveTab('qa'); }}
                >
                  💬 Q&amp;A
                </TabButton>
              </div>
              {/* New board button */}
              <button
                onClick={() => {
                  persistNotes(null);
                  setNotes(null);
                  setSavedNotes(null);
                  setImageB64(null);
                  setChatHistory([]);
                  resetToUpload();
                }}
                className="text-xs text-text-secondary hover:text-text border border-border rounded-lg px-3 py-1.5 transition-colors"
              >
                + New board
              </button>
            </div>

            {/* Notes tab */}
            {activeTab === 'notes' && (
              <div className="flex-1 overflow-hidden">
                <NotesScreen
                  notes={notes}
                  imageB64={imageB64 ?? ''}
                  onNotesChange={setNotes}
                  onSave={handleSave}
                  onSaveAndAsk={(updated) => {
                    handleSaveAndAsk(updated);
                    setScreen('qa');
                    setActiveTab('qa');
                  }}
                />
              </div>
            )}

            {/* Q&A tab */}
            {activeTab === 'qa' && activeNotes && (
              <div className="flex-1 overflow-hidden flex flex-col">
                <QAScreen
                  notes={activeNotes}
                  imageB64={imageB64}
                  chatHistory={chatHistory}
                  onHistoryChange={setChatHistory}
                  hasUnsavedEdits={hasUnsavedEdits}
                  unconfirmedCount={unconfirmedCount}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-primary text-white'
          : 'text-text-secondary hover:text-text hover:bg-surface'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {children}
    </button>
  );
}
