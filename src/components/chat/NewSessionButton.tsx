"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquarePlus } from "lucide-react";
import type { ChatSession } from "@/types/database";

interface NewSessionButtonProps {
  label?: string;
  className?: string;
}

export function NewSessionButton({
  label = "Nieuwe intake-analyse",
  className = "",
}: NewSessionButtonProps) {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCreate() {
    if (isCreating) {
      return;
    }
    setIsCreating(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        session?: ChatSession;
        error?: string;
      };
      if (response.ok && payload.session) {
        router.push(`/workspace/${payload.session.id}`);
        router.refresh();
      } else {
        setErrorMessage(
          payload.error ?? "Kon geen nieuwe intake-sessie starten."
        );
      }
    } catch {
      setErrorMessage("Netwerkfout bij het starten van de sessie.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleCreate}
        disabled={isCreating}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 ${className}`}
      >
        {isCreating ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <MessageSquarePlus className="h-4 w-4" />
        )}
        {label}
      </button>
      {errorMessage && (
        <p className="text-[11px] text-rose-600">{errorMessage}</p>
      )}
    </div>
  );
}
