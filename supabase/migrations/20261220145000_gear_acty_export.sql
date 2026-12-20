-- Keep the report in one ledger snapshot, including houses with no entries.
create function public.gear_acty_export(p_day1_2 boolean)
returns table (house_name text, amounts jsonb, total text)
language sql stable set search_path = '' as $$
  with entries as (
    select t.house_id, t.amount,
      case
        when t.source in ('waste_sorting', 'wordle_daily')
          and t.source_ref in ('day-1', 'day-2', 'day-3')
          then t.source || '_day_' || right(t.source_ref, 1)
        when t.source in ('base_activity', 'manual', 'badge', 'wordle_bonus')
          then t.source
        else 'other'
      end as bucket
    from public.gear_transactions t
    cross join public.gear_config c
    where not p_day1_2
       or (t.source = 'base_activity' and t.source_ref ~ '^day[12]-')
       or (t.source in ('waste_sorting', 'wordle_daily')
           and t.source_ref in ('day-1', 'day-2'))
       or (t.source = 'manual'
           and (t.created_at at time zone 'Asia/Bangkok')::date >= c.camp_start_date
           and (t.created_at at time zone 'Asia/Bangkok')::date < c.camp_start_date + 2)
  ), by_source as (
    select house_id, bucket, sum(amount) as amount
    from entries
    group by house_id, bucket
  ), by_house as (
    select house_id,
      jsonb_object_agg(bucket, amount::text) as amounts,
      sum(amount) as total
    from by_source
    group by house_id
  )
  select h.name, coalesce(t.amounts, '{}'::jsonb), coalesce(t.total, 0)::text
  from public.houses h
  join public.gear_accounts a on a.house_id = h.id
  left join by_house t on t.house_id = h.id
  order by h.name, h.id
$$;

revoke all on function public.gear_acty_export(boolean) from public, anon, authenticated, service_role;
grant execute on function public.gear_acty_export(boolean) to service_role;
