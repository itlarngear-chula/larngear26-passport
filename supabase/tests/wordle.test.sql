BEGIN;

SELECT plan(19);

-- Fixtures (rolled back at the end)
INSERT INTO public.houses (id, name)
VALUES ('11111111-1111-4111-8111-111111111209', 'Wordle test house');

INSERT INTO public.campers (id, lg_id, first_name, house_id)
VALUES (
    '33333333-3333-4333-8333-333333333209',
    'LG-PGTAP-WORDLE',
    'Tester',
    '11111111-1111-4111-8111-111111111209'
);

-- Reuse seeded words if the seed already ran; otherwise insert them.
INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
VALUES
    ('daily', 3, 'SEEYOUATCU', '{3,3,2,2}', '2026-12-24T18:00:00+07', '2026-12-24T23:59:00+07'),
    ('bonus', NULL, 'ITIMSKIBIDI', '{4,7}', '2026-12-22T18:00:00+07', '2026-12-24T23:59:00+07')
ON CONFLICT (kind, day) DO NOTHING;

CREATE TEMP TABLE w AS
SELECT
    (SELECT id FROM public.wordle_words WHERE kind = 'daily' AND day = 3) AS daily_id,
    (SELECT id FROM public.wordle_words WHERE kind = 'bonus') AS bonus_id;

-- ---------------------------------------------------------------- tables
SELECT has_table('public', 'wordle_words', 'wordle_words exists');
SELECT has_table('public', 'wordle_submissions', 'wordle_submissions exists');
SELECT has_table('public', 'wordle_bonus_guesses', 'wordle_bonus_guesses exists');
SELECT has_table('public', 'wordle_bonus_solves', 'wordle_bonus_solves exists');
SELECT has_index(
    'public', 'wordle_submissions', 'idx_wordle_submissions_house_word',
    ARRAY['house_id', 'word_id'],
    'house totals index on (house_id, word_id)'
);

-- ---------------------------------------------------------------- wordle_words
SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'OTHER', '{5}', now(), now() + interval '1 day') $$,
    '23505', NULL, 'rejects a second word for the same day'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('bonus', NULL, 'OTHER', '{5}', now(), now() + interval '1 day') $$,
    '23505', NULL, 'rejects a second bonus word'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 5, 'WORD', '{4}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects day 5'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('bonus', 1, 'WORD', '{4}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects a bonus word with a day'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'SEE YOU', '{3,3}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects spaces in answer'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'seeyou', '{3,3}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects lowercase answer'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'SEEYOU', '{3,2}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects a pattern that does not add up to the answer'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'SEEYOU', '{6,0}', now(), now() + interval '1 day') $$,
    '23514', NULL, 'rejects a zero word length'
);

SELECT throws_ok(
    $$ INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
       VALUES ('daily', 3, 'WORD', '{4}', now(), now()) $$,
    '23514', NULL, 'rejects closes_at not after opens_at'
);

-- ---------------------------------------------------------------- submissions
SELECT lives_ok(
    format(
        $$ INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
           VALUES ('33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', %L, 'SEEYOUATCU', true) $$,
        (SELECT daily_id FROM w)
    ),
    'accepts the first daily submission'
);

SELECT throws_ok(
    format(
        $$ INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
           VALUES ('33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', %L, 'WRONGWRONG', false) $$,
        (SELECT daily_id FROM w)
    ),
    '23505', NULL, 'rejects a second submission for the same word'
);

SELECT throws_ok(
    format(
        $$ INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
           VALUES ('33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', %L, 'ITIMSKIBIDI', true) $$,
        (SELECT bonus_id FROM w)
    ),
    '23514', NULL, 'rejects a submission for the bonus word'
);

-- ---------------------------------------------------------------- bonus
INSERT INTO public.wordle_bonus_guesses (id, camper_id, house_id, guess, is_correct)
VALUES
    ('55555555-5555-4555-8555-555555555201', '33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', 'ITIMSKIBIDA', false),
    ('55555555-5555-4555-8555-555555555202', '33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', 'ITIMSKIBIDI', true),
    ('55555555-5555-4555-8555-555555555203', '33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', 'ITIMSKIBIDI', true);

INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id)
VALUES ('33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', '55555555-5555-4555-8555-555555555202');

SELECT throws_ok(
    $$ INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id)
       VALUES ('33333333-3333-4333-8333-333333333209', '11111111-1111-4111-8111-111111111209', '55555555-5555-4555-8555-555555555203') $$,
    '23505', NULL, 'rejects a second bonus solve for the same camper'
);

-- ---------------------------------------------------------------- access
SELECT ok(
    NOT has_table_privilege('anon', 'public.wordle_words', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.wordle_words', 'SELECT'),
    'clients cannot read wordle_words (answers stay hidden)'
);

SELECT * FROM finish();
ROLLBACK;
