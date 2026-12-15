BEGIN;

-- Isolated fixtures. The application uses an opaque cookie, so neither anon
-- nor a Supabase-authenticated client is the trusted Admin API.
DO $$
DECLARE
    staff_auth_id uuid := gen_random_uuid();
    super_auth_id uuid := gen_random_uuid();
    camper_auth_id uuid := gen_random_uuid();
    staff_id uuid;
    super_id uuid;
    camper_id uuid;
    batch_id uuid;
BEGIN
    IF (SELECT count(*) FROM pg_class
        WHERE oid IN ('public.admin_audit_log'::regclass, 'public.camper_import_batches'::regclass)
          AND relrowsecurity) <> 2 THEN
        RAISE EXCEPTION 'Both Admin tables must have RLS enabled';
    END IF;
    INSERT INTO auth.users (id, email) VALUES
        (staff_auth_id, staff_auth_id::text || '@example.test'),
        (super_auth_id, super_auth_id::text || '@example.test'),
        (camper_auth_id, camper_auth_id::text || '@example.test');
    INSERT INTO public.admins (auth_user_id, role) VALUES (staff_auth_id, 'staff') RETURNING id INTO staff_id;
    INSERT INTO public.admins (auth_user_id, role) VALUES (super_auth_id, 'super_admin') RETURNING id INTO super_id;
    INSERT INTO public.campers (lg_id, auth_user_id, deactivated_at, deactivated_by, deactivation_reason)
    VALUES ('IT186-' || left(camper_auth_id::text, 8), camper_auth_id, now(), super_id, 'test fixture')
    RETURNING id INTO camper_id;
    INSERT INTO public.camper_import_batches (admin_id, file_name, rows)
    VALUES (staff_id, 'it186-fixture.csv', '[]') RETURNING id INTO batch_id;

    PERFORM set_config('it186.staff_id', staff_id::text, true);
    PERFORM set_config('it186.super_id', super_id::text, true);
    PERFORM set_config('it186.camper_id', camper_id::text, true);
    PERFORM set_config('it186.camper_auth_id', camper_auth_id::text, true);
    PERFORM set_config('it186.batch_id', batch_id::text, true);
END;
$$;

-- Check actual operations as each browser role. An empty result would mean
-- RLS worked but a direct grant remains, so these operations must fail.
DO $$
DECLARE
    client_role text;
    statement text;
BEGIN
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        EXECUTE format('SET LOCAL ROLE %I', client_role);
        PERFORM set_config('request.jwt.claim.sub',
            CASE WHEN client_role = 'authenticated' THEN current_setting('it186.camper_auth_id') ELSE '' END, true);
        FOREACH statement IN ARRAY ARRAY[
            'SELECT * FROM public.admin_audit_log LIMIT 1',
            'SELECT * FROM public.camper_import_batches LIMIT 1',
            'SELECT * FROM public.admin_house_overview LIMIT 1',
            'SELECT * FROM public.admin_dashboard_summary LIMIT 1',
            'SELECT * FROM public.admin_summary_messages LIMIT 1',
            'SELECT * FROM public.admin_summary_letters LIMIT 1',
            'SELECT * FROM public.admin_summary_wrap LIMIT 1',
            'SELECT * FROM public.admin_summary_faq LIMIT 1',
            'SELECT public.admin_summary_source(''faq'')',
            'SELECT deactivated_at, deactivated_by, deactivation_reason FROM public.campers LIMIT 1',
            'INSERT INTO public.campers(lg_id, deactivated_at, deactivated_by, deactivation_reason) SELECT ''IT186-denied'', now(), gen_random_uuid(), ''denied'' WHERE false',
            'UPDATE public.campers SET deactivated_at = NULL, deactivated_by = NULL, deactivation_reason = NULL WHERE false',
            'INSERT INTO public.admin_audit_log(admin_id, action, entity_type, entity_id) SELECT gen_random_uuid(), ''denied'', ''camper'', gen_random_uuid() WHERE false',
            'INSERT INTO public.camper_import_batches(admin_id, file_name, rows) SELECT gen_random_uuid(), ''denied'', ''[]''::jsonb WHERE false',
            'UPDATE public.camper_import_batches SET summary = ''{}'' WHERE false',
            'DELETE FROM public.camper_import_batches WHERE false',
            'UPDATE public.admin_audit_log SET action = ''denied'' WHERE false',
            'DELETE FROM public.admin_audit_log WHERE false',
            format(
                'SELECT * FROM public.admin_list_audit(%L::uuid, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 1)',
                current_setting('it186.super_id')
            )
        ] LOOP
            BEGIN
                EXECUTE statement;
                RAISE EXCEPTION '% unexpectedly executed: %', client_role, statement;
            EXCEPTION WHEN insufficient_privilege THEN NULL;
            END;
        END LOOP;
        RESET ROLE;
    END LOOP;
    PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$$;

