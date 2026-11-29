import { describe, expect, it } from 'vitest';
import { normalizeMathText, splitMathSegments } from './richText';

describe('RichText LaTeX wrapper', () => {
  it('wraps bare LaTeX commands', () => {
    expect(normalizeMathText('Use \\omega and \\cos(\\omega t + \\phi).')).toContain('$\\omega$');
  });
  it('normalizes display and inline delimiters', () => {
    expect(normalizeMathText('\\[x+y\\]')).toContain('$$x+y$$');
    expect(splitMathSegments('$x$ plus $$y$$')[1].type).toBe('text');
  });
});
