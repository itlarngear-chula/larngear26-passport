-- API amounts cross JSON as exact JavaScript integers.
alter table public.gear_accounts add constraint gear_balance_safe_integer check (balance <= 9007199254740991);
alter table public.gear_transactions add constraint gear_entry_safe_integer check (balance_after <= 9007199254740991 and amount between -9007199254740991 and 9007199254740991);
-- Reserve IDs for posted entries, unchanged targets, and import confirmations.
create table public.gear_operations (id uuid primary key);
insert into public.gear_operations select operation_id from public.gear_transactions;
create function public.reserve_posted_gear_operation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.gear_operations values (new.operation_id);
  return new;
end $$;
create trigger reserve_posted_gear_operation after insert on public.gear_transactions
for each row execute function public.reserve_posted_gear_operation();

create table public.gear_import_batches (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admins(id),
  rows jsonb not null,
  errors jsonb not null,
  committed_at timestamptz
);
alter table public.gear_operations enable row level security;
alter table public.gear_import_batches enable row level security;
revoke all on public.gear_import_batches, public.gear_operations from public, anon, authenticated, service_role;

create function public.gear_source_total(p_house uuid, p_source text, p_ref text)
returns bigint language sql stable set search_path = '' as $$
  select coalesce(sum(amount), 0)::bigint from public.gear_transactions
  where house_id=p_house and source=p_source and source_ref=p_ref
$$;

create function public.set_gear_target(p_house uuid, p_source text, p_ref text, p_target bigint,
  p_operation uuid, p_admin uuid default null, p_expected bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare previous bigint; current_balance bigint; entry public.gear_transactions;
begin
  p_ref := btrim(p_ref);
  if p_target is null or p_target < 0 or p_target > 9007199254740991 or p_ref is null or p_ref !~ '[^[:space:]]'
    or p_source is null or p_source not in ('base_activity','wordle_daily','wordle_bonus','waste_sorting','badge')
    or (p_source='base_activity') <> (p_admin is not null) then
    raise exception 'Invalid target' using errcode='22023';
  end if;
  select balance into strict current_balance from public.gear_accounts where house_id=p_house for update;
  previous := public.gear_source_total(p_house,p_source,p_ref);
  if p_expected is not null and previous <> p_expected then raise exception 'STALE_PREVIEW'; end if;
  if p_target = previous then
    insert into public.gear_operations values (p_operation);
  else
    entry := public.apply_gear_transaction(p_house,p_operation,p_target-previous,p_source,p_ref,p_admin);
    current_balance := entry.balance_after;
  end if;
  return jsonb_build_object('previousTarget',previous,'targetGear',p_target,'delta',p_target-previous,
    'balance',current_balance,'transactionId',entry.id);
end $$;

create function public.preview_gear_import(p_admin uuid, p_rows jsonb, p_errors jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare prepared jsonb; batch uuid;
begin
  select coalesce(jsonb_agg(item || jsonb_build_object('previousTarget',previous,
    'delta',(item->>'targetGear')::bigint-previous,'operationId',gen_random_uuid()) order by ord),'[]')
  into prepared from jsonb_array_elements(p_rows) with ordinality r(item,ord)
  cross join lateral (select public.gear_source_total((item->>'houseId')::uuid,'base_activity',item->>'base') as previous) t;
  insert into public.gear_import_batches(admin_id,rows,errors) values(p_admin,prepared,p_errors) returning id into batch;
  return jsonb_build_object('batchId',batch,'rows',prepared,'errors',p_errors);
end $$;

create function public.commit_gear_import(p_admin uuid, p_batch uuid, p_operation uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  batch public.gear_import_batches;
  account record;
  remaining jsonb;
  item_index integer;
  item jsonb;
  result jsonb;
  current_balance bigint;
  headroom bigint;
  changed integer := 0;
begin
  select * into strict batch from public.gear_import_batches where id=p_batch and admin_id=p_admin for update;
  if batch.committed_at is not null then raise exception 'BATCH_ALREADY_COMMITTED'; end if;
  if batch.errors <> '[]'::jsonb then raise exception 'Invalid rows' using errcode='22023'; end if;
  insert into public.gear_operations values(p_operation);
  -- Serialize each house before choosing an order for its ledger entries.
  for account in select (value->>'houseId')::uuid as house_id,
      jsonb_agg(value order by value->>'base') as targets
    from jsonb_array_elements(batch.rows)
    group by 1 order by 1 loop
    select balance into strict current_balance from public.gear_accounts
      where house_id=account.house_id for update;
    remaining := account.targets;
    while jsonb_array_length(remaining) > 0 loop
      select (ord - 1)::integer into item_index
        from jsonb_array_elements(remaining) with ordinality as r(value,ord)
        where current_balance + (value->>'delta')::bigint between 0 and 9007199254740991
        order by abs((value->>'delta')::bigint) desc, ord limit 1;
      -- At an interior balance both a large credit and a large debit can be
      -- individually impossible. Fill the headroom with part of that credit:
      -- from the ceiling any remaining debit now fits in one entry.
      if item_index is null and exists (
        select 1 from jsonb_array_elements(remaining) where (value->>'delta')::bigint < 0
      ) then
        select (ord-1)::integer into item_index
          from jsonb_array_elements(remaining) with ordinality as r(value,ord)
          where (value->>'delta')::bigint > 0 order by ord limit 1;
        if item_index is not null then
          item := remaining->item_index;
          headroom := 9007199254740991-current_balance;
          result := public.set_gear_target(account.house_id,'base_activity',item->>'base',
            (item->>'previousTarget')::bigint+headroom,gen_random_uuid(),p_admin,(item->>'previousTarget')::bigint);
          current_balance := (result->>'balance')::bigint;
          remaining := jsonb_set(remaining,array[item_index::text],item || jsonb_build_object(
            'previousTarget',(result->>'targetGear')::bigint,'delta',(item->>'delta')::bigint-headroom));
          continue;
        end if;
      end if;
      -- A one-sided remainder outside the bounds fails with the ledger's normal error.
      item_index := coalesce(item_index,0);
      item := remaining->item_index;
      result := public.set_gear_target(account.house_id,'base_activity',item->>'base',
        (item->>'targetGear')::bigint,(item->>'operationId')::uuid,p_admin,(item->>'previousTarget')::bigint);
      current_balance := (result->>'balance')::bigint;
      if (result->>'delta')::bigint <> 0 then changed := changed+1; end if;
      remaining := remaining - item_index;
    end loop;
  end loop;
  update public.gear_import_batches set committed_at=now() where id=p_batch;
  return jsonb_build_object('batchId',p_batch,'changed',changed,'unchanged',jsonb_array_length(batch.rows)-changed);
end $$;
revoke all on function public.reserve_posted_gear_operation(), public.gear_source_total(uuid,text,text),
 public.set_gear_target(uuid,text,text,bigint,uuid,uuid,bigint), public.preview_gear_import(uuid,jsonb,jsonb),
 public.commit_gear_import(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.set_gear_target(uuid,text,text,bigint,uuid,uuid,bigint),
 public.preview_gear_import(uuid,jsonb,jsonb), public.commit_gear_import(uuid,uuid,uuid) to service_role;
