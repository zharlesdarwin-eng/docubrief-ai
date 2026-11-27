"use client";

import { useRef, useState } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  MAX_DOCUMENT_SIZE_BYTES,
} from "@/lib/validators/document";
import type { DocumentRecord } from "@/types/database";

interface DocumentDropzoneProps {
  onUploadSuccess?: (document: DocumentRecord) => void;
}

function isAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function DocumentDropzone({ onUploadSuccess }: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function uploadFile(file: File) {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isAllowedExtension(file.name)) {
      setErrorMessage(
        "Alleen PDF-, Markdown- (.md) en tekstbestanden (.txt) zijn toegestaan."
      );
      return;
    }

    if (file.size === 0) {
      setErrorMessage("Het gekozen bestand is leeg.");
      return;
    }

    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      setErrorMessage("Bestand is groter dan het maximum van 5 MB.");
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (customTitle.trim()) {
        formData.append("title", customTitle.trim());
      }

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        document?: DocumentRecord;
        chunkCount?: number;
        error?: string;
      };

      if (!response.ok || !payload.document) {
        setErrorMessage(
          payload.error ?? "Uploaden en indexeren van het document is mislukt."
        );
        return;
      }

      setCustomTitle("");
      setSuccessMessage(
        `"${payload.document.title}" is geïndexeerd (${
          payload.chunkCount ?? 0
        } passages).`
      );
      onUploadSuccess?.(payload.document);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Er is een netwerkfout opgetreden tijdens het uploaden."
      );
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!isUploading) {
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed bg-white p-6 text-center shadow-xs transition ${
          isDragging
            ? "border-slate-900 bg-slate-50"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.md,.txt,application/pdf,text/markdown,text/plain"
          onChange={handleFileChange}
          disabled={isUploading}
          className="hidden"
        />

        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
          {isUploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>

        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          {isUploading
            ? "Document verwerken en indexeren..."
            : "Sleep een document hierheen of kies een bestand"}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Ondersteund: PDF, Markdown (.md) en tekst (.txt) tot maximaal 5 MB.
        </p>

        <div className="mx-auto mt-4 flex max-w-md flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={customTitle}
            onChange={(event) => setCustomTitle(event.target.value)}
            disabled={isUploading}
            placeholder="Optionele documenttitel (bijv. Offerte Q4)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {isUploading ? "Bezig..." : "Bestand kiezen"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {successMessage}
        </p>
      )}
    </div>
  );
}
