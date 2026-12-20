BEGIN;

SELECT plan(33);

-- ---------------------------------------------------------------- fixtures
-- Everything is rolled back. Existing answers are cleared inside the
-- transaction so counts are deterministic on a database that has been played.
DELETE FROM public.wordle_bonus_solves WHERE true;
DELETE FROM public.wordle_bonus_guesses WHERE true;
DELETE FROM public.wordle_submissions WHERE true;

INSERT INTO auth.users (id, email)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0211', 'wordle-admin-211@example.test');
INSERT INTO public.admins (id, auth_user_id, role)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0211', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0211', 'staff');

INSERT INTO public.houses (id, name)
VALUES ('11111111-1111-4111-8111-111111110211', 'Wordle admin test house');

INSERT INTO public.campers (id, lg_id, first_name, house_id, deactivated_at)
VALUES
    ('33333333-3333-4333-8333-333333330211', 'LG-PGTAP-WA-1', 'One', '11111111-1111-4111-8111-111111110211', NULL),
    ('33333333-3333-4333-8333-333333330212', 'LG-PGTAP-WA-2', 'Two', '11111111-1111-4111-8111-111111110211', NULL),
    ('33333333-3333-4333-8333-333333330213', 'LG-PGTAP-WA-3', 'Gone', '11111111-1111-4111-8111-111111110211', now());

INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
VALUES
    ('daily', 1, 'ADMISSION', '{9}', '2026-12-22T18:00:00+07', '2026-12-22T23:59:00+07'),
    ('daily', 4, 'SEEYOUATCU', '{3,3,2,2}', '2026-12-25T18:00:00+07', '2026-12-25T23:59:00+07'),
    ('bonus', NULL, 'ITIMSKIBIDI', '{4,7}', '2026-12-22T18:00:00+07', '2026-12-24T23:59:00+07')
ON CONFLICT (kind, day) DO NOTHING;

-- Start from known values whatever the seed or an earlier Admin set.
UPDATE public.wordle_words SET answer = 'ADMISSION', pattern = '{9}', hint = NULL
WHERE kind = 'daily' AND day = 1;
UPDATE public.wordle_words SET answer = 'ITIMSKIBIDI', pattern = '{4,7}', hint = NULL
WHERE kind = 'bonus';

CREATE TEMP TABLE t AS
SELECT
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb0211'::uuid AS admin_id,
    (SELECT id FROM public.wordle_words WHERE kind = 'daily' AND day = 1) AS day1_id,
    (SELECT id FROM public.wordle_words WHERE kind = 'daily' AND day = 4) AS day4_id,
    (SELECT id FROM public.wordle_words WHERE kind = 'bonus') AS bonus_id,
    (SELECT opens_at FROM public.wordle_words WHERE kind = 'daily' AND day = 1) AS day1_opens,
    (SELECT closes_at FROM public.wordle_words WHERE kind = 'daily' AND day = 1) AS day1_closes;

-- Shorthand: edit Day 1 with the given answer/pattern/hint/confirm.
CREATE FUNCTION pg_temp.edit_day1(a text, p smallint[], h text, c boolean)
RETURNS jsonb LANGUAGE sql AS $$
    SELECT public.admin_update_wordle_word(
        t.admin_id, t.day1_id, a, p, h, t.day1_opens, t.day1_closes, c)
    FROM t;
$$;

CREATE FUNCTION pg_temp.audit_count()
RETURNS bigint LANGUAGE sql AS $$
    SELECT count(*) FROM public.admin_audit_log
    WHERE action = 'wordle.words.update' AND admin_id = (SELECT admin_id FROM t);
$$;

