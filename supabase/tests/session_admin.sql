BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-8000-000000000201'), ('00000000-0000-4000-8000-000000000202');
INSERT INTO public.admins (id, auth_user_id, student_id, role)
VALUES ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000201', '00123', 'staff');
DO $$
BEGIN
    BEGIN
        INSERT INTO public.admins (auth_user_id, student_id) VALUES ('00000000-0000-4000-8000-000000000202', '00123');
        RAISE EXCEPTION 'duplicate ID accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.admins (auth_user_id, student_id) VALUES ('00000000-0000-4000-8000-000000000202', 'abc');
        RAISE EXCEPTION 'invalid ID accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE student_id = '00123') THEN RAISE EXCEPTION 'leading zero lost'; END IF;
END;
$$;
SET LOCAL ROLE service_role;
INSERT INTO public.camper_login_sessions (token_hash, admin_id, expires_at)
VALUES ('test-admin-session', '00000000-0000-4000-8000-000000000301', now() + INTERVAL '1 day');
DO $$
BEGIN
    BEGIN
        INSERT INTO public.camper_login_sessions (token_hash, expires_at) VALUES ('test-no-role', now());
        RAISE EXCEPTION 'identity-less session accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.camper_login_sessions (token_hash, camper_id, admin_id, expires_at)
        VALUES ('test-both-roles', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000301', now());
        RAISE EXCEPTION 'dual identity accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    IF has_table_privilege('anon', 'public.camper_login_sessions', 'SELECT') OR
       has_table_privilege('authenticated', 'public.camper_login_credentials', 'SELECT') THEN
        RAISE EXCEPTION 'private auth table exposed';
    END IF;
END;
$$;
ROLLBACK;
