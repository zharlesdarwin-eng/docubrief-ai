"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Download, Loader2, Send, Sparkles } from "lucide-react";
import type { ChatMessage, CitationItem } from "@/types/database";

const STARTER_PROMPTS = [
  "Vat de belangrijkste deliverables en deadlines samen",
  "Welke risico's of ontbrekende gegevens staan in dit dossier?",
  "Maak een checklist voor de kick-off",
] as const;

interface ChatInterfaceProps {
  sessionId: string;
  sessionTitle: string;
  initialMessages: ChatMessage[];
  activeDocumentIds: string[];
  onCitationsChange?: (citations: CitationItem[]) => void;
  onSelectCitation?: (citation: CitationItem, allCitations: CitationItem[]) => void;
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

function renderMessageWithCitationBadges(
  content: string,
  citations: CitationItem[],
  onSelectCitation?: (citation: CitationItem, allCitations: CitationItem[]) => void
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
          className="mx-0.5 inline-flex items-center rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
        >
          Bron {bronNumber}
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
        className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-2xs transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
      >
        <BookOpen className="h-3 w-3" />
        Bron {bronNumber}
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
}: ChatInterfaceProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
          errorPayload.error ?? "Er ging iets mis bij het verwerken van je vraag."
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
              `- **[Bron ${idx + 1}]** ${cit.documentTitle}${section} (${Math.round(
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
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate text-sm font-semibold text-slate-900">
            {sessionTitle}
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] text-slate-500">
              {activeDocumentIds.length} document(en) actief
            </span>
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={messages.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-900 disabled:opacity-40"
            >
              <Download className="h-3 w-3" />
              Exporteer (.md)
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() => void sendQuestion(prompt)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-900 hover:bg-white disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3 text-slate-500" />
              {prompt}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            Stel een vraag over de geselecteerde documenten of kies een van de
            snelle starter-prompts hierboven. Elk antwoord verwijst met
            klikbare bronbadges naar de exacte tekstpassage.
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`rounded-xl p-3.5 text-sm ${
                message.role === "user"
                  ? "ml-8 bg-slate-900 text-white"
                  : "mr-4 border border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              <div className="whitespace-pre-wrap leading-relaxed">
                {message.role === "assistant" ? (
                  message.content ? (
                    renderMessageWithCitationBadges(
                      message.content,
                      message.citations_json,
                      onSelectCitation
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Antwoord genereren op basis van bronnen...
                    </span>
                  )
                ) : (
                  message.content
                )}
              </div>

              {message.role === "assistant" &&
                message.citations_json.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/80 pt-2.5">
                    {message.citations_json.map((citation, index) => (
                      <button
                        key={citation.chunkId}
                        type="button"
                        onClick={() =>
                          onSelectCitation?.(citation, message.citations_json)
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-900"
                      >
                        <BookOpen className="h-3 w-3 text-slate-500" />
                        Bron {index + 1}: {citation.documentTitle}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {errorMessage && (
        <div className="mx-3 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {errorMessage}
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className="border-t border-slate-200 p-3"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={isStreaming}
            placeholder="Stel een vraag over de geselecteerde documenten..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Verstuur
          </button>
        </div>
      </form>
    </div>
  );
}
