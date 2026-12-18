-- Keep the raw daily best available to server-side consumers such as Wrap.
-- Use the round deadline, so late submissions stay on the completion day.
create view public.waste_sorting_daily_best as
select
    camper.house_id,
    attempt.camper_id,
    ((attempt.started_at + interval '30 seconds') at time zone 'Asia/Bangkok')::date as completed_on,
    max(result.final_score) as best_score
from public.waste_sorting_results as result
join public.waste_sorting_attempts as attempt on attempt.id = result.attempt_id
join public.campers as camper on camper.id = attempt.camper_id
where camper.house_id is not null
group by camper.house_id, attempt.camper_id, completed_on;

revoke all on public.waste_sorting_daily_best from public, anon, authenticated, service_role;
grant select on public.waste_sorting_daily_best to service_role;
