import { createClient } from "@/lib/supabase/server";
import { WorkspaceDocumentsClient } from "@/components/documents/WorkspaceDocumentsClient";
import { NewSessionButton } from "@/components/chat/NewSessionButton";
import type { DocumentRecord } from "@/types/database";

export default async function WorkspacePage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("id, user_id, title, file_name, mime_type, char_count, status, created_at")
    .order("created_at", { ascending: false });

  const documents = (data ?? []) as DocumentRecord[];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Documentbeheer &amp; Intake
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Beheer je geïndexeerde briefings, offertes en dossiers of start een
            nieuwe chat-sessie.
          </p>
        </div>
        <NewSessionButton label="Start intake-chat" />
      </header>

      <WorkspaceDocumentsClient initialDocuments={documents} />
    </div>
  );
}
