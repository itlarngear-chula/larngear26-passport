BEGIN;
-- Run only on an isolated local database after all migrations.
INSERT INTO public.camper_login_sessions (token_hash, camper_id, expires_at)
VALUES ('test-old-session', '00000000-0000-4000-8000-000000000101', now() - INTERVAL '8 days'),
       ('test-grace-session', '00000000-0000-4000-8000-000000000101', now() - INTERVAL '1 day');
SET LOCAL ROLE service_role;
DO $$
DECLARE result INTEGER; expiry TIMESTAMPTZ;
BEGIN
    IF public.consume_camper_login_attempt('test-short', 2) <> 0 THEN RAISE EXCEPTION 'first attempt'; END IF;
    IF public.consume_camper_login_attempt('test-short', 2) <> 0 THEN RAISE EXCEPTION 'second attempt'; END IF;
    result := public.consume_camper_login_attempt('test-short', 2);
    IF result < 1 OR result > 900 THEN RAISE EXCEPTION 'short limit'; END IF;
    UPDATE public.camper_login_limits SET expires_at = now() - INTERVAL '1 second' WHERE key = 'test-short';
    IF public.consume_camper_login_attempt('test-short', 2) <> 0 THEN RAISE EXCEPTION 'reset'; END IF;
    PERFORM public.consume_camper_login_attempt('test-day', 1, 86400);
    result := public.consume_camper_login_attempt('test-day', 1, 86400);
    IF result < 86399 OR result > 86400 THEN RAISE EXCEPTION 'daily window'; END IF;
    INSERT INTO public.camper_login_limits VALUES ('test-expired', 1, now() - INTERVAL '1 day');
    PERFORM public.consume_camper_login_attempt('test-cleanup', 1);
    IF EXISTS (SELECT 1 FROM public.camper_login_limits WHERE key = 'test-expired') THEN RAISE EXCEPTION 'cleanup'; END IF;
    BEGIN
        PERFORM public.consume_camper_login_attempt('test-invalid', 0);
        RAISE EXCEPTION 'expected invalid limit' USING ERRCODE = 'check_violation';
    EXCEPTION WHEN raise_exception THEN NULL;
    END;
    IF EXISTS (SELECT 1 FROM public.camper_login_sessions WHERE token_hash = 'test-old-session') THEN RAISE EXCEPTION 'session cleanup'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.camper_login_sessions WHERE token_hash = 'test-grace-session') THEN RAISE EXCEPTION 'session grace'; END IF;
    IF has_function_privilege('anon', 'public.consume_camper_login_attempt(text,integer,integer)', 'EXECUTE') THEN RAISE EXCEPTION 'anonymous RPC'; END IF;
END;
$$;
ROLLBACK;
