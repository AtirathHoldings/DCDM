-- ============================================================================
-- Counsellor Ownership RLS & Assignment Protection for public.crm_leads
-- ============================================================================
-- Maps authenticated Counsellor JWT email -> public.counsellors.id
-- Prevents Counsellors from reading/updating unassigned or other counsellors' leads,
-- and prevents Counsellors from reassigning counsellor_id.

CREATE OR REPLACE FUNCTION public.current_counsellor_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN count(*) = 1 THEN min(c.id)
    ELSE NULL
  END
  FROM public.counsellors c
  WHERE NULLIF(trim(COALESCE(auth.jwt()->>'email', '')), '') IS NOT NULL
    AND lower(c.email) = lower(trim(auth.jwt()->>'email'));
$$;

REVOKE ALL ON FUNCTION public.current_counsellor_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_counsellor_id() TO authenticated;

-- Counsellors can SELECT only their assigned leads
DROP POLICY IF EXISTS "Counsellors read assigned crm_leads" ON public.crm_leads;
CREATE POLICY "Counsellors read assigned crm_leads"
  ON public.crm_leads FOR SELECT TO authenticated
  USING (
    public.current_app_role() IN ('Counsellor', 'COUNSELLOR')
    AND counsellor_id IS NOT NULL
    AND counsellor_id = public.current_counsellor_id()
  );

-- Counsellors can UPDATE only their assigned leads (and cannot reassign counsellor_id)
DROP POLICY IF EXISTS "Counsellors update assigned crm_leads" ON public.crm_leads;
CREATE POLICY "Counsellors update assigned crm_leads"
  ON public.crm_leads FOR UPDATE TO authenticated
  USING (
    public.current_app_role() IN ('Counsellor', 'COUNSELLOR')
    AND counsellor_id IS NOT NULL
    AND counsellor_id = public.current_counsellor_id()
  )
  WITH CHECK (
    public.current_app_role() IN ('Counsellor', 'COUNSELLOR')
    AND counsellor_id IS NOT NULL
    AND counsellor_id = public.current_counsellor_id()
  );

-- Trigger: prevent Counsellors from modifying ownership-sensitive, identity, or immutable lead fields
CREATE OR REPLACE FUNCTION public.protect_crm_lead_ownership_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF public.current_app_role() IN ('Counsellor', 'COUNSELLOR') THEN
    IF NEW.counsellor_id IS DISTINCT FROM OLD.counsellor_id THEN
      RAISE EXCEPTION 'Counsellors cannot reassign counsellor_id';
    END IF;
    IF NEW.external_lead_id IS DISTINCT FROM OLD.external_lead_id THEN
      RAISE EXCEPTION 'Counsellors cannot modify external_lead_id';
    END IF;
    IF NEW.lead_code IS DISTINCT FROM OLD.lead_code
       OR NEW.enquiry_id IS DISTINCT FROM OLD.enquiry_id
       OR NEW.source IS DISTINCT FROM OLD.source
       OR NEW.attribution IS DISTINCT FROM OLD.attribution
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Counsellors cannot modify immutable lead metadata';
    END IF;
    IF NEW.name IS DISTINCT FROM OLD.name
       OR NEW.phone IS DISTINCT FROM OLD.phone
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.target_degree IS DISTINCT FROM OLD.target_degree
       OR NEW.university_name IS DISTINCT FROM OLD.university_name
       OR NEW.university_id IS DISTINCT FROM OLD.university_id
       OR NEW.course_id IS DISTINCT FROM OLD.course_id THEN
      RAISE EXCEPTION 'Counsellors cannot modify lead contact or programme identity fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_crm_lead_ownership ON public.crm_leads;
CREATE TRIGGER trg_protect_crm_lead_ownership
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_crm_lead_ownership_fields();

-- Counsellors can read only their own counsellor record and timeline events for assigned leads
DROP POLICY IF EXISTS "Counsellors read own counsellor row" ON public.counsellors;
CREATE POLICY "Counsellors read own counsellor row"
  ON public.counsellors FOR SELECT TO authenticated
  USING (
    public.current_app_role() IN ('Counsellor', 'COUNSELLOR')
    AND lower(email) = lower(COALESCE(auth.jwt()->>'email', ''))
  );

DROP POLICY IF EXISTS "Counsellors read assigned lead_timeline_events" ON public.lead_timeline_events;
CREATE POLICY "Counsellors read assigned lead_timeline_events"
  ON public.lead_timeline_events FOR SELECT TO authenticated
  USING (
    public.current_app_role() IN ('Counsellor', 'COUNSELLOR')
    AND EXISTS (
      SELECT 1 FROM public.crm_leads l
      WHERE l.id = lead_timeline_events.lead_id
        AND l.counsellor_id = public.current_counsellor_id()
    )
  );

-- Minimum privileges on crm_leads (RLS enforces role + aal2 MFA for Admins and ownership for Counsellors;
-- trg_protect_crm_lead_ownership restricts Counsellors strictly to the 8 approved workflow columns).
REVOKE ALL ON TABLE public.crm_leads FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.crm_leads TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.crm_leads_id_seq TO authenticated;
GRANT UPDATE (
  current_status,
  stage,
  lost_reason,
  follow_up_at,
  follow_up_window,
  options_shared,
  notes,
  updated_at,
  lead_code,
  name,
  phone,
  email,
  target_degree,
  university_name,
  source,
  attribution,
  counsellor_id,
  university_id,
  course_id
) ON TABLE public.crm_leads TO authenticated;
