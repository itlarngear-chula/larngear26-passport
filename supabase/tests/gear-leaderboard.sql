BEGIN;

-- View and privilege tests for the Gear Leaderboard ([14] IT-14-BE-01).
-- Every fixture is created inside this transaction and rolled back at the end.

DO $$
DECLARE
    house_a uuid := gen_random_uuid();
    house_b uuid := gen_random_uuid();
    house_c uuid := gen_random_uuid();
    ranks text;
BEGIN
    -- Each house gets its Gear account through the ledger trigger. Seeded houses
    -- share the view, so test balances sit above any real one and every check
    -- reads only the test houses.
    INSERT INTO public.houses (id, name, theme_key)
    VALUES
        (house_a, 'Leaderboard A', 'house-1'),
        (house_b, 'Leaderboard B', 'house-2'),
        (house_c, 'Leaderboard C', NULL);
    UPDATE public.gear_accounts
    SET balance = 9007199254740990
    WHERE house_id IN (house_a, house_b);
    UPDATE public.gear_accounts
    SET balance = 9007199254740989
    WHERE house_id = house_c;

    -- 1. One row per house, highest balance first. Ties share a rank: 1, 1, 3.
    SELECT string_agg(rank::text || ':' || gear::text, ',' ORDER BY house_name)
    INTO ranks
    FROM public.gear_leaderboard
    WHERE house_id IN (house_a, house_b, house_c);
    IF ranks IS DISTINCT FROM '1:9007199254740990,1:9007199254740990,3:9007199254740989' THEN
        RAISE EXCEPTION 'Expected ranks 1,1,3 with the two tied balances first, got %', ranks;
    END IF;

    -- 2. House-level columns only: nothing from campers or the transaction ledger.
    IF (
        SELECT array_agg(column_name::text ORDER BY ordinal_position)
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'gear_leaderboard'
    ) IS DISTINCT FROM ARRAY['house_id', 'house_name', 'theme_key', 'gear', 'rank'] THEN
        RAISE EXCEPTION 'gear_leaderboard must expose exactly the house-level columns';
    END IF;

    -- 3. theme_key passes through unchanged, null included.
    IF (SELECT theme_key FROM public.gear_leaderboard WHERE house_id = house_c) IS NOT NULL THEN
        RAISE EXCEPTION 'A house without a theme_key must appear with a null theme_key';
    END IF;

    -- 4. Client roles cannot read the view; the server role can.
    IF has_table_privilege('anon', 'public.gear_leaderboard', 'SELECT')
        OR has_table_privilege('authenticated', 'public.gear_leaderboard', 'SELECT') THEN
        RAISE EXCEPTION 'Client roles must not read gear_leaderboard';
    END IF;
    IF NOT has_table_privilege('service_role', 'public.gear_leaderboard', 'SELECT') THEN
        RAISE EXCEPTION 'service_role must read gear_leaderboard';
    END IF;

    -- 5. The balance is the account balance, so a purchase deduction moves the rank.
    UPDATE public.gear_accounts SET balance = 9007199254740991 WHERE house_id = house_c;
    SELECT string_agg(rank::text, ',' ORDER BY house_name)
    INTO ranks
    FROM public.gear_leaderboard
    WHERE house_id IN (house_a, house_b, house_c);
    IF ranks IS DISTINCT FROM '2,2,1' THEN
        RAISE EXCEPTION 'Expected the raised balance to take rank 1, got %', ranks;
    END IF;
END;
$$;

ROLLBACK;
