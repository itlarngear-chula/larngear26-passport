-- Quota follows the Bangkok date when the attempt starts.
alter table public.waste_sorting_attempts
    add column play_date date generated always as (
        (started_at at time zone 'Asia/Bangkok')::date
    ) stored,
    drop constraint waste_sorting_attempts_camper_id_attempt_number_key,
    add constraint waste_sorting_attempts_daily_number_key
        unique (camper_id, play_date, attempt_number);

create function public.get_waste_sorting_attempt_status(p_camper_id uuid)
returns table (
    attempts_used integer,
    remaining_attempts integer
)
language sql stable security definer set search_path = ''
as $$
    select count(*)::integer, 3 - count(*)::integer
    from public.waste_sorting_attempts as attempts
    where attempts.camper_id = p_camper_id
      and attempts.play_date = (statement_timestamp() at time zone 'Asia/Bangkok')::date;
$$;

revoke all on function public.get_waste_sorting_attempt_status(uuid) from public, anon, authenticated;
grant execute on function public.get_waste_sorting_attempt_status(uuid) to service_role;

create or replace function public.start_waste_sorting_attempt(
    p_camper_id uuid,
    p_start_request_id uuid
)
returns table (
    attempt_id uuid,
    attempt_number smallint,
    remaining_attempts integer,
    started_at timestamptz,
    ends_at timestamptz,
    remaining_ms integer
)
language plpgsql security definer set search_path = ''
as $$
declare
    existing_attempt public.waste_sorting_attempts;
    attempts_used integer;
    requested_at timestamptz;
    play_day date;
begin
    -- Serialize simultaneous starts for this camper, including at midnight.
    perform 1 from public.campers where id = p_camper_id for update;
    if not found then
        return;
    end if;

    requested_at := clock_timestamp();
    play_day := (requested_at at time zone 'Asia/Bangkok')::date;

    select count(*) into attempts_used
    from public.waste_sorting_attempts as attempts
    where attempts.camper_id = p_camper_id
      and attempts.play_date = play_day;

    select attempts.* into existing_attempt
    from public.waste_sorting_start_requests as requests
    join public.waste_sorting_attempts as attempts
      on attempts.camper_id = requests.camper_id and attempts.id = requests.attempt_id
    where requests.camper_id = p_camper_id
      and requests.start_request_id = p_start_request_id;

    if not found then
        -- A round that spans midnight still belongs to the day it started.
        select attempts.* into existing_attempt
        from public.waste_sorting_attempts as attempts
        where attempts.camper_id = p_camper_id
          and attempts.play_date between play_day - 1 and play_day
          and attempts.started_at <= requested_at
          and attempts.started_at + interval '30 seconds' > requested_at
        order by attempts.started_at desc
        limit 1;

        if not found then
            if attempts_used >= 3 then
                return;
            end if;

            insert into public.waste_sorting_attempts (camper_id, attempt_number, started_at)
            values (p_camper_id, attempts_used + 1, requested_at)
            returning * into existing_attempt;

            attempts_used := attempts_used + 1;
        end if;

        insert into public.waste_sorting_start_requests (camper_id, start_request_id, attempt_id)
        values (p_camper_id, p_start_request_id, existing_attempt.id);
    end if;

    return query select
        existing_attempt.id,
        -- The displayed attempt number and remaining quota both refer to today.
        case when existing_attempt.play_date = play_day
             then existing_attempt.attempt_number end,
        3 - attempts_used,
        existing_attempt.started_at,
        existing_attempt.started_at + interval '30 seconds',
        greatest(0, ceil(extract(epoch from (
            existing_attempt.started_at + interval '30 seconds' - clock_timestamp()
        )) * 1000))::integer;
end;
$$;

-- Enforce the 30-second score cap and increments for new results. Preserve saved scores.
alter table public.waste_sorting_results
    add constraint waste_sorting_results_new_score_check
        check (final_score between 0 and 5000 and final_score % 50 = 0) not valid;
