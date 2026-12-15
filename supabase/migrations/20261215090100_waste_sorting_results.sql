CREATE TABLE public.waste_sorting_results (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id uuid NOT NULL UNIQUE
        REFERENCES public.waste_sorting_attempts (id) ON DELETE CASCADE,
    final_score integer NOT NULL CHECK (final_score BETWEEN 0 AND 30000),
    submitted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE public.waste_sorting_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waste_sorting_results FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.submit_waste_sorting_result(
    p_camper_id uuid,
    p_attempt_id uuid,
    p_final_score integer
)
RETURNS TABLE (
    outcome text,
    result_id uuid,
    final_score integer,
    submitted_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    attempt_started_at timestamptz;
    saved_result public.waste_sorting_results;
BEGIN
    -- Lock the owned attempt so competing submissions see the first saved result.
    SELECT attempts.started_at INTO attempt_started_at
    FROM public.waste_sorting_attempts AS attempts
    WHERE attempts.id = p_attempt_id AND attempts.camper_id = p_camper_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT 'ATTEMPT_NOT_FOUND'::text, NULL::uuid, NULL::integer, NULL::timestamptz;
        RETURN;
    END IF;

    IF clock_timestamp() < attempt_started_at + interval '30 seconds' THEN
        RETURN QUERY SELECT 'ATTEMPT_IN_PROGRESS'::text, NULL::uuid, NULL::integer, NULL::timestamptz;
        RETURN;
    END IF;

    SELECT results.* INTO saved_result
    FROM public.waste_sorting_results AS results
    WHERE results.attempt_id = p_attempt_id;

    IF FOUND THEN
        IF saved_result.final_score IS DISTINCT FROM p_final_score THEN
            RETURN QUERY SELECT 'RESULT_CONFLICT'::text, NULL::uuid, NULL::integer, NULL::timestamptz;
            RETURN;
        END IF;
    ELSE
        INSERT INTO public.waste_sorting_results (attempt_id, final_score)
        VALUES (p_attempt_id, p_final_score)
        RETURNING * INTO saved_result;
    END IF;

    RETURN QUERY SELECT 'SAVED'::text, saved_result.id,
        saved_result.final_score, saved_result.submitted_at;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_waste_sorting_result(uuid, uuid, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_waste_sorting_result(uuid, uuid, integer)
    TO service_role;
