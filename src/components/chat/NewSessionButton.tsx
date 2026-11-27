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

  async function handleCreate() {
    if (isCreating) {
      return;
    }
    setIsCreating(true);
    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json()) as { session?: ChatSession };
      if (response.ok && payload.session) {
        router.push(`/workspace/${payload.session.id}`);
        router.refresh();
      }
    } finally {
      setIsCreating(false);
    }
  }

  return (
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
  );
}
