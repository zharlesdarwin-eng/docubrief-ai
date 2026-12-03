"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  AtSign,
  BookOpen,
  Download,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import type { ChatMessage, CitationItem } from "@/types/database";

const INTENT_CHIPS = [
  "Vat belangrijkste punten samen",
  "Extraheer intake-gegevens",
  "Check op ontbrekende informatie of risico's",
  "Maak een kick-off checklist",
] as const;

interface ChatInterfaceProps {
  sessionId: string;
  sessionTitle: string;
  initialMessages: ChatMessage[];
  activeDocumentIds: string[];
  onCitationsChange?: (citations: CitationItem[]) => void;
  onSelectCitation?: (
    citation: CitationItem,
    allCitations: CitationItem[]
  ) => void;
  onExpandSources?: () => void;
}

function decodeCitationsHeader(encoded: string | null): CitationItem[] {
  if (!encoded) {
    return [];
  }
  try {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder("utf-8").decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed) ? (parsed as CitationItem[]) : [];
  } catch {
    return [];
  }
}

function isMissingCoverageMessage(content: string): boolean {
  const lower = content.toLowerCase();
  return (
    lower.includes("geen informatie terugvinden") ||
    lower.includes("geen directe dekking")
  );
}

function renderMessageWithCitationPills(
  content: string,
  citations: CitationItem[],
  onSelectCitation?: (
    citation: CitationItem,
    allCitations: CitationItem[]
  ) => void
) {
  const parts = content.split(/(\[Bron\s+\d+\])/g);

  return parts.map((part, idx) => {
    const match = part.match(/^\[Bron\s+(\d+)\]$/);
    if (!match?.[1]) {
      return <span key={idx}>{part}</span>;
    }

    const bronNumber = Number(match[1]);
    const citation = citations[bronNumber - 1];

    if (!citation) {
      return (
        <span
          key={idx}
          className="mx-0.5 inline-flex items-center rounded-lg bg-[#EEF2FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#3730A3] tabular-nums"
        >
          [{bronNumber}]
        </span>
      );
    }

    return (
      <button
        key={idx}
        type="button"
        onClick={() => onSelectCitation?.(citation, citations)}
        title={`${citation.documentTitle}${
          citation.sectionLabel ? ` — ${citation.sectionLabel}` : ""
        }`}
        className="mx-0.5 inline-flex items-center rounded-lg bg-[#EEF2FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#3730A3] tabular-nums transition hover:bg-[#1D4ED8] hover:text-white"
      >
        [{bronNumber}]
      </button>
    );
  });
}

