-- Update both fresh installations and databases carrying the earlier game rules.
alter table public.gear_config
  drop constraint gear_mini_game_camp_limit,
  add column gear_days integer[] not null default array[1, 2, 3],
  add column camp_start_date date not null default date '2026-12-22',
  alter column wordle_daily_cap set default 10000,
  alter column waste_sorting_cap set default 35000,
  alter column mini_game_total_cap set default 135000,
  alter column waste_sorting_reference_score set default 2000,
  alter column rounding_step set default 100,
  drop column wordle_bonus_cap,
  drop column badge_cap,
  drop column badge_booth_count;

update public.gear_config
set wordle_daily_cap = 10000,
    waste_sorting_cap = 35000,
    mini_game_total_cap = 135000,
    waste_sorting_reference_score = 2000,
    rounding_step = 100;

alter table public.gear_config
  add constraint gear_mini_game_camp_limit check (mini_game_total_cap <= 135000),
  add constraint gear_wordle_daily_limit check (wordle_daily_cap <= 10000),
  add constraint gear_waste_sorting_daily_limit check (waste_sorting_cap <= 35000),
  add constraint gear_days_valid check (
    gear_days <@ array[1, 2, 3]
    and array_position(gear_days, null) is null
    and cardinality(gear_days) between 1 and 3
    and cardinality(gear_days) =
      (1 = any(gear_days))::integer + (2 = any(gear_days))::integer + (3 = any(gear_days))::integer
  );

-- A completed Day 3 round can still be submitted after the start window closes.
create function public.enforce_waste_sorting_start_window() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  camp_start date;
begin
  select camp_start_date into strict camp_start from public.gear_config where singleton;
  if (new.started_at at time zone 'Asia/Bangkok')::date >= camp_start + 3 then
    raise exception 'WASTE_SORTING_CLOSED' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger enforce_waste_sorting_start_window
before insert on public.waste_sorting_attempts
for each row execute function public.enforce_waste_sorting_start_window();

revoke all on function public.enforce_waste_sorting_start_window()
from public, anon, authenticated, service_role;

create or replace function public.enforce_gear_game_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  config public.gear_config;
  day_cap integer;
  previous bigint;
  credited numeric;
begin
  if new.source not in ('wordle_daily', 'waste_sorting', 'wordle_bonus', 'badge') then
    return new;
  end if;

  perform 1 from public.gear_accounts where house_id = new.house_id for update;
  select * into strict config from public.gear_config where singleton for share;
  previous := public.gear_source_total(new.house_id, new.source, new.source_ref);

  if new.source in ('wordle_bonus', 'badge') or new.source_ref not in ('day-1', 'day-2', 'day-3') then
    -- Retain historical credits. Allow an explicit correction of existing credit.
    if new.amount > 0 or previous + new.amount < 0 then
      raise exception 'GEAR_GAME_DAY_OR_SOURCE' using errcode = '23514';
    end if;
    return new;
  end if;

  if previous + new.amount < 0 then
    raise exception 'GEAR_GAME_CAP' using errcode = '23514';
  end if;
  if new.amount < 0 then
    return new;
  end if;

  if not (right(new.source_ref, 1)::integer = any(config.gear_days)) then
    raise exception 'GEAR_GAME_DAY_OR_SOURCE' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.gear_transactions
    where house_id = new.house_id
      and source in ('wordle_daily', 'waste_sorting', 'wordle_bonus', 'badge')
      and (source in ('wordle_bonus', 'badge') or source_ref not in ('day-1', 'day-2', 'day-3'))
    group by source, source_ref
    having sum(amount) > 0
  ) then
    raise exception 'GEAR_LEGACY_CREDITS';
  end if;

  day_cap := case new.source
    when 'wordle_daily' then config.wordle_daily_cap
    else config.waste_sorting_cap
  end;
  select coalesce(sum(amount), 0) into credited
  from public.gear_transactions
  where house_id = new.house_id
    and source in ('wordle_daily', 'waste_sorting')
    and source_ref in ('day-1', 'day-2', 'day-3');
  if previous + new.amount > day_cap or credited + new.amount > config.mini_game_total_cap then
    raise exception 'GEAR_GAME_CAP' using errcode = '23514';
  end if;
  return new;
end $$;


-- The round ends at the same server deadline returned by start_waste_sorting_attempt.
-- A result accepted after midnight still belongs to the day its timer ended.
create view public.waste_sorting_gear_stats as
select attempt.camper_id,
       local_finish.day - config.camp_start_date + 1 as day,
       max(result.final_score) as best_score
from public.waste_sorting_results result
join public.waste_sorting_attempts attempt on attempt.id = result.attempt_id
cross join public.gear_config config
cross join lateral (
  select ((attempt.started_at + interval '30 seconds') at time zone 'Asia/Bangkok')::date as day
) local_finish
where config.singleton
  and local_finish.day between config.camp_start_date and config.camp_start_date + 2
  and result.submitted_at >= attempt.started_at + interval '30 seconds'
  and result.final_score % 50 = 0
group by attempt.camper_id, local_finish.day, config.camp_start_date;

revoke all on public.waste_sorting_gear_stats from public, anon, authenticated, service_role;

