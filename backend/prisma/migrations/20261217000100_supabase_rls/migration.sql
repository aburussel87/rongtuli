-- Supabase hardening.
-- The API connects as the table owner and enforces all access itself, so the public PostgREST
-- endpoint (roles anon / authenticated) must expose nothing. RLS is enabled with no policies,
-- which denies every row to those roles, and their table privileges are revoked as a second wall.
-- On plain Postgres (no anon/authenticated roles) the revokes are skipped and RLS is harmless,
-- because the owner bypasses it.

DO $$
DECLARE
  t record;
  has_supabase_roles boolean := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
                            AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated');
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    IF has_supabase_roles THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t.tablename);
    END IF;
  END LOOP;

  IF has_supabase_roles THEN
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
    -- Tables created by later migrations (run as this same role) start locked down too.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
  END IF;
END $$;
