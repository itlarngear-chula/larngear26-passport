BEGIN;

SELECT plan(14);

-- Valid camper profile update
SELECT lives_ok(
    $$
    INSERT INTO public.campers (
        id, lg_id, first_name, house_id,
        display_name, avatar_key, department, onboarding_completed_at
    )
    VALUES (
        '88888888-8888-4888-8888-888888888801',
        'LG-PROF-1',
        'Somchai',
        '00000000-0000-4000-8000-000000000001',
        'ลานเกียร์ น่ารัก',
        'preset:dog-1',
        'คอมพิวเตอร์',
        now()
    )
    $$,
    'inserts camper with valid profile fields and onboarding_completed_at'
);

-- Unassigned camper (house_id IS NULL) is allowed and queryable
SELECT lives_ok(
    $$
    INSERT INTO public.campers (id, lg_id, house_id)
    VALUES ('88888888-8888-4888-8888-888888888802', 'LG-PROF-2', NULL)
    $$,
    'allows camper with NULL house_id (explicitly unassigned)'
);

-- Reject blank and over-length camper profile fields
SELECT throws_ok(
    $$
    UPDATE public.campers SET display_name = E' \n\t ' WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects whitespace-only display_name'
);

SELECT throws_ok(
    $$
    UPDATE public.campers SET display_name = repeat('a', 51) WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects display_name over 50 chars'
);

SELECT throws_ok(
    $$
    UPDATE public.campers SET avatar_key = '' WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects empty avatar_key'
);

SELECT throws_ok(
    $$
    UPDATE public.campers SET department = repeat('d', 101) WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects department over 100 chars'
);

SELECT lives_ok(
    $$
    UPDATE public.campers SET bio = E'บรรทัดแรก\nบรรทัดสอง' WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    'accepts a multi-line bio'
);

SELECT throws_ok(
    $$
    UPDATE public.campers SET bio = E' \n\t ' WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects whitespace-only bio'
);

SELECT throws_ok(
    $$
    UPDATE public.campers SET bio = repeat('b', 151) WHERE id = '88888888-8888-4888-8888-888888888801'
    $$,
    '23514',
    NULL,
    'rejects bio over 150 chars'
);

-- Valid house details update
SELECT lives_ok(
    $$
    UPDATE public.houses
    SET
        color = '#3F3F95',
        theme_key = 'house-1',
        description = 'บ้านหลังที่ 1 แห่งลานเกียร์ 26',
        motto = 'รวมพลังสร้างฝัน',
        image_reference = '/images/houses/house-1.png'
    WHERE id = '00000000-0000-4000-8000-000000000001'
    $$,
    'updates house with valid details and theme_key'
);

-- Reject invalid theme_key format
SELECT throws_ok(
    $$
    UPDATE public.houses SET theme_key = 'House 2!' WHERE id = '00000000-0000-4000-8000-000000000002'
    $$,
    '23514',
    NULL,
    'rejects non-slug theme_key'
);

-- Reject duplicate theme_key across houses
SELECT throws_ok(
    $$
    UPDATE public.houses SET theme_key = 'house-1' WHERE id = '00000000-0000-4000-8000-000000000002'
    $$,
    '23505',
    NULL,
    'rejects duplicate theme_key'
);

-- Reject blank description and over-length motto
SELECT throws_ok(
    $$
    UPDATE public.houses SET description = E'\n  ' WHERE id = '00000000-0000-4000-8000-000000000002'
    $$,
    '23514',
    NULL,
    'rejects whitespace-only house description'
);

SELECT throws_ok(
    $$
    UPDATE public.houses SET motto = repeat('m', 161) WHERE id = '00000000-0000-4000-8000-000000000002'
    $$,
    '23514',
    NULL,
    'rejects house motto over 160 chars'
);

SELECT * FROM finish();

ROLLBACK;
