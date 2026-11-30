"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, FileText } from "lucide-react";
import type { CitationItem } from "@/types/database";

interface CitationDrawerProps {
  citations: CitationItem[];
  activeCitationId?: string | null;
  onSelectCitation?: (citation: CitationItem) => void;
}

export function CitationDrawer({
  citations,
  activeCitationId,
  onSelectCitation,
}: CitationDrawerProps) {
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!activeCitationId) {
      return;
    }
    const target = cardRefs.current.get(activeCitationId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeCitationId]);

  return (
    <aside className="flex h-full flex-col rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <BookOpen className="h-4 w-4 text-slate-600" />
          Bronvermeldingen ({citations.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Klik op een [Bron X]-badge in de chat om de exacte passage te
          inspecteren.
        </p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {citations.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
            Nog geen bronpassages geselecteerd. Stel een vraag of klik op een
            bronbadge in een antwoord.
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
                className={`cursor-pointer rounded-lg border p-3.5 text-xs transition ${
                  isSelected
                    ? "border-slate-900 bg-slate-50 ring-2 ring-slate-900/10"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                    <span>
                      [Bron {index + 1}] {citation.documentTitle}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {Math.round(citation.similarity * 100)}% match
                  </span>
                </div>

                {citation.sectionLabel && (
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                    Sectie: {citation.sectionLabel} · Fragment #
                    {citation.chunkIndex + 1}
                  </p>
                )}

                <p className="mt-2 whitespace-pre-wrap rounded-md border border-slate-100 bg-white p-2.5 leading-relaxed text-slate-700">
                  {citation.excerpt}
                </p>

                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={(event) => void handleCopyCitation(event, citation)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-900 hover:text-slate-900"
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
    </aside>
  );
}
