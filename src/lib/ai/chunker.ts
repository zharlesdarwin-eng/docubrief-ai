export interface TextChunk {
  chunkIndex: number;
  sectionLabel: string | null;
  content: string;
}

export interface ChunkerOptions {
  maxChars?: number;
  overlapChars?: number;
}

const DEFAULT_MAX_CHARS = 900;
const DEFAULT_OVERLAP_CHARS = 150;

function detectSectionLabel(paragraph: string): string | null {
  const firstLine = paragraph.split("\n")[0]?.trim() ?? "";

  const markdownHeading = firstLine.match(/^#{1,4}\s+(.+)$/);
  if (markdownHeading?.[1]) {
    return markdownHeading[1].trim().slice(0, 120);
  }

  const numberedHeading = firstLine.match(
    /^(?:sectie|hoofdstuk|artikel|deel|paragraaf)\s+[\d.]+(?:\s*[:\-–]\s*.+)?$/i
  );
  if (numberedHeading) {
    return firstLine.slice(0, 120);
  }

  return null;
}

function splitOversizedParagraph(paragraph: string, maxChars: number): string[] {
  if (paragraph.length <= maxChars) {
    return [paragraph];
  }

  const sentences = paragraph.split(/(?<=[.!?])\s+/);
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current.trim()) {
        parts.push(current.trim());
        current = "";
      }
      for (let i = 0; i < sentence.length; i += maxChars) {
        parts.push(sentence.slice(i, i + maxChars).trim());
      }
      continue;
    }

    if (current.length + sentence.length + 1 > maxChars && current.trim()) {
      parts.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * Splitst documenttekst op alinea's en koppen in chunks van circa 800-1000 tekens
 * met 150 tekens overlap en bewaart per chunk het dichtstbijzijnde sectielabel.
 */
export function chunkDocumentText(
  text: string,
  options: ChunkerOptions = {}
): TextChunk[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars = Math.min(
    options.overlapChars ?? DEFAULT_OVERLAP_CHARS,
    Math.floor(maxChars / 2)
  );

  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  const rawParagraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const chunks: TextChunk[] = [];
  let currentSection: string | null = null;
  let buffer = "";
  let chunkIndex = 0;

  const pushChunk = (content: string, sectionLabel: string | null) => {
    const trimmed = content.trim();
    if (!trimmed) {
      return;
    }

    chunks.push({
      chunkIndex,
      sectionLabel,
      content: trimmed,
    });
    chunkIndex += 1;
  };

  for (const rawParagraph of rawParagraphs) {
    const detectedSection = detectSectionLabel(rawParagraph);
    if (detectedSection) {
      if (buffer.trim().length > 0) {
        pushChunk(buffer, currentSection);
        buffer = "";
      }
      currentSection = detectedSection;
    }

    const parts = splitOversizedParagraph(rawParagraph, maxChars);

    for (const part of parts) {
      const separator = buffer.length > 0 ? "\n\n" : "";
      if (
        buffer.length + separator.length + part.length > maxChars &&
        buffer.trim().length > 0
      ) {
        const completedChunk = buffer.trim();
        pushChunk(completedChunk, currentSection);

        const overlapPrefix =
          overlapChars > 0 && completedChunk.length > overlapChars
            ? completedChunk.slice(completedChunk.length - overlapChars).trimStart()
            : "";

        buffer = overlapPrefix ? `${overlapPrefix}\n\n${part}` : part;
      } else {
        buffer = `${buffer}${separator}${part}`;
      }
    }
  }

  if (buffer.trim().length > 0) {
    pushChunk(buffer, currentSection);
  }

  return chunks;
}

export const chunkText = chunkDocumentText;
