-- ============================================================================
-- P0: Role-Scoped RLS Policies for Actual Frontend Tables (src/lib/supabaseDb.js)
-- ============================================================================
-- Helper: extracts trusted role from server-managed app_metadata (enforces aal2 MFA for Admins)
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

-- 1. Enable RLS on all actual frontend tables
ALTER TABLE IF EXISTS public.crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.student_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.student_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.course_specialisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.counsellors ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.counsellor_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.lead_timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_faqs ENABLE ROW LEVEL SECURITY;

-- 2. Drop any overly broad USING (true) policies
DROP POLICY IF EXISTS "Authenticated manage universities" ON public.universities;
DROP POLICY IF EXISTS "Authenticated manage courses" ON public.courses;
DROP POLICY IF EXISTS "Authenticated manage counsellors" ON public.counsellors;
DROP POLICY IF EXISTS "Authenticated manage team" ON public.team_members;

-- 3. Public Catalog (Universities/Courses/Specialisations are governed by catalogue_publication_rls.sql)
DROP POLICY IF EXISTS "Public read cms_faqs" ON public.cms_faqs;
CREATE POLICY "Public read cms_faqs" ON public.cms_faqs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read approved student_reviews" ON public.student_reviews;
CREATE POLICY "Public read approved student_reviews"
  ON public.student_reviews FOR SELECT
  USING (status = 'Approved');

-- 4. Public Form Submissions (INSERT only, restricted to safe initial statuses)
DROP POLICY IF EXISTS "Public insert student_enquiries" ON public.student_enquiries;
CREATE POLICY "Public insert student_enquiries"
  ON public.student_enquiries FOR INSERT
  WITH CHECK (COALESCE(status, 'New') = 'New');

DROP POLICY IF EXISTS "Public insert student_reviews" ON public.student_reviews;
CREATE POLICY "Public insert student_reviews"
  ON public.student_reviews FOR INSERT
  WITH CHECK (status = 'Pending');

-- 5. CRM Leads (Super Admin / Admin full; Counsellor assigned only)
DROP POLICY IF EXISTS "Admins manage crm_leads" ON public.crm_leads;
CREATE POLICY "Admins manage crm_leads"
  ON public.crm_leads FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

-- 6. Student Enquiries, Reviews, Counsellors, Activity & Timeline Logs
DROP POLICY IF EXISTS "Admins manage student_reviews" ON public.student_reviews;
CREATE POLICY "Admins manage student_reviews"
  ON public.student_reviews FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

DROP POLICY IF EXISTS "Admins manage student_enquiries" ON public.student_enquiries;
CREATE POLICY "Admins manage student_enquiries"
  ON public.student_enquiries FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

DROP POLICY IF EXISTS "Admins manage counsellors" ON public.counsellors;
CREATE POLICY "Admins manage counsellors"
  ON public.counsellors FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

DROP POLICY IF EXISTS "Admins manage counsellor_activity_logs" ON public.counsellor_activity_logs;
CREATE POLICY "Admins manage counsellor_activity_logs"
  ON public.counsellor_activity_logs FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

DROP POLICY IF EXISTS "Admins manage lead_timeline_events" ON public.lead_timeline_events;
CREATE POLICY "Admins manage lead_timeline_events"
  ON public.lead_timeline_events FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'SUPER_ADMIN', 'ADMIN'));

-- 7. Team Members (Super Admin ONLY)
DROP POLICY IF EXISTS "SuperAdmin manage team_members" ON public.team_members;
CREATE POLICY "SuperAdmin manage team_members"
  ON public.team_members FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'SUPER_ADMIN'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'SUPER_ADMIN'));

-- 8. CMS Write Access (Super Admin, Admin, Editor; Catalogue write access is governed by catalogue_publication_rls.sql)
DROP POLICY IF EXISTS "Editors manage cms_settings" ON public.cms_settings;
CREATE POLICY "Editors manage cms_settings"
  ON public.cms_settings FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'EDITOR'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'EDITOR'));

DROP POLICY IF EXISTS "Editors manage cms_faqs" ON public.cms_faqs;
CREATE POLICY "Editors manage cms_faqs"
  ON public.cms_faqs FOR ALL TO authenticated
  USING (public.current_app_role() IN ('Super Admin', 'Admin', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'EDITOR'))
  WITH CHECK (public.current_app_role() IN ('Super Admin', 'Admin', 'Digital / Content Editor', 'SUPER_ADMIN', 'ADMIN', 'EDITOR'));
