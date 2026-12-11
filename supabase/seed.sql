-- Idempotent seed for the 8 Larngear 26 houses (id and name only).
-- Full house metadata (color, description, theme_key, motto, etc.) belongs to [02] IT-02-BE-01.
INSERT INTO public.houses (id, name)
VALUES
    ('00000000-0000-4000-8000-000000000001', 'House 1'),
    ('00000000-0000-4000-8000-000000000002', 'House 2'),
    ('00000000-0000-4000-8000-000000000003', 'House 3'),
    ('00000000-0000-4000-8000-000000000004', 'House 4'),
    ('00000000-0000-4000-8000-000000000005', 'House 5'),
    ('00000000-0000-4000-8000-000000000006', 'House 6'),
    ('00000000-0000-4000-8000-000000000007', 'House 7'),
    ('00000000-0000-4000-8000-000000000008', 'House 8')
ON CONFLICT DO NOTHING;

-- LOCAL DEVELOPMENT ONLY. Never apply this seed to a hosted production database.
-- Synthetic login: LG-LOCAL-001 / 01022550 (1 February 2007).
INSERT INTO public.campers (id, lg_id, nickname, house_id)
VALUES ('00000000-0000-4000-8000-000000000101', 'LG-LOCAL-001', 'Local Camper',
        '00000000-0000-4000-8000-000000000001')
ON CONFLICT (lg_id) DO NOTHING;
INSERT INTO public.camper_login_credentials (camper_id, birth_date)
SELECT id, DATE '2007-02-01' FROM public.campers WHERE lg_id = 'LG-LOCAL-001'
ON CONFLICT (camper_id) DO NOTHING;
