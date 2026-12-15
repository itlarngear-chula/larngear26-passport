CREATE TABLE public.waste_sorting_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE RESTRICT,
    attempt_number smallint NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
    started_at timestamptz NOT NULL,
    UNIQUE (camper_id, attempt_number),
    UNIQUE (camper_id, id)
);

ALTER TABLE public.waste_sorting_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waste_sorting_attempts FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.waste_sorting_start_requests (
    camper_id uuid NOT NULL,
    start_request_id uuid NOT NULL,
    attempt_id uuid NOT NULL,
    PRIMARY KEY (camper_id, start_request_id),
    FOREIGN KEY (camper_id, attempt_id)
        REFERENCES public.waste_sorting_attempts (camper_id, id) ON DELETE CASCADE
);

ALTER TABLE public.waste_sorting_start_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waste_sorting_start_requests FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.start_waste_sorting_attempt(
    p_camper_id uuid,
    p_start_request_id uuid
)
RETURNS TABLE (
    attempt_id uuid,
    attempt_number smallint,
    remaining_attempts integer,
    started_at timestamptz,
    ends_at timestamptz,
    remaining_ms integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    existing_attempt public.waste_sorting_attempts;
    attempts_used integer;
    requested_at timestamptz;
BEGIN
    -- Serialize starts for the same Camper, including the first attempt.
    PERFORM 1 FROM public.campers WHERE id = p_camper_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT count(*) INTO attempts_used
    FROM public.waste_sorting_attempts AS attempts
    WHERE attempts.camper_id = p_camper_id;

    SELECT attempts.* INTO existing_attempt
    FROM public.waste_sorting_start_requests AS requests
    JOIN public.waste_sorting_attempts AS attempts
      ON attempts.camper_id = requests.camper_id AND attempts.id = requests.attempt_id
    WHERE requests.camper_id = p_camper_id
      AND requests.start_request_id = p_start_request_id;

    IF NOT FOUND THEN
        requested_at := clock_timestamp();
        SELECT attempts.* INTO existing_attempt
        FROM public.waste_sorting_attempts AS attempts
        WHERE attempts.camper_id = p_camper_id
          AND attempts.attempt_number = attempts_used
          AND attempts.started_at + interval '30 seconds' > requested_at;

        IF NOT FOUND THEN
            IF attempts_used >= 3 THEN
                RETURN;
            END IF;

            INSERT INTO public.waste_sorting_attempts (camper_id, attempt_number, started_at)
            VALUES (p_camper_id, attempts_used + 1, requested_at)
            RETURNING * INTO existing_attempt;
            attempts_used := attempts_used + 1;
        END IF;

        INSERT INTO public.waste_sorting_start_requests (camper_id, start_request_id, attempt_id)
        VALUES (p_camper_id, p_start_request_id, existing_attempt.id);
    END IF;


    RETURN QUERY SELECT
        existing_attempt.id,
        existing_attempt.attempt_number,
        3 - attempts_used,
        existing_attempt.started_at,
        existing_attempt.started_at + interval '30 seconds',
        GREATEST(0, CEIL(EXTRACT(EPOCH FROM (
            existing_attempt.started_at + interval '30 seconds' - clock_timestamp()
        )) * 1000))::integer;
END;
$$;

REVOKE ALL ON FUNCTION public.start_waste_sorting_attempt(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_waste_sorting_attempt(uuid, uuid)
    TO service_role;
