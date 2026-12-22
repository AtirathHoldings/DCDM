
-- ============================================================================
-- DEGREECHAHIYE
-- Catalogue Publication Approval & Editor Field Protection
-- STAGING FIRST - DO NOT RUN DIRECTLY ON PRODUCTION
--
-- Workflow:
-- Editors: create/update catalogue content; cannot verify or publish.
-- Admins: verify entitlement, approve publication, and manage catalogue.
-- Public: read only approved and eligible catalogue records.
-- ============================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- 1. ENABLE ROW LEVEL SECURITY
-- --------------------------------------------------------------------------

ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_specialisations ENABLE ROW LEVEL SECURITY;


-- --------------------------------------------------------------------------
-- 2. ADD PUBLICATION APPROVAL FIELDS
-- --------------------------------------------------------------------------

ALTER TABLE public.universities
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.courses
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;


-- New universities must not become verified automatically.
ALTER TABLE public.universities
    ALTER COLUMN entitlement_status
    SET DEFAULT 'Pending Verification';

ALTER TABLE public.universities
    ALTER COLUMN ugc_status
    SET DEFAULT 'Needs Verification';


-- --------------------------------------------------------------------------
-- 3. REMOVE OLD BROAD POLICIES
-- --------------------------------------------------------------------------

DROP POLICY IF EXISTS "Public read universities"
    ON public.universities;

DROP POLICY IF EXISTS "Public read courses"
    ON public.courses;

DROP POLICY IF EXISTS "Public read specialisations"
    ON public.course_specialisations;

DROP POLICY IF EXISTS "Editors manage universities"
    ON public.universities;

DROP POLICY IF EXISTS "Editors manage courses"
    ON public.courses;

DROP POLICY IF EXISTS "Editors manage specialisations"
    ON public.course_specialisations;


-- Remove previously created policies if this migration is re-run.

DROP POLICY IF EXISTS "Public read approved eligible universities"
    ON public.universities;

DROP POLICY IF EXISTS "Public read approved eligible courses"
    ON public.courses;

DROP POLICY IF EXISTS "Public read eligible specialisations"
    ON public.course_specialisations;

DROP POLICY IF EXISTS "Admins manage universities"
    ON public.universities;

DROP POLICY IF EXISTS "Admins manage courses"
    ON public.courses;

DROP POLICY IF EXISTS "Admins manage specialisations"
    ON public.course_specialisations;

DROP POLICY IF EXISTS "Editors read universities"
    ON public.universities;

DROP POLICY IF EXISTS "Editors insert universities"
    ON public.universities;

DROP POLICY IF EXISTS "Editors update universities"
    ON public.universities;

DROP POLICY IF EXISTS "Editors read courses"
    ON public.courses;

DROP POLICY IF EXISTS "Editors insert courses"
    ON public.courses;

DROP POLICY IF EXISTS "Editors update courses"
    ON public.courses;

DROP POLICY IF EXISTS "Editors read specialisations"
    ON public.course_specialisations;

DROP POLICY IF EXISTS "Editors insert specialisations"
    ON public.course_specialisations;

DROP POLICY IF EXISTS "Editors update specialisations"
    ON public.course_specialisations;


-- --------------------------------------------------------------------------
-- 4. PUBLIC UNIVERSITY VISIBILITY
-- All three conditions must be satisfied.
-- --------------------------------------------------------------------------

CREATE POLICY "Public read approved eligible universities"
ON public.universities
FOR SELECT
TO anon, authenticated
USING (
    is_published IS TRUE
    AND entitlement_status IN (
        'Entitled (ODL & Online)',
        'Entitled (Online Programmes)'
    )
    AND ugc_status = 'Verified Entitled'
);


-- --------------------------------------------------------------------------
-- 5. PUBLIC COURSE VISIBILITY
-- The course and its parent university must both be approved.
-- --------------------------------------------------------------------------

CREATE POLICY "Public read approved eligible courses"
ON public.courses
FOR SELECT
TO anon, authenticated
USING (
    is_published IS TRUE
    AND EXISTS (
        SELECT 1
        FROM public.universities AS u
        WHERE u.id = courses.university_id
          AND u.is_published IS TRUE
          AND u.entitlement_status IN (
              'Entitled (ODL & Online)',
              'Entitled (Online Programmes)'
          )
          AND u.ugc_status = 'Verified Entitled'
    )
);


-- --------------------------------------------------------------------------
-- 6. PUBLIC SPECIALISATION VISIBILITY
-- A specialisation is visible only when its course and university
-- satisfy all publication and eligibility conditions.
-- --------------------------------------------------------------------------

