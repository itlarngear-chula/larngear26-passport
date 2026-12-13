-- The API derives camper IDs from the authenticated session.
CREATE FUNCTION public.get_christmas_tree(p_camper_id uuid)
RETURNS TABLE (id uuid, decoration text, display_name text, content text, is_own boolean)
LANGUAGE sql STABLE
SET search_path = ''
AS $$
    WITH own_message AS MATERIALIZED (
        SELECT m.id, m.decoration, m.display_name, m.content
        FROM public.messages m
        WHERE m.author_camper_id = p_camper_id
          AND m.tree_day = (statement_timestamp() AT TIME ZONE 'Asia/Bangkok')::date
          AND m.decoration IS NOT NULL AND m.deleted_at IS NULL
    ), other_messages AS (
        SELECT m.id, m.decoration, m.display_name, m.content
        FROM public.messages m
        WHERE m.author_camper_id <> p_camper_id
          AND m.tree_day = (statement_timestamp() AT TIME ZONE 'Asia/Bangkok')::date
          AND m.decoration IS NOT NULL AND m.deleted_at IS NULL
        ORDER BY random()
        LIMIT (12 - (SELECT count(*) FROM own_message))
    )
    SELECT o.id, o.decoration, o.display_name, o.content, true FROM own_message o
    UNION ALL
    SELECT m.id, m.decoration, m.display_name, m.content, false FROM other_messages m;
$$;

CREATE FUNCTION public.has_christmas_tree_post_today(p_camper_id uuid)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.messages m
        WHERE m.author_camper_id = p_camper_id
          AND m.tree_day = (statement_timestamp() AT TIME ZONE 'Asia/Bangkok')::date
          AND m.decoration IS NOT NULL
    );
$$;

REVOKE EXECUTE ON FUNCTION public.get_christmas_tree(uuid),
    public.has_christmas_tree_post_today(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_christmas_tree(uuid),
    public.has_christmas_tree_post_today(uuid) TO service_role;
