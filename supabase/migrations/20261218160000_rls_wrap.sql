-- Passport authorizes Camper and Admin sessions in the API. The server uses
-- service_role; browser Supabase roles have no direct access to Wrap data.
ALTER TABLE public.wrap_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wrap_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY wrap_snapshots_deny_clients ON public.wrap_snapshots
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

CREATE POLICY wrap_settings_deny_clients ON public.wrap_settings
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

REVOKE ALL ON public.wrap_snapshots, public.wrap_settings
    FROM PUBLIC, anon, authenticated, service_role;

-- The server reads and versions snapshots. Publication and unpublication
-- update status; archiving keeps historical rows available to the backend.
GRANT SELECT, INSERT, UPDATE ON public.wrap_snapshots TO service_role;
GRANT SELECT ON public.wrap_settings TO service_role;
GRANT UPDATE (is_open, opens_at) ON public.wrap_settings TO service_role;
