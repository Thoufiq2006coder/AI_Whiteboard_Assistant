// Typed API client for BoardWise AI
// All calls go to /api which Vite proxies to http://localhost:8000

import type { ExtractedNotes, QAAnswer, ChatMessage } from '../types';

export interface HealthResponse {
  ok: boolean;
  key_configured: boolean;
}

export interface ExtractResponse {
  notes: ExtractedNotes;
  image_b64: string;
  model_used: string;
}

export interface AskResponse extends QAAnswer {}

/** Calls /api/health – used to detect missing API key on startup */
export async function checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch('/api/health', { signal });
  if (!res.ok) throw new Error('Backend unreachable');
  return res.json();
}

/** Uploads a whiteboard image and returns extracted notes + base64 image. */
export async function extractNotes(
  file: File,
  signal?: AbortSignal
): Promise<ExtractResponse> {
  const form = new FormData();
  form.append('image', file);

  const res = await fetch('/api/extract', { method: 'POST', body: form, signal });
  const data = await res.json();

  if (!res.ok) {
    const err = data?.error ?? { kind: 'http_error', message: `HTTP ${res.status}` };
    throw Object.assign(new Error(err.message), { kind: err.kind, apiError: err });
  }
  return data as ExtractResponse;
}

/** Asks a question grounded in the reviewed notes and image. */
export async function askQuestion(
  question: string,
  notes: ExtractedNotes,
  image_b64: string | null,
  history: ChatMessage[],
  signal?: AbortSignal
): Promise<AskResponse> {
  const historyPayload = history
    .filter((m) => !m.error)
    .map((m) => ({ role: m.role, content: m.content }));

  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, notes, image_b64, history: historyPayload }),
    signal,
  });
  const data = await res.json();

  if (!res.ok) {
    const err = data?.error ?? { kind: 'http_error', message: `HTTP ${res.status}` };
    throw Object.assign(new Error(err.message), { kind: err.kind, apiError: err });
  }
  return data as AskResponse;
}

/** Downloads the notes as a Markdown file. */
export async function exportNotes(notes: ExtractedNotes, markUnverified = true): Promise<void> {
  const res = await fetch('/api/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes, mark_unverified: markUnverified }),
  });

  if (!res.ok) {
    throw new Error('Export failed');
  }

  const blob = await res.blob();
  const filename =
    res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ??
    'whiteboard_notes.md';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
