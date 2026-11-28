// Sidebar component
import { Upload, FileText, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

interface Props {
  currentNav: 'upload' | 'notes';
  hasNotes: boolean;
  onNav: (nav: 'upload' | 'notes') => void;
}

const HAI_PRINCIPLES = [
  { title: 'Setting Expectations & Limits', desc: 'Upload screen shows what AI does well and where it struggles.' },
  { title: 'Calibrated Trust', desc: 'High/Medium/Low confidence pills. Nothing is pre-confirmed.' },
  { title: 'Human-in-the-Loop', desc: 'AI proposes; student edits and confirms. Reviewed notes feed Q&A.' },
  { title: 'Communicating Uncertainty', desc: 'Flagged items with reasons, legibility rating, unclear regions.' },
  { title: 'Explainability', desc: "Every answer has 'Why this answer?' with evidence and reasoning steps." },
  { title: 'Mixed Initiative', desc: 'AI suggests 3 starter questions from the board.' },
  { title: 'Error Recovery', desc: 'Friendly messages with a next action for every failure state.' },
  { title: 'Accurate Mental Model', desc: 'The app identifies as an AI and uses a neutral tone.' },
];

export function Sidebar({ currentNav, hasNotes, onNav }: Props) {
  const [haiOpen, setHaiOpen] = useState(false);

  return (
    <aside className="w-60 flex-shrink-0 h-screen sticky top-0 flex flex-col bg-white border-r border-border">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden="true">📝</span>
          <div>
            <div className="font-bold text-base text-text tracking-tight">BoardWise AI</div>
            <div className="text-xs text-text-secondary">AI Whiteboard Companion</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
        <NavItem
          icon={<Upload className="w-4 h-4" />}
          label="Upload"
          active={currentNav === 'upload'}
          onClick={() => onNav('upload')}
        />
        <NavItem
          icon={<FileText className="w-4 h-4" />}
          label="My Notes"
          active={currentNav === 'notes'}
          disabled={!hasNotes}
          onClick={() => hasNotes && onNav('notes')}
        />

        {/* HAI concepts accordion */}
        <div className="pt-4">
          <button
            className="flex items-center justify-between w-full text-xs font-semibold text-text-secondary uppercase tracking-wider px-3 py-1 hover:text-text transition-colors"
            onClick={() => setHaiOpen((o) => !o)}
            aria-expanded={haiOpen}
          >
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              HAI Concepts
            </span>
            {haiOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {haiOpen && (
            <ul className="mt-2 space-y-2 px-3">
              {HAI_PRINCIPLES.map((p, i) => (
                <li key={i} className="text-xs">
                  <span className="font-medium text-text">{p.title}</span>
                  <p className="text-text-secondary mt-0.5 leading-relaxed">{p.desc}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </nav>

      {/* Footer disclaimer */}
      <div className="px-5 py-4 border-t border-border">
        <p className="text-xs text-text-secondary leading-relaxed">
          BoardWise AI is an AI tool and can make mistakes. Always verify important information.
        </p>
      </div>
    </aside>
  );
}

function NavItem({
  icon, label, active, disabled, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-primary/10 text-primary'
          : disabled
          ? 'text-text-secondary/40 cursor-not-allowed'
          : 'text-text-secondary hover:bg-surface hover:text-text'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {icon}
      {label}
    </button>
  );
}
