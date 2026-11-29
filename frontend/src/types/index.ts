// Shared TypeScript types for BoardWise AI

export type Confidence = 'High' | 'Medium' | 'Low';
export type QAResponseType = 'smalltalk' | 'board' | 'related_concept' | 'off_topic';

export interface NoteItem {
  content: string;
  confidence: Confidence;
  confidence_reason?: string | null;
  is_confirmed: boolean;
}

export interface TermItem {
  term: string;
  definition: string;
  confidence: Confidence;
  confidence_reason?: string | null;
  is_confirmed: boolean;
}

export interface ExtractedNotes {
  title: string;
  equations: NoteItem[];
  key_terms: TermItem[];
  diagram_notes: NoteItem[];
  other_notes: NoteItem[];
  overall_legibility: Confidence;
  unreadable_regions: string[];
  suggested_questions: string[];
}

export interface QAAnswer {
  response_type?: QAResponseType;
  answer: string;
  confidence: Confidence;
  answerable_from_board: boolean;
  missing_context?: string | null;
  evidence: string[];
  reasoning_steps: string[];
  how_to_verify?: string | null;
  model_used?: string;
}

export interface ApiError {
  kind: string;
  message: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  error?: string;
  // assistant-only fields
  response_type?: QAResponseType;
  confidence?: Confidence;
  answerable_from_board?: boolean;
  missing_context?: string | null;
  evidence?: string[];
  reasoning_steps?: string[];
  how_to_verify?: string | null;
  feedback?: 'helpful' | 'not_helpful';
}

export type AppScreen = 'upload' | 'processing' | 'notes' | 'qa';
