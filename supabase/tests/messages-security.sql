-- Production-equivalent effective privileges, including inherited PUBLIC grants.
DO $$
DECLARE
    client_role text;
    privilege text;
    helper text;
BEGIN
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.messages'::regclass) THEN
        RAISE EXCEPTION 'messages must have RLS enabled';
    END IF;
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        FOREACH privilege IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'] LOOP
            IF has_table_privilege(client_role, 'public.messages', privilege) THEN
                RAISE EXCEPTION 'Unexpected messages table privilege % for %', privilege, client_role;
            END IF;
        END LOOP;
        IF has_any_column_privilege(client_role, 'public.messages', 'SELECT, INSERT, UPDATE, REFERENCES') THEN
            RAISE EXCEPTION 'Unexpected messages column privilege for %', client_role;
        END IF;
        FOREACH helper IN ARRAY ARRAY[
            'public.get_christmas_tree(uuid)', 'public.has_christmas_tree_post_today(uuid)',
            'public.tree_trim(text)', 'public.tree_text_length(text)'
        ] LOOP
            IF has_function_privilege(client_role, helper, 'EXECUTE') THEN
                RAISE EXCEPTION 'Unexpected helper privilege % for %', helper, client_role;
            END IF;
        END LOOP;
    END LOOP;
    IF has_table_privilege('service_role', 'public.messages', 'DELETE, TRUNCATE') THEN
        RAISE EXCEPTION 'Service role must use soft deletion';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_publication_tables
               WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
        RAISE EXCEPTION 'messages must stay outside the Realtime publication';
    END IF;
END $$;
