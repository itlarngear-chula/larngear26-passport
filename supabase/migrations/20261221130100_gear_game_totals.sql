create function public.gear_game_totals()
returns table(house_id uuid, source text, total bigint, updated_at timestamptz)
language sql stable set search_path = '' as $$
  select t.house_id, t.source, sum(t.amount)::bigint, max(t.created_at)
  from public.gear_transactions t
  where t.source in ('wordle_daily', 'waste_sorting')
    and t.source_ref in ('day-1', 'day-2', 'day-3')
  group by t.house_id, t.source
$$;

revoke all on function public.gear_game_totals() from public, anon, authenticated;
grant execute on function public.gear_game_totals() to service_role;
