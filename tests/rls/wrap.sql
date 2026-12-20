-- Run after applying the Wrap migrations. The test transaction is rolled back.
BEGIN;

DO $$
DECLARE
    client_role text;
    statement text;
    private_function regprocedure;
BEGIN
    ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.wrap_snapshots'::regclass);
    ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.wrap_settings'::regclass);
    ASSERT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.wrap_house_content'::regclass);

    -- Exercise direct table access as both PostgREST client roles, including
    -- the same published rows that the Passport API can return when authorized.
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        EXECUTE format('SET LOCAL ROLE %I', client_role);
        FOREACH statement IN ARRAY ARRAY[
            'SELECT id FROM public.wrap_snapshots WHERE status = ''published''',
            'SELECT id FROM public.wrap_snapshots WHERE status = ''draft''',
            'SELECT id FROM public.wrap_snapshots WHERE status = ''archived''',
            'INSERT INTO public.wrap_snapshots (house_id, version) VALUES (gen_random_uuid(), 1)',
            'UPDATE public.wrap_snapshots SET slides = ''[]'' WHERE false',
            'DELETE FROM public.wrap_snapshots WHERE false',
            'SELECT is_open, opens_at FROM public.wrap_settings',
            'INSERT INTO public.wrap_settings DEFAULT VALUES',
            'UPDATE public.wrap_settings SET is_open = false WHERE false',
            'DELETE FROM public.wrap_settings WHERE false',
            'SELECT letter_text FROM public.wrap_house_content',
            'UPDATE public.wrap_house_content SET letter_text = '''' WHERE false'
        ] LOOP
            BEGIN
                EXECUTE statement;
                RAISE EXCEPTION 'Direct Wrap access granted to %: %', client_role, statement;
            EXCEPTION WHEN insufficient_privilege THEN
                NULL;
            END;
        END LOOP;
        RESET ROLE;
    END LOOP;

    -- Stacked Admin/aggregation migrations may be applied after this one.
    FOREACH private_function IN ARRAY ARRAY[
        to_regprocedure('public.read_wrap_house_stats(uuid)'),
        to_regprocedure('public.save_wrap_drafts(jsonb)'),
        to_regprocedure('public.mutate_wrap_snapshot(uuid,uuid,text,jsonb)'),
        to_regprocedure('public.create_wrap_drafts(uuid,jsonb)'),
        to_regprocedure('public.update_wrap_drafts(uuid,integer,jsonb)'),
        to_regprocedure('public.publish_wrap_version(uuid,integer,uuid)'),
        to_regprocedure('public.unpublish_wrap_version(uuid,integer)'),
        to_regprocedure('public.wrap_house_facts()'),
        to_regprocedure('public.wrap_house_camper_booths(uuid)')
    ] LOOP
        IF private_function IS NOT NULL THEN
            ASSERT NOT has_function_privilege('anon', private_function, 'EXECUTE');
            ASSERT NOT has_function_privilege('authenticated', private_function, 'EXECUTE');
            ASSERT has_function_privilege('service_role', private_function, 'EXECUTE');
        END IF;
    END LOOP;

    ASSERT has_table_privilege('service_role', 'public.wrap_snapshots', 'SELECT');
    ASSERT has_table_privilege('service_role', 'public.wrap_snapshots', 'INSERT');
    ASSERT has_table_privilege('service_role', 'public.wrap_snapshots', 'UPDATE');
    ASSERT NOT has_table_privilege('service_role', 'public.wrap_snapshots', 'DELETE');
    ASSERT has_table_privilege('service_role', 'public.wrap_house_content', 'SELECT');
    ASSERT has_table_privilege('service_role', 'public.wrap_house_content', 'UPDATE');
    ASSERT NOT has_table_privilege('service_role', 'public.wrap_house_content', 'DELETE');
    ASSERT has_table_privilege('service_role', 'public.wrap_settings', 'SELECT');
    ASSERT has_column_privilege('service_role', 'public.wrap_settings', 'is_open', 'UPDATE');
    ASSERT has_column_privilege('service_role', 'public.wrap_settings', 'opens_at', 'UPDATE');
    ASSERT NOT has_column_privilege('service_role', 'public.wrap_settings', 'id', 'UPDATE');
    ASSERT NOT has_table_privilege('service_role', 'public.wrap_settings', 'INSERT');
    ASSERT NOT has_table_privilege('service_role', 'public.wrap_settings', 'DELETE');

    SET LOCAL ROLE service_role;
    PERFORM id FROM public.wrap_snapshots WHERE status = 'published';
    UPDATE public.wrap_settings SET is_open = is_open, opens_at = opens_at WHERE id = 1;
    ASSERT FOUND;
    RESET ROLE;
END
$$;

ROLLBACK;
