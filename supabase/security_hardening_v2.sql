-- ============================================================================
-- DegreeChahiye Security Hardening v2 (Idempotent)
-- Syncs live staging grants/policies and closes regressions introduced on
-- crm_leads, student_enquiries, student_reviews, team_members, and audit_logs.
-- Run on STAGING (degreechahiye-staging) first. Do not run on production yet.
-- ============================================================================
BEGIN;

-- 1. Re-harden crm_leads trigger: Counsellors can ONLY modify the 8 workflow columns
--    (current_status, stage, lost_reason, follow_up_at, follow_up_window,
--     options_shared, notes, updated_at), even though Admin upsert needs UPDATE
--    on identity/assignment columns.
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

-- 2. Minimum privileges on crm_leads (drop TRUNCATE/TRIGGER/REFERENCES/DELETE from anon & authenticated)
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

-- 3. Scoped Counsellor SELECT policies on counsellors & lead_timeline_events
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

-- 4. Sanitize public INSERTs on student_reviews (prevents forged verification/moderation/reply fields)
CREATE SEQUENCE IF NOT EXISTS public.student_reviews_id_seq;
SELECT setval('public.student_reviews_id_seq', COALESCE((SELECT max(id) FROM public.student_reviews), 0) + 1, false);
ALTER TABLE public.student_reviews
  ALTER COLUMN id SET DEFAULT nextval('public.student_reviews_id_seq'),
  ALTER COLUMN created_at SET DEFAULT NOW();

CREATE OR REPLACE FUNCTION public.sanitize_public_student_review_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(public.current_app_role(), '') NOT IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN') THEN
    NEW.id := nextval('public.student_reviews_id_seq');
    NEW.status := 'Pending';
    NEW.verified_student := FALSE;
    NEW.admin_reply := NULL;
    NEW.admin_reply_at := NULL;
    NEW.moderated_by := NULL;
    NEW.flagged_reason := COALESCE(NEW.flagged_reason, '');
    NEW.created_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sanitize_public_student_review_insert ON public.student_reviews;
CREATE TRIGGER trg_sanitize_public_student_review_insert
  BEFORE INSERT ON public.student_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.sanitize_public_student_review_insert();

DROP POLICY IF EXISTS "Public read approved student_reviews" ON public.student_reviews;
CREATE POLICY "Public read approved student_reviews"
  ON public.student_reviews FOR SELECT TO anon
  USING (status = 'Approved');

DROP POLICY IF EXISTS "Admins manage student_reviews" ON public.student_reviews;
CREATE POLICY "Admins manage student_reviews"
  ON public.student_reviews FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

-- Column-level SELECT for anon on student_reviews (never exposes phone, email, id_doc_url, moderated_by)
REVOKE ALL ON TABLE public.student_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  student_name,
  university_name,
  programme_name,
  relation,
  rating,
  review_body,
  verified_student,
  status,
  admin_reply,
  admin_reply_at,
  created_at
) ON TABLE public.student_reviews TO anon;
GRANT INSERT ON TABLE public.student_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_reviews TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.student_reviews_id_seq TO anon, authenticated;

-- 5. Sanitize public INSERTs on student_enquiries (forces status = 'New' & safe ID/timestamp)
CREATE SEQUENCE IF NOT EXISTS public.student_enquiries_id_seq;
SELECT setval('public.student_enquiries_id_seq', COALESCE((SELECT max(id) FROM public.student_enquiries), 0) + 1, false);
ALTER TABLE public.student_enquiries
  ALTER COLUMN id SET DEFAULT nextval('public.student_enquiries_id_seq'),
  ALTER COLUMN created_at SET DEFAULT NOW();

CREATE OR REPLACE FUNCTION public.sanitize_public_student_enquiry_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(public.current_app_role(), '') NOT IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN') THEN
    NEW.id := nextval('public.student_enquiries_id_seq');
    NEW.status := 'New';
    NEW.created_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sanitize_public_student_enquiry_insert ON public.student_enquiries;
CREATE TRIGGER trg_sanitize_public_student_enquiry_insert
  BEFORE INSERT ON public.student_enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.sanitize_public_student_enquiry_insert();

REVOKE ALL ON TABLE public.student_enquiries FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.student_enquiries TO anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.student_enquiries TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.student_enquiries_id_seq TO anon, authenticated;

-- 6. Tighten remaining admin/CMS table grants (remove TRUNCATE, TRIGGER, REFERENCES from anon/authenticated)
REVOKE ALL ON TABLE
  public.cms_faqs,
  public.cms_settings,
  public.counsellors,
  public.counsellor_activity_logs,
  public.lead_timeline_events,
  public.team_members
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.cms_faqs TO anon, authenticated;
GRANT SELECT ON TABLE
  public.cms_settings,
  public.counsellors,
  public.counsellor_activity_logs,
  public.lead_timeline_events,
  public.team_members
TO authenticated;
GRANT INSERT, UPDATE ON TABLE public.team_members TO authenticated;

-- 7. Atomic sequence on team_members (eliminates max(id)+1 race condition in create-admin-user)
CREATE SEQUENCE IF NOT EXISTS public.team_members_id_seq;
SELECT setval('public.team_members_id_seq', COALESCE((SELECT max(id) FROM public.team_members), 0) + 1, false);
ALTER TABLE public.team_members
  ALTER COLUMN id SET DEFAULT nextval('public.team_members_id_seq'),
  ALTER COLUMN password_hash SET DEFAULT 'managed_by_supabase_auth',
  ALTER COLUMN active SET DEFAULT TRUE,
  ALTER COLUMN created_at SET DEFAULT NOW();

-- 8. Server-side Edge Function (service_role) least-privilege grants
GRANT SELECT, INSERT, UPDATE ON TABLE public.team_members TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.team_members_id_seq TO service_role;
GRANT INSERT ON TABLE public.audit_logs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.audit_logs_id_seq TO service_role;

-- Prevent PUBLIC/anon/authenticated from executing internal trigger helper functions directly
REVOKE ALL ON FUNCTION public.protect_crm_lead_ownership_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sanitize_public_student_review_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sanitize_public_student_enquiry_insert() FROM PUBLIC, anon, authenticated;

COMMIT;
