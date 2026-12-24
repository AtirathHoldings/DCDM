-- ============================================================
-- Least-Privilege Database Role & Security State RPC for Spring Boot Backend
-- Target: STAGING first (shhwrfxjmilrpqsvyijf). Do NOT run on production without approval.
--
-- Part 1 (safe to run immediately): creates public.get_user_security_state(uuid, text)
-- so the Spring Boot backend never needs direct SELECT privilege on auth.users.
-- Part 2 (manual SQL Editor step with generated password): creates `dcdm_backend_app`
-- login role (NOSUPERUSER, NOBYPASSRLS, NOINHERIT) with minimal table grants.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_user_security_state(
  p_uid TEXT,
  p_email TEXT
)
RETURNS TABLE (
  active BOOLEAN,
  db_role TEXT,
  tokens_valid_after TIMESTAMPTZ,
  banned_until TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT
    tm.active,
    tm.role::TEXT AS db_role,
    tm.tokens_valid_after,
    u.banned_until,
    u.deleted_at
  FROM public.team_members tm
  LEFT JOIN auth.users u ON u.id = tm.auth_user_id
  WHERE tm.auth_user_id::TEXT = p_uid
     OR (tm.auth_user_id IS NULL AND COALESCE(p_email, '') <> '' AND lower(tm.email) = lower(BTRIM(p_email)))
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_user_security_state(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

COMMIT;

-- ============================================================
-- PART 2: Manual role creation (run in Supabase SQL Editor with strong password)
-- Never commit real passwords into Git.
-- ============================================================
-- CREATE ROLE dcdm_backend_app
--   WITH LOGIN PASSWORD '<STRONG_GENERATED_PASSWORD>'
--   NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
--
-- GRANT USAGE ON SCHEMA public TO dcdm_backend_app;
-- GRANT SELECT, INSERT, UPDATE ON TABLE public.crm_leads TO dcdm_backend_app;
-- GRANT USAGE, SELECT ON SEQUENCE public.crm_leads_id_seq TO dcdm_backend_app;
-- GRANT SELECT ON TABLE public.counsellors TO dcdm_backend_app;
-- GRANT EXECUTE ON FUNCTION public.get_user_security_state(TEXT, TEXT) TO dcdm_backend_app;
--
-- Explicit RLS policies (no DELETE/TRUNCATE, no access to auth.users, team_members,
-- audit_logs, student_enquiries, student_reviews, or cms_settings):
-- CREATE POLICY "Backend app read crm_leads"
--   ON public.crm_leads FOR SELECT TO dcdm_backend_app USING (true);
-- CREATE POLICY "Backend app insert crm_leads"
--   ON public.crm_leads FOR INSERT TO dcdm_backend_app WITH CHECK (true);
-- CREATE POLICY "Backend app update crm_leads"
--   ON public.crm_leads FOR UPDATE TO dcdm_backend_app USING (true) WITH CHECK (true);
-- CREATE POLICY "Backend app read counsellors"
--   ON public.counsellors FOR SELECT TO dcdm_backend_app USING (true);
