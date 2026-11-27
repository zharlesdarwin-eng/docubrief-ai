# DocuBrief AI — Document- & Intake-Assistent met Bronvermelding

**DocuBrief AI** is een betrouwbare RAG-applicatie (Retrieval-Augmented Generation) voor freelancers en projectteams. Gebruikers uploaden klantbriefings, offertes en projectdossiers (`.pdf`, `.md`, `.txt`) en stellen gerichte intake-vragen. Elk antwoord wordt gestreamd met klikbare bronvermeldingen (`[Bron X]`) die direct naar de exacte tekstpassage en sectie wijzen.

## Architectuur & RAG-pipeline

```mermaid
flowchart LR
    U["Gebruiker (Browser)"] -->|Upload .pdf / .md / .txt| UP["POST /api/documents/upload"]
    UP -->|unpdf / UTF-8| EX["Tekstextractie & Opschoning"]
    EX -->|800-1000 tekens, 150 overlap| CH["Chunker + Sectielabels"]
    CH -->|1536-dimensies| EM["Batch Embeddings"]
    EM -->|RLS + HNSW-index| DB[("PostgreSQL + pgvector")]

    U -->|Vraag + actieve documentIds| CHAT["POST /api/chat"]
    CHAT -->|Max 25/dag| RL["daily_usage Rate-Limit"]
    CHAT -->|Query embedding| RPC["RPC match_document_chunks (auth.uid)"]
    DB --> RPC
    RPC -->|0 resultaten| FALLBACK["Vast antwoord zonder LLM"]
    RPC -->|Top-K bronfragmenten| LLM["Streaming LLM (temperature 0.1)"]
    LLM -->|Stream + X-DocuBrief-Citations| U
    LLM -->|onFinish| SAVE[("chat_messages + citations_json")]
```

## Prompt-grounding & Hallucinatie-preventie

Om betrouwbare antwoorden te garanderen zonder verzonnen feiten past DocuBrief AI drie lagen van grounding toe:

1. **Strikte database-isolatie (Supabase RLS)**: De RPC-functie `match_document_chunks` filtert op database-niveau op `dc.user_id = auth.uid()` en `d.status = 'gereed'`, eventueel verder ingeperkt tot de geselecteerde `documentIds` in het linkerpaneel.
2. **0-resultaat beveiliging (zonder LLM-aanroep)**: Als `match_document_chunks` geen fragmenten boven de similarity-drempel (`0.45`) vindt, retourneert `POST /api/chat` direct het vaste antwoord *"Ik kan hierover geen informatie terugvinden in de geselecteerde documenten."* zonder een taalmodel aan te roepen.
3. **Afgedwongen citatie-instructie & opslag**: Gevonden fragmenten worden als genummerde blokken (`[Bron 1]`, `[Bron 2]`, ...) in de system prompt geplaatst met lage temperature (`0.1`) en de instructie om uitsluitend op basis van de bronfragmenten te antwoorden en achter elke bewering `[Bron X]` te plaatsen. De gebruikte bronnen worden als `citations_json` (documenttitel, sectielabel, chunk-index, similarity-score en exacte tekstpassage) opgeslagen in `chat_messages` en direct naar de UI gestuurd voor de interactieve `CitationDrawer`.

## Tech Stack

- **Framework**: Next.js 15 (App Router, TypeScript strict mode)
- **Styling**: Tailwind CSS v4 + Lucide Icons
- **Database & Auth**: Supabase (`@supabase/ssr`, PostgreSQL + `pgvector` HNSW-index, Row Level Security)
- **AI & Embeddings**: Vercel AI SDK (`ai`, `@ai-sdk/openai` / `@ai-sdk/google`)
- **Validatie & Parsing**: Zod, `unpdf`

## Lokaal starten & Seeden

1. **Database-schema aanmaken**: Voer [supabase/schema.sql](supabase/schema.sql) uit in de Supabase SQL Editor.
2. **Omgevingsvariabelen instellen**: Kopieer `.env.example` naar `.env.local` en vul je Supabase-keys en AI-key (`OPENAI_API_KEY` of `GOOGLE_GENERATIVE_AI_API_KEY`) in.
3. **Demo-data seeden** (maakt `demo@docubrief.nl` aan met 2 Nederlandse projectdocumenten):
   ```bash
   node --env-file=.env.local --experimental-strip-types supabase/seed.ts
   ```
4. **Ontwikkelserver starten**:
   ```bash
   npm run dev
   ```
