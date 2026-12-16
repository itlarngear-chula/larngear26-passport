-- RLS tests for the FAQ tables (IT-06-BE-04). Local database only:
--   pnpm supabase test db tests/rls/faq.test.sql
BEGIN;

SELECT plan(54);

-- Fixtures -------------------------------------------------------------------

INSERT INTO auth.users (id, email) VALUES
    ('22222222-2222-4222-8222-222222222401', 'rls-faq-camper@example.com'),
    ('22222222-2222-4222-8222-222222222402', 'rls-faq-staff@example.com'),
    ('22222222-2222-4222-8222-222222222403', 'rls-faq-super@example.com');
INSERT INTO public.campers (lg_id, auth_user_id)
VALUES ('RLS-FAQ-CAMPER', '22222222-2222-4222-8222-222222222401');
INSERT INTO public.admins (auth_user_id, role) VALUES
    ('22222222-2222-4222-8222-222222222402', 'staff'),
    ('22222222-2222-4222-8222-222222222403', 'super_admin');

-- Work on a known set; the transaction is rolled back.
DELETE FROM public.faqs;
DELETE FROM public.faq_categories;
INSERT INTO public.faq_categories (id, name) VALUES
    ('66666666-6666-4666-8666-666666666401', 'active'),
    ('66666666-6666-4666-8666-666666666402', 'deleted');
INSERT INTO public.faqs (category_id, question, answer, is_published, deleted_at) VALUES
    ('66666666-6666-4666-8666-666666666401', 'visible', 'a', true, NULL),
    ('66666666-6666-4666-8666-666666666401', 'hidden', 'a', false, NULL),
    ('66666666-6666-4666-8666-666666666401', 'removed', 'a', true, now()),
    ('66666666-6666-4666-8666-666666666402', 'orphan', 'a', true, NULL);
-- Triggers forbid a live FAQ in a deleted category. Bypass them to prove the
-- view filters it on its own.
ALTER TABLE public.faq_categories DISABLE TRIGGER USER;
UPDATE public.faq_categories SET deleted_at = now()
WHERE id = '66666666-6666-4666-8666-666666666402';
ALTER TABLE public.faq_categories ENABLE TRIGGER USER;

CREATE FUNCTION pg_temp.sign_in(p_role text, p_sub text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('request.jwt.claims',
        jsonb_strip_nulls(jsonb_build_object('role', p_role, 'sub', p_sub))::text, true);
    -- Older auth.uid() versions read only this setting.
    PERFORM set_config('request.jwt.claim.sub', coalesce(p_sub, ''), true);
    PERFORM set_config('role', p_role, true);
END;
$$;

-- Every direct operation a client could try. Each must raise permission denied;
-- an empty result would mean that a grant remains.
CREATE TEMP TABLE blocked (id int, operation text, statement text);
INSERT INTO blocked VALUES
    (1, 'read FAQs', 'SELECT * FROM public.faqs'),
    (2, 'insert a FAQ', $$INSERT INTO public.faqs (category_id, question, answer)
        VALUES ('66666666-6666-4666-8666-666666666401', 'x', 'x')$$),
    (3, 'update FAQs', $$UPDATE public.faqs SET answer = 'x'$$),
    (4, 'delete FAQs', 'DELETE FROM public.faqs'),
    (5, 'truncate FAQs', 'TRUNCATE public.faqs'),
    (6, 'read categories', 'SELECT * FROM public.faq_categories'),
    (7, 'insert a category', $$INSERT INTO public.faq_categories (name) VALUES ('x')$$),
    (8, 'update categories', $$UPDATE public.faq_categories SET name = 'x'$$),
    (9, 'delete categories', 'DELETE FROM public.faq_categories'),
    (10, 'truncate categories', 'TRUNCATE public.faq_categories CASCADE'),
    (11, 'read faqs_public', 'SELECT * FROM public.faqs_public');
GRANT SELECT ON blocked TO anon, authenticated;

-- Blocked clients ------------------------------------------------------------

SELECT pg_temp.sign_in('anon', NULL);
SELECT throws_ok(statement, '42501', NULL, 'anon cannot ' || operation) FROM blocked ORDER BY id;
RESET ROLE;

SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222401');
SELECT throws_ok(statement, '42501', NULL, 'camper cannot ' || operation) FROM blocked ORDER BY id;
RESET ROLE;

-- Admins use the API; their own JWT gives no direct access either.
SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222402');
SELECT throws_ok(statement, '42501', NULL, 'staff cannot directly ' || operation)
FROM blocked ORDER BY id;
RESET ROLE;

SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222403');
SELECT throws_ok(statement, '42501', NULL, 'super_admin cannot directly ' || operation)
FROM blocked ORDER BY id;
RESET ROLE;

-- RLS as the second layer: an accidental grant still exposes nothing ---------

GRANT SELECT, INSERT ON public.faqs, public.faq_categories TO authenticated;
SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222401');
SELECT is_empty('SELECT 1 FROM public.faqs', 'RLS hides FAQs despite a grant');
SELECT is_empty('SELECT 1 FROM public.faq_categories', 'RLS hides categories despite a grant');
SELECT throws_ok($$INSERT INTO public.faq_categories (name) VALUES ('x')$$,
    '42501', 'new row violates row-level security policy for table "faq_categories"',
    'RLS blocks category inserts despite a grant');
SELECT throws_ok(
    $$INSERT INTO public.faqs (category_id, question, answer)
      VALUES ('66666666-6666-4666-8666-666666666401', 'x', 'x')$$,
    '42501', 'new row violates row-level security policy for table "faqs"',
    'RLS blocks FAQ inserts despite a grant');
RESET ROLE;
REVOKE ALL ON public.faqs, public.faq_categories FROM authenticated;

-- The API's service_role -----------------------------------------------------

SELECT pg_temp.sign_in('service_role', NULL);
SELECT results_eq('SELECT question FROM public.faqs_public', ARRAY['visible'],
    'faqs_public returns only published, non-deleted FAQs in active categories');
SELECT is((SELECT count(*) FROM public.faqs), 4::bigint,
    'the Admin API reads hidden and deleted FAQs');
SELECT lives_ok(
    $$INSERT INTO public.faq_categories (id, name)
      VALUES ('66666666-6666-4666-8666-666666666403', 'new')$$,
    'the Admin API inserts a category');
SELECT lives_ok(
    $$INSERT INTO public.faqs (category_id, question, answer)
      VALUES ('66666666-6666-4666-8666-666666666403', 'new', 'a')$$,
    'the Admin API inserts a FAQ');
SELECT results_eq(
    $$UPDATE public.faqs SET deleted_at = now() WHERE question = 'new' RETURNING question$$,
    ARRAY['new'], 'the Admin API soft-deletes a FAQ');
RESET ROLE;

SELECT columns_are('public', 'faqs_public', ARRAY[
    'id', 'category_id', 'category_name', 'category_sort_order',
    'question', 'answer', 'sort_order', 'updated_at'
], 'faqs_public exposes no audit columns');

SELECT * FROM finish();
ROLLBACK;
