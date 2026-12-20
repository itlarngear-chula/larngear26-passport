CREATE FUNCTION public.read_wrap_house_stats(p_house_id uuid DEFAULT NULL)
RETURNS TABLE (
    house_id uuid,
    house_name text,
    game_points bigint,
    message_count bigint,
    camp_days integer
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    WITH target_houses AS (
        SELECT house.id, house.name FROM public.houses house
        WHERE p_house_id IS NULL OR house.id = p_house_id
    ), camp AS (
        SELECT config.camp_start_date AS starts_on,
               config.camp_start_date + 3 AS ends_on,
               config.wordle_daily_cap,
               config.rounding_step,
               config.gear_days
        FROM public.gear_config config WHERE config.singleton
    ), waste_scores AS (
        SELECT daily.house_id, sum(daily.best_score) AS points
        FROM target_houses house
        JOIN public.waste_sorting_daily_best daily ON daily.house_id = house.id
        CROSS JOIN camp
        WHERE daily.completed_on BETWEEN camp.starts_on AND camp.ends_on
        GROUP BY daily.house_id
    ), wordle_scores AS (
        SELECT summary.house_id,
               sum(CASE WHEN summary.members = 0 THEN 0 ELSE least(
                   camp.wordle_daily_cap,
                   round(camp.wordle_daily_cap::numeric * result.correct /
                         nullif(summary.members, 0) / camp.rounding_step) * camp.rounding_step
               ) END)::bigint AS points
        FROM target_houses house
        JOIN public.admin_wordle_house_summary summary ON summary.house_id = house.id
        CROSS JOIN camp
        CROSS JOIN LATERAL (
            SELECT (entry->>'correct')::integer AS correct
            FROM jsonb_array_elements(summary.days) entry
            WHERE (entry->>'day')::integer = ANY (camp.gear_days)
            UNION ALL
            SELECT summary.bonus_solves
        ) result
        GROUP BY summary.house_id
    ), house_messages AS (
        SELECT camper.house_id, count(*) AS total
        FROM target_houses house
        JOIN public.campers camper ON camper.house_id = house.id
        JOIN public.messages message ON message.author_camper_id = camper.id
        WHERE message.kind = 'message'
          AND message.decoration IS NOT NULL
          AND message.deleted_at IS NULL
        GROUP BY camper.house_id
    )
    SELECT house.id, house.name,
           CASE WHEN camp.starts_on IS NOT NULL AND wordle_scores.points IS NOT NULL
                THEN coalesce(waste_scores.points, 0) + wordle_scores.points
           END,
           coalesce(house_messages.total, 0),
           camp.ends_on - camp.starts_on + 1
    FROM target_houses house
    LEFT JOIN camp ON true
    LEFT JOIN waste_scores ON waste_scores.house_id = house.id
    LEFT JOIN wordle_scores ON wordle_scores.house_id = house.id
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
