import { createClient } from "@/lib/supabase/server";
import { WorkspaceDocumentsClient } from "@/components/documents/WorkspaceDocumentsClient";
import { NewSessionButton } from "@/components/chat/NewSessionButton";
import type { DocumentRecord } from "@/types/database";

const LOCAL_DEMO_DOCUMENTS: DocumentRecord[] = [
  {
    id: "demo-doc-1",
    user_id: "demo-user",
    title: "Klantbriefing — Nieuw Klantportaal (Van Dijk Logistics)",
    file_name: "klantbriefing-van-dijk.md",
    mime_type: "text/markdown",
    char_count: 1620,
    chunk_count: 3,
    status: "gereed",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-doc-2",
    user_id: "demo-user",
    title: "Offerte & Scope-afspraak — Klantportaal Fase 1",
    file_name: "offerte-scope-van-dijk.md",
    mime_type: "text/markdown",
    char_count: 1480,
    chunk_count: 3,
    status: "gereed",
    created_at: new Date().toISOString(),
  },
];

export default async function WorkspacePage() {
  const hasSupabaseEnv =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  let documents: DocumentRecord[] = [];

  if (!hasSupabaseEnv) {
    documents = LOCAL_DEMO_DOCUMENTS;
  } else {
    const supabase = await createClient();
    const { data } = await supabase
      .from("documents")
      .select(
        "id, user_id, title, file_name, mime_type, char_count, status, created_at, document_chunks(count)"
      )
      .order("created_at", { ascending: false });

    type DocumentWithCountRow = DocumentRecord & {
      document_chunks?: { count: number }[];
    };

    documents = ((data ?? []) as DocumentWithCountRow[]).map(
      ({ document_chunks, ...doc }) => ({
        ...doc,
        chunk_count: document_chunks?.[0]?.count ?? 0,
      })
    );
  }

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
