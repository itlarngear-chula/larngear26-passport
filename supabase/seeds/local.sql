-- Not included in config.jsonc sql_paths. Explicit local opt-in is required.
DO $$
BEGIN
    IF current_setting('app.env', true) IS DISTINCT FROM 'local' THEN
        RAISE EXCEPTION 'Synthetic credentials require explicit app.env=local';
    END IF;
-- LOCAL DEVELOPMENT ONLY. Never apply this seed to a hosted production database.
-- Synthetic login: LG-LOCAL-001 / 01022550 (1 February 2007).
INSERT INTO public.campers (id, lg_id, nickname, house_id)
VALUES ('00000000-0000-4000-8000-000000000101', 'LG-LOCAL-001', 'Local Camper',
        '00000000-0000-4000-8000-000000000001')
ON CONFLICT (lg_id) DO NOTHING;
INSERT INTO public.camper_login_credentials (camper_id, birth_date)
SELECT id, DATE '2007-02-01' FROM public.campers WHERE lg_id = 'LG-LOCAL-001'
ON CONFLICT (camper_id) DO NOTHING;

END;
$$;
