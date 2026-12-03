"use client";

import { FileText, Loader2, Trash2 } from "lucide-react";
import type { DocumentRecord } from "@/types/database";

interface DocumentListProps {
  documents: DocumentRecord[];
  deletingId?: string | null;
  onDelete?: (documentId: string) => void;
}

const STATUS_BADGE_CLASSES: Record<DocumentRecord["status"], string> = {
  verwerken: "border-amber-200 bg-[#FFFBEB] text-[#B45309]",
  gereed: "border-indigo-200 bg-[#EEF2FF] text-[#3730A3]",
  fout: "border-rose-200 bg-rose-50 text-rose-700",
};

const STATUS_LABELS: Record<DocumentRecord["status"], string> = {
  verwerken: "Bezig",
  gereed: "Geïndexeerd",
  fout: "Fout",
};

export function DocumentList({
  documents,
  deletingId,
  onDelete,
}: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        Nog geen documenten geüpload. Voeg een briefing, offerte of klantdossier
        toe om te starten.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {documents.map((doc) => {
        const isDeleting = deletingId === doc.id;
        return (
          <li
            key={doc.id}
            className="flex items-center justify-between gap-4 px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">
                  {doc.title}
                </p>
                <p className="truncate text-xs text-slate-600 tabular-nums">
                  {doc.file_name} ·{" "}
                  {typeof doc.chunk_count === "number"
                    ? `${doc.chunk_count} passages · `
                    : ""}
                  {doc.char_count.toLocaleString("nl-NL")} tekens
                </p>
                {doc.status === "fout" && (
                  <p className="mt-0.5 text-[11px] text-rose-600">
                    Verwerking mislukt — verwijder dit bestand en upload het opnieuw.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium ${
                  STATUS_BADGE_CLASSES[doc.status]
                }`}
              >
                {STATUS_LABELS[doc.status]}
              </span>
              {onDelete && (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onDelete(doc.id)}
                  aria-label={`Verwijder ${doc.title}`}
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
