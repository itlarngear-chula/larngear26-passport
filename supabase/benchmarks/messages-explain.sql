-- Run with psql -v ON_ERROR_STOP=1 in an isolated test database.
-- Rolls back fixtures; never requires seed.sql. Run only in a test database.
BEGIN;
INSERT INTO public.houses (id, name)
SELECT ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       'Explain house ' || n FROM generate_series(1, 8) n;
INSERT INTO public.campers (id, lg_id, house_id)
SELECT ('b0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       'EXPLAIN-' || n,
       ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
FROM generate_series(1, 8) n;
INSERT INTO auth.users (id, email)
VALUES ('c0000000-0000-4000-8000-000000000001', 'messages-explain@example.test');
INSERT INTO public.admins (id, auth_user_id, role)
VALUES ('d0000000-0000-4000-8000-000000000001',
        'c0000000-0000-4000-8000-000000000001', 'staff');
INSERT INTO public.messages (house_id, kind, author_camper_id, content, created_at, deleted_at)
SELECT ('a0000000-0000-4000-8000-' || lpad(((n % 8) + 1)::text, 12, '0'))::uuid,
       'message',
       ('b0000000-0000-4000-8000-' || lpad(((n % 8) + 1)::text, 12, '0'))::uuid,
       'Fixture message ' || n,
       timestamptz '2026-12-01 00:00:00+00' + n * interval '1 second',
       CASE WHEN n % 10 = 0 THEN timestamptz '2026-12-02 00:00:00+00' END
FROM generate_series(1, 10000) n;
INSERT INTO public.messages (kind, author_admin_id, content, created_at)
SELECT 'announcement', 'd0000000-0000-4000-8000-000000000001',
       'Broadcast ' || n,
       timestamptz '2026-12-01 00:00:00+00' + n * interval '100 seconds'
FROM generate_series(1, 100) n;
ANALYZE public.messages;

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, house_id, kind, content, created_at FROM public.messages
WHERE deleted_at IS NULL
  AND (house_id = 'a0000000-0000-4000-8000-000000000001' OR (house_id IS NULL AND kind = 'announcement'))
ORDER BY created_at DESC, id DESC LIMIT 20;

EXPLAIN (ANALYZE, BUFFERS)
(SELECT id, house_id, kind, content, created_at FROM public.messages
 WHERE deleted_at IS NULL AND house_id = 'a0000000-0000-4000-8000-000000000001'
 ORDER BY created_at DESC, id DESC LIMIT 20)
UNION ALL
(SELECT id, house_id, kind, content, created_at FROM public.messages
 WHERE deleted_at IS NULL AND house_id IS NULL AND kind = 'announcement'
 ORDER BY created_at DESC, id DESC LIMIT 20)
ORDER BY created_at DESC, id DESC LIMIT 20;
ROLLBACK;