-- ---------------------------------------------------------------- objects and access
SELECT has_column('public', 'wordle_words', 'updated_by', 'wordle_words.updated_by exists');
SELECT has_view('public', 'admin_wordle_words', 'admin_wordle_words exists');
SELECT has_view('public', 'admin_wordle_house_summary', 'admin_wordle_house_summary exists');
SELECT ok(
    NOT has_table_privilege('anon', 'public.admin_wordle_words', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.admin_wordle_words', 'SELECT')
    AND NOT has_table_privilege('anon', 'public.admin_wordle_house_summary', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.admin_wordle_house_summary', 'SELECT'),
    'clients cannot read the Admin Wordle views (they contain answers)'
);
SELECT ok(
    NOT has_function_privilege('anon', 'public.admin_update_wordle_word(uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean)', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.admin_update_wordle_word(uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean)', 'EXECUTE')
    AND has_function_privilege('service_role', 'public.admin_update_wordle_word(uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean)', 'EXECUTE'),
    'only service_role can call admin_update_wordle_word'
);

-- ---------------------------------------------------------------- list view
SELECT is(
    (SELECT count(*) FROM public.admin_wordle_words WHERE day = 4),
    0::bigint,
    'the list leaves out a Day 4 row'
);
SELECT ok(
    EXISTS (SELECT 1 FROM public.admin_wordle_words WHERE kind = 'bonus'),
    'the list includes the bonus word'
);

-- ---------------------------------------------------------------- guards
SELECT throws_ok(
    $$ SELECT public.admin_update_wordle_word(
           gen_random_uuid(), (SELECT day1_id FROM t), 'ADMISSION', '{9}', NULL,
           (SELECT day1_opens FROM t), (SELECT day1_closes FROM t), false) $$,
    '42501', NULL, 'rejects an actor who is not an Admin'
);
SELECT is(
    public.admin_update_wordle_word(
        t.admin_id, gen_random_uuid(), 'ADMISSION', '{9}', NULL, t.day1_opens, t.day1_closes, false)->>'status',
    'not_found', 'unknown word is not_found'
) FROM t;
SELECT is(
    public.admin_update_wordle_word(
        t.admin_id, t.day4_id, 'SEEYOU', '{3,3}', NULL, t.day1_opens, t.day1_closes, false)->>'status',
    'not_found', 'a Day 4 word cannot be edited'
) FROM t;
SELECT throws_ok(
    $$ SELECT pg_temp.edit_day1('ADMISSION', '{4,4}', NULL, false) $$,
    '23514', NULL, 'the table CHECK still rejects a pattern that does not add up'
);

-- ---------------------------------------------------------------- no answers yet
SELECT is(
    pg_temp.edit_day1('ADMISSIONS', '{10}', NULL, false)->>'status',
    'updated', 'changing the answer before anyone answered needs no confirmation'
);
SELECT is(
    (SELECT updated_by FROM public.wordle_words WHERE id = (SELECT day1_id FROM t)),
    (SELECT admin_id FROM t),
    'updated_by records the acting Admin'
);
SELECT is(
    (SELECT meta FROM public.admin_audit_log
     WHERE action = 'wordle.words.update' AND entity_id = (SELECT day1_id FROM t)
       AND admin_id = (SELECT admin_id FROM t)) - 'answeredCount' - 'regradedCount',
    jsonb_build_object(
        'changedFields', '["answer","pattern"]'::jsonb,
        'before', '{"answer":"ADMISSION","pattern":[9]}'::jsonb,
        'after', '{"answer":"ADMISSIONS","pattern":[10]}'::jsonb
    ),
    'the audit log records who changed which fields, before and after'
);
SELECT is(
    (SELECT entity_type FROM public.admin_audit_log
     WHERE action = 'wordle.words.update' AND admin_id = (SELECT admin_id FROM t) LIMIT 1),
    'wordle_word', 'audit entity type is wordle_word'
);

-- ---------------------------------------------------------------- with answers
INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
SELECT c.id, '11111111-1111-4111-8111-111111110211', t.day1_id, c.guess, c.guess = 'ADMISSIONS'
FROM t, (VALUES
    ('33333333-3333-4333-8333-333333330211'::uuid, 'ADMISSIONS'),
    ('33333333-3333-4333-8333-333333330212'::uuid, 'ADMISSION'),
    ('33333333-3333-4333-8333-333333330213'::uuid, 'ADMISSIONS')
) AS c(id, guess);

SELECT is(
    (SELECT answered_count FROM public.admin_wordle_words WHERE id = (SELECT day1_id FROM t)),
    3, 'answered_count counts the word''s submissions'
);
SELECT is(
    (SELECT correct_count FROM public.admin_wordle_words WHERE id = (SELECT day1_id FROM t)),
    2, 'correct_count counts the word''s correct submissions'
);
SELECT is(
    pg_temp.edit_day1('ADMISSIONS', '{10}', 'A way in', false)->>'status',
    'updated', 'a hint-only edit is allowed after answers'
);
SELECT is(
    pg_temp.edit_day1('ADMISSIONS', '{5,5}', 'A way in', false)->>'status',
    'updated', 'a pattern-only edit (same letters) is allowed after answers'
);

SELECT is(
    pg_temp.edit_day1('ADMISSION', '{9}', 'A way in', false),
    '{"status":"needs_confirmation","answeredCount":3}'::jsonb,
    'changing the letters after answers needs confirmation'
);
SELECT is(
    (SELECT answer FROM public.wordle_words WHERE id = (SELECT day1_id FROM t)),
    'ADMISSIONS', 'a refused edit changes nothing'
);

CREATE TEMP TABLE before_unchanged AS SELECT pg_temp.audit_count() AS n;
SELECT is(
    pg_temp.edit_day1('ADMISSIONS', '{5,5}', 'A way in', false)->>'status',
    'unchanged', 'resending the stored values is unchanged'
);
SELECT is(
    pg_temp.audit_count(), (SELECT n FROM before_unchanged),
    'an unchanged edit writes no audit entry'
);
SELECT is(
    public.admin_update_wordle_word(
        t.admin_id, t.day1_id, NULL, NULL, NULL, NULL, NULL, false)->>'status',
    'unchanged', 'NULL arguments keep the stored values'
) FROM t;
SELECT is(
    public.admin_update_wordle_word(
        t.admin_id, t.day1_id, NULL, NULL, NULL, NULL, t.day1_opens - interval '1 hour', false)->>'status',
    'invalid_window', 'a closing time before the stored opening time is invalid_window'
) FROM t;

SELECT is(
    (pg_temp.edit_day1('ADMISSION', '{9}', 'A way in', true)->>'regradedCount')::integer,
    3, 'a confirmed edit changes the answer and regrades every affected submission'
);
SELECT results_eq(
    $$ SELECT guess, is_correct FROM public.wordle_submissions
       WHERE word_id = (SELECT day1_id FROM t) ORDER BY camper_id $$,
    $$ VALUES ('ADMISSIONS', false), ('ADMISSION', true), ('ADMISSIONS', false) $$,
    'submissions are regraded against the new answer'
);

-- ---------------------------------------------------------------- bonus regrade
INSERT INTO public.wordle_bonus_guesses (id, camper_id, house_id, guess, is_correct, created_at)
VALUES
    ('44444444-4444-4444-8444-444444440211', '33333333-3333-4333-8333-333333330211', '11111111-1111-4111-8111-111111110211', 'ITIMSKIBIDX', false, '2026-12-24T19:00:00+07'),
    ('44444444-4444-4444-8444-444444440212', '33333333-3333-4333-8333-333333330211', '11111111-1111-4111-8111-111111110211', 'ITIMSKIBIDI', true, '2026-12-24T19:01:00+07'),
    ('44444444-4444-4444-8444-444444440213', '33333333-3333-4333-8333-333333330212', '11111111-1111-4111-8111-111111110211', 'ITIMSKIBIDX', false, '2026-12-24T19:02:00+07');
INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id)
VALUES ('33333333-3333-4333-8333-333333330211', '11111111-1111-4111-8111-111111110211', '44444444-4444-4444-8444-444444440212');

SELECT is(
    (SELECT answered_count FROM public.admin_wordle_words WHERE kind = 'bonus'),
    2, 'the bonus answered_count counts campers who guessed, not guesses'
);
SELECT is(
    public.admin_update_wordle_word(
        t.admin_id, t.bonus_id, 'ITIMSKIBIDX', '{4,7}', NULL, NULL, NULL, false)->>'status',
    'needs_confirmation', 'the bonus word also needs confirmation once guessed'
) FROM t;
SELECT is(
    (public.admin_update_wordle_word(
        t.admin_id, t.bonus_id, 'ITIMSKIBIDX', '{4,7}', NULL, NULL, NULL, true)->>'regradedCount')::integer,
    3, 'confirming the edit regrades every bonus guess'
) FROM t;
SELECT results_eq(
    $$ SELECT camper_id, guess_id FROM public.wordle_bonus_solves ORDER BY camper_id $$,
    $$ VALUES
        ('33333333-3333-4333-8333-333333330211'::uuid, '44444444-4444-4444-8444-444444440211'::uuid),
        ('33333333-3333-4333-8333-333333330212'::uuid, '44444444-4444-4444-8444-444444440213'::uuid) $$,
    'bonus solves are rebuilt from each camper''s first correct guess'
);
SELECT is(
    (SELECT correct_count FROM public.admin_wordle_words WHERE kind = 'bonus'),
    2, 'the bonus correct_count counts solves'
);

-- ---------------------------------------------------------------- summary
SELECT is(
    (SELECT jsonb_build_object(
                'members', members, 'answered', campers_answered,
                'day1', days->0, 'bonus', bonus_solves)
     FROM public.admin_wordle_house_summary
     WHERE house_id = '11111111-1111-4111-8111-111111110211'),
    '{"members":2,"answered":2,"day1":{"day":1,"answered":2,"correct":1},"bonus":2}'::jsonb,
    'summary counts active campers only, by current house'
);

SELECT * FROM finish();
ROLLBACK;