SET LOCAL ROLE service_role;

DO $$
DECLARE
    staff_id uuid := current_setting('it186.staff_id')::uuid;
    super_id uuid := current_setting('it186.super_id')::uuid;
    camper_id uuid := current_setting('it186.camper_id')::uuid;
    batch_id uuid := current_setting('it186.batch_id')::uuid;
    high_id uuid;
    low_id uuid;
    tied_at timestamptz := now();
    selected_id uuid;
    blocked_actor uuid;
    statement text;
BEGIN
    SELECT max(candidate::text COLLATE "C")::uuid, min(candidate::text COLLATE "C")::uuid INTO high_id, low_id
    FROM (VALUES (gen_random_uuid()), (gen_random_uuid())) ids(candidate);

    INSERT INTO public.admin_audit_log (id, admin_id, action, entity_type, entity_id, created_at)
    VALUES (high_id, staff_id, 'campers.update', 'camper', camper_id, tied_at),
           (low_id, super_id, 'campers.update', 'camper', camper_id, tied_at);

    FOREACH blocked_actor IN ARRAY ARRAY[staff_id, camper_id, NULL::uuid] LOOP
        BEGIN
            PERFORM public.admin_list_audit(blocked_actor, NULL, NULL, NULL, camper_id, NULL, NULL, NULL, NULL, 1);
            RAISE EXCEPTION 'Unauthorized actor could read audit rows: %', blocked_actor;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END LOOP;

    SELECT id INTO selected_id FROM public.admin_list_audit(
        super_id, NULL, 'campers.update', 'camper', camper_id, NULL, NULL, NULL, NULL, 1
    );
    IF selected_id IS DISTINCT FROM high_id THEN RAISE EXCEPTION 'Incorrect first audit page'; END IF;

    SELECT id INTO selected_id FROM public.admin_list_audit(
        super_id, NULL, 'campers.update', 'camper', camper_id, NULL, NULL, tied_at, high_id, 1
    );
    IF selected_id IS DISTINCT FROM low_id THEN RAISE EXCEPTION 'Audit cursor skipped an entry sharing its timestamp'; END IF;

    FOREACH statement IN ARRAY ARRAY[
        'SELECT * FROM public.admin_audit_log LIMIT 1',
        'UPDATE public.admin_audit_log SET action = ''denied'' WHERE false',
        'DELETE FROM public.admin_audit_log WHERE false',
        'UPDATE public.camper_import_batches SET admin_id = NULL WHERE false',
        'UPDATE public.camper_import_batches SET file_name = ''denied'' WHERE false',
        'DELETE FROM public.camper_import_batches WHERE false'
    ] LOOP
        BEGIN
            EXECUTE statement;
            RAISE EXCEPTION 'service_role unexpectedly executed: %', statement;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
    END LOOP;

    IF has_table_privilege('service_role', 'public.admin_audit_log', 'TRUNCATE') THEN
        RAISE EXCEPTION 'service_role can truncate the audit log';
    END IF;

    UPDATE public.camper_import_batches SET status = 'committed', rows = NULL,
        committed_at = now(), summary = '{"created":0}'
    WHERE id = batch_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'The server could not transition its import batch'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.campers
        WHERE id = camper_id AND deactivated_at IS NOT NULL AND deactivated_by = super_id) THEN
        RAISE EXCEPTION 'The server could not read deactivation state';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.admin_dashboard_summary) THEN
        RAISE EXCEPTION 'The server could not read the dashboard summary';
    END IF;
END;
$$;

RESET ROLE;
ROLLBACK;
