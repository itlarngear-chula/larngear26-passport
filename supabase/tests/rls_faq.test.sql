BEGIN;

SELECT plan(10);

-- 1-2: RLS enabled on both FAQ tables
SELECT is(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.faq_categories'::regclass),
    true,
    'RLS is enabled on public.faq_categories'
);

SELECT is(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.faqs'::regclass),
    true,
    'RLS is enabled on public.faqs'
);

-- 3-5: anon and authenticated cannot read or mutate base FAQ tables or public view
SELECT is(
    has_table_privilege('anon', 'public.faq_categories', 'SELECT')
        OR has_table_privilege('anon', 'public.faq_categories', 'INSERT')
        OR has_table_privilege('anon', 'public.faq_categories', 'UPDATE')
        OR has_table_privilege('anon', 'public.faq_categories', 'DELETE')
        OR has_table_privilege('authenticated', 'public.faq_categories', 'SELECT')
        OR has_table_privilege('authenticated', 'public.faq_categories', 'INSERT')
        OR has_table_privilege('authenticated', 'public.faq_categories', 'UPDATE')
        OR has_table_privilege('authenticated', 'public.faq_categories', 'DELETE'),
    false,
    'anon and authenticated have no privileges on public.faq_categories'
);

SELECT is(
    has_table_privilege('anon', 'public.faqs', 'SELECT')
        OR has_table_privilege('anon', 'public.faqs', 'INSERT')
        OR has_table_privilege('anon', 'public.faqs', 'UPDATE')
        OR has_table_privilege('anon', 'public.faqs', 'DELETE')
        OR has_table_privilege('authenticated', 'public.faqs', 'SELECT')
        OR has_table_privilege('authenticated', 'public.faqs', 'INSERT')
        OR has_table_privilege('authenticated', 'public.faqs', 'UPDATE')
        OR has_table_privilege('authenticated', 'public.faqs', 'DELETE'),
    false,
    'anon and authenticated have no privileges on public.faqs'
);

SELECT is(
    has_table_privilege('anon', 'public.faqs_public', 'SELECT')
        OR has_table_privilege('authenticated', 'public.faqs_public', 'SELECT'),
    false,
    'anon and authenticated cannot read public.faqs_public directly'
);

-- 6: service_role can read public.faqs_public
SELECT is(
    has_table_privilege('service_role', 'public.faqs_public', 'SELECT'),
    true,
    'service_role can read public.faqs_public'
);

-- 7: public.faqs_public exposes ONLY the approved camper columns (no audit or delete fields)
SELECT is(
    (
        SELECT array_agg(column_name::text ORDER BY ordinal_position)
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'faqs_public'
    ),
    ARRAY[
        'id',
        'category_id',
        'category_name',
        'category_sort_order',
        'question',
        'answer',
        'sort_order',
        'updated_at'
    ],
    'public.faqs_public exposes only approved camper columns'
);

-- Seed test categories and FAQs to verify filtering rules
INSERT INTO public.faq_categories (id, name, sort_order, deleted_at)
VALUES
    ('aaaaaaaa-0000-4000-8000-000000000001', 'Active Category', 0, NULL),
    ('aaaaaaaa-0000-4000-8000-000000000002', 'Deleted Category', 1, now());

INSERT INTO public.faqs (id, category_id, question, answer, sort_order, is_published, deleted_at)
VALUES
    ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Published FAQ', 'Visible answer', 0, true, NULL),
    ('bbbbbbbb-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Hidden Draft FAQ', 'Hidden answer', 1, false, NULL),
    ('bbbbbbbb-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'Soft Deleted FAQ', 'Deleted answer', 2, true, now()),
    ('bbbbbbbb-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000002', 'Published In Deleted Cat', 'Hidden by cat', 0, true, NULL);

-- 8: faqs_public includes published, non-deleted FAQ in active category
SELECT is(
    (SELECT count(*) FROM public.faqs_public WHERE id = 'bbbbbbbb-0000-4000-8000-000000000001'),
    1::bigint,
    'public.faqs_public includes published active FAQ'
);

-- 9: faqs_public excludes hidden draft and soft-deleted FAQs
SELECT is(
    (
        SELECT count(*)
        FROM public.faqs_public
        WHERE id IN (
            'bbbbbbbb-0000-4000-8000-000000000002',
            'bbbbbbbb-0000-4000-8000-000000000003'
        )
    ),
    0::bigint,
    'public.faqs_public excludes hidden and soft-deleted FAQs'
);

-- 10: faqs_public excludes FAQs under soft-deleted categories
SELECT is(
    (SELECT count(*) FROM public.faqs_public WHERE id = 'bbbbbbbb-0000-4000-8000-000000000004'),
    0::bigint,
    'public.faqs_public excludes FAQs under soft-deleted categories'
);

SELECT * FROM finish();

ROLLBACK;