create or replace function public.gear_game_inputs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare wordle jsonb; waste_sorting jsonb;
begin
  if to_regclass('public.wordle_gear_stats') is not null then
    execute $query$
      select coalesce(jsonb_agg(to_jsonb(stats)), '[]'::jsonb)
      from (select house_id, day, correct_campers from public.wordle_gear_stats
            where day in (1, 2, 3)) stats
    $query$ into wordle;
  end if;
  if to_regclass('public.waste_sorting_gear_stats') is not null then
    execute $query$
      select coalesce(jsonb_agg(to_jsonb(stats)), '[]'::jsonb)
      from (
        select c.house_id, s.day, max(s.best_score) as best_score
        from public.waste_sorting_gear_stats s
        join public.campers c on c.id = s.camper_id
        where c.house_id is not null and c.deactivated_at is null and s.day in (1, 2, 3)
        group by c.id, c.house_id, s.day
      ) stats
    $query$ into waste_sorting;
  end if;

  return jsonb_build_object(
    'config', (select to_jsonb(c) from public.gear_config c where singleton),
    'houses', (
      select coalesce(jsonb_agg(to_jsonb(h) order by h.house_id), '[]'::jsonb)
      from (
        select a.house_id,
          (select count(*) from public.campers c where c.house_id = a.house_id
            and c.deactivated_at is null) members,
          (select count(*) from public.gear_transactions t where t.house_id = a.house_id
            and t.source in ('wordle_daily', 'waste_sorting', 'wordle_bonus', 'badge')) revision
        from public.gear_accounts a
      ) h
    ),
    'wordle', wordle,
    'waste_sorting', waste_sorting
  );
end $$;

create or replace function public.apply_gear_game_targets(
  p_house uuid, p_revision bigint, p_config jsonb, p_targets jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  config public.gear_config;
  revision bigint;
  budget numeric;
  remaining numeric;
  credited numeric;
  balance bigint;
  item record;
  changes jsonb := '[]';
  changed integer := 0;
begin
  select a.balance into strict balance from public.gear_accounts a where house_id=p_house for update;
  select * into strict config from public.gear_config where singleton for share;
  select count(*) into revision from public.gear_transactions where house_id=p_house
    and source in ('wordle_daily','wordle_bonus','waste_sorting','badge');
  if revision is distinct from p_revision or to_jsonb(config) is distinct from p_config then
    raise exception 'STALE_GEAR_INPUT';
  end if;

  if jsonb_typeof(p_targets) is distinct from 'array' then
    raise exception 'Invalid game targets' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_targets) as x(source text, ref text, target numeric)
    where x.source is null or x.source not in ('wordle_daily', 'waste_sorting')
      or x.ref is null or x.ref not in ('day-1', 'day-2', 'day-3')
      or x.target is null or x.target <> trunc(x.target) or x.target < 0
      or x.target > case x.source when 'wordle_daily' then config.wordle_daily_cap
           else config.waste_sorting_cap end
      or (x.target > 0 and not (right(x.ref, 1)::integer = any(config.gear_days)))
  ) or exists (
    select 1 from jsonb_to_recordset(p_targets) as x(source text, ref text)
    group by x.source, x.ref having count(*) > 1
  ) then
    raise exception 'Invalid game targets' using errcode = '22023';
  end if;

  -- Reserve capacity for credits outside this job's managed keys.
  select coalesce(sum(t.amount),0) into credited from public.gear_transactions t
    where t.house_id=p_house and t.source in ('wordle_daily','waste_sorting')
      and t.source_ref in ('day-1', 'day-2', 'day-3');
  select config.mini_game_total_cap - credited + coalesce(sum(
    public.gear_source_total(p_house,x.source,x.ref)),0) into budget
    from jsonb_to_recordset(p_targets) as x(source text,ref text,target integer);
  remaining := greatest(0,budget);

  -- Allocate deterministically in caller order. Round down when clipping at
  -- the shared cap so the final partial award still uses the configured step.
  for item in select value->>'source' source, value->>'ref' ref,
      (value->>'target')::integer target,
      public.gear_source_total(p_house,value->>'source',value->>'ref') previous
    from jsonb_array_elements(p_targets) with ordinality order by ordinality loop
    if item.target > remaining then
      item.target := (floor(remaining / config.rounding_step)*config.rounding_step)::integer;
    end if;
    remaining := remaining-item.target;
    if item.target <> item.previous then
      changes := changes || jsonb_build_object('source',item.source,'ref',item.ref,
        'target',item.target,'delta',item.target-item.previous);
    end if;
  end loop;

  -- Choose a change that fits both boundaries; prefer debits to free Gear cap.
  -- If no order fits, fail the entire house without posting partial results.
  while jsonb_array_length(changes)>0 loop
    select value->>'source' source,value->>'ref' ref,(value->>'target')::integer target,
      (value->>'delta')::bigint delta,(ordinality-1)::integer position
    into item from jsonb_array_elements(changes) with ordinality
    where balance+(value->>'delta')::bigint between 0 and 9007199254740991
      and ((value->>'delta')::bigint < 0 or credited+(value->>'delta')::bigint <= config.mini_game_total_cap)
    order by (value->>'delta')::bigint,ordinality limit 1;
    if not found then raise exception 'GEAR_RECALCULATION_BALANCE'; end if;
    perform public.set_gear_target(p_house,item.source,item.ref,item.target,
      md5(jsonb_build_array('gear-game-v2',p_house,revision,item.source,item.ref,item.target)::text)::uuid);
    changes := changes-item.position;
    balance := balance + item.delta;
    credited := credited + item.delta;
    changed := changed + 1;
  end loop;
  return jsonb_build_object('changed',changed);
end $$;
