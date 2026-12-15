BEGIN;

-- Run against local data with all eight houses and IT-123, IT-182, IT-185 applied.
DO $$
DECLARE
    staff_auth uuid := gen_random_uuid();
    super_auth uuid := gen_random_uuid();
    staff_id uuid;
    super_id uuid;
    house_id uuid;
    baseline record;
    house_row record;
    snapshot jsonb;
    result jsonb;
    lg_prefix text := 'IT185-' || left(gen_random_uuid()::text, 8);
BEGIN
    IF (SELECT count(*) FROM public.houses) <> 8 THEN
        RAISE EXCEPTION 'Expected eight seeded houses';
    END IF;

    INSERT INTO auth.users (id, email) VALUES
        (staff_auth, staff_auth || '@example.test'),
        (super_auth, super_auth || '@example.test');
    INSERT INTO public.admins (auth_user_id, role) VALUES (staff_auth, 'staff') RETURNING id INTO staff_id;
    INSERT INTO public.admins (auth_user_id, role) VALUES (super_auth, 'super_admin') RETURNING id INTO super_id;

    FOR baseline IN SELECT h.id, h.member_count, h.onboarding_completed, row_number() OVER (ORDER BY h.id) AS n
        FROM public.admin_house_overview h
    LOOP
        INSERT INTO public.campers (lg_id, house_id, onboarding_completed_at, deactivated_at)
        VALUES (lg_prefix || '-A-' || baseline.n, baseline.id, now(), NULL),
               (lg_prefix || '-D-' || baseline.n, baseline.id, now(), now());
        SELECT * INTO house_row FROM public.admin_house_overview WHERE id = baseline.id;
        IF house_row.member_count <> baseline.member_count + 1
           OR house_row.onboarding_completed <> baseline.onboarding_completed + 1 THEN
            RAISE EXCEPTION 'Incorrect counts for house %', baseline.id;
        END IF;
        house_id := baseline.id;
    END LOOP;

    BEGIN
        PERFORM public.admin_patch_house(staff_id, house_id, '{"motto":"test"}');
        RAISE EXCEPTION 'Staff changed a house';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.admin_patch_house(super_id, house_id, '{"name":"blocked"}');
        RAISE EXCEPTION 'Read-only field was accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    result := public.admin_patch_house(super_id, house_id, '{"motto":"IT185 private text","image_reference":"/images/houses/house-1.png"}');
    IF result->>'motto' <> 'IT185 private text' OR NOT EXISTS (
        SELECT 1 FROM public.admin_audit_log
        WHERE admin_id = super_id AND entity_id = house_id AND action = 'houses.update'
            AND meta->'changedFields' ? 'motto'
            AND meta::text NOT LIKE '%IT185 private text%'
    ) THEN
        RAISE EXCEPTION 'House update or audit metadata was incorrect';
    END IF;

    IF has_table_privilege('authenticated', 'public.admin_dashboard_summary', 'SELECT')
       OR has_function_privilege('anon', 'public.admin_summary_source(text)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Unauthenticated role can access dashboard aggregates';
    END IF;

    SELECT summary INTO snapshot FROM public.admin_dashboard_summary;
    IF jsonb_array_length(snapshot->'houses') <> 8 OR snapshot::text LIKE '%IT185 private text%'
       OR snapshot::text LIKE '%' || lg_prefix || '%' THEN
        RAISE EXCEPTION 'Summary has the wrong house count or includes excluded fields';
    END IF;

    -- Use minimal dependency fixtures only when their migrations are absent.
    IF to_regclass('public.messages') IS NULL THEN
        IF snapshot->'sources'->>'messages' IS DISTINCT FROM 'false'
           OR snapshot->>'messagesLast24Hours' IS DISTINCT FROM '0' THEN
            RAISE EXCEPTION 'Missing message source did not return an unavailable zero';
        END IF;
        CREATE TABLE public.messages (created_at timestamptz, deleted_at timestamptz, content text);
        INSERT INTO public.messages VALUES
            (now(), NULL, 'IT185 private message'),
            (now(), now(), 'IT185 deleted'),
            (now() - interval '25 hours', NULL, 'IT185 old');
        SELECT summary INTO snapshot FROM public.admin_dashboard_summary;
        IF snapshot->>'messagesLast24Hours' IS DISTINCT FROM '1'
           OR snapshot::text LIKE '%IT185 private message%' THEN
            RAISE EXCEPTION 'Message count or privacy check failed';
        END IF;
    END IF;

    IF to_regclass('public.letters') IS NULL AND to_regclass('public.letter_reports') IS NULL THEN
        CREATE TABLE public.letters (id integer, status text, content text);
        CREATE TABLE public.letter_reports (letter_id integer, status text);
        INSERT INTO public.letters VALUES
            (1, 'held', 'IT185 private letter'), (2, 'sent', 'IT185 reported'),
            (3, 'removed', 'IT185 removed'), (4, 'sent', 'IT185 ordinary');
        INSERT INTO public.letter_reports VALUES (1, 'open'), (2, 'open'), (2, 'open'), (3, 'open'), (4, 'dismissed');
        SELECT summary INTO snapshot FROM public.admin_dashboard_summary;
        IF snapshot->>'lettersAwaitingReview' IS DISTINCT FROM '2'
           OR snapshot::text LIKE '%IT185 private letter%' THEN
            RAISE EXCEPTION 'Letter count or privacy check failed';
        END IF;
    END IF;

    IF to_regclass('public.faqs') IS NULL AND to_regclass('public.faq_categories') IS NULL THEN
        CREATE TABLE public.faq_categories (id integer, deleted_at timestamptz);
        CREATE TABLE public.faqs (category_id integer, is_published boolean, deleted_at timestamptz, answer text);
        INSERT INTO public.faq_categories VALUES (1, NULL), (2, now());
        INSERT INTO public.faqs VALUES
            (1, true, NULL, 'IT185 FAQ answer'), (1, false, NULL, ''),
            (1, true, now(), ''), (2, true, NULL, '');
        SELECT summary INTO snapshot FROM public.admin_dashboard_summary;
        IF snapshot->>'publishedFaqCount' IS DISTINCT FROM '1'
           OR snapshot::text LIKE '%IT185 FAQ answer%' THEN
            RAISE EXCEPTION 'FAQ count or privacy check failed';
        END IF;
    END IF;

    IF to_regclass('public.wrap_snapshots') IS NULL THEN
        CREATE TABLE public.wrap_snapshots (house_id uuid, version integer, status text, slides jsonb);
        INSERT INTO public.wrap_snapshots VALUES
            (house_id, 1, 'published', '["IT185 private slides"]'),
            (house_id, 2, 'draft', '[]');
        SELECT summary INTO snapshot FROM public.admin_dashboard_summary;
        IF NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(snapshot->'houses') h
            WHERE h->>'id' = house_id::text AND h->>'wrapStatus' = 'published'
        ) OR snapshot::text LIKE '%IT185 private slides%' THEN
            RAISE EXCEPTION 'Wrap status or privacy check failed';
        END IF;
    END IF;
END;
$$;

ROLLBACK;
