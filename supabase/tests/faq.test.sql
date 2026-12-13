BEGIN;

SELECT plan(17);

-- Seed an admin fixture for updated_by / deleted_by checks
INSERT INTO auth.users (id, email)
VALUES ('22222222-2222-4222-8222-222222222206', 'pgtap-faq-admin@example.com');

INSERT INTO public.admins (id, auth_user_id, role)
VALUES (
    '44444444-4444-4444-8444-444444444406',
    '22222222-2222-4222-8222-222222222206',
    'super_admin'
);

-- Valid category and FAQ inserts
SELECT lives_ok(
    $$
    INSERT INTO public.faq_categories (id, name, sort_order)
    VALUES ('66666666-6666-4666-8666-666666666601', 'ก่อนเข้าค่าย', 1)
    $$,
    'inserts a valid FAQ category'
);

SELECT lives_ok(
    $$
    INSERT INTO public.faqs (id, category_id, question, answer, sort_order, is_published, updated_by)
    VALUES (
        '77777777-7777-4777-8777-777777777701',
        '66666666-6666-4666-8666-666666666601',
        'ต้องเตรียมเอกสารอะไรบ้าง?',
        'นำบัตรประชาชนและเอกสารยืนยันสิทธิ์มาในวันลงทะเบียน',
        1,
        true,
        '44444444-4444-4444-8444-444444444406'
    )
    $$,
    'inserts a valid published FAQ'
);

-- Duplicate active category name rejected (case/whitespace including tab/newline insensitive)
SELECT throws_ok(
    $$
    INSERT INTO public.faq_categories (name, sort_order)
    VALUES ('  ก่อนเข้าค่าย  ', 2)
    $$,
    '23505',
    NULL,
    'rejects duplicate active category name'
);

SELECT throws_ok(
    $$
    INSERT INTO public.faq_categories (name, sort_order)
    VALUES (E'ก่อนเข้าค่าย\t', 2)
    $$,
    '23505',
    NULL,
    'rejects duplicate active category name with trailing tab'
);

-- Soft-deleted category name can be reused by a new active category
SELECT lives_ok(
    $$
    INSERT INTO public.faq_categories (id, name, sort_order, deleted_at)
    VALUES ('66666666-6666-4666-8666-666666666602', 'หมวดเก่า', 2, now());
    INSERT INTO public.faq_categories (id, name, sort_order)
    VALUES ('66666666-6666-4666-8666-666666666603', 'หมวดเก่า', 3);
    $$,
    'allows reusing a soft-deleted category name'
);

-- Category name constraints
SELECT throws_ok(
    $$
    INSERT INTO public.faq_categories (name) VALUES (E'\n\t  ')
    $$,
    '23514',
    NULL,
    'rejects whitespace-only category name'
);

SELECT throws_ok(
    $$
    INSERT INTO public.faq_categories (name) VALUES (repeat('a', 101))
    $$,
    '23514',
    NULL,
    'rejects category name over 100 chars'
);

-- FAQ question / answer constraints
SELECT throws_ok(
    $$
    INSERT INTO public.faqs (category_id, question, answer)
    VALUES ('66666666-6666-4666-8666-666666666601', E'  \n\t', 'Valid answer')
    $$,
    '23514',
    NULL,
    'rejects empty/whitespace question'
);

SELECT throws_ok(
    $$
    INSERT INTO public.faqs (category_id, question, answer)
    VALUES ('66666666-6666-4666-8666-666666666601', repeat('q', 301), 'Valid answer')
    $$,
    '23514',
    NULL,
    'rejects question over 300 chars'
);

SELECT throws_ok(
    $$
    INSERT INTO public.faqs (category_id, question, answer)
    VALUES ('66666666-6666-4666-8666-666666666601', 'Valid question', E'\r\n  ')
    $$,
    '23514',
    NULL,
    'rejects empty/whitespace answer'
);

SELECT throws_ok(
    $$
    INSERT INTO public.faqs (category_id, question, answer)
    VALUES ('66666666-6666-4666-8666-666666666601', 'Valid question', repeat('a', 5001))
    $$,
    '23514',
    NULL,
    'rejects answer over 5000 chars'
);

-- Soft-delete actor consistency
SELECT throws_ok(
    $$
    INSERT INTO public.faqs (category_id, question, answer, deleted_by)
    VALUES (
        '66666666-6666-4666-8666-666666666601',
        'Valid question',
        'Valid answer',
        '44444444-4444-4444-8444-444444444406'
    )
    $$,
    '23514',
    NULL,
    'rejects deleted_by without deleted_at'
);

-- Soft-deleting a category with active FAQs is blocked at the DB level
SELECT throws_ok(
    $$
    UPDATE public.faq_categories
    SET deleted_at = now()
    WHERE id = '66666666-6666-4666-8666-666666666601'
    $$,
    '23503',
    NULL,
    'blocks soft-deleting a category that still has active FAQs'
);

SELECT lives_ok(
    $$
    UPDATE public.faqs
    SET deleted_at = now(), deleted_by = '44444444-4444-4444-8444-444444444406'
    WHERE id = '77777777-7777-4777-8777-777777777701'
    $$,
    'allows soft-delete with deleted_at and deleted_by'
);

SELECT lives_ok(
    $$
    UPDATE public.faq_categories
    SET deleted_at = now()
    WHERE id = '66666666-6666-4666-8666-666666666601'
    $$,
    'allows soft-deleting a category once its FAQs are soft-deleted'
);

-- Security: anon and authenticated have no table grants
SELECT ok(
    NOT has_table_privilege('anon', 'public.faq_categories', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.faq_categories', 'SELECT'),
    'anon and authenticated have no SELECT privilege on public.faq_categories'
);

SELECT ok(
    NOT has_table_privilege('anon', 'public.faqs', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.faqs', 'SELECT'),
    'anon and authenticated have no SELECT privilege on public.faqs'
);

SELECT * FROM finish();

ROLLBACK;
