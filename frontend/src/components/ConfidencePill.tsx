// ConfidencePill – shows High / Medium / Low with a coloured dot
import type { Confidence } from '../types';

interface Props {
  confidence: Confidence;
  className?: string;
}

const CONFIG: Record<Confidence, { bg: string; text: string; dot: string; label: string }> = {
  High:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'High confidence' },
  Medium: { bg: 'bg-amber-50',   text: 'text-amber-700',   dot: 'bg-amber-500',   label: 'Medium confidence' },
  Low:    { bg: 'bg-red-50',     text: 'text-red-700',     dot: 'bg-red-500',     label: 'Low confidence' },
};

export function ConfidencePill({ confidence, className = '' }: Props) {
  const c = CONFIG[confidence] ?? CONFIG.Medium;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text} ${className}`}
      aria-label={c.label}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} aria-hidden="true" />
      {confidence}
    </span>
  );
}
