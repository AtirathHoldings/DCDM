-- ============================================================================
-- Enforce MFA (aal2) at the Database RLS Layer for Admin & Super Admin
-- Editors, Counsellors, and public catalogue access remain unaffected.
-- ============================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN COALESCE(auth.jwt()->'app_metadata'->>'role', '') IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN')
      THEN CASE
        WHEN COALESCE(auth.jwt()->>'aal', '') = 'aal2'
          THEN auth.jwt()->'app_metadata'->>'role'
        ELSE ''
      END
    ELSE COALESCE(auth.jwt()->'app_metadata'->>'role', '')
  END;
$$;

COMMIT;
