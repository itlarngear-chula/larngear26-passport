BEGIN;

-- Policy and schema tests for Academic Badge Collection ([10] IT-10-BE-01 / IT-220).
-- Every fixture is created inside this transaction and rolled back at the end.

DO $$
DECLARE
    camper_a_auth_id uuid := gen_random_uuid();
    camper_b_auth_id uuid := gen_random_uuid();
    house_a_id uuid;
    house_b_id uuid;
    camper_a_id uuid;
    camper_b_id uuid;
    booth_1_id uuid;
    booth_2_id uuid;
BEGIN
    -- 1. Confirm RLS is enabled on both base tables.
    IF (
        SELECT count(*)
        FROM pg_class
        WHERE oid IN ('public.badge_booths'::regclass, 'public.badge_scans'::regclass)
          AND relrowsecurity
    ) <> 2 THEN
        RAISE EXCEPTION 'Both badge_booths and badge_scans must have RLS enabled';
    END IF;

    -- 2. Confirm badge_booths_public never exposes qr_token, manual_code, or updated_by,
    --    and badge_house_totals exposes only counts (no camper PII).
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'badge_booths_public'
          AND column_name IN ('qr_token', 'manual_code', 'updated_by')
    ) THEN
        RAISE EXCEPTION 'badge_booths_public must not expose secret or audit columns';
    END IF;

    IF (
        SELECT array_agg(column_name::text ORDER BY ordinal_position)
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'badge_house_totals'
    ) IS DISTINCT FROM ARRAY['house_id', 'house_name', 'unique_scans'] THEN
        RAISE EXCEPTION 'badge_house_totals columns must be strictly (house_id, house_name, unique_scans)';
    END IF;

    -- 3. Create isolated fixtures as superuser/owner.
    INSERT INTO auth.users (id, email) VALUES
        (camper_a_auth_id, camper_a_auth_id::text || '@example.test'),
        (camper_b_auth_id, camper_b_auth_id::text || '@example.test');

    INSERT INTO public.houses (name, color)
    VALUES ('IT220-House-A-' || left(camper_a_auth_id::text, 6), '#009440')
    RETURNING id INTO house_a_id;

    INSERT INTO public.houses (name, color)
    VALUES ('IT220-House-B-' || left(camper_b_auth_id::text, 6), '#FE2510')
    RETURNING id INTO house_b_id;

    INSERT INTO public.campers (lg_id, auth_user_id, house_id)
    VALUES ('IT220-A-' || left(camper_a_auth_id::text, 8), camper_a_auth_id, house_a_id)
    RETURNING id INTO camper_a_id;

    INSERT INTO public.campers (lg_id, auth_user_id, house_id)
    VALUES ('IT220-B-' || left(camper_b_auth_id::text, 8), camper_b_auth_id, house_b_id)
    RETURNING id INTO camper_b_id;

    -- Clear any pre-seeded booths inside this rolled-back transaction so numbers 1 & 2 are free.
    DELETE FROM public.badge_scans;
    DELETE FROM public.badge_booths;

    INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code, is_active)
    VALUES (1, 'Computer Engineering', 'CP&CEDT', 'it220-secret-qr-token-0001', 'CP2K7M9X', true)
    RETURNING id INTO booth_1_id;

    INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code, is_active)
    VALUES (2, 'Electrical Engineering', 'EE', 'it220-secret-qr-token-0002', 'EE4T8W2N', true)
    RETURNING id INTO booth_2_id;

    INSERT INTO public.badge_scans (camper_id, house_id, booth_id)
    VALUES (camper_a_id, house_a_id, booth_1_id);

    PERFORM set_config('it220.camper_a_auth_id', camper_a_auth_id::text, true);
    PERFORM set_config('it220.camper_a_id', camper_a_id::text, true);
    PERFORM set_config('it220.camper_b_id', camper_b_id::text, true);
    PERFORM set_config('it220.house_a_id', house_a_id::text, true);
    PERFORM set_config('it220.house_b_id', house_b_id::text, true);
    PERFORM set_config('it220.booth_1_id', booth_1_id::text, true);
    PERFORM set_config('it220.booth_2_id', booth_2_id::text, true);
END;
$$;

-- 4. Verify every blocked direct Data API case for anon and authenticated roles.
--    All statements must fail with insufficient_privilege (revoked grants + deny-by-default RLS).
DO $$
DECLARE
    client_role text;
    statement text;
