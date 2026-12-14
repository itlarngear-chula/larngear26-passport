BEGIN;
SELECT no_plan();

INSERT INTO public.campers (id, lg_id) VALUES
    ('ab000000-0000-4000-8000-000000000001', 'TREE-1'),
    ('ab000000-0000-4000-8000-000000000002', 'TREE-2');
INSERT INTO public.houses (id, name)
VALUES ('ab000000-0000-4000-8000-000000000003', 'Tree fixture house');

CREATE FUNCTION pg_temp.post_tree(
    author uuid, posted_at timestamptz, ornament text, label text, body text,
    house uuid DEFAULT NULL
) RETURNS void LANGUAGE sql AS $$
    INSERT INTO public.messages
        (kind, author_camper_id, created_at, decoration, display_name, content, house_id)
    VALUES ('message', author, posted_at, ornament, label, body, house);
$$;

INSERT INTO auth.users (id, email)
VALUES ('ab000000-0000-4000-8000-000000000004', 'tree-admin@example.test');
INSERT INTO public.admins (id, auth_user_id, role)
VALUES ('ab000000-0000-4000-8000-000000000005',
        'ab000000-0000-4000-8000-000000000004', 'staff');

SET LOCAL ROLE service_role;
SELECT lives_ok($$
    INSERT INTO public.messages (kind, author_camper_id, house_id, created_at, content)
    VALUES ('message', 'ab000000-0000-4000-8000-000000000001',
            'ab000000-0000-4000-8000-000000000003', '2026-12-13 16:00:00+00', 'Legacy house post')
$$, 'a legacy house row does not consume the tree allowance');
SELECT throws_ok($$
    INSERT INTO public.messages (kind, author_admin_id, decoration, display_name, content)
    VALUES ('announcement', 'ab000000-0000-4000-8000-000000000005', 'bell', 'Admin', 'Announcement')
$$, '23514', NULL, 'Admin announcements cannot become tree entries');
SELECT lives_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-13 16:59:59+00', 'sock', repeat(chr(128512), 5), repeat(chr(128512), 60))$$,
    'unassigned Camper can post at both UTF-16 limits');
SELECT is((SELECT tree_day FROM public.messages WHERE decoration = 'sock'
    AND author_camper_id = 'ab000000-0000-4000-8000-000000000001'),
    DATE '2026-12-13', 'just before Thai midnight belongs to the previous date');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-13 16:59:59.999999+00', 'bell', 'Name', 'Content')$$,
    '23505', NULL, 'second post on the same Thai date is rejected');
SELECT lives_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-13 17:00:00+00', 'snowman', 'Name', 'Content')$$,
    'exact Thai midnight starts a new allowance');
SELECT is((SELECT tree_day FROM public.messages WHERE decoration = 'snowman'
    AND author_camper_id = 'ab000000-0000-4000-8000-000000000001'),
    DATE '2026-12-14', 'midnight date is independent of the DB session time zone');
SELECT lives_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000002',
    '2026-12-13 17:00:00+00', 'candy', 'Name', 'Content')$$,
    'another Camper can post on the same day');
UPDATE public.messages SET deleted_at = now() WHERE decoration = 'snowman'
    AND author_camper_id = 'ab000000-0000-4000-8000-000000000001';
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-13 17:01:00+00', 'cookie', 'Name', 'Content')$$,
    '23505', NULL, 'hiding a post does not restore the allowance');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'star', 'Name', 'Content')$$, '23514', NULL, 'disallowed decoration');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', NULL, 'Content')$$, '23514', NULL, 'name is required');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', chr(160), 'Content')$$, '23514', NULL, 'blank Unicode name rejected');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', 'Name', chr(65279))$$, '23514', NULL, 'blank Unicode content rejected');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', repeat(chr(128512), 6), 'Content')$$, '23514', NULL, 'name beyond UTF-16 limit rejected');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', 'Name', repeat(chr(128512), 61))$$, '23514', NULL, 'content beyond UTF-16 limit rejected');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', ' Name', 'Content')$$, '23514', NULL, 'stored name must be trimmed');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', 'Name', 'Content ')$$, '23514', NULL, 'stored content must be trimmed');
SELECT throws_ok($$SELECT pg_temp.post_tree('ab000000-0000-4000-8000-000000000001',
    '2026-12-15', 'letter', 'Name', 'Content', 'ab000000-0000-4000-8000-000000000003')$$,
    '23514', NULL, 'tree entry cannot target a house');
SELECT is(public.tree_trim(chr(11) || 'v' || chr(11)), 'v', 'vertical tab trims without stripping the letter v');
RESET ROLE;
SELECT ok(NOT EXISTS (
    SELECT 1 FROM (VALUES ('anon'), ('authenticated')) AS roles(name)
    CROSS JOIN (VALUES ('public.tree_text_length(text)'), ('public.tree_trim(text)')) AS helpers(signature)
    WHERE has_function_privilege(roles.name, helpers.signature, 'EXECUTE')
), 'client roles cannot execute tree helpers');

SELECT is((SELECT count(*) FROM public.messages WHERE
    id IN (SELECT id FROM public.messages WHERE author_camper_id = 'ab000000-0000-4000-8000-000000000001')
    AND deleted_at IS NULL
    AND (house_id = 'ab000000-0000-4000-8000-000000000003'
         OR (house_id IS NULL AND kind = 'announcement'))),
    1::bigint, 'legacy house feed includes the house fixture and excludes shared tree posts');

SELECT * FROM finish();
ROLLBACK;
