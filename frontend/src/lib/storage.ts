// Persistence helpers: localStorage for notes & chatHistory, IndexedDB for board image

import type { ExtractedNotes, NoteItem, TermItem, Confidence, ChatMessage } from '../types';

const NOTES_KEY = 'bw_notes_v1';
const CHAT_KEY = 'bw_chat_v1';
const IMAGE_LS_KEY = 'bw_image_v1';
const IDB_NAME = 'boardwise-ai-db';
const IDB_STORE = 'board-assets';
const IDB_IMAGE_KEY = 'current-image-b64';

function normalizeConfidence(val: unknown): Confidence {
  const s = String(val ?? '').trim().toLowerCase();
  if (s.startsWith('high')) return 'High';
  if (s.startsWith('low')) return 'Low';
  return 'Medium';
}

function normalizeNoteItem(raw: unknown): NoteItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.content !== 'string') return null;
  return {
    content: r.content,
    confidence: normalizeConfidence(r.confidence),
    confidence_reason: typeof r.confidence_reason === 'string' ? r.confidence_reason : null,
    is_confirmed: Boolean(r.is_confirmed),
  };
}

function normalizeTermItem(raw: unknown): TermItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.term !== 'string' && typeof r.definition !== 'string') return null;
  return {
    term: typeof r.term === 'string' ? r.term : '',
    definition: typeof r.definition === 'string' ? r.definition : '',
    confidence: normalizeConfidence(r.confidence),
    confidence_reason: typeof r.confidence_reason === 'string' ? r.confidence_reason : null,
    is_confirmed: Boolean(r.is_confirmed),
  };
}

/** Validates and normalizes notes loaded from storage; returns null if fundamentally invalid. */
export function normalizeNotes(raw: unknown): ExtractedNotes | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;

  const mapNotes = (arr: unknown): NoteItem[] =>
    Array.isArray(arr) ? arr.map(normalizeNoteItem).filter((x): x is NoteItem => x !== null) : [];
  const mapTerms = (arr: unknown): TermItem[] =>
    Array.isArray(arr) ? arr.map(normalizeTermItem).filter((x): x is TermItem => x !== null) : [];
  const mapStrings = (arr: unknown): string[] =>
    Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];

  return {
    title: typeof r.title === 'string' && r.title.trim() ? r.title : 'Whiteboard Notes',
    equations: mapNotes(r.equations),
    key_terms: mapTerms(r.key_terms),
    diagram_notes: mapNotes(r.diagram_notes),
    other_notes: mapNotes(r.other_notes),
    overall_legibility: normalizeConfidence(r.overall_legibility),
    unreadable_regions: mapStrings(r.unreadable_regions),
    suggested_questions: mapStrings(r.suggested_questions).slice(0, 3),
  };
}

export function saveNotesToStorage(notes: ExtractedNotes | null): boolean {
  try {
    if (notes === null) {
      localStorage.removeItem(NOTES_KEY);
    } else {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    }
    return true;
  } catch {
    return false;
  }
}

export function loadNotesFromStorage(): ExtractedNotes | null {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const normalized = normalizeNotes(parsed);
    if (!normalized) {
      localStorage.removeItem(NOTES_KEY);
    }
    return normalized;
  } catch {
    try {
      localStorage.removeItem(NOTES_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

export function saveChatToStorage(history: ChatMessage[]): boolean {
  try {
    if (history.length === 0) {
      localStorage.removeItem(CHAT_KEY);
    } else {
      localStorage.setItem(CHAT_KEY, JSON.stringify(history));
    }
    return true;
  } catch {
    return false;
  }
}

export function loadChatFromStorage(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string'
    );
  } catch {
    return [];
  }
}

// ---- IndexedDB helpers for board image (falls back to localStorage) ----
function openImageDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveImageToStorage(imageB64: string | null): Promise<boolean> {
  try {
    const db = await openImageDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      if (imageB64 === null) {
        store.delete(IDB_IMAGE_KEY);
      } else {
        store.put(imageB64, IDB_IMAGE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    try {
      localStorage.removeItem(IMAGE_LS_KEY);
    } catch {
      // ignore
    }
    return true;
  } catch {
    // Fallback to localStorage if IndexedDB fails
    try {
      if (imageB64 === null) {
        localStorage.removeItem(IMAGE_LS_KEY);
      } else {
        localStorage.setItem(IMAGE_LS_KEY, imageB64);
      }
      return true;
    } catch {
      return false;
    }
  }
}

export async function loadImageFromStorage(): Promise<string | null> {
  try {
    const db = await openImageDB();
    const val = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_IMAGE_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (val) return val;
  } catch {
    // fallback below
  }
  try {
    return localStorage.getItem(IMAGE_LS_KEY);
  } catch {
    return null;
  }
}

export async function clearAllBoardStorage(): Promise<void> {
  saveNotesToStorage(null);
  saveChatToStorage([]);
  await saveImageToStorage(null);
}
