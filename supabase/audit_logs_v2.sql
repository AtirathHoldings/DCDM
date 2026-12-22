-- ============================================================================
-- DegreeChahiye: Consolidated, Trigger-Only Audit Trail (v2)
-- Run on STAGING (degreechahiye-staging) first. Do not run on production yet.
-- ============================================================================
BEGIN;

-- 1. Create public.audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id UUID,
  actor_role TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT,
  old_values JSONB,
  new_values JSONB
);

-- 2. Lock down table privileges & RLS (no direct INSERT/UPDATE/DELETE)
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;

DROP POLICY IF EXISTS "Authenticated insert audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated read audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins AAL2 read audit_logs" ON public.audit_logs;

CREATE POLICY "Admins AAL2 read audit_logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN')
  );

-- 3. Trusted fail-closed audit trigger function
CREATE OR REPLACE FUNCTION public.audit_sensitive_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_role TEXT := COALESCE(auth.jwt()->'app_metadata'->>'role', 'system');
  v_actor_email TEXT := COALESCE(auth.jwt()->>'email', 'system');
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (actor_id, actor_role, actor_email, action, table_name, record_id, old_values, new_values)
    VALUES (v_actor_id, v_actor_role, v_actor_email, 'INSERT', TG_TABLE_NAME, NEW.id::text, NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs (actor_id, actor_role, actor_email, action, table_name, record_id, old_values, new_values)
    VALUES (v_actor_id, v_actor_role, v_actor_email, 'UPDATE', TG_TABLE_NAME, NEW.id::text, to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (actor_id, actor_role, actor_email, action, table_name, record_id, old_values, new_values)
    VALUES (v_actor_id, v_actor_role, v_actor_email, 'DELETE', TG_TABLE_NAME, OLD.id::text, to_jsonb(OLD), NULL);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_sensitive_changes() FROM PUBLIC, anon, authenticated;

-- 4. Attach trigger to sensitive tables
DROP TRIGGER IF EXISTS trg_audit_crm_lead_changes ON public.crm_leads;
CREATE TRIGGER trg_audit_crm_lead_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

DROP TRIGGER IF EXISTS trg_audit_universities_changes ON public.universities;
CREATE TRIGGER trg_audit_universities_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.universities
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

DROP TRIGGER IF EXISTS trg_audit_courses_changes ON public.courses;
CREATE TRIGGER trg_audit_courses_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

DROP TRIGGER IF EXISTS trg_audit_editor_assignments_changes ON public.editor_university_assignments;
CREATE TRIGGER trg_audit_editor_assignments_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.editor_university_assignments
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

COMMIT;
