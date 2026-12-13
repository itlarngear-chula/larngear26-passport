BEGIN;

SELECT no_plan();

-- Each fixture is owned by this transaction; no seed.sql dependency.
INSERT INTO public.houses (id, name)
VALUES ('11111111-1111-4111-8111-111111111111', 'Messages test house');

-- Seed isolated fixtures for this test transaction
INSERT INTO auth.users (id, email)
VALUES ('22222222-2222-4222-8222-222222222222', 'pgtap-admin@example.com');

INSERT INTO public.campers (id, lg_id, first_name, house_id)
VALUES (
    '33333333-3333-4333-8333-333333333333',
    'LG-PGTAP-1',
    'Tester',
    '11111111-1111-4111-8111-111111111111'
);

INSERT INTO public.admins (id, auth_user_id, role)
VALUES (
    '44444444-4444-4444-8444-444444444444',
    '22222222-2222-4222-8222-222222222222',
    'super_admin'
);

-- Valid cases
SELECT lives_ok(
    $$
    INSERT INTO public.messages (id, house_id, kind, author_camper_id, content)
    VALUES (
        '55555555-5555-4555-8555-555555555501',
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        'Hello house 1'
    )
    $$,
    'camper can insert a regular message in a house'
);

SELECT lives_ok(
    $$
    INSERT INTO public.messages (id, house_id, kind, author_admin_id, content)
    VALUES (
        '55555555-5555-4555-8555-555555555502',
        '11111111-1111-4111-8111-111111111111',
        'announcement',
        '44444444-4444-4444-8444-444444444444',
        'House 1 announcement'
    )
    $$,
    'admin can insert a house-targeted announcement'
);

SELECT lives_ok(
    $$
    INSERT INTO public.messages (id, house_id, kind, author_admin_id, content)
    VALUES (
        '55555555-5555-4555-8555-555555555503',
        NULL,
        'announcement',
        '44444444-4444-4444-8444-444444444444',
        'Camp-wide broadcast'
    )
    $$,
    'admin can insert a camp-wide broadcast (house_id IS NULL)'
);

SELECT lives_ok(
    $$
    UPDATE public.messages
    SET deleted_at = now(), deleted_by_camper_id = '33333333-3333-4333-8333-333333333333'
    WHERE id = '55555555-5555-4555-8555-555555555501'
    $$,
    'camper soft-delete sets deleted_at and deleted_by_camper_id'
);

SELECT lives_ok(
    $$
    UPDATE public.messages
    SET deleted_at = now(), deleted_by_admin_id = '44444444-4444-4444-8444-444444444444'
    WHERE id = '55555555-5555-4555-8555-555555555502'
    $$,
    'admin soft-delete sets deleted_at and deleted_by_admin_id'
);

-- Invalid author / kind / broadcast combinations
SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, author_admin_id, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        '44444444-4444-4444-8444-444444444444',
        'Both authors'
    )
    $$,
    '23514',
    NULL,
    'rejects row with both author_camper_id and author_admin_id set'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        'No author'
    )
    $$,
    '23514',
    NULL,
    'rejects row with neither author set'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'announcement',
        '33333333-3333-4333-8333-333333333333',
        'Camper announcement'
    )
    $$,
    '23514',
    NULL,
    'rejects camper-authored announcement'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content)
    VALUES (
        NULL,
        'message',
        '33333333-3333-4333-8333-333333333333',
        'Camper broadcast'
    )
    $$,
    '23514',
    NULL,
    'rejects camper broadcast (kind = message with house_id IS NULL)'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_admin_id, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '44444444-4444-4444-8444-444444444444',
        'Admin regular message'
    )
    $$,
    '23514',
    NULL,
    'rejects admin-authored regular message'
);

-- Content validation
SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        E'\n\n\t  '
    )
    $$,
    '23514',
    NULL,
    'rejects whitespace/newline/tab-only content'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        repeat('a', 2001)
    )
    $$,
    '23514',
    NULL,
    'rejects content exceeding 2000 characters'
);

-- Soft-delete actor consistency
SELECT throws_ok(
    $$
    INSERT INTO public.messages (
        house_id, kind, author_camper_id, content,
        deleted_at, deleted_by_camper_id, deleted_by_admin_id
    )
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        'Both deleters',
        now(),
        '33333333-3333-4333-8333-333333333333',
        '44444444-4444-4444-8444-444444444444'
    )
    $$,
    '23514',
    NULL,
    'rejects row with both deleted_by_camper_id and deleted_by_admin_id set'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content, deleted_by_camper_id)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        'Deleted by camper without deleted_at',
        '33333333-3333-4333-8333-333333333333'
    )
    $$,
    '23514',
    NULL,
    'rejects deleted_by_camper_id without deleted_at'
);

