"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckSquare, FileText, History, Square } from "lucide-react";
import { ChatInterface } from "@/components/chat/ChatInterface";
import { CitationDrawer } from "@/components/chat/CitationDrawer";
import { NewSessionButton } from "@/components/chat/NewSessionButton";
import type {
  ChatMessage,
  ChatSession,
  CitationItem,
  DocumentRecord,
} from "@/types/database";

interface WorkspaceSessionClientProps {
  session: ChatSession;
  sessions: ChatSession[];
  documents: DocumentRecord[];
  initialMessages: ChatMessage[];
  initialCitations: CitationItem[];
}

export function WorkspaceSessionClient({
  session,
  sessions,
  documents,
  initialMessages,
  initialCitations,
}: WorkspaceSessionClientProps) {
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(() =>
    documents.map((doc) => doc.id)
  );
  const [citations, setCitations] = useState<CitationItem[]>(initialCitations);
  const [activeCitationId, setActiveCitationId] = useState<string | null>(
    initialCitations[0]?.chunkId ?? null
  );

  function toggleDocument(docId: string) {
    setSelectedDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  }

  function handleSelectCitation(
    citation: CitationItem,
    messageCitations?: CitationItem[]
  ) {
    if (messageCitations && messageCitations.length > 0) {
      setCitations(messageCitations);
    }
    setActiveCitationId(citation.chunkId);
  }

  return (
    <div className="grid h-[calc(100vh-3rem)] grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Linker kolom: Documentfilter + Sessiegeschiedenis */}
      <aside className="flex h-full flex-col gap-4 overflow-hidden lg:col-span-3">
        <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-3.5 py-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <FileText className="h-3.5 w-3.5 text-slate-600" />
              Actieve documenten ({selectedDocIds.length}/{documents.length})
            </h2>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
            {documents.length === 0 ? (
              <p className="text-xs text-slate-500">
                Geen geïndexeerde documenten.{" "}
                <Link href="/workspace" className="underline">
                  Upload eerst een document
                </Link>
                .
              </p>
            ) : (
              documents.map((doc) => {
                const isActive = selectedDocIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDocument(doc.id)}
                    className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      isActive
                        ? "border-slate-900 bg-slate-50 text-slate-900"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {isActive ? (
                      <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-900" />
                    ) : (
                      <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {doc.title}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="flex max-h-64 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <History className="h-3.5 w-3.5 text-slate-600" />
              Sessies
            </h2>
            <NewSessionButton label="Nieuw" className="px-2 py-1 text-[11px]" />
          </div>

          <ul className="flex-1 space-y-1 overflow-y-auto p-2.5">
            {sessions.map((item) => {
              const isCurrent = item.id === session.id;
              return (
                <li key={item.id}>
                  <Link
                    href={`/workspace/${item.id}`}
                    className={`block truncate rounded-md px-2.5 py-1.5 text-xs transition ${
                      isCurrent
                        ? "bg-slate-900 font-medium text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </aside>

      {/* Midden: Streaming Chat-interface */}
      <div className="h-full min-h-[420px] lg:col-span-5">
        <ChatInterface
          sessionId={session.id}
          sessionTitle={session.title}
          initialMessages={initialMessages}
          activeDocumentIds={selectedDocIds}
          onCitationsChange={(nextCitations) => {
            setCitations(nextCitations);
            if (nextCitations[0]) {
              setActiveCitationId(nextCitations[0].chunkId);
            }
          }}
          onSelectCitation={(citation, msgCitations) =>
            handleSelectCitation(citation, msgCitations)
          }
        />
      </div>

      {/* Rechts: Bronvermelding-paneel */}
      <div className="h-full min-h-[360px] lg:col-span-4">
        <CitationDrawer
          citations={citations}
          activeCitationId={activeCitationId}
          onSelectCitation={(citation) => handleSelectCitation(citation)}
        />
      </div>
    </div>
  );
}
