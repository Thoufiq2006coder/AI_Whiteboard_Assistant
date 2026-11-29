import { describe, expect, it } from 'vitest';
import { normalizeNotes } from './storage';

describe('notes normalizer', () => {
  it('normalizes confidence and fills safe defaults', () => {
    const result = normalizeNotes({ title: 'SHM', equations: [{ content: 'x', confidence: 'low', is_confirmed: 'yes' }], overall_legibility: 'high' });
    expect(result?.title).toBe('SHM');
    expect(result?.equations[0].confidence).toBe('Low');
    expect(result?.equations[0].is_confirmed).toBe(true);
    expect(result?.suggested_questions).toEqual([]);
  });
  it('rejects fundamentally invalid notes', () => {
    expect(normalizeNotes(null)).toBeNull();
    expect(normalizeNotes([])).toBeNull();
  });
});
