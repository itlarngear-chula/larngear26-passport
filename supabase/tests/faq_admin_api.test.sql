BEGIN;

SELECT plan(10);

INSERT INTO auth.users (id, email)
VALUES ('22222222-2222-4222-8222-222222222216', 'pgtap-faq-api@example.com');
INSERT INTO public.admins (id, auth_user_id)
VALUES ('44444444-4444-4444-8444-444444444416', '22222222-2222-4222-8222-222222222216');

-- Work on a known set; the transaction is rolled back.
DELETE FROM public.faqs;
DELETE FROM public.faq_categories;
INSERT INTO public.faq_categories (id, name, sort_order) VALUES
    ('66666666-6666-4666-8666-666666666611', 'A', 0),
    ('66666666-6666-4666-8666-666666666612', 'B', 7);
INSERT INTO public.faqs (id, category_id, question, answer, sort_order, is_published) VALUES
    ('77777777-7777-4777-8777-777777777711', '66666666-6666-4666-8666-666666666611', 'one', '100% sure', 0, true),
    ('77777777-7777-4777-8777-777777777712', '66666666-6666-4666-8666-666666666611', 'two', 'maybe', 0, false);

SELECT ok(
    public.reorder_faq_categories(ARRAY[
        '66666666-6666-4666-8666-666666666612', '66666666-6666-4666-8666-666666666611']::uuid[]),
    'reorders categories'
);
SELECT is(
    (SELECT string_agg(name || sort_order, ',' ORDER BY sort_order) FROM public.faq_categories),
    'B0,A1',
    'category positions are sequential'
);
SELECT ok(
    NOT public.reorder_faq_categories(ARRAY['66666666-6666-4666-8666-666666666611']::uuid[]),
    'rejects an incomplete category set'
);
SELECT ok(
    public.reorder_faqs('66666666-6666-4666-8666-666666666611', ARRAY[
        '77777777-7777-4777-8777-777777777712', '77777777-7777-4777-8777-777777777711']::uuid[],
        '44444444-4444-4444-8444-444444444416'),
    'reorders FAQs'
);
SELECT ok(
    NOT public.reorder_faqs('66666666-6666-4666-8666-666666666611', ARRAY[
        '77777777-7777-4777-8777-777777777711', '77777777-7777-4777-8777-777777777711',
        '77777777-7777-4777-8777-777777777712']::uuid[],
        '44444444-4444-4444-8444-444444444416'),
    'rejects duplicate FAQ ids'
);
SELECT is(
    (SELECT string_agg(question || sort_order, ',' ORDER BY sort_order) FROM public.faqs),
    'two0,one1',
    'a rejected reorder changes nothing'
);
SELECT is(
    (SELECT string_agg(question, ',') FROM public.list_admin_faqs(10, p_keyword => '0% S')),
    'one',
    'keyword search is literal and case-insensitive'
);
SELECT throws_ok(
    $$UPDATE public.faq_categories SET deleted_at = now()
      WHERE id = '66666666-6666-4666-8666-666666666611'$$,
    '23503', NULL, 'a category with FAQs cannot be deleted'
);

UPDATE public.faq_categories SET deleted_at = now()
WHERE id = '66666666-6666-4666-8666-666666666612';
SELECT throws_ok(
    $$UPDATE public.faqs SET category_id = '66666666-6666-4666-8666-666666666612'
      WHERE id = '77777777-7777-4777-8777-777777777711'$$,
    '23503', NULL, 'a FAQ cannot move into a deleted category'
);
SELECT ok(
    NOT has_function_privilege('anon', 'public.reorder_faqs(uuid, uuid[], uuid)', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.reorder_faq_categories(uuid[])', 'EXECUTE'),
    'client roles cannot call the admin functions'
);

SELECT * FROM finish();
ROLLBACK;