export function ChatInterface({
  sessionId,
  sessionTitle,
  initialMessages,
  activeDocumentIds,
  onCitationsChange,
  onSelectCitation,
  onExpandSources,
}: ChatInterfaceProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || isStreaming) {
      return;
    }

    setErrorMessage(null);
    setIsStreaming(true);
    setInput("");

    const userMessage: ChatMessage = {
      id: `local-user-${Date.now()}`,
      session_id: sessionId,
      user_id: "",
      role: "user",
      content: trimmed,
      citations_json: [],
      created_at: new Date().toISOString(),
    };

    const assistantMessageId = `local-assistant-${Date.now()}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMessageId,
      session_id: sessionId,
      user_id: "",
      role: "assistant",
      content: "",
      citations_json: [],
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage, placeholderAssistant]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          message: trimmed,
          documentIds:
            activeDocumentIds.length > 0 ? activeDocumentIds : undefined,
        }),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errorPayload.error ??
            "Er ging iets mis bij het verwerken van je vraag."
        );
      }

      const citations = decodeCitationsHeader(
        response.headers.get("X-DocuBrief-Citations")
      );

      if (citations.length > 0) {
        onCitationsChange?.(citations);
      }

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? { ...msg, citations_json: citations }
            : msg
        )
      );

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Streaming response kon niet worden gelezen.");
      }

      const decoder = new TextDecoder("utf-8");
      let accumulatedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        accumulatedText += decoder.decode(value, { stream: true });
        const currentSnapshot = accumulatedText;

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMessageId
              ? { ...msg, content: currentSnapshot }
              : msg
          )
        );
      }

      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Onbekende fout tijdens het chatten.";
      setErrorMessage(message);
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== assistantMessageId)
      );
    } finally {
      setIsStreaming(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void sendQuestion(input);
    }
  }

  function handleExportMarkdown() {
    if (messages.length === 0) {
      return;
    }

    const lines: string[] = [
      `# ${sessionTitle}`,
      `Geëxporteerd op: ${new Date().toLocaleString("nl-NL")}`,
      "",
    ];

    for (const msg of messages) {
      if (msg.role === "user") {
        lines.push(`## Vraag`, "", msg.content, "");
      } else {
        lines.push(`## Antwoord`, "", msg.content, "");
        if (msg.citations_json.length > 0) {
          lines.push("### Gebruikte bronnen");
          msg.citations_json.forEach((cit, idx) => {
            const section = cit.sectionLabel ? ` — ${cit.sectionLabel}` : "";
            lines.push(
              `- **[${idx + 1}]** ${cit.documentTitle}${section} (${Math.round(
                cit.similarity * 100
              )}% match)`
            );
          });
          lines.push("");
        }
      }
    }

    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = sessionTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "");
    link.href = url;
    link.download = `${safeName || "intake-analyse"}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Sticky Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-5 py-3 backdrop-blur-md">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-[#0F172A]">
            {sessionTitle}
          </h2>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#475569] tabular-nums">
            <AtSign className="h-3 w-3 text-[#1D4ED8]" />
            <span>
              {activeDocumentIds.length} document(en) actief als context
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportMarkdown}
          disabled={messages.length === 0}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5 text-[#475569]" />
          Exporteer (.md)
        </button>
      </header>

      {/* Berichtenstroom */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 pb-32">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-prose rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
            <p className="text-sm font-medium text-[#0F172A]">
              Klaar voor intake-analyse
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              Stel een gerichte vraag over de geselecteerde documenten of kies
              een van de onderstaande intent-chips. Elk antwoord wordt onderbouwd
              met klikbare bronvermeldingen.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const isAssistant = message.role === "assistant";
            const showMissingNotice =
              isAssistant &&
              message.content.length > 0 &&
              message.citations_json.length === 0 &&
              isMissingCoverageMessage(message.content);

            return (
              <div
                key={message.id}
                className={
                  isAssistant
                    ? "mx-auto max-w-prose rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                    : "ml-auto max-w-lg rounded-xl bg-[#0F172A] px-4 py-3 text-white"
                }
              >
                {showMissingNotice ? (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#B45309]">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-semibold">
                          Geen directe dekking gevonden in de geselecteerde
                          documenten
                        </p>
                        <p className="mt-1 leading-relaxed">
                          {message.content}
                        </p>
                        {onExpandSources && (
                          <button
                            type="button"
                            onClick={onExpandSources}
                            className="mt-2.5 inline-flex items-center rounded-lg border border-[#FDE68A] bg-white px-2.5 py-1 text-[11px] font-medium text-[#B45309] transition hover:bg-amber-50"
                          >
                            Bronselectie controleren of uitbreiden
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`whitespace-pre-wrap text-sm leading-relaxed ${
                      isAssistant ? "text-[#0F172A]" : "text-white"
                    }`}
                  >
                    {isAssistant ? (
                      message.content ? (
                        renderMessageWithCitationPills(
                          message.content,
                          message.citations_json,
                          onSelectCitation
                        )
                      ) : (
                        <span className="inline-flex items-center gap-2 text-xs text-[#475569]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8]" />
                          Bronnen raadplegen en antwoord opstellen...
                        </span>
                      )
                    ) : (
                      message.content
                    )}
                  </div>
                )}

                {isAssistant && message.citations_json.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    {message.citations_json.map((citation, index) => (
                      <button
                        key={citation.chunkId}
                        type="button"
                        onClick={() =>
                          onSelectCitation?.(citation, message.citations_json)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-medium text-[#3730A3] transition hover:bg-[#1D4ED8] hover:text-white"
                      >
                        <BookOpen className="h-3 w-3" />
                        <span className="tabular-nums font-semibold">
                          [{index + 1}]
                        </span>
                        <span className="max-w-[180px] truncate">
                          {citation.documentTitle}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Zwevende Sticky Prompt Bar */}
      <div className="sticky bottom-0 z-10 border-t border-slate-200 bg-white/85 px-4 py-3 backdrop-blur-md">
        {messages.length === 0 && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {INTENT_CHIPS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isStreaming}
                onClick={() => void sendQuestion(prompt)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#475569] transition hover:border-[#1D4ED8] hover:bg-[#EEF2FF] hover:text-[#3730A3] disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 text-[#1D4ED8]" />
                {prompt}
              </button>
            ))}
          </div>
        )}

        {errorMessage && (
          <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isStreaming}
              placeholder="Stel een vraag over @actieve documenten... (Ctrl/Cmd + Enter)"
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none disabled:bg-slate-50"
            />
          </div>
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 text-sm font-medium text-white transition hover:bg-[#3730A3] disabled:opacity-50"
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Verstuur
          </button>
        </form>
      </div>
    </div>
  );
}
