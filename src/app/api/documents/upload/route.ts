import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  documentUploadMetaSchema,
} from "@/lib/validators/document";
import {
  extractTextFromFile,
  UnreadableDocumentError,
} from "@/lib/parsers/extractText";
import { chunkDocumentText } from "@/lib/ai/chunker";
import { generateEmbeddings } from "@/lib/ai/embeddings";
import type { DocumentRecord } from "@/types/database";

type AllowedMimeType = (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

function resolveMimeType(file: File): string {
  const lowerName = file.name.toLowerCase();
  const reported = file.type.toLowerCase();

  if (
    reported === "application/pdf" ||
    reported === "text/plain" ||
    reported === "text/markdown"
  ) {
    return reported;
  }

  // Browsers sturen .md soms als "" of "application/octet-stream"
  if (lowerName.endsWith(".md")) {
    return "text/markdown";
  }
  if (lowerName.endsWith(".txt")) {
    return "text/plain";
  }
  if (lowerName.endsWith(".pdf")) {
    return "application/pdf";
  }

  return reported || "application/octet-stream";
}

function deriveDefaultTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, "").trim();
  return withoutExt || fileName;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Je moet ingelogd zijn om documenten te uploaden." },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Ongeldig uploadformulier (multipart/form-data verwacht)." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Selecteer een geldig bestand om te uploaden." },
      { status: 400 }
    );
  }

  const rawTitle = formData.get("title");
  const title =
    typeof rawTitle === "string" && rawTitle.trim().length > 0
      ? rawTitle.trim()
      : deriveDefaultTitle(fileEntry.name);

  const resolvedMime = resolveMimeType(fileEntry);

  const validation = documentUploadMetaSchema.safeParse({
    title,
    fileName: fileEntry.name,
    mimeType: resolvedMime,
    fileSize: fileEntry.size,
  });

  if (!validation.success) {
    const firstIssue = validation.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue ?? "Ongeldige bestandsgegevens." },
      { status: 400 }
    );
  }

  const validMeta = validation.data;

  const { data: createdDoc, error: insertDocError } = await supabase
    .from("documents")
    .insert({
      user_id: user.id,
      title: validMeta.title,
      file_name: validMeta.fileName,
      mime_type: validMeta.mimeType as AllowedMimeType,
      char_count: 0,
      status: "verwerken",
    })
    .select("id, user_id, title, file_name, mime_type, char_count, status, created_at")
    .single();

  if (insertDocError || !createdDoc) {
    return NextResponse.json(
      { error: "Kon documentrecord niet aanmaken in de database." },
      { status: 500 }
    );
  }

  const documentId = (createdDoc as DocumentRecord).id;

  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    const { text, charCount } = await extractTextFromFile(
      arrayBuffer,
      validMeta.mimeType
    );

    const chunks = chunkDocumentText(text, {
      maxChars: 900,
      overlapChars: 150,
    });

    if (chunks.length === 0) {
      throw new UnreadableDocumentError(
        "Het document bevat geen bruikbare tekstpassages om te indexeren."
      );
    }

    const embeddings = await generateEmbeddings(
      chunks.map((chunk) => chunk.content)
    );

    const chunkRows = chunks.map((chunk, index) => {
      const embedding = embeddings[index];
      if (!embedding) {
        throw new Error("Ontbrekende embedding voor tekstchunk.");
      }

      return {
        document_id: documentId,
        user_id: user.id,
        chunk_index: chunk.chunkIndex,
        section_label: chunk.sectionLabel,
        content: chunk.content,
        embedding,
      };
    });

    const { error: insertChunksError } = await supabase
      .from("document_chunks")
      .insert(chunkRows);

    if (insertChunksError) {
      throw new Error(
        `Opslaan van tekstchunks mislukt: ${insertChunksError.message}`
      );
    }

    const { data: updatedDoc, error: updateDocError } = await supabase
      .from("documents")
      .update({
        status: "gereed",
        char_count: charCount,
      })
      .eq("id", documentId)
      .eq("user_id", user.id)
      .select("id, user_id, title, file_name, mime_type, char_count, status, created_at")
      .single();

    if (updateDocError || !updatedDoc) {
      throw new Error("Bijwerken van documentstatus naar gereed is mislukt.");
    }

    return NextResponse.json(
      {
        document: updatedDoc as DocumentRecord,
        chunkCount: chunks.length,
      },
      { status: 201 }
    );
  } catch (error) {
    await supabase
      .from("documents")
      .update({ status: "fout" })
      .eq("id", documentId)
      .eq("user_id", user.id);

    if (error instanceof UnreadableDocumentError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const message =
      error instanceof Error
        ? error.message
        : "Onbekende fout tijdens het verwerken van het document.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
