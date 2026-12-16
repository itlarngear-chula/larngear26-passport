CREATE INDEX idx_campers_lg_id_lower ON public.campers (lower(lg_id COLLATE "C"));

CREATE FUNCTION public.admin_plan_camper_import(p_rows jsonb, p_update_existing boolean)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
WITH staged AS (
    SELECT r.*, count(*) OVER (PARTITION BY lower(r.lg_id COLLATE "C")) AS duplicate_count
    FROM jsonb_to_recordset(p_rows) AS r(
        row_number integer, lg_id text, first_name text, last_name text, nickname text, house_id uuid
    )
), plan AS (
    SELECT r.row_number, r.lg_id, c.id AS camper_id,
        CASE
            WHEN r.duplicate_count > 1 THEN 'Duplicate LG ID in the batch.'
            WHEN EXISTS (
                SELECT 1 FROM public.campers other
                WHERE lower(other.lg_id COLLATE "C") = lower(r.lg_id COLLATE "C")
                  AND other.lg_id <> r.lg_id
            ) THEN 'LG ID conflicts with an existing ID that uses different letter case.'
        END AS problem,
        jsonb_build_object('firstName', c.first_name, 'lastName', c.last_name,
            'nickname', c.nickname, 'houseId', c.house_id, 'houseName', old_house.name) AS before_values,
        jsonb_build_object(
            'firstName', coalesce(r.first_name, c.first_name),
            'lastName', coalesce(r.last_name, c.last_name),
            'nickname', coalesce(r.nickname, c.nickname),
            'houseId', coalesce(r.house_id, c.house_id),
            'houseName', new_house.name
        ) AS after_values
    FROM staged r
    LEFT JOIN public.campers c ON c.lg_id = r.lg_id
    LEFT JOIN public.houses old_house ON old_house.id = c.house_id
    LEFT JOIN public.houses new_house ON new_house.id = coalesce(r.house_id, c.house_id)
), items AS (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
        'row', row_number, 'lgId', lg_id, 'camperId', camper_id,
        'action', CASE
            WHEN problem IS NOT NULL THEN 'invalid'
            WHEN camper_id IS NULL THEN 'created'
            WHEN p_update_existing AND before_values IS DISTINCT FROM after_values THEN 'updated'
            ELSE 'unchanged'
        END,
        'error', problem,
        'before', CASE WHEN problem IS NULL AND camper_id IS NOT NULL THEN before_values END,
        'after', CASE
            WHEN problem IS NOT NULL THEN NULL
            WHEN camper_id IS NULL OR p_update_existing THEN after_values
            ELSE before_values
        END
    ) ORDER BY row_number, lg_id COLLATE "C"), '[]'::jsonb) AS entries
    FROM plan
)
SELECT jsonb_build_object('changes', entries,
    'version', encode(sha256(convert_to(entries::text, 'UTF8')), 'hex'))
FROM items;
$$;

CREATE OR REPLACE FUNCTION public.admin_preview_camper_import(
    p_admin uuid, p_file_name text, p_summary jsonb, p_rows jsonb
) RETURNS uuid
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
    batch_id uuid;
    review jsonb;
    summary jsonb;
BEGIN
    review := public.admin_plan_camper_import(p_rows, (p_summary->>'updateExisting')::boolean);
    SELECT jsonb_build_object(
        'created', count(*) FILTER (WHERE item->>'action' = 'created'),
        'updated', count(*) FILTER (WHERE item->>'action' = 'updated'),
        'unchanged', count(*) FILTER (WHERE item->>'action' = 'unchanged'),
        'invalid', coalesce((p_summary->>'invalid')::integer, 0) + count(*) FILTER (WHERE item->>'action' = 'invalid'),
        'updateExisting', p_summary->'updateExisting',
        'reviewVersion', review->'version',
        'errors', coalesce(p_summary->'errors', '[]'::jsonb) ||
            coalesce(jsonb_agg(jsonb_build_object('row', item->'row', 'field', 'lg_id', 'message', item->'error')
                ORDER BY (item->>'row')::integer)
                FILTER (WHERE item->>'action' = 'invalid'), '[]'::jsonb)
    ) INTO summary
    FROM jsonb_array_elements(review->'changes') AS e(item);

    INSERT INTO public.camper_import_batches (admin_id, file_name, summary, rows)
    VALUES (p_admin, p_file_name, summary,
        CASE WHEN (summary->>'invalid')::integer = 0 THEN p_rows ELSE '[]'::jsonb END)
    RETURNING id INTO batch_id;

    PERFORM public.admin_log_camper_action(
        p_admin, 'campers.import.preview', 'camper_import_batch', batch_id, '{}'::jsonb,
        jsonb_build_object('status', 'previewed', 'created', summary->'created',
            'updated', summary->'updated', 'unchanged', summary->'unchanged', 'invalid', summary->'invalid')
    );
    RETURN batch_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_commit_camper_import(p_admin uuid, p_batch uuid)
RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    batch public.camper_import_batches;
    import_row record;
    camper public.campers;
    created_count integer := 0;
    updated_count integer := 0;
    unchanged_count integer := 0;
    update_existing boolean;
    review jsonb;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE id = p_admin AND role = 'super_admin') THEN
        RAISE insufficient_privilege;
    END IF;

    SELECT * INTO batch FROM public.camper_import_batches WHERE id = p_batch FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF batch.status = 'committed' THEN RETURN batch.summary; END IF;
    IF batch.status <> 'previewed' OR (batch.summary->>'invalid')::integer IS DISTINCT FROM 0 THEN
        RAISE check_violation;
    END IF;
    update_existing := (batch.summary->>'updateExisting')::boolean;

    -- Serialize imports with other camper writes while reclassifying the preview rows.
    LOCK TABLE public.campers IN SHARE ROW EXCLUSIVE MODE;
    review := public.admin_plan_camper_import(batch.rows, update_existing);
    IF batch.summary->>'reviewVersion' IS DISTINCT FROM review->>'version' THEN
        RAISE EXCEPTION USING ERRCODE = 'PDA02', MESSAGE = 'Import data changed after preview';
    END IF;
    FOR import_row IN SELECT * FROM jsonb_to_recordset(batch.rows) AS r(
        lg_id text, first_name text, last_name text, nickname text, house_id uuid
    )
    LOOP
        SELECT * INTO camper FROM public.campers WHERE lg_id = import_row.lg_id;
        IF NOT FOUND THEN
            INSERT INTO public.campers (lg_id, first_name, last_name, nickname, house_id)
            VALUES (import_row.lg_id, import_row.first_name, import_row.last_name, import_row.nickname, import_row.house_id);
            created_count := created_count + 1;
        ELSIF update_existing AND (
            coalesce(import_row.first_name, camper.first_name),
            coalesce(import_row.last_name, camper.last_name),
            coalesce(import_row.nickname, camper.nickname),
            coalesce(import_row.house_id, camper.house_id)
        ) IS DISTINCT FROM (camper.first_name, camper.last_name, camper.nickname, camper.house_id) THEN
            UPDATE public.campers SET
                first_name = coalesce(import_row.first_name, first_name),
                last_name = coalesce(import_row.last_name, last_name),
                nickname = coalesce(import_row.nickname, nickname),
                house_id = coalesce(import_row.house_id, house_id)
            WHERE id = camper.id;
            IF import_row.house_id IS NOT NULL AND import_row.house_id IS DISTINCT FROM camper.house_id THEN
                PERFORM public.admin_log_camper_action(
                    p_admin, 'campers.update', 'camper', camper.id,
                    jsonb_build_object('houseId', camper.house_id),
                    jsonb_build_object('houseId', import_row.house_id)
                );
            END IF;
            updated_count := updated_count + 1;
        ELSE
            unchanged_count := unchanged_count + 1;
        END IF;
    END LOOP;

    UPDATE public.camper_import_batches SET
        status = 'committed', rows = NULL, committed_at = now(),
        summary = summary || jsonb_build_object(
            'created', created_count, 'updated', updated_count, 'unchanged', unchanged_count
        )
    WHERE id = p_batch RETURNING * INTO batch;
    PERFORM public.admin_log_camper_action(
        p_admin, 'campers.import', 'camper_import_batch', p_batch, '{"status":"previewed"}'::jsonb,
        jsonb_build_object('status', 'committed', 'created', created_count,
            'updated', updated_count, 'unchanged', unchanged_count, 'invalid', 0)
    );
    RETURN batch.summary;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_change_camper(
    p_admin uuid, p_camper uuid, p_operation text, p_changes jsonb, p_reason text
) RETURNS jsonb
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    actor_role text;
    previous public.campers;
    updated public.campers;
    audit_action text;
    before_meta jsonb := '{}'::jsonb;
    after_meta jsonb := '{}'::jsonb;
    changed_fields text[];
