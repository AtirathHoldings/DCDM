-- ============================================================
-- DegreeChahiye Security Remediation v3 (STAGING ONLY)
-- Target: shhwrfxjmilrpqsvyijf (degreechahiye-staging)
-- DO NOT run on production (meiqyvtkhbhmywrfwskh) without explicit approval.
--
-- Covers:
--   Task 1: team_members <-> auth.users synchronization, tokens_valid_after,
--           authz_version, self-mutation protection trigger
--   Task 2: Revoke anon direct INSERT on student_enquiries & student_reviews,
--           add defense-in-depth CHECK constraints
--   Task 7: Extend AAL2 MFA + active-account + role-match + token-freshness
--           checks in public.current_app_role() to ALL 4 team roles
--   Task 8: Least-privilege cms_settings (Admin write, Editor read-only)
--
-- Rollback notes:
--   * Keep a backup before running.
--   * To roll back Task 2 policies temporarily: re-create "Public insert *"
--     policies and GRANT INSERT TO anon (not recommended except emergency).
--   * To roll back Task 7 for Counsellor/Editor only: restore mfa_aal2_rls.sql
--     previous CASE expression (removes aal2 check for non-admin roles).
--   * Columns auth_user_id, authz_version, tokens_valid_after are additive
--     and safe to leave in place on rollback.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- TASK 1: Team member <-> Auth synchronization columns
-- ------------------------------------------------------------
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS authz_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS tokens_valid_after TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_auth_user_id
  ON public.team_members(auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_email_lower
  ON public.team_members(lower(email));

-- Backfill auth_user_id where lower(email) matches a non-deleted auth.users row uniquely
UPDATE public.team_members tm
SET auth_user_id = sub.id
FROM (
  SELECT lower(email) AS em, (array_agg(id))[1] AS id
  FROM auth.users
  WHERE deleted_at IS NULL AND email IS NOT NULL
  GROUP BY lower(email)
  HAVING COUNT(*) = 1
) sub
WHERE tm.auth_user_id IS NULL
  AND lower(tm.email) = sub.em;

-- Helper: normalize role names consistently across SQL/JWT/UI
CREATE OR REPLACE FUNCTION public.normalize_app_role(raw_role TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE UPPER(REGEXP_REPLACE(BTRIM(COALESCE(raw_role, '')), '\s+', '_', 'g'))
    WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'
    WHEN 'ADMIN' THEN 'ADMIN'
    WHEN 'COUNSELLOR' THEN 'COUNSELLOR'
    WHEN 'DIGITAL_/_CONTENT_EDITOR' THEN 'EDITOR'
    WHEN 'EDITOR' THEN 'EDITOR'
    ELSE ''
  END;
$$;

REVOKE ALL ON FUNCTION public.normalize_app_role(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.normalize_app_role(TEXT) TO authenticated, service_role;

-- Defense in depth: block non-service_role updates to own role/status/auth links
CREATE OR REPLACE FUNCTION public.protect_team_members_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(auth.jwt()->>'role', '');
BEGIN
  IF v_jwt_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.auth_user_id IS NOT NULL AND OLD.auth_user_id = (SELECT auth.uid()) THEN
      IF NEW.role IS DISTINCT FROM OLD.role
         OR NEW.active IS DISTINCT FROM OLD.active
         OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
         OR NEW.tokens_valid_after IS DISTINCT FROM OLD.tokens_valid_after
         OR NEW.authz_version IS DISTINCT FROM OLD.authz_version THEN
        RAISE EXCEPTION 'Forbidden: users cannot modify their own role, status, or authorization state'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_team_members_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_team_members_mutation ON public.team_members;
CREATE TRIGGER trg_protect_team_members_mutation
BEFORE UPDATE ON public.team_members
FOR EACH ROW
EXECUTE FUNCTION public.protect_team_members_mutation();

-- ------------------------------------------------------------
-- TASK 7 + TASK 1: Hardened current_app_role()
-- Enforces:
--   1. Valid non-deleted, non-banned auth.users account
--   2. AAL2 MFA for ALL 4 roles (Super Admin, Admin, Counsellor, Editor)
--   3. team_members.active = true (if team row exists)
--   4. team_members role matches JWT app_metadata.role (rejects stale role JWTs)
--   5. JWT iat >= team_members.tokens_valid_after (rejects pre-change tokens)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt JSONB := auth.jwt();
  v_raw_role TEXT;
  v_norm_role TEXT;
  v_aal TEXT;
  v_iat BIGINT;
  v_banned_until TIMESTAMPTZ;
  v_deleted_at TIMESTAMPTZ;
  v_tm_active BOOLEAN;
  v_tm_role TEXT;
  v_tokens_valid_after TIMESTAMPTZ;
  v_tm_found BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL OR v_jwt IS NULL THEN
    RETURN '';
  END IF;

  v_raw_role := COALESCE(v_jwt->'app_metadata'->>'role', '');
  v_norm_role := public.normalize_app_role(v_raw_role);
  IF v_norm_role = '' THEN
    RETURN '';
  END IF;

  -- Task 7: Enforce AAL2 MFA for ALL 4 privileged/team roles
  v_aal := COALESCE(v_jwt->>'aal', '');
  IF LOWER(v_aal) <> 'aal2' THEN
    RETURN '';
  END IF;

  -- Verify live auth.users status (not deleted, not banned)
  SELECT u.banned_until, u.deleted_at
    INTO v_banned_until, v_deleted_at
  FROM auth.users u
  WHERE u.id = v_uid;

  IF NOT FOUND OR v_deleted_at IS NOT NULL THEN
    RETURN '';
  END IF;
  IF v_banned_until IS NOT NULL AND v_banned_until > NOW() THEN
    RETURN '';
  END IF;

  -- Verify live team_members record (active, matching role, token freshness)
  SELECT tm.active, tm.role, tm.tokens_valid_after
    INTO v_tm_active, v_tm_role, v_tokens_valid_after
  FROM public.team_members tm
  WHERE tm.auth_user_id = v_uid
     OR (tm.auth_user_id IS NULL AND lower(tm.email) = lower(COALESCE(v_jwt->>'email', '')))
  LIMIT 1;

  IF FOUND THEN
    v_tm_found := TRUE;
    IF NOT v_tm_active THEN
      RETURN '';
    END IF;
    IF public.normalize_app_role(v_tm_role) <> v_norm_role THEN
      RETURN '';
    END IF;
    IF v_tokens_valid_after IS NOT NULL THEN
      v_iat := COALESCE((v_jwt->>'iat')::BIGINT, 0);
      IF v_iat < FLOOR(EXTRACT(EPOCH FROM v_tokens_valid_after))::BIGINT THEN
        RETURN '';
      END IF;
    END IF;
  END IF;

  -- Fail closed: valid team role must also exist as an active team_members row
  IF NOT v_tm_found THEN
    RETURN '';
  END IF;

  RETURN v_raw_role;
END;
$$;

REVOKE ALL ON FUNCTION public.current_app_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated, service_role;

-- Update get_auth_team_members() so status reflects both auth.users.banned_until and team_members.active
CREATE OR REPLACE FUNCTION public.get_auth_team_members()
RETURNS TABLE (
    id UUID,
    name TEXT,
    email TEXT,
    role TEXT,
    status TEXT,
    last_login TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF public.normalize_app_role(public.current_app_role()) NOT IN ('SUPER_ADMIN', 'ADMIN') THEN
        RAISE EXCEPTION 'Forbidden: MFA-verified Admin or Super Admin required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        u.id,
        COALESCE(
            NULLIF(BTRIM(tm.name), ''),
            NULLIF(BTRIM(u.raw_user_meta_data->>'display_name'), ''),
            NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), ''),
            NULLIF(BTRIM(u.raw_user_meta_data->>'name'), ''),
            SPLIT_PART(COALESCE(u.email, ''), '@', 1)
        )::TEXT AS name,
        COALESCE(u.email, '')::TEXT AS email,
        COALESCE(tm.role, u.raw_app_meta_data->>'role', '')::TEXT AS role,
        CASE
            WHEN (u.banned_until IS NOT NULL AND u.banned_until > NOW())
              OR COALESCE(tm.active, TRUE) = FALSE
              THEN 'Inactive'
            ELSE 'Active'
        END::TEXT AS status,
        CASE
            WHEN u.last_sign_in_at IS NULL THEN 'Never'
            ELSE TO_CHAR(u.last_sign_in_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM')
        END::TEXT AS last_login
    FROM auth.users u
    LEFT JOIN public.team_members tm
      ON tm.auth_user_id = u.id
      OR (tm.auth_user_id IS NULL AND lower(tm.email) = lower(COALESCE(u.email, '')))
    WHERE public.normalize_app_role(COALESCE(u.raw_app_meta_data->>'role', '')) <> ''
      AND u.deleted_at IS NULL
    ORDER BY u.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_auth_team_members() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_auth_team_members() TO authenticated;

-- Allow Admin (aal2) read-only access to team_members so Roles & Team renders properly;
-- writes remain restricted to Super Admin / service_role Edge Functions.
DROP POLICY IF EXISTS "Admins read team_members" ON public.team_members;
CREATE POLICY "Admins read team_members"
ON public.team_members
FOR SELECT TO authenticated
USING (
  public.normalize_app_role(public.current_app_role()) IN ('SUPER_ADMIN', 'ADMIN')
);

-- ------------------------------------------------------------
-- TASK 2: Revoke anon direct INSERT on student_enquiries & student_reviews
-- Public submissions must go through Edge Function submit-public-form
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Public insert student_enquiries" ON public.student_enquiries;
DROP POLICY IF EXISTS "Public insert student_reviews" ON public.student_reviews;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.student_enquiries FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.student_reviews FROM anon;

GRANT SELECT, INSERT ON TABLE public.student_enquiries TO service_role;
GRANT SELECT, INSERT ON TABLE public.student_reviews TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.student_enquiries_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.student_reviews_id_seq TO service_role;

-- Keep service_role grants for team management & audit logging
GRANT SELECT, INSERT, UPDATE ON TABLE public.team_members TO service_role;
GRANT SELECT, UPDATE ON TABLE public.counsellors TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.team_members_id_seq TO service_role;
GRANT INSERT ON TABLE public.audit_logs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.audit_logs_id_seq TO service_role;

-- Defense-in-depth CHECK constraints (safe NOT VALID then guarded validate)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_reviews_rating_range') THEN
    ALTER TABLE public.student_reviews
      ADD CONSTRAINT chk_student_reviews_rating_range CHECK (rating BETWEEN 1 AND 5) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_reviews_status_allowed') THEN
    ALTER TABLE public.student_reviews
      ADD CONSTRAINT chk_student_reviews_status_allowed
      CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Flagged')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_reviews_lengths') THEN
    ALTER TABLE public.student_reviews
      ADD CONSTRAINT chk_student_reviews_lengths
      CHECK (char_length(student_name) BETWEEN 1 AND 120 AND char_length(review_body) BETWEEN 1 AND 2000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_enquiries_status_allowed') THEN
    ALTER TABLE public.student_enquiries
      ADD CONSTRAINT chk_student_enquiries_status_allowed
      CHECK (status IN ('New', 'Unread', 'Reviewed', 'Assigned', 'Read', 'In Progress', 'Converted', 'Closed', 'Spam')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_enquiries_lengths') THEN
    ALTER TABLE public.student_enquiries
      ADD CONSTRAINT chk_student_enquiries_lengths
      CHECK (
        char_length(student_name) BETWEEN 1 AND 120
        AND char_length(phone) <= 30
        AND char_length(COALESCE(question, '')) <= 2000
      ) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.student_reviews VALIDATE CONSTRAINT chk_student_reviews_rating_range;
ALTER TABLE public.student_reviews VALIDATE CONSTRAINT chk_student_reviews_status_allowed;
ALTER TABLE public.student_reviews VALIDATE CONSTRAINT chk_student_reviews_lengths;
ALTER TABLE public.student_enquiries VALIDATE CONSTRAINT chk_student_enquiries_status_allowed;
ALTER TABLE public.student_enquiries VALIDATE CONSTRAINT chk_student_enquiries_lengths;

-- ------------------------------------------------------------
-- TASK 8: Least-privilege cms_settings (Admin write, Editor read-only)
-- cms_faqs remains editable by Editors, Admins, and Super Admins (with AAL2).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Editors manage cms_settings" ON public.cms_settings;
DROP POLICY IF EXISTS "Admins manage cms_settings" ON public.cms_settings;
DROP POLICY IF EXISTS "Editors read cms_settings" ON public.cms_settings;

CREATE POLICY "Admins manage cms_settings"
ON public.cms_settings
FOR ALL TO authenticated
USING (
  public.normalize_app_role(public.current_app_role()) IN ('SUPER_ADMIN', 'ADMIN')
)
WITH CHECK (
  public.normalize_app_role(public.current_app_role()) IN ('SUPER_ADMIN', 'ADMIN')
);

CREATE POLICY "Editors read cms_settings"
ON public.cms_settings
FOR SELECT TO authenticated
USING (
  public.normalize_app_role(public.current_app_role()) = 'EDITOR'
);

COMMIT;

NOTIFY pgrst, 'reload schema';