SELECT throws_ok(
    $$
    INSERT INTO public.messages (house_id, kind, author_camper_id, content, deleted_by_admin_id)
    VALUES (
        '11111111-1111-4111-8111-111111111111',
        'message',
        '33333333-3333-4333-8333-333333333333',
        'Deleted by admin without deleted_at',
        '44444444-4444-4444-8444-444444444444'
    )
    $$,
    '23514',
    NULL,
    'rejects deleted_by_admin_id without deleted_at'
);

-- Security: anon and authenticated have no table grants
SELECT ok(
    NOT has_table_privilege('anon', 'public.messages', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.messages', 'SELECT'),
    'anon and authenticated have no SELECT privilege on public.messages'
);


-- Boundary and persistence checks, beyond merely accepting UPDATE.
SELECT is((SELECT count(*) FROM public.messages WHERE deleted_at IS NOT NULL
           AND id IN ('55555555-5555-4555-8555-555555555501', '55555555-5555-4555-8555-555555555502', '55555555-5555-4555-8555-555555555503')),
          2::bigint, 'soft delete retains both original rows');
SELECT is((SELECT count(*) FROM public.messages WHERE deleted_at IS NULL
           AND id IN ('55555555-5555-4555-8555-555555555501', '55555555-5555-4555-8555-555555555502', '55555555-5555-4555-8555-555555555503')),
          1::bigint, 'active feed excludes soft-deleted rows');
SELECT lives_ok($$
  INSERT INTO public.messages (house_id, kind, author_camper_id, content)
  VALUES ('11111111-1111-4111-8111-111111111111', 'message',
          '33333333-3333-4333-8333-333333333333', repeat('ก', 2000))
$$, 'DB storage ceiling accepts 2000 Thai characters');
SELECT throws_ok($$
  INSERT INTO public.messages (house_id, kind, author_camper_id, content)
  VALUES ('11111111-1111-4111-8111-111111111111', 'message',
          '33333333-3333-4333-8333-333333333333', repeat('ก', 2001))
$$, '23514', NULL, 'DB storage ceiling rejects 2001 Thai characters');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.messages'::regclass),
          'messages has RLS enabled');
SELECT ok(NOT EXISTS (
  SELECT 1 FROM (VALUES ('anon'), ('authenticated')) AS roles(name)
  CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS privileges(name)
  WHERE has_table_privilege(roles.name, 'public.messages', privileges.name)
), 'client roles have no table privileges');
SELECT ok(has_table_privilege('service_role', 'public.messages', 'SELECT')
      AND has_table_privilege('service_role', 'public.messages', 'INSERT')
      AND has_table_privilege('service_role', 'public.messages', 'UPDATE'),
      'service role can read, create and soft-delete messages');
SELECT ok(NOT has_table_privilege('service_role', 'public.messages', 'DELETE')
      AND NOT has_table_privilege('service_role', 'public.messages', 'TRUNCATE'),
      'application service role cannot physically delete messages');

SET LOCAL ROLE anon;
SELECT throws_ok('SELECT * FROM public.messages', '42501', NULL, 'anon SELECT is denied');
SELECT throws_ok('DELETE FROM public.messages', '42501', NULL, 'anon DELETE is denied');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT throws_ok('SELECT * FROM public.messages', '42501', NULL, 'authenticated SELECT is denied');
SELECT throws_ok('UPDATE public.messages SET content = content', '42501', NULL, 'authenticated UPDATE is denied');
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT lives_ok($$
  INSERT INTO public.messages (id, kind, author_admin_id, content)
  VALUES ('55555555-5555-4555-8555-555555555504', 'announcement',
          '44444444-4444-4444-8444-444444444444', 'Service-role broadcast')
$$, 'service role can create a broadcast');
SELECT lives_ok($$
  UPDATE public.messages SET deleted_at = now(),
    deleted_by_admin_id = '44444444-4444-4444-8444-444444444444'
  WHERE id = '55555555-5555-4555-8555-555555555504'
$$, 'service role can soft-delete its broadcast');
SELECT is((SELECT count(*) FROM public.messages
           WHERE id = '55555555-5555-4555-8555-555555555504' AND deleted_at IS NOT NULL),
          1::bigint, 'service-role soft-delete preserves the row');
SELECT throws_ok('DELETE FROM public.messages', '42501', NULL, 'service role hard DELETE is denied');
SELECT throws_ok('TRUNCATE public.messages', '42501', NULL, 'service role TRUNCATE is denied');
RESET ROLE;

SELECT * FROM finish();

ROLLBACK;
