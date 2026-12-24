-- Signed-in devices, typo-tolerant search and search by meaning.

-- ───────────── Sessions: one row per signed-in device ─────────────

CREATE TABLE "sessions" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "is_staff" BOOLEAN NOT NULL DEFAULT false,
  "trusted" BOOLEAN NOT NULL DEFAULT false,
  "user_agent" VARCHAR(300),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Signing a device out also stops its push notifications.
ALTER TABLE "push_devices" ADD COLUMN "session_id" UUID;
CREATE INDEX "push_devices_session_id_idx" ON "push_devices"("session_id");
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────────── Search ─────────────

-- Supabase keeps extensions in their own schema. The functions below name it in their search_path,
-- so they work whichever schema the extensions were installed in.
CREATE SCHEMA IF NOT EXISTS "extensions";
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA "extensions";

-- The vector type is found through this until the RESET at the end.
SET search_path = public, extensions;

-- The meaning of each artwork's text as a vector (bge-m3: 1024 numbers), filled in by the API's timed job.
CREATE TABLE "artwork_embeddings" (
  "artwork_id" UUID NOT NULL,
  "content_hash" CHAR(64) NOT NULL,
  "embedding" vector(1024) NOT NULL,
  "checked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "artwork_embeddings_pkey" PRIMARY KEY ("artwork_id")
);

ALTER TABLE "artwork_embeddings" ADD CONSTRAINT "artwork_embeddings_artwork_id_fkey"
  FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No vector index: comparing with every row is exact, and quick for thousands of artworks (about a second
-- per search at 20,000). Past that, add: CREATE INDEX ... USING hnsw ("embedding" vector_cosine_ops).

CREATE FUNCTION "save_artwork_embedding"(artwork uuid, hash text, embedding text, at timestamptz) RETURNS void
LANGUAGE sql
SET search_path = public, extensions
AS $$
  INSERT INTO artwork_embeddings (artwork_id, content_hash, embedding, checked_at)
  VALUES (artwork, hash, embedding::vector, at)
  ON CONFLICT (artwork_id) DO UPDATE
    SET content_hash = excluded.content_hash, embedding = excluded.embedding, checked_at = excluded.checked_at
$$;

-- The two helpers below have no search_path of their own: they are only called from the search functions,
-- which set it, and a setting per call would make them several times slower.

-- Text as compared by the search: lowercase, no accents, punctuation as spaces.
CREATE FUNCTION "search_text"(value text) RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE
AS $$
  SELECT translate(lower(unaccent(coalesce(value, ''))), '.,;:!?()[]{}"''/\|_#@+*&-', repeat(' ', 40))
$$;

-- How well one search word matches a search_text: 1 when it starts a word, 0.8 inside a word,
-- otherwise how alike the spelling is to the closest word (0 to 1).
CREATE FUNCTION "word_match"(word text, doc text) RETURNS real
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN starts_with(doc, word) OR strpos(doc, ' ' || word) > 0 THEN 1
    WHEN strpos(doc, word) > 0 THEN 0.8
    ELSE greatest(
      strict_word_similarity(word, doc),
      -- Short words share few letter groups even when only one letter is off, so also count typos:
      -- one from 5 letters, two from 8, or two neighbouring letters swapped. The first letter must be right.
      CASE WHEN length(word) BETWEEN 5 AND 40 AND strpos(' ' || doc, ' ' || left(word, 1)) > 0 AND EXISTS (
        SELECT 1
        FROM string_to_table(doc, ' ') AS t(w)
        WHERE left(w, 1) = left(word, 1)
          AND length(w) BETWEEN length(word) - 2 AND length(word) + 2
          AND (
            levenshtein_less_equal(word, w, 2) <= CASE WHEN length(word) >= 8 THEN 2 ELSE 1 END
            OR (length(w) = length(word) AND levenshtein_less_equal(word, w, 2) = 2
                AND translate(w, word, '') = '' AND translate(word, w, '') = '')
          )
      ) THEN 0.5 ELSE 0 END
    )
  END::real
$$;

