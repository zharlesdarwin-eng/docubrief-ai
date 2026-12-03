import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { UsageBadge } from "@/components/chat/UsageBadge";
import { NewSessionButton } from "@/components/chat/NewSessionButton";
import type { ChatSession } from "@/types/database";

const DEFAULT_DAILY_LIMIT = Number(process.env.DAILY_CHAT_LIMIT ?? "25");

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hasSupabaseEnv =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const cookieStore = await cookies();
  const isLocalDemo = cookieStore.get("docubrief_local_demo")?.value === "1";

  let userEmail = "demo@docubrief.nl";
  let sessions: ChatSession[] = [];
  let usedCount = 0;

  if (!hasSupabaseEnv) {
    if (!isLocalDemo) {
      redirect("/login");
    }
  } else {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login");
    }

    userEmail = user.email ?? "demo@docubrief.nl";
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: sessionsData }, { data: usageData }] = await Promise.all([
      supabase
        .from("chat_sessions")
        .select("id, user_id, title, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("daily_usage")
        .select("request_count")
        .eq("usage_date", today)
        .maybeSingle(),
    ]);

    sessions = (sessionsData ?? []) as ChatSession[];
    usedCount = usageData?.request_count ?? 0;
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Link
          href="/workspace"
          className="flex items-center gap-2 px-2 py-1 text-base font-semibold tracking-tight text-[#0F172A]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#3730A3]">
            <FileText className="h-4 w-4" />
          </span>
          DocuBrief AI
        </Link>

        <NewSessionButton className="mt-4 w-full" />

        <div className="mt-6 flex-1 overflow-y-auto">
          <p className="px-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Chat-sessies
          </p>
          <ul className="mt-2 space-y-1">
            {sessions.length === 0 ? (
              <li className="px-2 py-1.5 text-xs text-slate-400">
                Nog geen sessies
              </li>
            ) : (
              sessions.map((session) => (
                <li key={session.id}>
                  <Link
                    href={`/workspace/${session.id}`}
                    className="block truncate rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    {session.title}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
          <UsageBadge used={usedCount} limit={DEFAULT_DAILY_LIMIT} />
          <p className="truncate px-1 text-xs text-slate-500">{userEmail}</p>
        </div>
      </aside>

      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
