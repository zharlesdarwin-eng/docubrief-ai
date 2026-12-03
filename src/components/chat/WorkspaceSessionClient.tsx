"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckSquare,
  FileText,
  History,
  PanelLeft,
  Square,
} from "lucide-react";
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
  const [showMobileSources, setShowMobileSources] = useState(false);
  const [showMobileInspector, setShowMobileInspector] = useState(false);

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
    setShowMobileInspector(true);
  }

  return (
    <div className="flex h-[calc(100vh-3rem)] flex-col gap-3">
      {/* Mobiele toolbar voor inklapbare panelen */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileSources((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
        >
          <PanelLeft className="h-3.5 w-3.5 text-[#1D4ED8]" />
          Documenten ({selectedDocIds.length})
        </button>
        <button
          type="button"
          onClick={() => setShowMobileInspector(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#1D4ED8]" />
          Bronnen ({citations.length})
        </button>
      </div>

      <div className="flex min-h-0 flex-1 gap-4">
        {/* Linker Paneel: Documenten & Sessiegeschiedenis (w-72) */}
        <aside
          className={`${
            showMobileSources ? "flex" : "hidden"
          } w-full shrink-0 flex-col gap-4 overflow-hidden lg:flex lg:w-72`}
        >
          <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-3.5 py-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                <FileText className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Actieve bronnen</span>
                <span className="tabular-nums text-[#475569]">
                  ({selectedDocIds.length}/{documents.length})
                </span>
              </h2>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {documents.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  Geen geïndexeerde documenten.{" "}
                  <Link href="/workspace" className="text-[#1D4ED8] underline">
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
                          ? "border-[#1D4ED8] bg-[#EEF2FF]/60 text-[#0F172A]"
                          : "border-slate-200 bg-white text-[#475569] hover:border-slate-300"
                      }`}
                    >
                      {isActive ? (
                        <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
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

          <section className="flex max-h-60 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                <History className="h-3.5 w-3.5 text-[#475569]" />
                Sessies
              </h2>
              <NewSessionButton
                label="Nieuw"
                className="px-2 py-1 text-[11px]"
              />
            </div>

            <ul className="flex-1 space-y-1 overflow-y-auto p-2.5">
              {sessions.map((item) => {
                const isCurrent = item.id === session.id;
                return (
                  <li key={item.id}>
                    <Link
                      href={`/workspace/${item.id}`}
                      className={`block truncate rounded-lg px-2.5 py-1.5 text-xs transition ${
                        isCurrent
                          ? "bg-[#EEF2FF] font-semibold text-[#3730A3]"
                          : "text-[#475569] hover:bg-slate-50"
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

        {/* Midden Paneel: Calm Chat */}
        <div className="min-w-0 flex-1">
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
            onExpandSources={() => setShowMobileSources(true)}
          />
        </div>

        {/* Rechter Paneel: Desktop (w-80 xl:w-96) + Mobiel Slide-Over Drawer */}
        <div className="hidden w-80 shrink-0 lg:block xl:w-96">
          <CitationDrawer
            citations={citations}
            messages={initialMessages}
            activeCitationId={activeCitationId}
            onSelectCitation={(citation) => handleSelectCitation(citation)}
          />
        </div>

        {showMobileInspector && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs lg:hidden">
            <div className="h-full w-full max-w-sm p-3">
              <CitationDrawer
                citations={citations}
                messages={initialMessages}
                activeCitationId={activeCitationId}
                onSelectCitation={(citation) => handleSelectCitation(citation)}
                onCloseMobile={() => setShowMobileInspector(false)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
