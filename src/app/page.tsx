import Link from "next/link";
import { ArrowRight, FileCheck2, ShieldCheck, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
          <Sparkles className="h-3.5 w-3.5" />
          DocuBrief AI · Betrouwbare RAG Workspace
        </span>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Analyseer klantdossiers en briefings met afgedwongen bronvermelding.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Upload PDF-, Markdown- of tekstbestanden en stel gerichte intake-vragen.
          Elk antwoord wordt onderbouwd met klikbare passages uit jouw eigen
          documenten, strikt geïsoleerd per account.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            Naar workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Inloggen
          </Link>
        </div>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <FileCheck2 className="h-5 w-5 text-slate-700" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Klikbare broncitaten
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Elke bewering verwijst direct naar de exacte tekstpassage en sectie
            uit het originele document.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ShieldCheck className="h-5 w-5 text-slate-700" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Strikte gebruikersisolatie (RLS)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Vector search via pgvector filtert op database-niveau op{" "}
            <code>auth.uid()</code>, zodat dossiers privé blijven.
          </p>
        </div>
      </div>
    </main>
  );
}