BEGIN
    FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        EXECUTE format('SET LOCAL ROLE %I', client_role);
        PERFORM set_config(
            'request.jwt.claim.sub',
            CASE WHEN client_role = 'authenticated'
                THEN current_setting('it220.camper_a_auth_id')
                ELSE ''
            END,
            true
        );

        FOREACH statement IN ARRAY ARRAY[
            'SELECT qr_token, manual_code FROM public.badge_booths LIMIT 1',
            'SELECT * FROM public.badge_booths LIMIT 1',
            'SELECT * FROM public.badge_booths_public LIMIT 1',
            'SELECT * FROM public.badge_house_totals LIMIT 1',
            'SELECT * FROM public.badge_scans LIMIT 1',
            format(
                'INSERT INTO public.badge_scans (camper_id, house_id, booth_id) VALUES (%L::uuid, %L::uuid, %L::uuid)',
                current_setting('it220.camper_a_id'),
                current_setting('it220.house_a_id'),
                current_setting('it220.booth_2_id')
            ),
            'UPDATE public.badge_scans SET scanned_at = now() WHERE false',
            'DELETE FROM public.badge_scans WHERE false',
            'INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code) VALUES (3, ''Blocked'', ''BLK'', ''it220-blocked-qr-token-003'', ''BK3M5N7P'')',
            'UPDATE public.badge_booths SET name = ''Tampered'' WHERE false',
            'DELETE FROM public.badge_booths WHERE false'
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

-- 5. Verify service_role behavior, constraints, and house totals view.
SET LOCAL ROLE service_role;

DO $$
DECLARE
    camper_a_id uuid := current_setting('it220.camper_a_id')::uuid;
    house_a_id uuid := current_setting('it220.house_a_id')::uuid;
    house_b_id uuid := current_setting('it220.house_b_id')::uuid;
    booth_1_id uuid := current_setting('it220.booth_1_id')::uuid;
    booth_2_id uuid := current_setting('it220.booth_2_id')::uuid;
    house_a_total integer;
    house_b_total integer;
    public_booth_count integer;
BEGIN
    -- Duplicate scan for same (camper_id, booth_id) must be rejected.
    BEGIN
        INSERT INTO public.badge_scans (camper_id, house_id, booth_id)
        VALUES (camper_a_id, house_a_id, booth_1_id);
        RAISE EXCEPTION 'Duplicate (camper_id, booth_id) scan was unexpectedly allowed';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    -- Duplicate manual_code must be rejected.
    BEGIN
        INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code)
        VALUES (3, 'Dup Manual', 'DPM', 'it220-secret-qr-token-0003', 'CP2K7M9X');
        RAISE EXCEPTION 'Duplicate manual_code was unexpectedly allowed';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    -- Duplicate qr_token must be rejected.
    BEGIN
        INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code)
        VALUES (4, 'Dup QR', 'DPQ', 'it220-secret-qr-token-0001', 'DP4K7M9X');
        RAISE EXCEPTION 'Duplicate qr_token was unexpectedly allowed';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    -- Invalid manual_code with look-alike characters (O, I, 0, 1) must be rejected.
    BEGIN
        INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code)
        VALUES (3, 'Bad Code', 'BAD', 'it220-secret-qr-token-0003', 'AB01OI23');
        RAISE EXCEPTION 'Invalid manual_code with look-alike characters was unexpectedly allowed';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- Booth number outside 1..18 must be rejected.
    BEGIN
        INSERT INTO public.badge_booths (number, name, abbreviation, qr_token, manual_code)
        VALUES (19, 'Out of Range', 'OOR', 'it220-secret-qr-token-0019', 'AA223344');
        RAISE EXCEPTION 'Booth number > 18 was unexpectedly allowed';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    -- Second booth scan for camper A succeeds.
    INSERT INTO public.badge_scans (camper_id, house_id, booth_id)
    VALUES (camper_a_id, house_a_id, booth_2_id);

    -- Verify public booths view returns both booths.
    SELECT count(*) INTO public_booth_count FROM public.badge_booths_public;
    IF public_booth_count <> 2 THEN
        RAISE EXCEPTION 'Expected 2 public booths, got %', public_booth_count;
    END IF;

    -- Verify house totals view returns 2 for House A and 0 for House B (no scans).
    SELECT unique_scans INTO house_a_total
    FROM public.badge_house_totals
    WHERE house_id = house_a_id;

    SELECT unique_scans INTO house_b_total
    FROM public.badge_house_totals
    WHERE house_id = house_b_id;

    IF house_a_total IS DISTINCT FROM 2 THEN
        RAISE EXCEPTION 'Expected house A unique_scans = 2, got %', house_a_total;
    END IF;

    IF house_b_total IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'Expected house B unique_scans = 0, got %', house_b_total;
    END IF;
END;
$$;

ROLLBACK;
