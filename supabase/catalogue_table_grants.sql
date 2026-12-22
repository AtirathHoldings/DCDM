-- ============================================================================
-- Minimum Table Privileges for Catalogue Tables
-- Removes TRUNCATE, TRIGGER, REFERENCES, and anon write privileges.
-- ============================================================================
BEGIN;

-- Remove broad privileges from public roles
REVOKE ALL PRIVILEGES ON TABLE
    public.universities,
    public.courses,
    public.course_specialisations
FROM PUBLIC, anon, authenticated;

-- Anonymous visitors can only read catalogue records.
GRANT SELECT ON TABLE
    public.universities,
    public.courses,
    public.course_specialisations
TO anon;

-- Authenticated users can perform CRUD operations.
-- RLS policies determine which rows and roles are allowed.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.universities,
    public.courses,
    public.course_specialisations
TO authenticated;

COMMIT;
