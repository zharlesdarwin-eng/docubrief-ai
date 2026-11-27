/**
 * Idempotent seed-script voor DocuBrief AI.
 * Voert voor demo@docubrief.nl 2 realistische Nederlandse projectdocumenten
 * (klantbriefing + offerte/scope-afspraak) met chunks en embeddings in.
 *
 * Uitvoeren (Node 22+/24+):
 *   node --env-file=.env.local --experimental-strip-types supabase/seed.ts
 */

import { createClient } from "@supabase/supabase-js";
import { chunkDocumentText } from "../src/lib/ai/chunker.ts";
import {
  EMBEDDING_DIMENSIONS,
  generateEmbeddings,
} from "../src/lib/ai/embeddings.ts";

const DEMO_EMAIL = "demo@docubrief.nl";

interface DemoDocumentInput {
  title: string;
  fileName: string;
  mimeType: string;
  content: string;
}

const DEMO_DOCUMENTS: DemoDocumentInput[] = [
  {
    title: "Klantbriefing — Nieuw Klantportaal (Van Dijk Logistics)",
    fileName: "klantbriefing-van-dijk.md",
    mimeType: "text/markdown",
    content: `# Klantbriefing: Nieuw Klantportaal Van Dijk Logistics

## 1. Projectdoel & Achtergrond
Van Dijk Logistics B.V. wil haar huidige e-mailgedreven orderintake vervangen door een centraal webportaal voor zakelijke klanten. Op dit moment worden zendingen en vrachtbrieven handmatig per e-mail aangeleverd, wat leidt tot fouten in adrestabellen en vertragingen bij de planning.

Het doel van Fase 1 is het opleveren van een veilig klantportaal waar 120 zakelijke accounts zelfstandig zendingen kunnen aanmaken, statusupdates kunnen volgen en facturen als PDF kunnen downloaden.

## 2. Belangrijkste Deliverables
1. Authenticatie en rolbeheer (Klantbeheerder, Planner, Alleen-lezen) met Single Sign-On of magic link.
2. Zendingen-dashboard met realtime statusfilters (Aangemeld, Onderweg, Afgeleverd, Vertraagd).
3. Digitaal aanmeldformulier voor nieuwe pallets en pakketten met automatische postcodevalidatie.
4. Koppeling met het bestaande TMS-systeem (TransFollow API v3) voor automatische synchronisatie elke 5 minuten.
5. Exportfunctie voor maandelijkse zendingsrapportages naar CSV en PDF.

## 3. Planning & Deadlines
- Kick-off workshop: 14 januari (op locatie in Utrecht).
- Oplevering interactief klikmodel (Figma): 31 januari.
- Eerste testversie (Staging) voor interne planners: 28 februari.
- Go-live Fase 1 productieomgeving: 24 maart (harde deadline i.v.m. voorjaarspiek).

## 4. Bekende Risico's & Ontbrekende Gegevens
- De definitieve API-documentatie en sandbox-sleutels van het TMS-systeem (TransFollow) zijn nog niet aangeleverd door de IT-leverancier van Van Dijk.
- Er is nog geen besluit genomen over meertaligheid: de Duitse vestiging vraagt mogelijk om een Duitstalige interface, maar dit valt buiten het huidige budget.
- Historische zendingsdata uit 2023 en 2024 staat verspreid in losse Excel-bestanden en moet nog worden opgeschoond voordat migratie mogelijk is.`,
  },
  {
    title: "Offerte & Scope-afspraak — Klantportaal Fase 1",
    fileName: "offerte-scope-van-dijk.md",
    mimeType: "text/markdown",
    content: `# Offerte & Scope-afspraak: Klantportaal Fase 1

## 1. Opdrachtgever & Opdrachtnemer
Deze offerte en scope-afspraak geldt tussen Van Dijk Logistics B.V. (Opdrachtgever) en Studio Noord Digitaal (Opdrachtnemer) voor de realisatie van Fase 1 van het Klantportaal.

## 2. Inbegrepen Scope (Fase 1)
- UX/UI-ontwerp in Figma voor maximaal 8 kernpagina's (inclusief mobiele weergave).
- Frontend en backend in Next.js (TypeScript) gehost op Vercel, met PostgreSQL-database en Row Level Security.
- Koppeling met TransFollow API v3 voor het uitlezen van zendingsstatussen en het aanmelden van nieuwe ritten.
- Geautomatiseerde e-mailnotificaties bij statuswijzigingen (vertraging of aflevering).
- Basisbeheerpaneel voor interne medewerkers om klantaccounts te activeren.

## 3. Buiten Scope (Fase 2 of Meerwerk)
- Meertalige ondersteuning (Duits/Frans); Fase 1 wordt uitsluitend in het Nederlands opgeleverd.
- Ingebouwde online betaalmodule (iDEAL / SEPA) voor directe factuurbetaling.
- Native mobiele app voor chauffeurs (iOS/Android).
- Opschonen en importeren van historische Excel-bestanden ouder dan 6 maanden.

## 4. Begroting & Betalingscondities
- Vaste projectprijs Fase 1: EUR 28.500,- exclusief btw.
- Meerwerk buiten scope wordt gefactureerd op basis van nacalculatie tegen een uurtarief van EUR 115,- exclusief btw, uitsluitend na schriftelijk akkoord.
- Betalingstermijn: 40% bij akkoord en kick-off, 30% bij oplevering staging-omgeving (28 februari), 30% bij productie-oplevering (24 maart).

## 5. Acceptatiecriteria & Randvoorwaarden
- Opdrachtgever levert uiterlijk 20 januari geldige TMS sandbox-credentials en testdata aan. Vertraging in aanlevering schuift de go-live datum van 24 maart naar rato op.
- Acceptatietest (UAT) duurt maximaal 5 werkdagen na oplevering op staging; kritieke blokkades worden binnen 48 uur opgelost.`,
  },
];

function createDeterministicFallbackEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  let seed = 2166136261;

  for (let i = 0; i < text.length; i++) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  let normSq = 0;
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    seed ^= i + 1;
    seed = Math.imul(seed, 16777619);
    const val = ((seed >>> 0) / 4294967295) * 2 - 1;
    vector[i] = val;
    normSq += val * val;
  }

  const norm = Math.sqrt(normSq) || 1;
  return vector.map((v) => v / norm);
}

async function computeEmbeddings(texts: string[]): Promise<number[][]> {
  const hasAiKey =
    Boolean(process.env.OPENAI_API_KEY) ||
    Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

  if (hasAiKey) {
    console.log("Genereer echte embeddings via geconfigureerde AI-provider...");
    return generateEmbeddings(texts);
  }

  console.warn(
    "Geen OPENAI_API_KEY of GOOGLE_GENERATIVE_AI_API_KEY gevonden; gebruik deterministische fallback-embeddings voor lokale seed."
  );
  return texts.map((text) => createDeterministicFallbackEmbedding(text));
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY moeten ingesteld zijn."
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Zoek of maak demo-gebruiker aan (idempotent)
  const { data: usersPage, error: listUsersError } =
    await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });

  if (listUsersError) {
    throw new Error(`Kon gebruikers niet ophalen: ${listUsersError.message}`);
  }

  let demoUser = usersPage.users.find(
    (u) => u.email?.toLowerCase() === DEMO_EMAIL
  );

  if (!demoUser) {
    const { data: created, error: createUserError } =
      await supabase.auth.admin.createUser({
        email: DEMO_EMAIL,
        email_confirm: true,
        user_metadata: { full_name: "Demo Portfolio Gebruiker" },
      });

    if (createUserError || !created.user) {
      throw new Error(
        `Kon demo-gebruiker niet aanmaken: ${createUserError?.message}`
      );
    }
    demoUser = created.user;
    console.log(`Demo-gebruiker aangemaakt: ${DEMO_EMAIL} (${demoUser.id})`);
  } else {
    console.log(`Bestaande demo-gebruiker gevonden: ${DEMO_EMAIL} (${demoUser.id})`);
  }

  // 2. Seed de 2 demo-documenten idempotent
  for (const doc of DEMO_DOCUMENTS) {
    const { data: existingDoc } = await supabase
      .from("documents")
      .select("id, status")
      .eq("user_id", demoUser.id)
      .eq("file_name", doc.fileName)
      .maybeSingle();

    if (existingDoc && existingDoc.status === "gereed") {
      console.log(`Document al aanwezig, overgeslagen: ${doc.fileName}`);
      continue;
    }

    if (existingDoc) {
      await supabase.from("documents").delete().eq("id", existingDoc.id);
    }

    const { data: insertedDoc, error: insertDocError } = await supabase
      .from("documents")
      .insert({
        user_id: demoUser.id,
        title: doc.title,
        file_name: doc.fileName,
        mime_type: doc.mimeType,
        char_count: doc.content.length,
        status: "verwerken",
      })
      .select("id")
      .single();

    if (insertDocError || !insertedDoc) {
      throw new Error(
        `Kon document ${doc.fileName} niet aanmaken: ${insertDocError?.message}`
      );
    }

    const chunks = chunkDocumentText(doc.content, {
      maxChars: 900,
      overlapChars: 150,
    });
    const embeddings = await computeEmbeddings(chunks.map((c) => c.content));

    const chunkRows = chunks.map((chunk, index) => ({
      document_id: insertedDoc.id,
      user_id: demoUser.id,
      chunk_index: chunk.chunkIndex,
      section_label: chunk.sectionLabel,
      content: chunk.content,
      embedding: embeddings[index],
    }));

    const { error: chunksError } = await supabase
      .from("document_chunks")
      .insert(chunkRows);

    if (chunksError) {
      await supabase
        .from("documents")
        .update({ status: "fout" })
        .eq("id", insertedDoc.id);
      throw new Error(
        `Kon chunks voor ${doc.fileName} niet opslaan: ${chunksError.message}`
      );
    }

    await supabase
      .from("documents")
      .update({ status: "gereed" })
      .eq("id", insertedDoc.id);

    console.log(
      `Document geseed: ${doc.title} (${chunks.length} chunks opgeslagen)`
    );
  }

  // 3. Zorg voor ten minste 1 startklare chat-sessie
  const { data: existingSessions } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("user_id", demoUser.id)
    .limit(1);

  if (!existingSessions || existingSessions.length === 0) {
    const { data: createdSession, error: sessionError } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: demoUser.id,
        title: "Intake-analyse: Van Dijk Klantportaal",
      })
      .select("id")
      .single();

    if (sessionError) {
      throw new Error(
        `Kon demo chat-sessie niet aanmaken: ${sessionError.message}`
      );
    }
    console.log(`Demo chat-sessie aangemaakt: ${createdSession.id}`);
  } else {
    console.log("Demo chat-sessie al aanwezig.");
  }

  console.log("Seed succesvol afgerond.");
}

main().catch((error) => {
  console.error("Seed mislukt:", error);
  process.exit(1);
});
