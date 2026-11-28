// Shared utility functions

import type { ExtractedNotes } from '../types';

/** Counts all reviewable items, confirmed items, and items needing review. */
export function notesStats(notes: ExtractedNotes): {
  total: number;
  confirmed: number;
  needsReview: number;
} {
  const allItems = [
    ...notes.equations,
    ...notes.key_terms,
    ...notes.diagram_notes,
    ...notes.other_notes,
  ];
  const total = allItems.length;
  const confirmed = allItems.filter((i) => i.is_confirmed).length;
  const needsReview = allItems.filter(
    (i) => (i.confidence === 'Medium' || i.confidence === 'Low') && !i.is_confirmed
  ).length;
  return { total, confirmed, needsReview };
}

/** Sanitize a string for use in filenames. */
export function safeFilename(title: string): string {
  return (title.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase()) || 'whiteboard_notes';
}

/** Returns true if the item confidence is Medium or Low and unconfirmed. */
export function needsReview(item: { confidence: string; is_confirmed: boolean }): boolean {
  return (item.confidence === 'Medium' || item.confidence === 'Low') && !item.is_confirmed;
}

/** Persist notes to localStorage (best-effort). */
export function persistNotes(notes: ExtractedNotes | null): void {
  try {
    if (notes === null) {
      localStorage.removeItem('bw_notes');
    } else {
      localStorage.setItem('bw_notes', JSON.stringify(notes));
    }
  } catch {
    // quota exceeded or private mode – silently ignore
  }
}

/** Load persisted notes from localStorage. */
export function loadPersistedNotes(): ExtractedNotes | null {
  try {
    const raw = localStorage.getItem('bw_notes');
    if (!raw) return null;
    return JSON.parse(raw) as ExtractedNotes;
  } catch {
    return null;
  }
}
