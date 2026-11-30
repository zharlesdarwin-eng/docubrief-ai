import type { SupabaseClient } from "@supabase/supabase-js";
import type { CitationItem, MatchedDocumentChunk } from "@/types/database";
import { generateEmbedding } from "@/lib/ai/embeddings";

export const NO_SOURCES_FOUND_MESSAGE =
  "Ik kan hierover geen informatie terugvinden in de geselecteerde documenten.";

export interface RetrievalOptions {
  matchThreshold?: number;
  matchCount?: number;
  documentIds?: string[];
}

export interface GroundedRetrievalResult {
  chunks: MatchedDocumentChunk[];
  citations: CitationItem[];
  hasContext: boolean;
  fallbackMessage: string | null;
  systemPrompt: string;
}

export async function retrieveRelevantChunks(
  supabase: SupabaseClient,
  query: string,
  options: RetrievalOptions = {}
): Promise<MatchedDocumentChunk[]> {
  const queryEmbedding = await generateEmbedding(query);

  const filterDocumentIds =
    options.documentIds && options.documentIds.length > 0
      ? options.documentIds
      : null;

  const { data, error } = await supabase.rpc("match_document_chunks", {
    query_embedding: queryEmbedding,
    match_threshold: options.matchThreshold ?? 0.45,
    match_count: options.matchCount ?? 6,
    filter_document_ids: filterDocumentIds,
    query_text: query,
  });

  if (error) {
    throw new Error(`Vector search mislukt: ${error.message}`);
  }

  return (data ?? []) as MatchedDocumentChunk[];
}

export function mapChunksToCitations(
  chunks: MatchedDocumentChunk[]
): CitationItem[] {
  return chunks.map((chunk) => ({
    chunkId: chunk.id,
    documentId: chunk.document_id,
    documentTitle: chunk.document_title,
    sectionLabel: chunk.section_label,
    chunkIndex: chunk.chunk_index,
    excerpt: chunk.content,
    similarity: Number(chunk.similarity.toFixed(4)),
  }));
}

export function buildGroundedSystemPrompt(
  chunks: MatchedDocumentChunk[]
): string {
  if (chunks.length === 0) {
    return NO_SOURCES_FOUND_MESSAGE;
  }

  const contextBlocks = chunks
    .map((chunk, index) => {
      const header = `[Bron ${index + 1}] Document: "${chunk.document_title}"${
        chunk.section_label ? ` | Sectie: "${chunk.section_label}"` : ""
      } | Chunk #${chunk.chunk_index} | Relevantie: ${Math.round(
        chunk.similarity * 100
      )}%`;
      return `${header}\n${chunk.content}`;
    })
    .join("\n\n---\n\n");

  return [
    "Je bent DocuBrief AI, een nauwkeurige Nederlandse document- en intake-assistent.",
    "Beantwoord de vraag UITSLUITEND op basis van de meegeleverde bronfragmenten in het Nederlands. Verwijs achter elke bewering met [Bron X]. Als het antwoord niet in de bronnen staat, zeg dat eerlijk en verzin niets.",
    "",
    "Meegeleverde bronfragmenten:",
    contextBlocks,
  ].join("\n");
}

export async function retrieveGroundedContext(
  supabase: SupabaseClient,
  query: string,
  options: RetrievalOptions = {}
): Promise<GroundedRetrievalResult> {
  const chunks = await retrieveRelevantChunks(supabase, query, options);

  if (chunks.length === 0) {
    return {
      chunks: [],
      citations: [],
      hasContext: false,
      fallbackMessage: NO_SOURCES_FOUND_MESSAGE,
      systemPrompt: NO_SOURCES_FOUND_MESSAGE,
    };
  }

  return {
    chunks,
    citations: mapChunksToCitations(chunks),
    hasContext: true,
    fallbackMessage: null,
    systemPrompt: buildGroundedSystemPrompt(chunks),
  };
}
