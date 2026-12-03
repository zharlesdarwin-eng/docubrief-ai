"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, FileText, ListChecks, X } from "lucide-react";
import type { ChatMessage, CitationItem } from "@/types/database";

interface CitationDrawerProps {
  citations: CitationItem[];
  messages?: ChatMessage[];
  activeCitationId?: string | null;
  onSelectCitation?: (citation: CitationItem) => void;
  onCloseMobile?: () => void;
}

export function CitationDrawer({
  citations,
  messages = [],
  activeCitationId,
  onSelectCitation,
  onCloseMobile,
}: CitationDrawerProps) {
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"sources" | "intake">("sources");
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (!activeCitationId || activeTab !== "sources") {
      return;
    }
    const target = cardRefs.current.get(activeCitationId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeCitationId, activeTab]);

  async function handleCopyCitation(
    event: React.MouseEvent<HTMLButtonElement>,
    citation: CitationItem
  ) {
    event.stopPropagation();
    const sourceLine = citation.sectionLabel
      ? `— Bron: ${citation.documentTitle} (Sectie: ${citation.sectionLabel})`
      : `— Bron: ${citation.documentTitle}`;
    const formatted = `"${citation.excerpt}"\n${sourceLine}`;

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(citation.chunkId);
      setTimeout(() => {
        setCopiedId((current) =>
          current === citation.chunkId ? null : current
        );
      }, 2000);
    } catch {
      // Klembord niet beschikbaar in deze context
    }
  }

  const assistantSummaries = messages.filter(
    (msg) => msg.role === "assistant" && msg.content.trim().length > 0
  );

  async function handleCopyIntakeSummary() {
    if (assistantSummaries.length === 0) {
      return;
    }
    const text = assistantSummaries.map((m) => m.content).join("\n\n---\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Klembord niet beschikbaar
    }
  }

  return (
    <aside className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("sources")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              activeTab === "sources"
                ? "bg-[#EEF2FF] text-[#3730A3]"
                : "text-[#475569] hover:bg-slate-50"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Bronnen</span>
            <span className="tabular-nums">({citations.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("intake")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              activeTab === "intake"
                ? "bg-[#EEF2FF] text-[#3730A3]"
                : "text-[#475569] hover:bg-slate-50"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Intake</span>
          </button>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Sluit bronpaneel"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {activeTab === "sources" ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {citations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#475569]">
              Klik op een{" "}
              <span className="rounded bg-[#EEF2FF] px-1 py-0.5 font-semibold text-[#3730A3]">
                [1]
              </span>
              -citatie in een antwoord om de exacte brontekst, sectie en
              relevantiescore te inspecteren.
            </p>
          ) : (
            citations.map((citation, index) => {
              const isSelected = activeCitationId === citation.chunkId;
              return (
                <div
                  key={citation.chunkId}
                  ref={(el) => {
                    if (el) {
                      cardRefs.current.set(citation.chunkId, el);
                    } else {
                      cardRefs.current.delete(citation.chunkId);
                    }
                  }}
                  onClick={() => onSelectCitation?.(citation)}
                  className={`cursor-pointer rounded-xl border p-3.5 text-xs transition ${
                    isSelected
                      ? "border-[#1D4ED8] bg-[#EEF2FF]/40 ring-1 ring-[#1D4ED8]/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                      <span>
                        <span className="tabular-nums text-[#3730A3]">
                          [{index + 1}]
                        </span>{" "}
                        {citation.documentTitle}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-lg bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#3730A3] tabular-nums">
                      {Math.round(citation.similarity * 100)}% match
                    </span>
                  </div>

                  {citation.sectionLabel && (
                    <p className="mt-1.5 text-[11px] font-medium text-[#475569] tabular-nums">
                      Sectie: {citation.sectionLabel} · Fragment #
                      {citation.chunkIndex + 1}
                    </p>
                  )}

                  <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-2.5 leading-relaxed text-[#0F172A]">
                    {citation.excerpt}
                  </p>

                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={(event) =>
                        void handleCopyCitation(event, citation)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#475569] transition hover:border-[#1D4ED8] hover:text-[#3730A3]"
                    >
                      {copiedId === citation.chunkId ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Gekopieerd
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Kopieer citaat
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-medium text-[#475569]">
              Samenvattingen uit dit gesprek ({assistantSummaries.length})
            </p>
            <button
              type="button"
              onClick={() => void handleCopyIntakeSummary()}
              disabled={assistantSummaries.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] transition hover:border-[#1D4ED8] disabled:opacity-40"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  Gekopieerd
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Kopieer alles
                </>
              )}
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto">
            {assistantSummaries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs text-[#475569]">
                Stel eerst een intake-vraag om hier een kopieerbare
                samenvatting te verzamelen.
              </p>
            ) : (
              assistantSummaries.map((msg, idx) => (
                <div
                  key={msg.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A]"
                >
                  <p className="mb-1 text-[11px] font-semibold text-[#3730A3] tabular-nums">
                    Analyse #{idx + 1}
                  </p>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
