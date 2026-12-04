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
