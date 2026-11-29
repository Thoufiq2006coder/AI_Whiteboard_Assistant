// NotesScreen – Screen 3: two-column review layout on desktop, stacked on mobile, single scrollbar
import { useState } from 'react';
import { Download, AlertTriangle, Eye, EyeOff, Check } from 'lucide-react';
import { ConfidencePill } from './ConfidencePill';
import { Banner } from './Banner';
import { EquationCard, TermCard, TextCard } from './NoteItemCard';
import { notesStats, needsReview } from '../lib/utils';
import type { ExtractedNotes, NoteItem, TermItem } from '../types';
import { exportNotes } from '../api/client';

interface Props {
  notes: ExtractedNotes;
  imageB64: string;
  saveStatus: 'saving' | 'saved' | 'error';
  lastSavedTime: string;
  onNotesChange: (updated: ExtractedNotes) => void;
  onContinueToQA: () => void;
}

export function NotesScreen({
  notes, imageB64, saveStatus, lastSavedTime, onNotesChange, onContinueToQA,
}: Props) {
  const [filterReview, setFilterReview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { total, confirmed, needsReview: reviewCount } = notesStats(notes);
  const progress = total > 0 ? confirmed / total : 1;

  const hasHighUnconfirmed = [
    ...notes.equations, ...notes.key_terms, ...notes.diagram_notes, ...notes.other_notes,
  ].some((i) => i.confidence === 'High' && !i.is_confirmed);

  const updateEquation = (idx: number, item: NoteItem) => {
    const eqs = [...notes.equations];
    eqs[idx] = item;
    onNotesChange({ ...notes, equations: eqs });
  };

  const updateTerm = (idx: number, item: TermItem) => {
    const kts = [...notes.key_terms];
    kts[idx] = item;
    onNotesChange({ ...notes, key_terms: kts });
  };

  const updateDiagram = (idx: number, item: NoteItem) => {
    const dn = [...notes.diagram_notes];
    dn[idx] = item;
    onNotesChange({ ...notes, diagram_notes: dn });
  };

  const updateOther = (idx: number, item: NoteItem) => {
    const on_ = [...notes.other_notes];
    on_[idx] = item;
    onNotesChange({ ...notes, other_notes: on_ });
  };

  const confirmAllHigh = () => {
    const confirmSection = <T extends { confidence: string; is_confirmed: boolean }>(arr: T[]): T[] =>
      arr.map((i) => i.confidence === 'High' ? { ...i, is_confirmed: true } : i);
    onNotesChange({
      ...notes,
      equations: confirmSection(notes.equations) as NoteItem[],
      key_terms: confirmSection(notes.key_terms) as TermItem[],
      diagram_notes: confirmSection(notes.diagram_notes) as NoteItem[],
      other_notes: confirmSection(notes.other_notes) as NoteItem[],
    });
  };

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await exportNotes(notes);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not download text file.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: photo column */}
        <div className="lg:w-[42%] flex-shrink-0 min-h-0 max-h-[45%] lg:max-h-none px-4 sm:px-6 pt-5 pb-4 lg:pb-6 overflow-hidden flex flex-col">
          {imageB64 ? (
            <img
              src={`data:image/jpeg;base64,${imageB64}`}
              alt="Uploaded whiteboard"
              className="w-full rounded-card border border-border shadow-card object-contain max-h-60 lg:max-h-[48vh]"
            />
          ) : (
            <div className="w-full h-40 rounded-card border border-dashed border-border bg-white flex items-center justify-center text-xs text-text-secondary">
              No photo preview available
            </div>
          )}

          <div className="mt-3 bg-white border border-border rounded-card p-4 shadow-card">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">
                Overall board legibility
              </span>
              <ConfidencePill confidence={notes.overall_legibility} />
            </div>
            {notes.overall_legibility === 'Low' && (
              <p className="text-xs text-amber-700 mb-2">
                The handwriting is hard to read. Double-check flagged items carefully.
              </p>
            )}
            {notes.unreadable_regions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-text-secondary mb-1">Unclear areas:</p>
                <ul className="text-xs text-text-secondary space-y-0.5">
                  {notes.unreadable_regions.map((r, i) => (
                    <li key={i} className="flex items-start gap-1">
                      <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: scrollable notes column */}
        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto px-4 sm:px-6 pt-2 lg:pt-5 pb-6" data-testid="notes-scroll-area">
          {exportError && (
            <Banner variant="red">
              <span>{exportError}</span>
            </Banner>
          )}

          {reviewCount > 0 ? (
            <Banner variant="amber">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                <strong>{reviewCount} item{reviewCount !== 1 ? 's' : ''} need{reviewCount === 1 ? 's' : ''} your review.</strong>{' '}
                Check them against the photo, edit if needed, then tick the checkbox.
              </span>
            </Banner>
          ) : total > 0 ? (
            <Banner variant="green">
              All flagged items have been reviewed.
            </Banner>
          ) : null}

          <div className="flex items-center justify-between gap-3 mb-1 flex-wrap">
            <p className="text-sm text-text-secondary">
              <strong className="text-text">{total}</strong> items ·{' '}
              <strong className="text-emerald-700">{confirmed}</strong> confirmed ·{' '}
              <strong className="text-amber-700">{reviewCount}</strong> need review
            </p>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-1.5 text-xs bg-white border border-border rounded-lg px-3 py-1.5 text-primary hover:bg-surface font-medium transition-colors disabled:opacity-50"
              aria-label="Download notes as plain text"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Downloading…' : 'Download notes (.txt)'}
            </button>
          </div>

          <div
            className="w-full h-1.5 bg-border rounded-full overflow-hidden mb-4"
            role="progressbar"
            aria-valuenow={Math.round(progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-primary transition-all duration-300 rounded-full"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          <div className="flex items-center gap-3 mb-5 flex-wrap">
            <button
              onClick={() => setFilterReview((v) => !v)}
              className="flex items-center gap-1.5 text-xs border border-border rounded-lg px-3 py-1.5 text-text-secondary hover:text-text transition-colors bg-white"
            >
              {filterReview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {filterReview ? 'Show all items' : 'Show only items needing review'}
            </button>
            {hasHighUnconfirmed && (
              <button
                onClick={confirmAllHigh}
                className="text-xs border border-border rounded-lg px-3 py-1.5 text-text-secondary hover:text-text transition-colors bg-white"
              >
                Confirm all high-confidence items
              </button>
            )}
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1">
              Lecture title
            </label>
            <input
              type="text"
              className="w-full border border-border rounded-lg px-3 py-2 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              value={notes.title}
              onChange={(e) => onNotesChange({ ...notes, title: e.target.value })}
              aria-label="Lecture title"
            />
          </div>

          {notes.equations.filter((_, i) => !filterReview || needsReview(notes.equations[i])).length > 0 && (
            <Section title="Equations">
              {notes.equations.map((eq, i) =>
                (!filterReview || needsReview(eq)) ? (
                  <EquationCard key={i} item={eq} index={i} onUpdate={(u) => updateEquation(i, u)} />
                ) : null
              )}
            </Section>
          )}

          {notes.key_terms.filter((_, i) => !filterReview || needsReview(notes.key_terms[i])).length > 0 && (
            <Section title="Key Terms">
              {notes.key_terms.map((t, i) =>
                (!filterReview || needsReview(t)) ? (
                  <TermCard key={i} item={t} index={i} onUpdate={(u) => updateTerm(i, u)} />
                ) : null
              )}
            </Section>
          )}

          {notes.diagram_notes.filter((_, i) => !filterReview || needsReview(notes.diagram_notes[i])).length > 0 && (
            <Section title="Diagrams">
              {notes.diagram_notes.map((d, i) =>
                (!filterReview || needsReview(d)) ? (
                  <TextCard key={i} item={d} index={i} singularLabel="Diagram note" onUpdate={(u) => updateDiagram(i, u)} />
                ) : null
              )}
            </Section>
          )}

          {notes.other_notes.filter((_, i) => !filterReview || needsReview(notes.other_notes[i])).length > 0 && (
            <Section title="Other Notes">
              {notes.other_notes.map((o, i) =>
                (!filterReview || needsReview(o)) ? (
                  <TextCard key={i} item={o} index={i} singularLabel="Note" onUpdate={(u) => updateOther(i, u)} />
                ) : null
              )}
            </Section>
          )}

          {total === 0 && (
            <p className="text-sm text-text-secondary text-center py-10">
              No readable content was found. Try a clearer, closer photo.
            </p>
          )}

          {filterReview && reviewCount === 0 && (
            <p className="text-sm text-emerald-700 text-center py-6">Nothing left to review.</p>
          )}
        </div>
      </div>

      {/* Footer inside Notes layout */}
      <footer className="flex-shrink-0 bg-white border-t border-border px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs text-text-secondary flex items-center gap-1" role="status">
            {saveStatus === 'saving' ? (
              'Saving…'
            ) : saveStatus === 'error' ? (
              <span className="text-amber-700">Could not save locally</span>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Saved{lastSavedTime ? ` ${lastSavedTime}` : ''}
              </>
            )}
          </span>
          {reviewCount > 0 && (
            <span className="text-xs text-amber-700 hidden sm:inline">
              · {reviewCount} item{reviewCount !== 1 ? 's' : ''} unconfirmed
            </span>
          )}
        </div>
        <button
          onClick={onContinueToQA}
          className="bg-primary hover:bg-primary-hover text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Continue to Q&amp;A →
        </button>
      </footer>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="text-sm font-bold text-text mb-2">{title}</h2>
      {children}
    </div>
  );
}
