import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WorkspaceSessionClient } from "@/components/chat/WorkspaceSessionClient";
import {
  hasSupabasePublicEnv,
  LOCAL_DEMO_DOCUMENTS,
  LOCAL_DEMO_SESSION,
} from "@/lib/demo/localDemo";
import type {
  ChatMessage,
  ChatSession,
  CitationItem,
  DocumentRecord,
} from "@/types/database";

interface WorkspaceSessionPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function WorkspaceSessionPage({
  params,
}: WorkspaceSessionPageProps) {
  const { sessionId } = await params;

  if (!hasSupabasePublicEnv()) {
    const cookieStore = await cookies();
    const isLocalDemo = cookieStore.get("docubrief_local_demo")?.value === "1";
    if (!isLocalDemo) {
      redirect("/login");
    }

    return (
      <WorkspaceSessionClient
        session={{ ...LOCAL_DEMO_SESSION, id: sessionId }}
        sessions={[{ ...LOCAL_DEMO_SESSION, id: sessionId }]}
        documents={LOCAL_DEMO_DOCUMENTS}
        initialMessages={[]}
        initialCitations={[]}
      />
    );
  }

  const supabase = await createClient();

  const [
    { data: sessionData },
    { data: sessionsData },
    { data: documentsData },
    { data: messagesData },
  ] = await Promise.all([
    supabase
      .from("chat_sessions")
      .select("id, user_id, title, created_at")
      .eq("id", sessionId)
      .maybeSingle(),
    supabase
      .from("chat_sessions")
      .select("id, user_id, title, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("documents")
      .select("id, user_id, title, file_name, mime_type, char_count, status, created_at")
      .eq("status", "gereed")
      .order("created_at", { ascending: false }),
    supabase
      .from("chat_messages")
      .select("id, session_id, user_id, role, content, citations_json, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true }),
  ]);

  if (!sessionData) {
    notFound();
  }

  const session = sessionData as ChatSession;
  const sessions = (sessionsData ?? []) as ChatSession[];
  const documents = (documentsData ?? []) as DocumentRecord[];
  const messages = (messagesData ?? []) as ChatMessage[];

  const latestCitations: CitationItem[] =
    messages
      .slice()
      .reverse()
      .find((msg) => msg.role === "assistant" && msg.citations_json.length > 0)
      ?.citations_json ?? [];

  return (
    <WorkspaceSessionClient
      session={session}
      sessions={sessions}
      documents={documents}
      initialMessages={messages}
      initialCitations={latestCitations}
    />
  );
}
