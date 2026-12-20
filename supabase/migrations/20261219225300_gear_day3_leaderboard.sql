-- Gear Leaderboard view ([14] IT-14-BE-01; the Leaderboard read of [09] BE-04).
-- Per house: the current balance (after purchases) and its rank. Ties share a rank.
-- Server-side read only: the API selects through the service role.
create view public.gear_leaderboard with (security_invoker = true) as
select
    account.house_id,
    house.name as house_name,
    house.theme_key,
    account.balance as gear,
    rank() over (order by account.balance desc) as rank
from public.gear_accounts as account
join public.houses as house on house.id = account.house_id;

revoke all on public.gear_leaderboard from public, anon, authenticated, service_role;
grant select on public.gear_leaderboard to service_role;
