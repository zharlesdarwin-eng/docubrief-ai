import { extractText } from "unpdf";

export interface ExtractedDocumentText {
  text: string;
  charCount: number;
}

export class UnreadableDocumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnreadableDocumentError";
  }
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extraheert schone UTF-8 tekst uit ondersteunde documentformaten (.txt, .md, .pdf).
 */
export async function extractTextFromFile(
  fileBuffer: ArrayBuffer,
  mimeType: string
): Promise<ExtractedDocumentText> {
  if (mimeType === "text/plain" || mimeType === "text/markdown") {
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const text = normalizeExtractedText(decoder.decode(fileBuffer));

    if (!text) {
      throw new UnreadableDocumentError(
        "Het geüploade tekstbestand is leeg en bevat geen leesbare tekst."
      );
    }

    return {
      text,
      charCount: text.length,
    };
  }

  if (mimeType === "application/pdf") {
    const uint8Array = new Uint8Array(fileBuffer);
    const result = await extractText(uint8Array, { mergePages: true });
    const text = normalizeExtractedText(result.text);

    if (!text) {
      throw new UnreadableDocumentError(
        "De geüploade PDF bevat geen leesbare tekst (mogelijk een gescande afbeelding). Upload een PDF met selecteerbare tekst."
      );
    }

    return {
      text,
      charCount: text.length,
    };
  }

  throw new UnreadableDocumentError(
    `Niet-ondersteund bestandstype: ${mimeType}`
  );
}
