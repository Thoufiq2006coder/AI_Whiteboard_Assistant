// NotesScreen – Screen 3: two-column review layout with sticky image
import { useState } from 'react';
import { Download, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { ConfidencePill } from './ConfidencePill';
import { Banner } from './Banner';
import { EquationCard, TermCard, TextCard } from './NoteItemCard';
import { notesStats, needsReview, persistNotes } from '../lib/utils';
import type { ExtractedNotes, NoteItem, TermItem } from '../types';
import { exportNotes } from '../api/client';

interface Props {
  notes: ExtractedNotes;
  imageB64: string;
  onNotesChange: (updated: ExtractedNotes) => void;
  onSaveAndAsk: (saved: ExtractedNotes) => void;
  onSave: (saved: ExtractedNotes) => void;
}

export function NotesScreen({ notes, imageB64, onNotesChange, onSaveAndAsk, onSave }: Props) {
  const [filterReview, setFilterReview] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { total, confirmed, needsReview: reviewCount } = notesStats(notes);
  const progress = total > 0 ? confirmed / total : 1;

  const hasHighUnconfirmed = [
    ...notes.equations, ...notes.key_terms, ...notes.diagram_notes, ...notes.other_notes,
  ].some((i) => i.confidence === 'High' && !i.is_confirmed);

  // ---- Update helpers ----
  const updateEquation = (idx: number, item: NoteItem) => {
    const eqs = [...notes.equations];
    eqs[idx] = item;
    const updated = { ...notes, equations: eqs };
    onNotesChange(updated);
    persistNotes(updated);
  };

  const updateTerm = (idx: number, item: TermItem) => {
    const kts = [...notes.key_terms];
    kts[idx] = item;
    const updated = { ...notes, key_terms: kts };
    onNotesChange(updated);
    persistNotes(updated);
  };

  const updateDiagram = (idx: number, item: NoteItem) => {
    const dn = [...notes.diagram_notes];
    dn[idx] = item;
    const updated = { ...notes, diagram_notes: dn };
    onNotesChange(updated);
    persistNotes(updated);
  };

  const updateOther = (idx: number, item: NoteItem) => {
    const on_ = [...notes.other_notes];
    on_[idx] = item;
    const updated = { ...notes, other_notes: on_ };
    onNotesChange(updated);
    persistNotes(updated);
  };

  const confirmAllHigh = () => {
    const confirmSection = <T extends { confidence: string; is_confirmed: boolean }>(arr: T[]): T[] =>
      arr.map((i) => i.confidence === 'High' ? { ...i, is_confirmed: true } : i);
    const updated: ExtractedNotes = {
      ...notes,
      equations: confirmSection(notes.equations) as NoteItem[],
      key_terms: confirmSection(notes.key_terms) as TermItem[],
      diagram_notes: confirmSection(notes.diagram_notes) as NoteItem[],
      other_notes: confirmSection(notes.other_notes) as NoteItem[],
    };
    onNotesChange(updated);
    persistNotes(updated);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportNotes(notes);
    } catch {
      // could add an error toast here
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex gap-0 h-full">
      {/* LEFT: sticky image column */}
      <div className="w-[42%] flex-shrink-0 px-6 pt-6 pb-6">
        <div className="sticky top-6">
          <img
            src={`data:image/jpeg;base64,${imageB64}`}
            alt="Uploaded whiteboard"
            className="w-full rounded-card border border-border shadow-card object-contain max-h-[55vh]"
          />
          {/* Legibility */}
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
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: scrollable notes column */}
      <div className="flex-1 min-w-0 px-6 pt-6 pb-32 overflow-y-auto">
        {/* Stats + filter */}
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
            className="flex items-center gap-1.5 text-xs text-primary hover:text-primary-hover font-medium transition-colors"
            aria-label="Export notes as Markdown"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting…' : 'Export .md'}
          </button>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 bg-border rounded-full overflow-hidden mb-4" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full bg-primary transition-all duration-300 rounded-full"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          <button
            onClick={() => setFilterReview((v) => !v)}
            className="flex items-center gap-1.5 text-xs border border-border rounded-lg px-3 py-1.5 text-text-secondary hover:text-text transition-colors"
          >
            {filterReview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {filterReview ? 'Show all items' : 'Show only items needing review'}
          </button>
          {hasHighUnconfirmed && (
            <button
              onClick={confirmAllHigh}
              className="text-xs border border-border rounded-lg px-3 py-1.5 text-text-secondary hover:text-text transition-colors"
            >
              Confirm all high-confidence items
            </button>
          )}
        </div>

        {/* Title */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1">
            Lecture title
          </label>
          <input
            type="text"
            className="w-full border border-border rounded-lg px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
            value={notes.title}
            onChange={(e) => { const u = { ...notes, title: e.target.value }; onNotesChange(u); persistNotes(u); }}
            aria-label="Lecture title"
          />
        </div>

        {/* Equations */}
        {notes.equations.filter((_, i) => !filterReview || needsReview(notes.equations[i])).length > 0 && (
          <Section title="Equations">
            {notes.equations.map((eq, i) =>
              (!filterReview || needsReview(eq)) ? (
                <EquationCard key={i} item={eq} index={i} onUpdate={(u) => updateEquation(i, u)} />
              ) : null
            )}
          </Section>
        )}

        {/* Key Terms */}
        {notes.key_terms.filter((_, i) => !filterReview || needsReview(notes.key_terms[i])).length > 0 && (
          <Section title="Key Terms">
            {notes.key_terms.map((t, i) =>
              (!filterReview || needsReview(t)) ? (
                <TermCard key={i} item={t} index={i} onUpdate={(u) => updateTerm(i, u)} />
              ) : null
            )}
          </Section>
        )}

        {/* Diagrams */}
        {notes.diagram_notes.filter((_, i) => !filterReview || needsReview(notes.diagram_notes[i])).length > 0 && (
          <Section title="Diagrams">
            {notes.diagram_notes.map((d, i) =>
              (!filterReview || needsReview(d)) ? (
                <TextCard key={i} item={d} index={i} singularLabel="Diagram note" onUpdate={(u) => updateDiagram(i, u)} />
              ) : null
            )}
          </Section>
        )}

        {/* Other Notes */}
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

      {/* Sticky bottom action bar */}
      <div className="fixed bottom-0 left-60 right-0 bg-white border-t border-border px-8 py-4 flex gap-3 justify-end z-10">
        {reviewCount > 0 && (
          <p className="text-xs text-amber-700 self-center mr-auto">
            {reviewCount} item{reviewCount !== 1 ? 's' : ''} still unconfirmed – chat answers may be less reliable.
          </p>
        )}
        <button
          onClick={() => onSave(notes)}
          className="border border-border bg-white hover:bg-surface text-text-secondary hover:text-text px-5 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Save notes
        </button>
        <button
          onClick={() => onSaveAndAsk(notes)}
          className="bg-primary hover:bg-primary-hover text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          Save & ask questions →
        </button>
      </div>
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
