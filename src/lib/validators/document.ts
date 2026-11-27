import { z } from "zod";

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "text/markdown",
  "text/plain",
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [".pdf", ".md", ".txt"] as const;

export const documentUploadMetaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titel is verplicht.")
    .max(160, "Titel mag maximaal 160 tekens bevatten."),
  fileName: z.string().trim().min(1, "Bestandsnaam is verplicht."),
  mimeType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES, {
    errorMap: () => ({
      message: "Alleen PDF-, Markdown- (.md) en tekstbestanden (.txt) zijn toegestaan.",
    }),
  }),
  fileSize: z
    .number()
    .int()
    .positive("Bestand mag niet leeg zijn.")
    .max(MAX_DOCUMENT_SIZE_BYTES, "Bestand mag maximaal 5 MB groot zijn."),
});

export const chatRequestSchema = z.object({
  sessionId: z.string().uuid("Ongeldig sessie-ID."),
  message: z
    .string()
    .trim()
    .min(1, "Stel eerst een vraag.")
    .max(4000, "Vraag mag maximaal 4000 tekens bevatten."),
  documentIds: z.array(z.string().uuid()).optional(),
});

export type DocumentUploadMeta = z.infer<typeof documentUploadMetaSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
