-- Keep the two-argument call compatible through a default window.
DROP FUNCTION public.consume_camper_login_attempt(TEXT, INTEGER);
GRANT DELETE ON public.camper_login_limits TO service_role;
-- SELECT FOR UPDATE during cleanup requires UPDATE in addition to DELETE.
GRANT UPDATE ON public.camper_login_sessions TO service_role;

ALTER INDEX public.camper_login_limits_expiry_idx RENAME TO idx_camper_login_limits_expires_at;
ALTER INDEX public.camper_login_sessions_expiry_idx RENAME TO idx_camper_login_sessions_expires_at;
ALTER INDEX public.camper_login_sessions_camper_idx RENAME TO idx_camper_login_sessions_camper_id;

CREATE FUNCTION public.consume_camper_login_attempt(
    bucket_key TEXT, max_attempts INTEGER, window_seconds INTEGER DEFAULT 900
) RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE retry_after INTEGER;
BEGIN
    IF max_attempts < 1 OR max_attempts IS NULL OR window_seconds IS NULL
       OR window_seconds < 1 OR window_seconds > 86400 THEN
        RAISE EXCEPTION 'Invalid login limit';
    END IF;

    -- Bounded opportunistic cleanup; no external scheduler is required.
    DELETE FROM public.camper_login_limits WHERE key IN (
        SELECT key FROM public.camper_login_limits
        WHERE expires_at <= statement_timestamp()
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
    );
    -- Retain expired sessions for the cookie grace period used by IT-114.
    DELETE FROM public.camper_login_sessions WHERE token_hash IN (
        SELECT token_hash FROM public.camper_login_sessions
        WHERE expires_at < statement_timestamp() - INTERVAL '7 days'
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
    );

    INSERT INTO public.camper_login_limits AS bucket (key, attempts, expires_at)
    VALUES (bucket_key, 1, statement_timestamp() + make_interval(secs => window_seconds))
    ON CONFLICT (key) DO UPDATE SET
        attempts = CASE WHEN bucket.expires_at <= statement_timestamp() THEN 1
                        ELSE least(bucket.attempts + 1, max_attempts + 1) END,
        expires_at = CASE WHEN bucket.expires_at <= statement_timestamp()
                          THEN EXCLUDED.expires_at ELSE bucket.expires_at END
    RETURNING CASE WHEN bucket.attempts > max_attempts
        THEN greatest(1, ceil(extract(epoch FROM bucket.expires_at - statement_timestamp()))::INTEGER)
        ELSE 0 END INTO retry_after;
    RETURN retry_after;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.consume_camper_login_attempt(TEXT, INTEGER, INTEGER)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_camper_login_attempt(TEXT, INTEGER, INTEGER)
    TO service_role;
