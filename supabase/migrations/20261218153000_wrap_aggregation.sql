CREATE FUNCTION public.read_wrap_house_stats(p_house_id uuid DEFAULT NULL)
RETURNS TABLE (
    house_id uuid,
    house_name text,
    waste_sorting_points bigint,
    message_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    WITH target_houses AS (
        SELECT id, name FROM public.houses
        WHERE p_house_id IS NULL OR id = p_house_id
    ), best_scores AS (
        SELECT camper.house_id, camper.id, max(result.final_score) AS best_score
        FROM target_houses house
        JOIN public.campers camper ON camper.house_id = house.id
        JOIN public.waste_sorting_attempts attempt ON attempt.camper_id = camper.id
        JOIN public.waste_sorting_results result ON result.attempt_id = attempt.id
        GROUP BY camper.house_id, camper.id
    ), house_scores AS (
        SELECT best_scores.house_id, sum(best_score) AS points
        FROM best_scores GROUP BY best_scores.house_id
    ), house_messages AS (
        -- The camp shares one Christmas tree. Attribute each visible post to
        -- the current house of its Camper author.
        SELECT camper.house_id, count(*) AS total
        FROM target_houses house
        JOIN public.campers camper ON camper.house_id = house.id
        JOIN public.messages message ON message.author_camper_id = camper.id
        WHERE message.kind = 'message'
          AND message.decoration IS NOT NULL
          AND message.deleted_at IS NULL
        GROUP BY camper.house_id
    )
    SELECT house.id, house.name, house_scores.points, coalesce(house_messages.total, 0)
    FROM target_houses house
    LEFT JOIN house_scores ON house_scores.house_id = house.id
    LEFT JOIN house_messages ON house_messages.house_id = house.id
    ORDER BY house.id;
$$;

REVOKE ALL ON FUNCTION public.read_wrap_house_stats(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_wrap_house_stats(uuid) TO service_role;

CREATE FUNCTION public.save_wrap_drafts(p_drafts jsonb)
RETURNS SETOF public.wrap_snapshots
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    draft record;
    next_version integer;
    saved public.wrap_snapshots;
BEGIN
    IF jsonb_typeof(p_drafts) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Expected an array of Wrap drafts' USING ERRCODE = '22023';
    END IF;

    -- Keep the same lock order for batches and serialize with publication.
    FOR draft IN
        SELECT * FROM jsonb_to_recordset(p_drafts) AS items(house_id uuid, slides jsonb)
        ORDER BY house_id
    LOOP
        PERFORM 1 FROM public.houses WHERE id = draft.house_id FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Wrap house not found' USING ERRCODE = 'P0002';
        END IF;

        SELECT coalesce(max(version), 0) + 1 INTO next_version
        FROM public.wrap_snapshots WHERE house_id = draft.house_id;

        UPDATE public.wrap_snapshots SET status = 'archived'
        WHERE house_id = draft.house_id AND status = 'draft';

        INSERT INTO public.wrap_snapshots (house_id, version, slides)
        VALUES (draft.house_id, next_version, draft.slides)
        RETURNING * INTO saved;
        RETURN NEXT saved;
    END LOOP;
END
$$;

REVOKE ALL ON FUNCTION public.save_wrap_drafts(jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_wrap_drafts(jsonb) TO service_role;
