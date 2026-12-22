-- ============================================================================
-- Transactional Course + Specialisations Save RPC
-- Runs as SECURITY INVOKER so RLS & approval-protection triggers apply.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.save_course_with_specialisations(
  p_course_id BIGINT,
  p_university_id BIGINT,
  p_name TEXT,
  p_programme_type TEXT,
  p_session_year TEXT,
  p_duration_months INTEGER,
  p_fee_confirmed BOOLEAN,
  p_fee_amount TEXT,
  p_eligibility_confirmed BOOLEAN,
  p_eligibility_text TEXT,
  p_emi_note TEXT,
  p_source_url TEXT,
  p_study_overview TEXT,
  p_specialisations JSONB DEFAULT '[]'::jsonb
)
RETURNS public.courses
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_saved public.courses;
BEGIN
  IF p_course_id IS NOT NULL AND p_course_id < 1000000000000 THEN
    UPDATE public.courses
    SET
      university_id = p_university_id,
      name = p_name,
      programme_type = p_programme_type,
      session_year = p_session_year,
      duration_months = p_duration_months,
      fee_confirmed = p_fee_confirmed,
      fee_amount = p_fee_amount,
      eligibility_confirmed = p_eligibility_confirmed,
      eligibility_text = p_eligibility_text,
      emi_note = p_emi_note,
      source_url = p_source_url,
      study_overview = p_study_overview,
      updated_at = NOW()
    WHERE id = p_course_id
    RETURNING * INTO v_saved;
  ELSE
    INSERT INTO public.courses (
      university_id, name, programme_type, session_year, duration_months,
      fee_confirmed, fee_amount, eligibility_confirmed, eligibility_text,
      emi_note, source_url, study_overview, is_published, created_at, updated_at
    )
    VALUES (
      p_university_id, p_name, p_programme_type, p_session_year, p_duration_months,
      p_fee_confirmed, p_fee_amount, p_eligibility_confirmed, p_eligibility_text,
      p_emi_note, p_source_url, p_study_overview, FALSE, NOW(), NOW()
    )
    RETURNING * INTO v_saved;
  END IF;

  IF v_saved.id IS NULL THEN
    RAISE EXCEPTION 'Course save failed or not permitted';
  END IF;

  DELETE FROM public.course_specialisations WHERE course_id = v_saved.id;

  IF jsonb_array_length(COALESCE(p_specialisations, '[]'::jsonb)) > 0 THEN
    INSERT INTO public.course_specialisations (course_id, name, fee_override, confirmed)
    SELECT
      v_saved.id,
      s->>'name',
      COALESCE(s->>'feeOverride', ''),
      COALESCE((s->>'confirmed')::boolean, FALSE)
    FROM jsonb_array_elements(p_specialisations) AS s;
  END IF;

  RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.save_course_with_specialisations(
  BIGINT, BIGINT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, BOOLEAN, TEXT, TEXT, TEXT, TEXT, JSONB
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.save_course_with_specialisations(
  BIGINT, BIGINT, TEXT, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, BOOLEAN, TEXT, TEXT, TEXT, TEXT, JSONB
) TO authenticated;
