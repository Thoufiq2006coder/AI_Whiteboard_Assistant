// Sidebar component – Upload, Notes, Q&A, About + New board action
import { Upload, FileText, MessageSquare, Info, PlusCircle, Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppScreen } from '../types';

interface Props {
  currentScreen: AppScreen | 'about';
  hasNotes: boolean;
  onNav: (dest: 'upload' | 'notes' | 'qa' | 'about') => void;
  onNewBoard: () => void;
}

export function Sidebar({ currentScreen, hasNotes, onNav, onNewBoard }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (dest: 'upload' | 'notes' | 'qa' | 'about') => {
    onNav(dest);
    setDrawerOpen(false);
  };

  const handleNewBoard = () => {
    onNewBoard();
    setDrawerOpen(false);
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden="true">📝</span>
          <div>
            <div className="font-bold text-base text-text tracking-tight">BoardWise AI</div>
            <div className="text-xs text-text-secondary">AI Whiteboard Companion</div>
          </div>
        </div>
        <button
          className="lg:hidden p-1.5 rounded-lg text-text-secondary hover:text-text hover:bg-surface"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-hidden px-3 py-4 space-y-1" aria-label="Main navigation">
        <NavItem
          icon={<Upload className="w-4 h-4" />}
          label="Upload"
          active={currentScreen === 'upload' || currentScreen === 'processing'}
          onClick={() => handleNav('upload')}
        />
        <NavItem
          icon={<FileText className="w-4 h-4" />}
          label="Notes"
          active={currentScreen === 'notes'}
          disabled={!hasNotes}
          onClick={() => hasNotes && handleNav('notes')}
        />
        <NavItem
          icon={<MessageSquare className="w-4 h-4" />}
          label="Q&A"
          active={currentScreen === 'qa'}
          disabled={!hasNotes}
          onClick={() => hasNotes && handleNav('qa')}
        />
        <NavItem
          icon={<Info className="w-4 h-4" />}
          label="About"
          active={currentScreen === 'about'}
          onClick={() => handleNav('about')}
        />

        {hasNotes && (
          <div className="pt-4 mt-4 border-t border-border">
            <button
              onClick={handleNewBoard}
              className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              New board
            </button>
          </div>
        )}
      </nav>

      {/* Footer disclaimer */}
      <div className="px-5 py-4 border-t border-border flex-shrink-0">
        <p className="text-xs text-text-secondary leading-relaxed">
          BoardWise AI is an AI tool and can make mistakes. Always verify important information.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / tablet top header (< 1024px) */}
      <header className="lg:hidden flex-shrink-0 bg-white border-b border-border px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">📝</span>
          <span className="font-bold text-sm text-text tracking-tight">BoardWise AI</span>
        </div>
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-1.5 rounded-lg border border-border text-text-secondary hover:text-text hover:bg-surface"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full border-r border-border shadow-xl z-10">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Desktop fixed left sidebar (>= 1024px) */}
      <aside className="hidden lg:flex w-60 flex-shrink-0 h-full border-r border-border flex-col">
        {sidebarBody}
      </aside>
    </>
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
