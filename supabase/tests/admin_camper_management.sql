BEGIN;

-- Run on a local stack with IT-123, IT-182, and IT-184 migrations applied.
DO $$
DECLARE
    staff_auth uuid := gen_random_uuid();
    super_auth uuid := gen_random_uuid();
    staff_id uuid;
    super_id uuid;
    camper_id uuid;
    batch_id uuid;
    invalid_batch_id uuid;
    collision_batch_id uuid;
    stale_batch_id uuid;
    house_id uuid;
    review jsonb;
    details jsonb;
    imported_lg_id text := 'IT184-' || left(gen_random_uuid()::text, 8);
    token text := gen_random_uuid()::text;
BEGIN
    INSERT INTO auth.users (id, email) VALUES
        (staff_auth, staff_auth || '@example.test'), (super_auth, super_auth || '@example.test');
    INSERT INTO public.admins (auth_user_id, role) VALUES (staff_auth, 'staff') RETURNING id INTO staff_id;
    INSERT INTO public.admins (auth_user_id, role) VALUES (super_auth, 'super_admin') RETURNING id INTO super_id;
    INSERT INTO public.campers (lg_id, first_name, last_name, onboarding_completed_at)
    VALUES (imported_lg_id || '-EXISTING', 'ทดสอบผู้ดูแล', 'ค้นหาภาษาไทย', now()) RETURNING id INTO camper_id;
    INSERT INTO public.camper_login_sessions (token_hash, camper_id, expires_at)
    VALUES (token, camper_id, now() + interval '1 hour');

    INSERT INTO public.campers (lg_id, nickname)
    SELECT imported_lg_id || '-' || n, 'IT184 load test'
    FROM generate_series(1, 2000) AS n;

    IF NOT EXISTS (
        SELECT 1 FROM public.admin_find_campers('ทดสอบผู้ดูแล ค้นหาภาษาไทย', NULL, true, true, 'name_asc', NULL, NULL, 2) AS r
        WHERE (r.camper).id = camper_id
    ) THEN RAISE EXCEPTION 'Thai name search did not find the camper'; END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.admin_find_campers(imported_lg_id || '-EXISTING', NULL, NULL, NULL, 'lg_id_desc', NULL, NULL, 2) AS r
        WHERE (r.camper).id = camper_id
    ) THEN RAISE EXCEPTION 'LG ID search did not find the camper'; END IF;

    IF has_function_privilege('authenticated', 'public.admin_commit_camper_import(uuid,uuid)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Authenticated users can invoke the import RPC directly';
    END IF;

    BEGIN
        PERFORM public.admin_change_camper(staff_id, camper_id, 'deactivate', '{}', 'test');
        RAISE EXCEPTION 'Staff deactivated a camper';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    details := public.admin_change_camper(super_id, camper_id, 'deactivate', '{}', 'private reason');
    IF details->>'deactivated_at' IS NULL OR EXISTS (
        SELECT 1 FROM public.camper_login_sessions WHERE token_hash = token
    ) THEN RAISE EXCEPTION 'Camper status or session was not changed'; END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.admin_audit_log WHERE admin_id = super_id AND entity_id = camper_id
            AND action = 'campers.deactivate'
            AND meta = '{"before":{"active":true},"after":{"active":false}}'
    ) THEN RAISE EXCEPTION 'Deactivation audit event is missing or incorrect'; END IF;

    BEGIN
        INSERT INTO public.camper_login_sessions (token_hash, camper_id, expires_at)
        VALUES (token, camper_id, now() + interval '1 hour');
        RAISE EXCEPTION 'Deactivated camper received a session';
    EXCEPTION WHEN SQLSTATE 'PDA01' THEN NULL;
    END;

    PERFORM public.admin_change_camper(super_id, camper_id, 'reactivate', '{}', NULL);
    INSERT INTO public.camper_login_sessions (token_hash, camper_id, expires_at)
    VALUES (token, camper_id, now() + interval '1 hour');
    PERFORM public.admin_change_camper(super_id, camper_id, 'reset-onboarding', '{}', NULL);
    IF EXISTS (SELECT 1 FROM public.campers WHERE id = camper_id
        AND (deactivated_at IS NOT NULL OR onboarding_completed_at IS NOT NULL)) THEN
        RAISE EXCEPTION 'Reactivation or onboarding reset failed';
    END IF;

    invalid_batch_id := public.admin_preview_camper_import(
        staff_id, 'invalid.csv', '{"updateExisting":false,"created":0,"updated":0,"unchanged":0,"invalid":1}', '[]'
    );
    BEGIN
        PERFORM public.admin_commit_camper_import(super_id, invalid_batch_id);
        RAISE EXCEPTION 'Invalid CSV was committed';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    collision_batch_id := public.admin_preview_camper_import(
        staff_id, 'case.csv', '{"updateExisting":false,"invalid":0}',
        jsonb_build_array(jsonb_build_object('row_number', 2, 'lg_id', lower(imported_lg_id || '-EXISTING')))
    );
    IF NOT EXISTS (SELECT 1 FROM public.camper_import_batches b
        WHERE b.id = collision_batch_id AND b.summary->>'invalid' = '1'
          AND b.summary->'errors'->0->>'row' = '2' AND b.rows = '[]') THEN
        RAISE EXCEPTION 'Case-only LG ID collision was not rejected during preview';
    END IF;

    SELECT id INTO house_id FROM public.houses ORDER BY id LIMIT 1;
    IF house_id IS NULL THEN RAISE EXCEPTION 'Seed houses before testing import review'; END IF;

    stale_batch_id := public.admin_preview_camper_import(
        staff_id, 'stale.csv', '{"updateExisting":true,"invalid":0}',
        jsonb_build_array(jsonb_build_object('row_number', 2, 'lg_id', imported_lg_id || '-EXISTING',
            'house_id', house_id))
    );
    SELECT public.admin_plan_camper_import(b.rows, true) INTO review
    FROM public.camper_import_batches b WHERE b.id = stale_batch_id;
    IF review->'changes'->0->>'action' IS DISTINCT FROM 'updated'
        OR review->'changes'->0->'before'->>'houseId' IS NOT NULL
        OR review->'changes'->0->'after'->>'houseId' IS DISTINCT FROM house_id::text THEN
        RAISE EXCEPTION 'Review did not describe the house reassignment';
    END IF;

    PERFORM public.admin_change_camper(staff_id, camper_id, 'update', '{"nickname":"changed after preview"}', NULL);
    IF NOT EXISTS (SELECT 1 FROM public.admin_audit_log a
        WHERE a.entity_id = camper_id AND a.admin_id = staff_id
          AND a.meta->'changedFields' = '["nickname"]'::jsonb
          AND a.meta::text NOT LIKE '%changed after preview%') THEN
        RAISE EXCEPTION 'Camper audit omitted the modified field name or leaked its value';
    END IF;
    BEGIN
        PERFORM public.admin_commit_camper_import(super_id, stale_batch_id);
        RAISE EXCEPTION 'Stale review was committed';
    EXCEPTION WHEN SQLSTATE 'PDA02' THEN NULL;
    END;
    UPDATE public.campers SET nickname = NULL WHERE id = camper_id;

    stale_batch_id := public.admin_preview_camper_import(
        staff_id, 'stale-case.csv', '{"updateExisting":false,"invalid":0}',
        jsonb_build_array(jsonb_build_object('row_number', 2, 'lg_id', imported_lg_id || '-LATE'))
    );
    INSERT INTO public.campers (lg_id) VALUES (lower(imported_lg_id || '-LATE'));
    BEGIN
        PERFORM public.admin_commit_camper_import(super_id, stale_batch_id);
        RAISE EXCEPTION 'A case collision introduced after preview was committed';
    EXCEPTION WHEN SQLSTATE 'PDA02' THEN NULL;
    END;

    batch_id := public.admin_preview_camper_import(
        staff_id, 'test.csv', '{"updateExisting":true,"created":1,"updated":1,"unchanged":0,"invalid":0}',
        jsonb_build_array(jsonb_build_object('lg_id', imported_lg_id, 'nickname', 'new camper'),
            jsonb_build_object('lg_id', imported_lg_id || '-EXISTING', 'nickname', 'updated camper'))
    );
    IF EXISTS (SELECT 1 FROM public.campers WHERE lg_id = imported_lg_id) OR EXISTS (
        SELECT 1 FROM public.campers WHERE id = camper_id AND nickname IS NOT NULL
    ) THEN RAISE EXCEPTION 'Preview wrote camper records'; END IF;

    BEGIN
        PERFORM public.admin_commit_camper_import(staff_id, batch_id);
        RAISE EXCEPTION 'Staff committed a batch';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    details := public.admin_commit_camper_import(super_id, batch_id);
    IF details->>'created' <> '1' OR details->>'updated' <> '1'
        OR details IS DISTINCT FROM public.admin_commit_camper_import(super_id, batch_id)
        OR (SELECT count(*) FROM public.campers WHERE lg_id = imported_lg_id) <> 1
        OR (SELECT count(*) FROM public.admin_audit_log WHERE entity_id = batch_id AND action = 'campers.import') <> 1
        OR NOT EXISTS (SELECT 1 FROM public.camper_import_batches WHERE id = batch_id
            AND rows IS NULL AND status = 'committed' AND committed_at IS NOT NULL)
        OR NOT EXISTS (SELECT 1 FROM public.campers WHERE id = camper_id
            AND nickname = 'updated camper' AND first_name = 'ทดสอบผู้ดูแล')
    THEN RAISE EXCEPTION 'Commit, retry, or preservation of existing fields failed'; END IF;
END;
$$;

ROLLBACK;
