// Typed API client for BoardWise AI
// All calls go to /api which Vite proxies to http://localhost:8000

import type { ExtractedNotes, QAAnswer, ChatMessage } from '../types';

export interface HealthResponse { ok: boolean; key_configured: boolean }
export interface ExtractResponse { notes: ExtractedNotes; image_b64: string; model_used: string }
export interface AskResponse extends QAAnswer {}

interface ApiErrorShape { kind: string; message: string }

async function parseResponse<T>(res: Response): Promise<T> {
  let data: unknown = null;
  try {
    const text = await res.text();
    if (text.trim()) data = JSON.parse(text);
  } catch {
    if (res.ok) throw Object.assign(new Error('The server returned an invalid response.'), { kind: 'invalid_response' });
  }
  if (!res.ok) {
    const err = (data as { error?: ApiErrorShape } | null)?.error;
    const kind = err?.kind ?? 'http_error';
    const message = err?.message ?? (res.status ? `Request failed (HTTP ${res.status}).` : 'The server returned an error.');
    throw Object.assign(new Error(message), { kind, apiError: err });
  }
  return data as T;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 60000): Promise<Response> {
  const ctrl = new AbortController();
  const external = init.signal;
  const abortFromExternal = () => ctrl.abort(external?.reason);
  external?.addEventListener('abort', abortFromExternal, { once: true });
  const timer = window.setTimeout(() => ctrl.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      if (ctrl.signal.reason instanceof DOMException && ctrl.signal.reason.name === 'TimeoutError') {
        throw Object.assign(new Error('The request timed out. Please try again.'), { kind: 'timeout' });
      }
      if (external?.aborted) throw err;
    }
    if (err instanceof TypeError) throw Object.assign(new Error("Can't reach the server. Is the backend running?"), { kind: 'network' });
    throw err;
  } finally {
    window.clearTimeout(timer);
    external?.removeEventListener('abort', abortFromExternal);
  }
}

export async function checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetchWithTimeout('/api/health', { signal }, 15000);
  return parseResponse<HealthResponse>(res);
}

export async function extractNotes(file: File, signal?: AbortSignal): Promise<ExtractResponse> {
  const form = new FormData();
  form.append('image', file);
  const res = await fetchWithTimeout('/api/extract', { method: 'POST', body: form, signal });
  return parseResponse<ExtractResponse>(res);
}

export async function askQuestion(question: string, notes: ExtractedNotes, image_b64: string | null, history: ChatMessage[], signal?: AbortSignal): Promise<AskResponse> {
  const historyPayload = history.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content }));
  const res = await fetchWithTimeout('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, notes, image_b64, history: historyPayload }), signal });
  return parseResponse<AskResponse>(res);
}

export async function exportNotes(notes: ExtractedNotes, markUnverified = true): Promise<void> {
  const res = await fetchWithTimeout('/api/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes, mark_unverified: markUnverified }) });
  if (!res.ok) {
    await parseResponse(res);
    throw new Error('Export failed');
  }
  const blob = await res.blob();
  const filename = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'whiteboard_notes.txt';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
