-- IT-184. Requires the camper profile columns from IT-123 and the audit tables from IT-182.

CREATE FUNCTION public.admin_find_campers(
    p_query text, p_house uuid, p_onboarded boolean, p_active boolean,
    p_sort text, p_after_key text, p_after_id uuid, p_limit integer
) RETURNS TABLE (camper public.campers, sort_key text)
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
    RETURN QUERY
    SELECT c, s.sort_key
    FROM public.campers c
    CROSS JOIN LATERAL (
        SELECT CASE WHEN left(p_sort, 5) = 'name_' THEN
            lower(coalesce(c.display_name, c.nickname,
                nullif(concat_ws(' ', c.first_name, c.last_name), ''), c.lg_id))
        ELSE c.lg_id END COLLATE "C" AS sort_key
    ) s
    WHERE (p_query = '' OR strpos(lower(c.lg_id), lower(p_query)) > 0
        OR strpos(lower(concat_ws(' ', c.first_name, c.last_name, c.nickname, c.display_name)), lower(p_query)) > 0)
      AND (p_house IS NULL OR c.house_id = p_house)
      AND (p_onboarded IS NULL OR (c.onboarding_completed_at IS NOT NULL) = p_onboarded)
      AND (p_active IS NULL OR (c.deactivated_at IS NULL) = p_active)
      AND (p_after_id IS NULL OR CASE WHEN right(p_sort, 5) = '_desc'
            THEN (s.sort_key, c.id) < (p_after_key COLLATE "C", p_after_id)
            ELSE (s.sort_key, c.id) > (p_after_key COLLATE "C", p_after_id) END)
    ORDER BY CASE WHEN right(p_sort, 4) = '_asc' THEN s.sort_key END ASC,
             CASE WHEN right(p_sort, 4) = '_asc' THEN c.id END ASC,
             CASE WHEN right(p_sort, 5) = '_desc' THEN s.sort_key END DESC,
             CASE WHEN right(p_sort, 5) = '_desc' THEN c.id END DESC
    LIMIT least(greatest(p_limit, 1), 101);
END;
$$;

-- SQL keeps audit writes in the same transaction as the mutations below.
CREATE FUNCTION public.admin_log_camper_action(
    p_admin uuid, p_action text, p_entity_type text, p_entity uuid,
    p_before jsonb, p_after jsonb
) RETURNS void
LANGUAGE sql SET search_path = '' AS $$
    INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, meta)
    VALUES (p_admin, p_action, p_entity_type, p_entity,
        jsonb_build_object('before', p_before, 'after', p_after));
$$;

CREATE FUNCTION public.admin_change_camper(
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
BEGIN
    SELECT role INTO actor_role FROM public.admins WHERE id = p_admin;
    IF actor_role IS NULL OR (
        actor_role <> 'super_admin' AND (p_operation <> 'update' OR p_changes ? 'house_id')
    ) THEN
        RAISE insufficient_privilege;
    END IF;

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

    PERFORM public.admin_log_camper_action(p_admin, audit_action, 'camper', p_camper, before_meta, after_meta);
    RETURN to_jsonb(updated);
END;
$$;

CREATE FUNCTION public.admin_preview_camper_import(
    p_admin uuid, p_file_name text, p_summary jsonb, p_rows jsonb
) RETURNS uuid
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    batch_id uuid;
BEGIN
    INSERT INTO public.camper_import_batches (admin_id, file_name, summary, rows)
    VALUES (p_admin, p_file_name, p_summary, p_rows) RETURNING id INTO batch_id;
    PERFORM public.admin_log_camper_action(
        p_admin, 'campers.import.preview', 'camper_import_batch', batch_id, '{}'::jsonb,
        jsonb_build_object('status', 'previewed', 'created', p_summary->'created',
            'updated', p_summary->'updated', 'unchanged', p_summary->'unchanged', 'invalid', p_summary->'invalid')
    );
    RETURN batch_id;
END;
$$;

CREATE FUNCTION public.admin_commit_camper_import(p_admin uuid, p_batch uuid)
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

REVOKE ALL ON FUNCTION
    public.admin_find_campers(text, uuid, boolean, boolean, text, text, uuid, integer),
    public.admin_log_camper_action(uuid, text, text, uuid, jsonb, jsonb),
    public.admin_change_camper(uuid, uuid, text, jsonb, text),
    public.admin_preview_camper_import(uuid, text, jsonb, jsonb),
    public.admin_commit_camper_import(uuid, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.admin_find_campers(text, uuid, boolean, boolean, text, text, uuid, integer),
    public.admin_log_camper_action(uuid, text, text, uuid, jsonb, jsonb),
    public.admin_change_camper(uuid, uuid, text, jsonb, text),
    public.admin_preview_camper_import(uuid, text, jsonb, jsonb),
    public.admin_commit_camper_import(uuid, uuid)
TO service_role;
