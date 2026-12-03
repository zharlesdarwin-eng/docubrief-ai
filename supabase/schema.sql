-- Activeer pgvector extensie voor embeddings
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TYPE document_status AS ENUM ('verwerken', 'gereed', 'fout');
CREATE TYPE message_role AS ENUM ('user', 'assistant');

-- 1. Geüploade documenten (klantdossiers, offertes, briefings)
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  char_count INT NOT NULL DEFAULT 0,
  status document_status NOT NULL DEFAULT 'verwerken',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tekstchunks + vector embeddings (1536 dimensies voor text-embedding-3-small; pas aan op jouw model)
CREATE TABLE document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  section_label TEXT,
  content TEXT NOT NULL,
  content_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('dutch', content)) STORED,
  embedding VECTOR(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

-- HNSW-index voor snelle cosine similarity search
CREATE INDEX document_chunks_embedding_idx
  ON document_chunks
  USING hnsw (embedding vector_cosine_ops);

-- GIN-index voor Nederlandse full-text search
CREATE INDEX document_chunks_tsv_idx
  ON document_chunks
  USING GIN (content_tsv);

-- 3. Chat-sessies
CREATE TABLE chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Nieuwe intake-analyse',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Chatberichten met gestructureerde bronvermeldingen
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role message_role NOT NULL,
  content TEXT NOT NULL,
  citations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Eenvoudige dagelijkse rate-limit / token-usage per gebruiker
CREATE TABLE daily_usage (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_date)
);

-- RLS inschakelen
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_usage ENABLE ROW LEVEL SECURITY;

-- Strikte user_id isolatie op alle tabellen
CREATE POLICY "Users manage own documents"
  ON documents FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users manage own chunks"
  ON document_chunks FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users manage own chat sessions"
  ON chat_sessions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users manage own chat messages"
  ON chat_messages FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users read own usage"
  ON daily_usage FOR SELECT USING (user_id = auth.uid());

-- RPC functie voor hybride search (vector similarity + full-text RRF) binnen eigen documenten
CREATE OR REPLACE FUNCTION match_document_chunks (
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.45,
  match_count INT DEFAULT 6,
  filter_document_ids UUID[] DEFAULT NULL,
  query_text TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  document_id UUID,
  document_title TEXT,
  chunk_index INT,
  section_label TEXT,
  content TEXT,
  similarity FLOAT
)
LANGUAGE sql STABLE
AS $$
  WITH vector_matches AS (
    SELECT
      dc.id,
      dc.document_id,
      d.title AS document_title,
      dc.chunk_index,
      dc.section_label,
      dc.content,
      1 - (dc.embedding <=> query_embedding) AS similarity,
      ROW_NUMBER() OVER (ORDER BY dc.embedding <=> query_embedding) AS vec_rank
    FROM document_chunks dc
    JOIN documents d ON d.id = dc.document_id
    WHERE dc.user_id = auth.uid()
      AND d.status = 'gereed'
      AND (filter_document_ids IS NULL OR dc.document_id = ANY(filter_document_ids))
      AND 1 - (dc.embedding <=> query_embedding) > match_threshold
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count * 2
  ),
  fts_matches AS (
    SELECT
      dc.id,
      ROW_NUMBER() OVER (
        ORDER BY ts_rank_cd(dc.content_tsv, websearch_to_tsquery('dutch', query_text)) DESC
      ) AS fts_rank
    FROM document_chunks dc
    JOIN documents d ON d.id = dc.document_id
    WHERE query_text IS NOT NULL
      AND length(trim(query_text)) > 0
      AND dc.user_id = auth.uid()
      AND d.status = 'gereed'
      AND (filter_document_ids IS NULL OR dc.document_id = ANY(filter_document_ids))
      AND dc.content_tsv @@ websearch_to_tsquery('dutch', query_text)
    LIMIT match_count * 2
  )
  SELECT
    vm.id,
    vm.document_id,
    vm.document_title,
    vm.chunk_index,
    vm.section_label,
    vm.content,
    vm.similarity
  FROM vector_matches vm
  LEFT JOIN fts_matches fm ON fm.id = vm.id
  ORDER BY
    (1.0 / (60 + vm.vec_rank)) + COALESCE(1.0 / (60 + fm.fts_rank), 0.0) DESC,
    vm.similarity DESC
  LIMIT match_count;
$$;

-- Atomaire rate-limit functie voor dagelijkse chatvragen
CREATE OR REPLACE FUNCTION increment_daily_usage (
  p_user_id UUID,
  p_limit INT DEFAULT 25
)
RETURNS TABLE (
  allowed BOOLEAN,
  used INT,
  daily_limit INT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count INT;
BEGIN
  INSERT INTO daily_usage (user_id, usage_date, request_count)
  VALUES (p_user_id, CURRENT_DATE, 1)
  ON CONFLICT (user_id, usage_date) DO UPDATE
    SET request_count = daily_usage.request_count + 1
    WHERE daily_usage.request_count < p_limit
  RETURNING daily_usage.request_count INTO v_count;

  IF v_count IS NULL THEN
    SELECT request_count INTO v_count
    FROM daily_usage
    WHERE user_id = p_user_id AND usage_date = CURRENT_DATE;

    RETURN QUERY SELECT FALSE, COALESCE(v_count, p_limit), p_limit;
  ELSE
    RETURN QUERY SELECT TRUE, v_count, p_limit;
  END IF;
END;
$$;
