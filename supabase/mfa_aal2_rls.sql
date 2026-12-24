-- ============================================================================
-- Enforce MFA (aal2) at the Database RLS Layer for ALL 4 Team Roles:
-- Super Admin, Admin, Counsellor, Digital / Content Editor
-- Also enforces active auth.users status, team_members.active = true,
-- role consistency with app_metadata.role, and tokens_valid_after freshness.
-- Canonical migration lives in supabase/security_remediation_v3.sql.
-- ============================================================================
BEGIN;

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
BEGIN
  IF v_uid IS NULL OR v_jwt IS NULL THEN
    RETURN '';
  END IF;

  v_raw_role := COALESCE(v_jwt->'app_metadata'->>'role', '');
  v_norm_role := public.normalize_app_role(v_raw_role);
  IF v_norm_role = '' THEN
    RETURN '';
  END IF;

  v_aal := COALESCE(v_jwt->>'aal', '');
  IF LOWER(v_aal) <> 'aal2' THEN
    RETURN '';
  END IF;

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

  SELECT tm.active, tm.role, tm.tokens_valid_after
    INTO v_tm_active, v_tm_role, v_tokens_valid_after
  FROM public.team_members tm
  WHERE tm.auth_user_id = v_uid
     OR (tm.auth_user_id IS NULL AND lower(tm.email) = lower(COALESCE(v_jwt->>'email', '')))
  LIMIT 1;

  IF NOT FOUND OR NOT v_tm_active THEN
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

  RETURN v_raw_role;
END;
$$;

COMMIT;
