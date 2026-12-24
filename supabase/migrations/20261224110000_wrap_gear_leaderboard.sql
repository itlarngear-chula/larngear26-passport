-- Total Gear each house acquired over camp, for the Wrap leaderboard slide.
--
-- The live balance can go down when an admin takes Gear away, so the Wrap
-- counts what each house earned instead: every entry except manual
-- deductions. That keeps base activities, mini-games and badges (with their
-- corrections) and bonuses an admin gave by hand; penalties do not lower it.
--
-- Houses on the same total are ordered by who reached it first, like the
-- live leaderboard. Always returns every house, even when generating one.
CREATE FUNCTION public.read_wrap_gear_totals()
RETURNS TABLE (
    house_id uuid,
    house_name text,
    house_theme_key text,
    total_gear bigint
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT house.id,
           house.name,
           house.theme_key,
           coalesce(sum(entry.amount), 0)::bigint AS total_gear
    FROM public.houses house
    LEFT JOIN public.gear_transactions entry
        ON entry.house_id = house.id
       AND (entry.source <> 'manual' OR entry.amount > 0)
    GROUP BY house.id, house.name, house.theme_key
    ORDER BY total_gear DESC, max(entry.created_at) ASC NULLS LAST, house.name;
$$;
REVOKE ALL ON FUNCTION public.read_wrap_gear_totals()
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_wrap_gear_totals() TO service_role;
