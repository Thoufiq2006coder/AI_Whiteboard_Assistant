import { describe, expect, it } from 'vitest';
import { needsReview, notesStats } from './utils';

describe('notes review helpers', () => {
  it('counts medium and low unconfirmed items', () => {
    const notes = {
      title: 'Board', overall_legibility: 'Medium', unreadable_regions: [], suggested_questions: [],
      equations: [{ content: 'x', confidence: 'Medium', confidence_reason: null, is_confirmed: false }],
      key_terms: [{ term: 'x', definition: 'variable', confidence: 'Low', confidence_reason: null, is_confirmed: true }],
      diagram_notes: [], other_notes: [],
    };
    expect(notesStats(notes as any)).toEqual({ total: 2, confirmed: 1, needsReview: 1 });
  });
  it('only flags medium/low unconfirmed items', () => {
    expect(needsReview({ confidence: 'Medium', is_confirmed: false })).toBe(true);
    expect(needsReview({ confidence: 'Low', is_confirmed: true })).toBe(false);
    expect(needsReview({ confidence: 'High', is_confirmed: false })).toBe(false);
  });
});