-- Published artworks for a search, best first. Every word must match (spelling mistakes allowed);
-- with a query vector, works close in meaning follow after the ones that match by text.
CREATE FUNCTION "search_artworks"(words text[], query_vector text, min_word real, min_meaning real, max_rows int)
RETURNS TABLE (id uuid, score real)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  WITH by_text AS (
    SELECT a.id, m.score
    FROM artworks a
    JOIN users u ON u.id = a.artist_id
    CROSS JOIN LATERAL (
      SELECT
        search_text(a.title) AS title,
        search_text(concat_ws(' ', a.medium, a.category::text, array_to_string(a.tags, ' '), u.display_name, u.username)) AS details,
        -- Long text: only searched as it is, so punctuation can stay.
        lower(unaccent(coalesce(a.description, ''))) AS body
      OFFSET 0 -- work this out once per artwork, not once per use
    ) d
    CROSS JOIN LATERAL (
      -- The title counts most, then medium, tags and artist, then the description (exact text only).
      SELECT avg(w.score)::real AS score, min(w.score) AS worst
      FROM unnest(words) AS q(word)
      CROSS JOIN LATERAL (
        SELECT greatest(t, k * 0.85, CASE WHEN strpos(d.body, q.word) > 0 THEN 0.6 ELSE 0 END) AS score
        FROM (SELECT word_match(q.word, d.title) AS t, word_match(q.word, d.details) AS k OFFSET 0) s
        WHERE t >= min_word OR k >= min_word OR strpos(d.body, q.word) > 0
      ) w
      HAVING count(*) = cardinality(words)
    ) m
    WHERE a.status = 'PUBLISHED' AND u.is_active
  ),
  by_meaning AS (
    SELECT n.artwork_id AS id, (1 - n.distance)::real AS score
    FROM (
      SELECT e.artwork_id, e.embedding <=> query_vector::vector AS distance, min(e.embedding <=> query_vector::vector) OVER () AS best
      FROM artwork_embeddings e
      WHERE query_vector IS NOT NULL
      ORDER BY e.embedding <=> query_vector::vector
      LIMIT 40
    ) n
    WHERE 1 - n.distance >= min_meaning
      -- Some searches are a little close to everything; keep only what is near the best one.
      AND n.distance <= n.best + 0.1
  )
  SELECT coalesce(t.id, m.id), (coalesce(1 + t.score, 0) + coalesce(m.score, 0) * 0.5)::real AS total
  FROM by_text t
  FULL JOIN by_meaning m ON m.id = t.id
  ORDER BY total DESC
  LIMIT max_rows
$$;

-- Open accounts whose name, username or (optionally) location matches every word, spelling mistakes allowed.
CREATE FUNCTION "search_people"(words text[], min_word real, with_location boolean, max_rows int)
RETURNS TABLE (id uuid, score real)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  SELECT u.id, m.score
  FROM users u
  CROSS JOIN LATERAL (
    SELECT search_text(concat_ws(' ', u.display_name, u.username, CASE WHEN with_location THEN u.location END)) AS doc OFFSET 0
  ) d
  CROSS JOIN LATERAL (
    SELECT avg(w.score)::real AS score
    FROM unnest(words) AS q(word)
    CROSS JOIN LATERAL (SELECT word_match(q.word, d.doc) AS score) w
    WHERE w.score >= min_word
    HAVING count(*) = cardinality(words)
  ) m
  WHERE u.is_active
  ORDER BY m.score DESC
  LIMIT max_rows
$$;

-- ───────────── Same lockdown as every other table (see 20261217000100_supabase_rls) ─────────────

ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "artwork_embeddings" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON FUNCTION "save_artwork_embedding"(uuid, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION "search_text"(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION "word_match"(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION "search_artworks"(text[], text, real, real, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION "search_people"(text[], real, boolean, int) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "sessions", "artwork_embeddings" FROM anon, authenticated;
    REVOKE ALL ON FUNCTION "save_artwork_embedding"(uuid, text, text, timestamptz) FROM anon, authenticated;
    REVOKE ALL ON FUNCTION "search_text"(text) FROM anon, authenticated;
    REVOKE ALL ON FUNCTION "word_match"(text, text) FROM anon, authenticated;
    REVOKE ALL ON FUNCTION "search_artworks"(text[], text, real, real, int) FROM anon, authenticated;
    REVOKE ALL ON FUNCTION "search_people"(text[], real, boolean, int) FROM anon, authenticated;
  END IF;
END $$;

RESET search_path;
