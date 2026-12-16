CREATE FUNCTION public.guard_deactivated_camper_session()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
    inactive_since timestamptz;
BEGIN
    -- Share the Camper row lock with other sign-ins and serialize with deactivation.
    SELECT deactivated_at INTO inactive_since
    FROM public.campers
    WHERE id = NEW.camper_id
    FOR SHARE;

    IF inactive_since IS NOT NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'PDA01', MESSAGE = 'Camper account is deactivated';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER guard_deactivated_camper_session
    BEFORE INSERT OR UPDATE OF camper_id ON public.camper_login_sessions
    FOR EACH ROW WHEN (NEW.camper_id IS NOT NULL)
    EXECUTE FUNCTION public.guard_deactivated_camper_session();

REVOKE EXECUTE ON FUNCTION public.guard_deactivated_camper_session()
    FROM PUBLIC, anon, authenticated;

-- Remove sessions issued before the account state was checked on sign-in.
DELETE FROM public.camper_login_sessions s
USING public.campers c
WHERE s.camper_id = c.id AND c.deactivated_at IS NOT NULL;