CREATE POLICY "Public read eligible specialisations"
ON public.course_specialisations
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.courses AS c
        JOIN public.universities AS u
          ON u.id = c.university_id
        WHERE c.id = course_specialisations.course_id
          AND c.is_published IS TRUE
          AND u.is_published IS TRUE
          AND u.entitlement_status IN (
              'Entitled (ODL & Online)',
              'Entitled (Online Programmes)'
          )
          AND u.ugc_status = 'Verified Entitled'
    )
);


-- --------------------------------------------------------------------------
-- 7. ADMIN POLICIES
-- Admin and Super Admin have full catalogue management access.
-- --------------------------------------------------------------------------

CREATE POLICY "Admins manage universities"
ON public.universities
FOR ALL
TO authenticated
USING (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
);

CREATE POLICY "Admins manage courses"
ON public.courses
FOR ALL
TO authenticated
USING (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
);

CREATE POLICY "Admins manage specialisations"
ON public.course_specialisations
FOR ALL
TO authenticated
USING (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Super Admin', 'Admin',
        'SUPER_ADMIN', 'ADMIN'
    )
);


-- --------------------------------------------------------------------------
-- 8. EDITOR POLICIES
-- Editors can read, insert and update.
-- No DELETE policy is provided for Editors.
-- --------------------------------------------------------------------------

CREATE POLICY "Editors read universities"
ON public.universities
FOR SELECT
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors insert universities"
ON public.universities
FOR INSERT
TO authenticated
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors update universities"
ON public.universities
FOR UPDATE
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);


CREATE POLICY "Editors read courses"
ON public.courses
FOR SELECT
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors insert courses"
ON public.courses
FOR INSERT
TO authenticated
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors update courses"
ON public.courses
FOR UPDATE
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);


CREATE POLICY "Editors read specialisations"
ON public.course_specialisations
FOR SELECT
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors insert specialisations"
ON public.course_specialisations
FOR INSERT
TO authenticated
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);

CREATE POLICY "Editors update specialisations"
ON public.course_specialisations
FOR UPDATE
TO authenticated
USING (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
)
WITH CHECK (
    public.current_app_role() IN (
        'Digital / Content Editor', 'EDITOR'
    )
);


-- --------------------------------------------------------------------------
-- 9. PROTECT ADMIN-ONLY APPROVAL FIELDS
--
-- Editor INSERT:
-- Force unpublished and pending verification values.
--
-- Editor UPDATE:
-- Reject changes to publication and verification fields.
--
-- Admin UPDATE:
-- Allowed through the Admin RLS policies.
-- --------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_catalogue_approval_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
    v_role TEXT;
BEGIN
    v_role := public.current_app_role();

    IF v_role IN (
        'Digital / Content Editor',
        'EDITOR'
    ) THEN

        IF TG_OP = 'INSERT' THEN

            IF TG_TABLE_NAME = 'universities' THEN
                NEW.is_published := FALSE;
                NEW.entitlement_status := 'Pending Verification';
                NEW.ugc_status := 'Needs Verification';
            ELSIF TG_TABLE_NAME = 'courses' THEN
                NEW.is_published := FALSE;
            END IF;

        ELSIF TG_OP = 'UPDATE' THEN

            IF NEW.is_published IS DISTINCT FROM OLD.is_published THEN
                RAISE EXCEPTION
                    'Only administrators can change publication approval';
            END IF;

            IF TG_TABLE_NAME = 'universities' THEN

                IF NEW.entitlement_status
                    IS DISTINCT FROM OLD.entitlement_status THEN
                    RAISE EXCEPTION
                        'Only administrators can change entitlement verification';
                END IF;

                IF NEW.ugc_status
                    IS DISTINCT FROM OLD.ugc_status THEN
                    RAISE EXCEPTION
                        'Only administrators can change UGC verification';
                END IF;

            END IF;
        END IF;

    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$function$;


-- --------------------------------------------------------------------------
-- 10. APPLY PROTECTION TRIGGERS
-- --------------------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_protect_university_approval
    ON public.universities;

CREATE TRIGGER trg_protect_university_approval
BEFORE INSERT OR UPDATE
ON public.universities
FOR EACH ROW
EXECUTE FUNCTION public.protect_catalogue_approval_fields();


DROP TRIGGER IF EXISTS trg_protect_course_approval
    ON public.courses;

CREATE TRIGGER trg_protect_course_approval
BEFORE INSERT OR UPDATE
ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.protect_catalogue_approval_fields();


COMMIT;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
