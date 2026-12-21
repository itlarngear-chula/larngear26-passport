CREATE FUNCTION public.mutate_wrap_snapshot(
    p_snapshot_id uuid,
    p_admin_id uuid,
    p_action text,
    p_slides jsonb DEFAULT NULL
)
RETURNS public.wrap_snapshots
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    snapshot public.wrap_snapshots;
    stored_slide jsonb;
    submitted_slide jsonb;
    rebuilt_slides jsonb := '[]'::jsonb;
    changed_fields text[];
    editable_fields text[];
    existing_overrides jsonb;
    slide_position integer;
BEGIN
    SELECT * INTO STRICT snapshot
    FROM public.wrap_snapshots WHERE id = p_snapshot_id;

    -- Serialize publication changes per house, including the first publish.
    PERFORM 1 FROM public.houses WHERE id = snapshot.house_id FOR UPDATE;
    SELECT * INTO STRICT snapshot
    FROM public.wrap_snapshots WHERE id = p_snapshot_id FOR UPDATE;

    CASE p_action
        WHEN 'edit' THEN
            IF snapshot.status <> 'draft' THEN
                RAISE EXCEPTION 'Only drafts can be edited' USING ERRCODE = 'PW409';
            END IF;
            IF jsonb_typeof(p_slides) IS DISTINCT FROM 'array'
               OR jsonb_array_length(p_slides) <> jsonb_array_length(snapshot.slides) THEN
                RAISE EXCEPTION 'Keep the original slide list and order' USING ERRCODE = 'PW400';
            END IF;

            FOR slide_position IN 0..jsonb_array_length(snapshot.slides) - 1 LOOP
                stored_slide := snapshot.slides->slide_position;
                submitted_slide := p_slides->slide_position;
                editable_fields := ARRAY['hidden'] || CASE stored_slide->>'type'
                    WHEN 'camp_intro' THEN ARRAY['days']
                    WHEN 'badges' THEN ARRAY['count']
                    WHEN 'game_score' THEN ARRAY['points']
                    WHEN 'house_messages' THEN ARRAY['count']
                    WHEN 'staff_letter' THEN ARRAY['text', 'signoff']
                    ELSE ARRAY[]::text[]
                END;

                IF (stored_slide - editable_fields - 'overriddenFields')
                    IS DISTINCT FROM (submitted_slide - editable_fields - 'overriddenFields') THEN
                    RAISE EXCEPTION 'Only numbers, Staff letter text and visibility can be edited'
                        USING ERRCODE = 'PW400';
                END IF;

                -- Default visibility is false. Treat an omitted flag and false alike.
                SELECT array_agg(field ORDER BY field) INTO changed_fields
                FROM unnest(editable_fields) field
                WHERE CASE WHEN field = 'hidden'
                    THEN coalesce(stored_slide->field, 'false'::jsonb)
                        IS DISTINCT FROM coalesce(submitted_slide->field, 'false'::jsonb)
                    ELSE stored_slide->field IS DISTINCT FROM submitted_slide->field
                END;

                IF changed_fields IS NOT NULL THEN
                    SELECT jsonb_agg(field ORDER BY field) INTO existing_overrides
                    FROM (
                        SELECT jsonb_array_elements_text(
                            coalesce(stored_slide->'overriddenFields', '[]'::jsonb)
                        ) AS field
                        UNION SELECT unnest(changed_fields)
                    ) overrides;
                    stored_slide := jsonb_set(stored_slide, '{overriddenFields}', existing_overrides);
                    FOR field_index IN 1..cardinality(changed_fields) LOOP
                        stored_slide := jsonb_set(
                            stored_slide,
                            ARRAY[changed_fields[field_index]],
                            coalesce(submitted_slide->changed_fields[field_index], 'false'::jsonb)
                        );
                    END LOOP;
                END IF;
                rebuilt_slides := rebuilt_slides || jsonb_build_array(stored_slide);
            END LOOP;

            IF rebuilt_slides = snapshot.slides THEN
                RETURN snapshot;
            END IF;
            UPDATE public.wrap_snapshots SET slides = rebuilt_slides
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        WHEN 'publish' THEN
            IF snapshot.status = 'published' THEN
                RETURN snapshot;
            END IF;
            IF snapshot.status <> 'draft' THEN
                RAISE EXCEPTION 'Only drafts can be published' USING ERRCODE = 'PW409';
            END IF;
            UPDATE public.wrap_snapshots SET status = 'archived'
            WHERE house_id = snapshot.house_id AND status = 'published';

            UPDATE public.wrap_snapshots
            SET status = 'published', published_at = clock_timestamp(), published_by = p_admin_id
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        WHEN 'unpublish' THEN
            IF snapshot.status = 'archived' AND snapshot.published_at IS NOT NULL THEN
                RETURN snapshot;
            END IF;
            IF snapshot.status <> 'published' THEN
                RAISE EXCEPTION 'Only published snapshots can be unpublished' USING ERRCODE = 'PW409';
            END IF;
            UPDATE public.wrap_snapshots SET status = 'archived'
            WHERE id = snapshot.id RETURNING * INTO snapshot;
        ELSE
            RAISE EXCEPTION 'Unknown Wrap action' USING ERRCODE = '22023';
    END CASE;

    INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id)
    VALUES (p_admin_id, 'wrap.' || p_action, 'wrap_snapshot', snapshot.id);
    RETURN snapshot;
END
$$;

REVOKE ALL ON FUNCTION public.mutate_wrap_snapshot(uuid, uuid, text, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mutate_wrap_snapshot(uuid, uuid, text, jsonb)
    TO service_role;

CREATE FUNCTION public.update_wrap_settings(
    p_admin_id uuid,
    p_is_open boolean,
    p_opens_at timestamptz
)
RETURNS public.wrap_settings
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    settings public.wrap_settings;
BEGIN
    SELECT * INTO STRICT settings FROM public.wrap_settings WHERE id = 1 FOR UPDATE;
    IF (settings.is_open, settings.opens_at) IS DISTINCT FROM (p_is_open, p_opens_at) THEN
        UPDATE public.wrap_settings
        SET is_open = p_is_open, opens_at = p_opens_at
        WHERE id = 1 RETURNING * INTO settings;

        -- The singleton has a fixed UUID in the audit log, whose entity IDs are UUIDs.
        INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id)
        VALUES (p_admin_id, 'wrap.settings', 'wrap_settings', '00000000-0000-0000-0000-000000000001');
    END IF;
    RETURN settings;
END
$$;

REVOKE ALL ON FUNCTION public.update_wrap_settings(uuid, boolean, timestamptz)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_wrap_settings(uuid, boolean, timestamptz)
    TO service_role;

CREATE FUNCTION public.generate_admin_wrap_drafts(
    p_admin_id uuid,
    p_drafts jsonb
)
RETURNS SETOF public.wrap_snapshots
LANGUAGE sql
SET search_path = ''
AS $$
    WITH drafts AS (
        SELECT * FROM public.save_wrap_drafts(p_drafts)
    ), audit AS (
        INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id)
        SELECT p_admin_id, 'wrap.generate', 'wrap_snapshot', drafts.id FROM drafts
    )
    SELECT * FROM drafts;
$$;

REVOKE ALL ON FUNCTION public.generate_admin_wrap_drafts(uuid, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_admin_wrap_drafts(uuid, jsonb)
    TO service_role;