BEGIN
    SELECT role INTO actor_role FROM public.admins WHERE id = p_admin;
    IF actor_role IS NULL OR (
        actor_role <> 'super_admin' AND (p_operation <> 'update' OR p_changes ? 'house_id')
    ) THEN
        RAISE insufficient_privilege;
    END IF;

    -- Acquire the table write lock before the row lock, matching bulk imports.
    LOCK TABLE public.campers IN ROW EXCLUSIVE MODE;
    SELECT * INTO previous FROM public.campers WHERE id = p_camper FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;

    CASE p_operation
        WHEN 'update' THEN
            IF p_changes ? 'house_id' AND p_changes->>'house_id' IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM public.houses WHERE id = (p_changes->>'house_id')::uuid
            ) THEN
                RAISE foreign_key_violation;
            END IF;
            UPDATE public.campers SET
                nickname = CASE WHEN p_changes ? 'nickname' THEN p_changes->>'nickname' ELSE nickname END,
                display_name = CASE WHEN p_changes ? 'display_name' THEN p_changes->>'display_name' ELSE display_name END,
                avatar_key = CASE WHEN p_changes ? 'avatar_key' THEN p_changes->>'avatar_key' ELSE avatar_key END,
                department = CASE WHEN p_changes ? 'department' THEN p_changes->>'department' ELSE department END,
                house_id = CASE WHEN p_changes ? 'house_id' THEN (p_changes->>'house_id')::uuid ELSE house_id END
            WHERE id = p_camper RETURNING * INTO updated;
            audit_action := 'campers.update';
            changed_fields := array_remove(ARRAY[
                CASE WHEN previous.nickname IS DISTINCT FROM updated.nickname THEN 'nickname' END,
                CASE WHEN previous.display_name IS DISTINCT FROM updated.display_name THEN 'displayName' END,
                CASE WHEN previous.avatar_key IS DISTINCT FROM updated.avatar_key THEN 'avatarKey' END,
                CASE WHEN previous.department IS DISTINCT FROM updated.department THEN 'department' END,
                CASE WHEN previous.house_id IS DISTINCT FROM updated.house_id THEN 'houseId' END
            ], NULL);
            IF previous.house_id IS DISTINCT FROM updated.house_id THEN
                before_meta := jsonb_build_object('houseId', previous.house_id);
                after_meta := jsonb_build_object('houseId', updated.house_id);
            END IF;
        WHEN 'deactivate' THEN
            IF nullif(btrim(p_reason), '') IS NULL OR char_length(p_reason) > 500 THEN
                RAISE check_violation;
            END IF;
            DELETE FROM public.camper_login_sessions WHERE camper_id = p_camper;
            IF previous.deactivated_at IS NOT NULL THEN RETURN to_jsonb(previous); END IF;
            UPDATE public.campers SET deactivated_at = now(),
                deactivated_by = p_admin, deactivation_reason = p_reason
            WHERE id = p_camper RETURNING * INTO updated;
            audit_action := 'campers.deactivate';
            before_meta := '{"active": true}'::jsonb;
            after_meta := '{"active": false}'::jsonb;
        WHEN 'reactivate' THEN
            IF previous.deactivated_at IS NULL THEN RETURN to_jsonb(previous); END IF;
            UPDATE public.campers SET deactivated_at = NULL,
                deactivated_by = NULL, deactivation_reason = NULL
            WHERE id = p_camper RETURNING * INTO updated;
            audit_action := 'campers.reactivate';
            before_meta := '{"active": false}'::jsonb;
            after_meta := '{"active": true}'::jsonb;
        WHEN 'reset-onboarding' THEN
            IF previous.onboarding_completed_at IS NULL THEN RETURN to_jsonb(previous); END IF;
            UPDATE public.campers SET onboarding_completed_at = NULL
            WHERE id = p_camper RETURNING * INTO updated;
            audit_action := 'campers.reset_onboarding';
            before_meta := '{"onboarded": true}'::jsonb;
            after_meta := '{"onboarded": false}'::jsonb;
        ELSE RAISE invalid_parameter_value;
    END CASE;

    IF p_operation = 'update' THEN
        INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, meta)
        VALUES (p_admin, audit_action, 'camper', p_camper, jsonb_build_object(
            'before', before_meta, 'after', after_meta, 'changedFields', changed_fields
        ));
    ELSE
        PERFORM public.admin_log_camper_action(p_admin, audit_action, 'camper', p_camper, before_meta, after_meta);
    END IF;
    RETURN to_jsonb(updated);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_plan_camper_import(jsonb, boolean)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_plan_camper_import(jsonb, boolean) TO service_role;
