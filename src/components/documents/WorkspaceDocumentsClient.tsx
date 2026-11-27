"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DocumentDropzone } from "@/components/documents/DocumentDropzone";
import { DocumentList } from "@/components/documents/DocumentList";
import type { DocumentRecord } from "@/types/database";

interface WorkspaceDocumentsClientProps {
  initialDocuments: DocumentRecord[];
}

export function WorkspaceDocumentsClient({
  initialDocuments,
}: WorkspaceDocumentsClientProps) {
  const router = useRouter();
  const [documents, setDocuments] =
    useState<DocumentRecord[]>(initialDocuments);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleUploadSuccess(newDoc: DocumentRecord) {
    setDocuments((prev) => [newDoc, ...prev.filter((d) => d.id !== newDoc.id)]);
    router.refresh();
  }

  async function handleDelete(documentId: string) {
    setDeletingId(documentId);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "DELETE",
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setDeleteError(payload.error ?? "Verwijderen van document mislukt.");
        return;
      }

      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
      router.refresh();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Netwerkfout bij het verwijderen."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <DocumentDropzone onUploadSuccess={handleUploadSuccess} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Geüploade documenten ({documents.length})
          </h2>
        </div>

        {deleteError && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {deleteError}
          </p>
        )}

        <DocumentList
          documents={documents}
          deletingId={deletingId}
          onDelete={handleDelete}
        />
      </section>
    </div>
  );
}
