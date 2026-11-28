// NoteItemCard – a single reviewable note item (equation, term, diagram, or general note)
import { useState } from 'react';
import { ConfidencePill } from './ConfidencePill';
import { EquationView } from './EquationView';
import type { NoteItem, TermItem, Confidence } from '../types';

// ---- Equation card ----
interface EquationCardProps {
  item: NoteItem;
  index: number;
  onUpdate: (updated: NoteItem) => void;
}

export function EquationCard({ item, index, onUpdate }: EquationCardProps) {
  const flagged = (item.confidence === 'Medium' || item.confidence === 'Low') && !item.is_confirmed;
  return (
    <NoteCard flagged={flagged} confirmed={item.is_confirmed}>
      <CardHeader label={`Equation ${index + 1}`} confidence={item.confidence} />
      {item.confidence_reason && flagged && (
        <ReasonBadge reason={item.confidence_reason} />
      )}
      <EquationView latex={item.content} />
      <label className="block mt-2">
        <span className="text-xs text-text-secondary mb-1 block">LaTeX source</span>
        <input
          type="text"
          className="w-full border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
          value={item.content}
          onChange={(e) => onUpdate({ ...item, content: e.target.value })}
          aria-label={`LaTeX for equation ${index + 1}`}
        />
      </label>
      <ConfirmCheckbox item={item} onUpdate={onUpdate} />
    </NoteCard>
  );
}

// ---- Key term card ----
interface TermCardProps {
  item: TermItem;
  index: number;
  onUpdate: (updated: TermItem) => void;
}

export function TermCard({ item, index, onUpdate }: TermCardProps) {
  const flagged = (item.confidence === 'Medium' || item.confidence === 'Low') && !item.is_confirmed;
  return (
    <NoteCard flagged={flagged} confirmed={item.is_confirmed}>
      <CardHeader label={`Term ${index + 1}`} confidence={item.confidence} />
      {item.confidence_reason && flagged && (
        <ReasonBadge reason={item.confidence_reason} />
      )}
      <label className="block mt-2">
        <span className="text-xs text-text-secondary mb-1 block">Term</span>
        <input
          type="text"
          className="w-full border border-border rounded-lg px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
          value={item.term}
          onChange={(e) => onUpdate({ ...item, term: e.target.value })}
          aria-label={`Term ${index + 1}`}
        />
      </label>
      <label className="block mt-2">
        <span className="text-xs text-text-secondary mb-1 block">Definition</span>
        <textarea
          rows={2}
          className="w-full border border-border rounded-lg px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-primary/40"
          value={item.definition}
          onChange={(e) => onUpdate({ ...item, definition: e.target.value })}
          aria-label={`Definition for term ${index + 1}`}
        />
      </label>
      <ConfirmCheckbox item={item} onUpdate={onUpdate} />
    </NoteCard>
  );
}

// ---- Generic text note card (diagrams, other notes) ----
interface TextCardProps {
  item: NoteItem;
  index: number;
  singularLabel: string;
  onUpdate: (updated: NoteItem) => void;
}

export function TextCard({ item, index, singularLabel, onUpdate }: TextCardProps) {
  const flagged = (item.confidence === 'Medium' || item.confidence === 'Low') && !item.is_confirmed;
  return (
    <NoteCard flagged={flagged} confirmed={item.is_confirmed}>
      <CardHeader label={`${singularLabel} ${index + 1}`} confidence={item.confidence} />
      {item.confidence_reason && flagged && (
        <ReasonBadge reason={item.confidence_reason} />
      )}
      <label className="block mt-2">
        <span className="sr-only">{singularLabel} {index + 1} content</span>
        <textarea
          rows={2}
          className="w-full border border-border rounded-lg px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-primary/40"
          value={item.content}
          onChange={(e) => onUpdate({ ...item, content: e.target.value })}
          aria-label={`${singularLabel} ${index + 1}`}
        />
      </label>
      <ConfirmCheckbox item={item} onUpdate={onUpdate} />
    </NoteCard>
  );
}

// ---- Shared sub-components ----
function NoteCard({
  children,
  flagged,
  confirmed,
}: {
  children: React.ReactNode;
  flagged: boolean;
  confirmed: boolean;
}) {
  return (
    <div
      className={`rounded-card border p-4 mb-3 shadow-card transition-colors ${
        confirmed
          ? 'border-emerald-200 bg-emerald-50/30'
          : flagged
          ? 'border-amber-200 border-l-4 border-l-amber-400 bg-amber-50/20'
          : 'border-border bg-white'
      }`}
    >
      {children}
    </div>
  );
}

function CardHeader({ label, confidence }: { label: string; confidence: Confidence }) {
  return (
    <div className="flex items-center gap-2 flex-wrap mb-1">
      <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">{label}</span>
      <ConfidencePill confidence={confidence} />
    </div>
  );
}

function ReasonBadge({ reason }: { reason: string }) {
  return (
    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1 mb-1">
      <span className="font-semibold">Why flagged: </span>{reason}
    </p>
  );
}

function ConfirmCheckbox<T extends { is_confirmed: boolean }>({
  item,
  onUpdate,
}: {
  item: T;
  onUpdate: (updated: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 mt-3 cursor-pointer select-none">
      <input
        type="checkbox"
        className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
        checked={item.is_confirmed}
        onChange={(e) => onUpdate({ ...item, is_confirmed: e.target.checked })}
      />
      <span className="text-xs text-text-secondary">Confirmed (I checked this against the photo)</span>
    </label>
  );
}
