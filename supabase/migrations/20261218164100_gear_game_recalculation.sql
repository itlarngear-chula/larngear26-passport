-- The configured cap may be lowered for an event, up to the camp maximum.
alter table public.gear_config add constraint gear_mini_game_camp_limit
  check (mini_game_total_cap <= 3000);

create function public.enforce_gear_game_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare credited numeric; cap integer;
begin
  if new.source in ('wordle_daily','wordle_bonus','waste_sorting','badge') then
    perform 1 from public.gear_accounts where house_id=new.house_id for update;
    select mini_game_total_cap into strict cap from public.gear_config where singleton for share;
    if new.amount > 0 then
      select coalesce(sum(amount),0) into credited from public.gear_transactions
        where house_id=new.house_id and source in ('wordle_daily','wordle_bonus','waste_sorting','badge');
      if credited + new.amount > cap then
        raise exception 'GEAR_GAME_CAP' using errcode='23514';
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger enforce_gear_game_cap before insert on public.gear_transactions
for each row execute function public.enforce_gear_game_cap();

create function public.gear_game_inputs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare wordle jsonb; badges jsonb;
begin
  -- Optional adapters, deliberately isolated from gameplay writes.
  if to_regclass('public.wordle_gear_stats') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(r)),''[]''::jsonb) from
      (select house_id,day,correct_campers,bonus_solvers from public.wordle_gear_stats) r' into wordle;
  end if;
  if to_regclass('public.badge_scans') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(r)),''[]''::jsonb) from
      (select s.house_id, count(distinct (s.camper_id,s.booth_id)) as scans
       from public.badge_scans s
       where s.house_id is not null group by s.house_id) r' into badges;
  end if;
  return jsonb_build_object(
    'config',(select to_jsonb(c) from public.gear_config c where singleton),
    'houses', (select coalesce(jsonb_agg(to_jsonb(h) order by h.house_id),'[]') from (
      select a.house_id,
        (select count(*) from public.campers c where c.house_id=a.house_id and c.deactivated_at is null) members,
        (select count(*) from public.gear_transactions t where t.house_id=a.house_id
          and t.source in ('wordle_daily','wordle_bonus','waste_sorting','badge')) revision,
        (select coalesce(jsonb_agg(to_jsonb(b.best)),'[]') from (
          select max(r.final_score) best from public.waste_sorting_results r
          join public.waste_sorting_attempts p on p.id=r.attempt_id
          join public.campers c on c.id=p.camper_id
          where c.house_id=a.house_id and c.deactivated_at is null group by c.id
        ) b) waste_best
      from public.gear_accounts a
    ) h),
    'wordle',wordle,'badges',badges
  );
end $$;

create function public.apply_gear_game_targets(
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

  -- Reserve capacity for credits outside this job's managed keys.
  select coalesce(sum(t.amount),0) into credited from public.gear_transactions t
    where t.house_id=p_house and t.source in ('wordle_daily','wordle_bonus','waste_sorting','badge');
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
      md5(jsonb_build_array('gear-game-v1',p_house,revision,item.source,item.ref,item.target)::text)::uuid);
    changes := changes-item.position;
    balance := balance + item.delta;
    credited := credited + item.delta;
    changed := changed + 1;
  end loop;
  return jsonb_build_object('changed',changed);
end $$;

revoke all on function public.enforce_gear_game_cap(), public.gear_game_inputs(),
  public.apply_gear_game_targets(uuid,bigint,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.gear_game_inputs(),
  public.apply_gear_game_targets(uuid,bigint,jsonb,jsonb) to service_role;
