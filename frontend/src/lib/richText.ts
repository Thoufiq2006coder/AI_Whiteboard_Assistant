// Utilities for normalizing and tokenizing LaTeX + basic Markdown in chat answers

/**
 * Normalizes \(...\) and \[...\] delimiters to $...$ and $$...$$,
 * and wraps bare LaTeX expressions (e.g. \omega, \cos(\omega t + \phi), \frac{a}{b})
 * outside $ signs so react-katex renders them instead of raw backslashes.
 */
export function normalizeMathText(input: string): string {
  // 1. Convert \[ ... \] and \( ... \) to $$ ... $$ and $ ... $
  let text = input
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${inner}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner}$`);

  // 2. Split on existing $$...$$ or $...$ so we never double-wrap math
  const existingMathRegex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
  const parts = text.split(existingMathRegex);

  // Matches a bare LaTeX command (possibly with nested/chained args/parens/subscripts/superscripts)
  // e.g. \cos(\omega t + \phi), \frac{1}{2}, \omega_0, \alpha^2
  const bareLatexRegex =
    /(?:[A-Za-z0-9_]+\s*=\s*)?\\[a-zA-Z]+(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|\([^()]*\)|[_^](?:\{[^{}]*\}|[A-Za-z0-9]))*/g;

  return parts
    .map((part, idx) => {
      // Odd indices are already delimited math blocks
      if (idx % 2 === 1) return part;
      return part.replace(bareLatexRegex, (match) => `$${match.trim()}$`);
    })
    .join('');
}

export interface MathSegment {
  type: 'text' | 'inline-math' | 'block-math';
  value: string;
}

/** Splits a normalized string into text, inline-math, and block-math segments. */
export function splitMathSegments(input: string): MathSegment[] {
  const normalized = normalizeMathText(input);
  const regex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
  const segments: MathSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: normalized.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'block-math', value: token.slice(2, -2).trim() });
    } else {
      segments.push({ type: 'inline-math', value: token.slice(1, -1).trim() });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    segments.push({ type: 'text', value: normalized.slice(lastIndex) });
  }
  return segments;
}
