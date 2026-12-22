-- Leaderboard ties go to the house that reached its Gear first.
-- gear_accounts.updated_at is set by the ledger every time a balance changes,
-- so for houses on the same Gear, the earlier time got there first. The column
-- is added at the end, so CREATE OR REPLACE keeps the view's grants.
create or replace view public.gear_leaderboard with (security_invoker = true) as
select
    account.house_id,
    house.name as house_name,
    house.theme_key,
    account.balance as gear,
    rank() over (order by account.balance desc) as rank,
    account.updated_at as reached_at
from public.gear_accounts as account
join public.houses as house on house.id = account.house_id;
