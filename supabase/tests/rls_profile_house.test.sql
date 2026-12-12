BEGIN;

SELECT plan(10);

-- Fixtures: one assigned camper with display_name, one with nickname fallback, one unassigned
INSERT INTO public.campers (
    id, lg_id, first_name, last_name, nickname, display_name, avatar_key, department, house_id
)
VALUES
    (
        '99999999-9999-4999-8999-999999999901',
        'LG-RLS-1',
        'Somchai',
        'Jaidee',
        'Chai',
        'ลานเกียร์ 1',
        'preset:dog-1',
        'คอมพิวเตอร์',
        '00000000-0000-4000-8000-000000000001'
    ),
    (
        '99999999-9999-4999-8999-999999999902',
        'LG-RLS-2',
        'Suda',
        'Rakdee',
        'Da',
        NULL,
        'preset:dog-2',
        'ไฟฟ้า',
        '00000000-0000-4000-8000-000000000001'
    ),
    (
        '99999999-9999-4999-8999-999999999903',
        'LG-RLS-3',
        'Anan',
        'Sukjai',
        'Nan',
        'Unassigned',
        NULL,
        NULL,
        NULL
    );

-- 1. Restricted view exposes ONLY approved D5 columns
SELECT is(
    (
        SELECT array_agg(column_name::text ORDER BY ordinal_position)
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'house_members_public'
    ),
    ARRAY['id', 'house_id', 'display_name', 'avatar_key'],
    'house_members_public exposes only id, house_id, display_name, avatar_key'
);

-- 2. Unassigned campers are excluded from house_members_public
SELECT is(
    (
        SELECT count(*)::int
        FROM public.house_members_public
        WHERE id = '99999999-9999-4999-8999-999999999903'
    ),
    0,
    'unassigned campers (house_id IS NULL) are excluded from house_members_public'
);

-- 3. display_name falls back to nickname when display_name is NULL
SELECT is(
    (
        SELECT display_name
        FROM public.house_members_public
        WHERE id = '99999999-9999-4999-8999-999999999902'
    ),
    'Da',
    'house_members_public falls back to nickname when display_name is NULL'
);

-- 4. RLS is enabled on campers and houses
SELECT ok(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.campers'::regclass),
    'RLS is enabled on public.campers'
);

SELECT ok(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.houses'::regclass),
    'RLS is enabled on public.houses'
);

-- 5. anon and authenticated have no table grants on campers, houses, or house_members_public
SELECT ok(
    NOT has_table_privilege('anon', 'public.campers', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.campers', 'UPDATE')
    AND NOT has_table_privilege('authenticated', 'public.campers', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.campers', 'UPDATE'),
    'anon and authenticated have no SELECT or UPDATE privilege on public.campers'
);

SELECT ok(
    NOT has_table_privilege('anon', 'public.houses', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.houses', 'UPDATE')
    AND NOT has_table_privilege('authenticated', 'public.houses', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.houses', 'UPDATE'),
    'anon and authenticated have no SELECT or UPDATE privilege on public.houses'
);

SELECT ok(
    NOT has_table_privilege('anon', 'public.house_members_public', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.house_members_public', 'SELECT'),
    'anon and authenticated have no direct SELECT privilege on public.house_members_public'
);

-- 6. service_role can read house_members_public
SELECT ok(
    has_table_privilege('service_role', 'public.house_members_public', 'SELECT'),
    'service_role has SELECT privilege on public.house_members_public'
);

-- 7. View uses security_invoker = true
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_class
        WHERE oid = 'public.house_members_public'::regclass
          AND reloptions @> ARRAY['security_invoker=true']
    ),
    'house_members_public has security_invoker=true'
);

SELECT * FROM finish();

ROLLBACK;
