create table public.camper_login_credentials (
    camper_id uuid primary key references public.campers(id) on delete cascade,
    birth_date date not null
);

create table public.camper_login_limits (
    key text primary key,
    attempts integer not null,
    expires_at timestamptz not null
);

create table public.camper_login_sessions (
    token_hash text primary key,
    camper_id uuid not null references public.campers(id) on delete cascade,
    expires_at timestamptz not null
);

alter table public.camper_login_credentials enable row level security;
alter table public.camper_login_limits enable row level security;
alter table public.camper_login_sessions enable row level security;

revoke all on public.camper_login_credentials, public.camper_login_limits,
    public.camper_login_sessions from public, anon, authenticated;
grant select, insert, update on public.camper_login_credentials to service_role;
grant select, insert, update on public.camper_login_limits to service_role;
grant select, insert, delete on public.camper_login_sessions to service_role;

create index camper_login_limits_expiry_idx on public.camper_login_limits(expires_at);
create index camper_login_sessions_expiry_idx on public.camper_login_sessions(expires_at);
create index camper_login_sessions_camper_idx on public.camper_login_sessions(camper_id);

create function public.consume_camper_login_attempt(bucket_key text, max_attempts integer)
returns integer
language sql
set search_path = ''
as $$
    insert into public.camper_login_limits as bucket (key, attempts, expires_at)
    values (bucket_key, 1, statement_timestamp() + interval '15 minutes')
    on conflict (key) do update set
        attempts = case when bucket.expires_at <= statement_timestamp() then 1
                        else least(bucket.attempts + 1, max_attempts + 1) end,
        expires_at = case when bucket.expires_at <= statement_timestamp()
                          then excluded.expires_at else bucket.expires_at end
    returning case when bucket.attempts > max_attempts
        then greatest(1, ceil(extract(epoch from bucket.expires_at - statement_timestamp()))::integer)
        else 0 end;
$$;

revoke execute on function public.consume_camper_login_attempt(text, integer)
    from public, anon, authenticated;
grant execute on function public.consume_camper_login_attempt(text, integer)
    to service_role;
