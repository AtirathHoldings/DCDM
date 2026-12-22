-- ============================================================
-- DegreeChahiye: Hardened RPC for listing auth-backed team users
-- Needed by RolesTeam.jsx -> Editor University Assignments dropdown
-- (editor_university_assignments.user_id references auth.users.id UUID).
--
-- Security:
--   * SECURITY DEFINER with empty search_path (schema-qualified refs)
--   * Restricted strictly to MFA-verified (aal2) Admin / Super Admin
--     via public.current_app_role()
--   * Returns only non-sensitive display fields for team accounts
--     (never passwords, hashes, tokens, or MFA factors)
--   * Execute revoked from PUBLIC and anon; granted only to authenticated
--
-- Apply to STAGING first. Do not run directly on production without approval.
-- ============================================================

BEGIN;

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
    IF COALESCE(public.current_app_role(), '') NOT IN (
        'Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'
    ) THEN
        RAISE EXCEPTION 'Forbidden: MFA-verified Admin or Super Admin required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        u.id,
        COALESCE(
            NULLIF(BTRIM(u.raw_user_meta_data->>'display_name'), ''),
            NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), ''),
            NULLIF(BTRIM(u.raw_user_meta_data->>'name'), ''),
            SPLIT_PART(COALESCE(u.email, ''), '@', 1)
        )::TEXT AS name,
        COALESCE(u.email, '')::TEXT AS email,
        COALESCE(u.raw_app_meta_data->>'role', '')::TEXT AS role,
        CASE
            WHEN u.banned_until IS NOT NULL AND u.banned_until > NOW() THEN 'Inactive'
            ELSE 'Active'
        END::TEXT AS status,
        CASE
            WHEN u.last_sign_in_at IS NULL THEN 'Never'
            ELSE TO_CHAR(u.last_sign_in_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM')
        END::TEXT AS last_login
    FROM auth.users u
    WHERE COALESCE(u.raw_app_meta_data->>'role', '') IN (
        'Super Admin',
        'Admin',
        'Counsellor',
        'Digital / Content Editor',
        'SUPER_ADMIN',
        'ADMIN',
        'COUNSELLOR',
        'EDITOR'
    )
    AND u.deleted_at IS NULL
    ORDER BY u.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_auth_team_members() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_auth_team_members() TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
