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
            UPDATE public.wrap_snapshots SET slides = p_slides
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

    RETURN snapshot;
END
$$;

REVOKE ALL ON FUNCTION public.mutate_wrap_snapshot(uuid, uuid, text, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mutate_wrap_snapshot(uuid, uuid, text, jsonb)
    TO service_role;
