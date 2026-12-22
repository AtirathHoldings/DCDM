-- ============================================================================
-- Staging Schema Alignment: Exact Primary Keys, Unique & Foreign Keys
-- Run in degreechahiye-staging SQL Editor
-- ============================================================================
BEGIN;

-- 1. Primary Keys
ALTER TABLE public.team_members ADD CONSTRAINT team_members_pkey PRIMARY KEY (id);
ALTER TABLE public.universities ADD CONSTRAINT universities_pkey PRIMARY KEY (id);
ALTER TABLE public.courses ADD CONSTRAINT courses_pkey PRIMARY KEY (id);
ALTER TABLE public.course_specialisations ADD CONSTRAINT course_specialisations_pkey PRIMARY KEY (id);
ALTER TABLE public.counsellors ADD CONSTRAINT counsellors_pkey PRIMARY KEY (id);
ALTER TABLE public.student_enquiries ADD CONSTRAINT student_enquiries_pkey PRIMARY KEY (id);
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_pkey PRIMARY KEY (id);
ALTER TABLE public.lead_timeline_events ADD CONSTRAINT lead_timeline_events_pkey PRIMARY KEY (id);
ALTER TABLE public.counsellor_activity_logs ADD CONSTRAINT counsellor_activity_logs_pkey PRIMARY KEY (id);
ALTER TABLE public.student_reviews ADD CONSTRAINT student_reviews_pkey PRIMARY KEY (id);
ALTER TABLE public.cms_faqs ADD CONSTRAINT cms_faqs_pkey PRIMARY KEY (id);
ALTER TABLE public.cms_settings ADD CONSTRAINT cms_settings_pkey PRIMARY KEY (id);

-- 2. Unique Constraints
ALTER TABLE public.team_members ADD CONSTRAINT team_members_member_code_key UNIQUE (member_code);
ALTER TABLE public.team_members ADD CONSTRAINT team_members_email_key UNIQUE (email);
ALTER TABLE public.universities ADD CONSTRAINT universities_slug_key UNIQUE (slug);
ALTER TABLE public.universities ADD CONSTRAINT universities_name_key UNIQUE (name);
ALTER TABLE public.counsellors ADD CONSTRAINT counsellors_email_key UNIQUE (email);
ALTER TABLE public.counsellors ADD CONSTRAINT counsellors_counsellor_code_key UNIQUE (counsellor_code);
ALTER TABLE public.counsellors ADD CONSTRAINT counsellors_team_member_id_key UNIQUE (team_member_id);
ALTER TABLE public.course_specialisations ADD CONSTRAINT course_specialisations_course_id_name_key UNIQUE (course_id, name);
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_lead_code_key UNIQUE (lead_code);
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_enquiry_id_key UNIQUE (enquiry_id);

-- 3. Foreign Keys
ALTER TABLE public.courses ADD CONSTRAINT courses_university_id_fkey FOREIGN KEY (university_id) REFERENCES public.universities(id) ON DELETE CASCADE;
ALTER TABLE public.course_specialisations ADD CONSTRAINT course_specialisations_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;
ALTER TABLE public.counsellors ADD CONSTRAINT counsellors_team_member_id_fkey FOREIGN KEY (team_member_id) REFERENCES public.team_members(id) ON DELETE SET NULL;
ALTER TABLE public.student_enquiries ADD CONSTRAINT student_enquiries_university_id_fkey FOREIGN KEY (university_id) REFERENCES public.universities(id) ON DELETE SET NULL;
ALTER TABLE public.student_enquiries ADD CONSTRAINT student_enquiries_assigned_counsellor_id_fkey FOREIGN KEY (assigned_counsellor_id) REFERENCES public.counsellors(id) ON DELETE SET NULL;
ALTER TABLE public.student_enquiries ADD CONSTRAINT student_enquiries_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_counsellor_id_fkey FOREIGN KEY (counsellor_id) REFERENCES public.counsellors(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_university_id_fkey FOREIGN KEY (university_id) REFERENCES public.universities(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_enquiry_id_fkey FOREIGN KEY (enquiry_id) REFERENCES public.student_enquiries(id) ON DELETE SET NULL;
ALTER TABLE public.lead_timeline_events ADD CONSTRAINT lead_timeline_events_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;
ALTER TABLE public.counsellor_activity_logs ADD CONSTRAINT counsellor_activity_logs_counsellor_id_fkey FOREIGN KEY (counsellor_id) REFERENCES public.counsellors(id) ON DELETE CASCADE;
ALTER TABLE public.counsellor_activity_logs ADD CONSTRAINT counsellor_activity_logs_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE SET NULL;
ALTER TABLE public.student_reviews ADD CONSTRAINT student_reviews_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;
ALTER TABLE public.student_reviews ADD CONSTRAINT student_reviews_university_id_fkey FOREIGN KEY (university_id) REFERENCES public.universities(id) ON DELETE SET NULL;
ALTER TABLE public.student_reviews ADD CONSTRAINT student_reviews_moderated_by_fkey FOREIGN KEY (moderated_by) REFERENCES public.team_members(id) ON DELETE SET NULL;
ALTER TABLE public.cms_faqs ADD CONSTRAINT cms_faqs_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.team_members(id) ON DELETE SET NULL;
ALTER TABLE public.cms_settings ADD CONSTRAINT cms_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.team_members(id) ON DELETE SET NULL;

COMMIT;
