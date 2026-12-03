import type { ChatSession, CitationItem, DocumentRecord } from "@/types/database";

export function hasSupabasePublicEnv(): boolean {
  return (
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export const LOCAL_DEMO_DOCUMENTS: DocumentRecord[] = [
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

export const LOCAL_DEMO_SESSION: ChatSession = {
  id: "demo-session-1",
  user_id: "demo-user",
  title: "Intake-analyse: Van Dijk Klantportaal",
  created_at: new Date().toISOString(),
};

export const LOCAL_DEMO_CITATIONS: CitationItem[] = [
  {
    chunkId: "demo-chunk-1",
    documentId: "demo-doc-1",
    documentTitle: "Klantbriefing — Nieuw Klantportaal (Van Dijk Logistics)",
    sectionLabel: "2. Belangrijkste Deliverables",
    chunkIndex: 1,
    excerpt:
      "1. Authenticatie en rolbeheer (Klantbeheerder, Planner, Alleen-lezen). 2. Zendingen-dashboard met realtime statusfilters. 3. Digitaal aanmeldformulier voor nieuwe pallets en pakketten. 4. Koppeling met TransFollow API v3 (elke 5 minuten). 5. Exportfunctie naar CSV en PDF.",
    similarity: 0.91,
  },
  {
    chunkId: "demo-chunk-2",
    documentId: "demo-doc-2",
    documentTitle: "Offerte & Scope-afspraak — Klantportaal Fase 1",
    sectionLabel: "4. Begroting & Betalingscondities",
    chunkIndex: 2,
    excerpt:
      "Vaste projectprijs Fase 1: EUR 28.500,- exclusief btw. Betalingstermijn: 40% bij akkoord en kick-off, 30% bij oplevering staging (28 februari), 30% bij productie-oplevering (24 maart).",
    similarity: 0.88,
  },
];

export function buildLocalDemoAnswer(question: string): {
  text: string;
  citations: CitationItem[];
} {
  const lower = question.toLowerCase();

  if (lower.includes("risico") || lower.includes("ontbrekend")) {
    return {
      text: "Op basis van het dossier zijn er drie belangrijke aandachtspunten: de definitieve API-documentatie en sandbox-sleutels van TransFollow zijn nog niet aangeleverd [Bron 1], er is nog geen besluit over eventuele Duitstalige ondersteuning (buiten budget) [Bron 1], en bij vertraging in het aanleveren van credentials schuift de go-live datum van 24 maart naar rato op [Bron 2].",
      citations: LOCAL_DEMO_CITATIONS,
    };
  }

  if (lower.includes("checklist") || lower.includes("kick-off")) {
    return {
      text: "Kick-off checklist op basis van de briefing en offerte:\n1. Bevestig definitieve scope Fase 1 en vaste prijs van EUR 28.500,- excl. btw [Bron 2].\n2. Vraag uiterlijk 20 januari de TransFollow API v3 sandbox-credentials en testdata op [Bron 1][Bron 2].\n3. Stem de 5 kerndeliverables af voor de Figma-oplevering op 31 januari [Bron 1].",
      citations: LOCAL_DEMO_CITATIONS,
    };
  }

  return {
    text: "De belangrijkste deliverables voor Fase 1 zijn een klantportaal met rolbeheer, realtime zendingen-dashboard, digitaal aanmeldformulier, koppeling met TransFollow API v3 en CSV/PDF-export [Bron 1]. De harde go-live deadline is 24 maart, met een staging-oplevering op 28 februari en een vaste projectprijs van EUR 28.500,- excl. btw [Bron 2].",
    citations: LOCAL_DEMO_CITATIONS,
  };
}
