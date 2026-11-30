export type DocumentStatus = "verwerken" | "gereed" | "fout";

export type MessageRole = "user" | "assistant";

export interface CitationItem {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  sectionLabel: string | null;
  chunkIndex: number;
  excerpt: string;
  similarity: number;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  title: string;
  file_name: string;
  mime_type: string;
  char_count: number;
  chunk_count?: number;
  status: DocumentStatus;
  created_at: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  user_id: string;
  chunk_index: number;
  section_label: string | null;
  content: string;
  embedding: number[];
  created_at: string;
}

export interface MatchedDocumentChunk {
  id: string;
  document_id: string;
  document_title: string;
  chunk_index: number;
  section_label: string | null;
  content: string;
  similarity: number;
}

export interface ChatSession {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: MessageRole;
  content: string;
  citations_json: CitationItem[];
  created_at: string;
}

export interface DailyUsage {
  user_id: string;
  usage_date: string;
  request_count: number;
}
