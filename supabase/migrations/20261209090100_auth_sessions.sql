-- Extend the existing store without invalidating previously issued Camper sessions.
alter table public.camper_login_sessions
    alter column camper_id drop not null,
    add column admin_id uuid references public.admins(id) on delete cascade,
    add constraint auth_session_one_identity
        check (num_nonnulls(camper_id, admin_id) = 1);

create index auth_sessions_admin_idx on public.camper_login_sessions(admin_id);
