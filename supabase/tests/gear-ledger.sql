BEGIN;

INSERT INTO auth.users (id, email)
VALUES ('20200000-0000-4000-8000-000000000010', 'gear-test@example.test');
INSERT INTO public.admins (id, auth_user_id)
VALUES ('20200000-0000-4000-8000-000000000011', '20200000-0000-4000-8000-000000000010');

DO $$
DECLARE
    house_a uuid := gen_random_uuid();
    house_b uuid := gen_random_uuid();
    operation uuid := gen_random_uuid();
    actor uuid := '20200000-0000-4000-8000-000000000011';
    original public.gear_transactions;
    blank_value text;
    writer text := 'public.apply_gear_transaction(uuid,uuid,bigint,text,text,uuid,text)';
BEGIN
    INSERT INTO public.houses (id, name) VALUES (house_a, 'Gear test A'), (house_b, 'Gear test B');
    ASSERT (SELECT balance = 0 FROM public.gear_accounts WHERE house_id = house_a);
    ASSERT (
        SELECT waste_sorting_reference_score = 2000
            AND rounding_step = 100
            AND waste_sorting_cap = 35000
            AND wordle_daily_cap = 10000
            AND mini_game_total_cap = 135000
            AND gear_days = ARRAY[1, 2, 3]
        FROM public.gear_config
    );
    original := public.apply_gear_transaction(house_a, operation, 100, 'base_activity', 'base-1', actor);
    ASSERT original.balance_after = 100 AND original.admin_id = actor;
    PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), -40, 'manual', 'correct-entry', actor, 'Correction');
    BEGIN
        PERFORM public.apply_gear_transaction(house_a, operation, 100, 'base_activity', 'base-1', actor);
        RAISE EXCEPTION 'Expected identical retry to be rejected';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    BEGIN
        PERFORM public.apply_gear_transaction(house_b, operation, 100, 'base_activity', 'base-1', actor);
        RAISE EXCEPTION 'Expected conflicting operation ID';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    BEGIN
        PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), -61, 'manual', 'too-large', actor, 'Correction');
        RAISE EXCEPTION 'Expected insufficient balance';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    FOREACH blank_value IN ARRAY ARRAY['', '   ', E'\t', E'\r\n', E' \t\n '] LOOP
        BEGIN
            PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), 5, 'base_activity', blank_value, actor);
            RAISE EXCEPTION 'Expected blank source reference to be rejected';
        EXCEPTION WHEN check_violation THEN NULL;
        END;
        BEGIN
            PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), 5, 'manual', 'invalid', actor, blank_value);
            RAISE EXCEPTION 'Expected blank manual reason to be rejected';
        EXCEPTION WHEN check_violation THEN NULL;
        END;
        BEGIN
            PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), 5, 'base_activity', 'optional-reason', actor, blank_value);
            RAISE EXCEPTION 'Expected supplied blank reason to be rejected';
        EXCEPTION WHEN check_violation THEN NULL;
        END;
    END LOOP;

    BEGIN
        PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), 5, 'manual', 'missing', actor, NULL);
        RAISE EXCEPTION 'Expected missing manual reason to be rejected';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    BEGIN
        PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), 5, 'base_activity', 'rollback', actor);
        RAISE EXCEPTION 'Force transaction rollback' USING ERRCODE = 'T5701';
    EXCEPTION WHEN SQLSTATE 'T5701' THEN NULL;
    END;

    PERFORM public.apply_gear_transaction(house_a, gen_random_uuid(), -60, 'manual', 'clear', actor, 'Correction');
    ASSERT (SELECT balance = 0 FROM public.gear_accounts WHERE house_id = house_a);
    ASSERT (SELECT balance = 0 FROM public.gear_accounts WHERE house_id = house_b);
    ASSERT (SELECT count(*) = 3 AND sum(amount) = 0 FROM public.gear_transactions WHERE house_id = house_a);
    ASSERT (SELECT count(*) = 0 FROM public.gear_transactions WHERE house_id = house_b);
    ASSERT NOT has_table_privilege('authenticated', 'public.gear_accounts', 'UPDATE');
    ASSERT NOT has_table_privilege('anon', 'public.gear_transactions', 'SELECT');
    ASSERT NOT has_table_privilege('service_role', 'public.gear_transactions', 'INSERT');
    ASSERT NOT has_table_privilege('service_role', 'public.gear_accounts', 'UPDATE');
    ASSERT NOT has_function_privilege('anon', writer, 'EXECUTE');
    ASSERT NOT has_function_privilege('authenticated', writer, 'EXECUTE');
    ASSERT has_function_privilege('service_role', writer, 'EXECUTE');
END;
$$;

ROLLBACK;
