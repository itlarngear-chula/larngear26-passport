BEGIN;

SELECT plan(18);

-- ---------------------------------------------------------------- fixture
-- Hand-verified (rolled back at the end):
--
--   House A: A1-A4 active (members 4), A5 deactivated
--     Day 1: A1 A2 A3 correct, A4 wrong, A5 correct (deactivated: not counted) -> 3
--     Day 2: A1 correct                                                        -> 1
--     Day 3: nobody                                                            -> 0
--     Bonus: A1 solved, A5 solved (deactivated: not counted)                   -> 1
--   House B: B1-B3 active (members 3)
--     Day 1: B1 -> 1   Day 2: B1 B2 -> 2   Day 3: B1 B2 B3 -> 3   Bonus: 0
--   House C: no members, no answers -> zeros
--   A Day 4 word answered correctly by A1 is ignored.
--
-- Gear (10,000 x correct / members, nearest 100):
--   A: 7,500 + 2,500 + 0 = 10,000     B: 3,300 + 6,700 + 10,000 = 20,000
DELETE FROM public.wordle_bonus_solves WHERE true;
DELETE FROM public.wordle_bonus_guesses WHERE true;
DELETE FROM public.wordle_submissions WHERE true;
DELETE FROM public.wordle_words WHERE true;

INSERT INTO public.houses (id, name) VALUES
    ('11111111-1111-4111-8111-11111111212a', 'Wordle Gear house A'),
    ('11111111-1111-4111-8111-11111111212b', 'Wordle Gear house B'),
    ('11111111-1111-4111-8111-11111111212c', 'Wordle Gear house C');

INSERT INTO public.campers (id, lg_id, first_name, house_id, deactivated_at)
SELECT id::uuid, 'LG-PGTAP-WG-' || label, label, house::uuid, gone
FROM (VALUES
    ('33333333-3333-4333-8333-3333333321a1', 'A1', '11111111-1111-4111-8111-11111111212a', NULL::timestamptz),
    ('33333333-3333-4333-8333-3333333321a2', 'A2', '11111111-1111-4111-8111-11111111212a', NULL),
    ('33333333-3333-4333-8333-3333333321a3', 'A3', '11111111-1111-4111-8111-11111111212a', NULL),
    ('33333333-3333-4333-8333-3333333321a4', 'A4', '11111111-1111-4111-8111-11111111212a', NULL),
    ('33333333-3333-4333-8333-3333333321a5', 'A5', '11111111-1111-4111-8111-11111111212a', now()),
    ('33333333-3333-4333-8333-3333333321b1', 'B1', '11111111-1111-4111-8111-11111111212b', NULL),
    ('33333333-3333-4333-8333-3333333321b2', 'B2', '11111111-1111-4111-8111-11111111212b', NULL),
    ('33333333-3333-4333-8333-3333333321b3', 'B3', '11111111-1111-4111-8111-11111111212b', NULL)
) AS v(id, label, house, gone);

INSERT INTO public.wordle_words (id, kind, day, answer, pattern, opens_at, closes_at) VALUES
    ('44444444-4444-4444-8444-4444444421d1', 'daily', 1, 'AAA', '{3}', '2026-12-22T18:00:00+07', '2026-12-22T23:59:00+07'),
    ('44444444-4444-4444-8444-4444444421d2', 'daily', 2, 'BBB', '{3}', '2026-12-23T18:00:00+07', '2026-12-23T23:59:00+07'),
    ('44444444-4444-4444-8444-4444444421d3', 'daily', 3, 'CCC', '{3}', '2026-12-24T18:00:00+07', '2026-12-24T23:59:00+07'),
    ('44444444-4444-4444-8444-4444444421d4', 'daily', 4, 'DDD', '{3}', '2026-12-25T18:00:00+07', '2026-12-25T23:59:00+07'),
    ('44444444-4444-4444-8444-4444444421b0', 'bonus', NULL, 'XYZ', '{3}', '2026-12-22T18:00:00+07', '2026-12-24T23:59:00+07');

-- submissions.house_id is the house at submission time; the view uses the current one.
INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
SELECT c.id, c.house_id, ('44444444-4444-4444-8444-4444444421d' || v.day)::uuid, v.guess, v.ok
FROM (VALUES
    ('A1', 1, 'AAA', true), ('A2', 1, 'AAA', true), ('A3', 1, 'AAA', true),
    ('A4', 1, 'AAX', false), ('A5', 1, 'AAA', true), ('B1', 1, 'AAA', true),
    ('A1', 2, 'BBB', true), ('B1', 2, 'BBB', true), ('B2', 2, 'BBB', true),
    ('B3', 2, 'BBX', false),
    ('B1', 3, 'CCC', true), ('B2', 3, 'CCC', true), ('B3', 3, 'CCC', true),
    ('A4', 3, 'CCX', false),
    ('A1', 4, 'DDD', true)
) AS v(label, day, guess, ok)
JOIN public.campers c ON c.lg_id = 'LG-PGTAP-WG-' || v.label;

INSERT INTO public.wordle_bonus_guesses (id, camper_id, house_id, guess, is_correct)
SELECT ('55555555-5555-4555-8555-5555555521' || lower(v.label))::uuid, c.id, c.house_id, 'XYZ', true
FROM (VALUES ('A1'), ('A5')) AS v(label)
JOIN public.campers c ON c.lg_id = 'LG-PGTAP-WG-' || v.label;
INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id)
SELECT g.camper_id, g.house_id, g.id FROM public.wordle_bonus_guesses g;

-- ---------------------------------------------------------------- shape and access
SELECT has_view('public', 'wordle_gear_stats', 'wordle_gear_stats exists');
SELECT columns_are(
    'public', 'wordle_gear_stats',
    ARRAY['house_id', 'day', 'correct_campers', 'bonus_solvers'],
    'exposes only house-level counts, no camper columns'
);
SELECT is(
    (SELECT pg_typeof(day)::text || ',' || pg_typeof(correct_campers)::text || ','
            || pg_typeof(bonus_solvers)::text
     FROM public.wordle_gear_stats LIMIT 1),
    'integer,integer,integer',
    'day and counts are integers, as gear_game_inputs() expects'
);
SELECT ok(
    NOT has_table_privilege('anon', 'public.wordle_gear_stats', 'SELECT')
    AND NOT has_table_privilege('authenticated', 'public.wordle_gear_stats', 'SELECT')
    AND NOT has_table_privilege('service_role', 'public.wordle_gear_stats', 'SELECT'),
    'no client or API role can read the view'
);

-- ---------------------------------------------------------------- counts
SELECT results_eq(
    $$ SELECT h.name, s.day, s.correct_campers, s.bonus_solvers
       FROM public.wordle_gear_stats s JOIN public.houses h ON h.id = s.house_id
       WHERE h.name LIKE 'Wordle Gear house %' ORDER BY h.name, s.day $$,
    $$ VALUES
        ('Wordle Gear house A'::text, 1, 3, 1), ('Wordle Gear house A', 2, 1, 1), ('Wordle Gear house A', 3, 0, 1),
        ('Wordle Gear house B', 1, 1, 0), ('Wordle Gear house B', 2, 2, 0), ('Wordle Gear house B', 3, 3, 0),
        ('Wordle Gear house C', 1, 0, 0), ('Wordle Gear house C', 2, 0, 0), ('Wordle Gear house C', 3, 0, 0) $$,
    'matches the hand-verified fixture; a house with no answers is zeros'
);
SELECT is(
    (SELECT count(*) FROM public.wordle_gear_stats),
    (SELECT count(*) * 3 FROM public.houses),
    'every house has exactly one row for each of Days 1-3'
);
SELECT is_empty(
    $$ SELECT 1 FROM public.wordle_gear_stats WHERE day NOT IN (1, 2, 3) $$,
    'a Day 4 word never appears'
);

-- A correction is reflected immediately (e.g. an Admin regrade).
UPDATE public.wordle_submissions SET is_correct = true
WHERE camper_id = '33333333-3333-4333-8333-3333333321a4'
  AND word_id = '44444444-4444-4444-8444-4444444421d1';
SELECT is(
    (SELECT correct_campers FROM public.wordle_gear_stats
     WHERE house_id = '11111111-1111-4111-8111-11111111212a' AND day = 1),
    4, 'counts reflect the latest stored answers'
);
UPDATE public.wordle_submissions SET is_correct = false
WHERE camper_id = '33333333-3333-4333-8333-3333333321a4'
  AND word_id = '44444444-4444-4444-8444-4444444421d1';

-- ---------------------------------------------------------------- Gear (IT-204)
-- Runs the real gear_game_inputs() / apply_gear_game_targets() when IT-204 is
-- installed, computing targets with the same rule as src/lib/gear/formulas.ts.
CREATE FUNCTION pg_temp.wordle_targets(p_house uuid, p_inputs jsonb)
RETURNS jsonb LANGUAGE sql AS $$
    SELECT jsonb_agg(jsonb_build_object(
        'source', 'wordle_daily', 'ref', 'day-' || d.day,
        'target', CASE WHEN m.members = 0 THEN 0 ELSE least(
            cap,
            ((2 * cap * coalesce(w.correct, 0) + m.members * step) / (2 * m.members * step)) * step
        ) END
    ) ORDER BY d.day)
    FROM generate_series(1, 3) AS d(day)
    CROSS JOIN LATERAL (
        SELECT (p_inputs->'config'->>'wordle_daily_cap')::bigint AS cap,
               (p_inputs->'config'->>'rounding_step')::bigint AS step
    ) c
    CROSS JOIN LATERAL (
        SELECT (h->>'members')::bigint AS members FROM jsonb_array_elements(p_inputs->'houses') h
        WHERE (h->>'house_id')::uuid = p_house
    ) m
    LEFT JOIN LATERAL (
        SELECT (r->>'correct_campers')::bigint AS correct FROM jsonb_array_elements(p_inputs->'wordle') r
        WHERE (r->>'house_id')::uuid = p_house AND (r->>'day')::integer = d.day
    ) w ON true;
$$;

-- One recalculation pass for a house; returns how many ledger entries it posted.
CREATE FUNCTION pg_temp.run_wordle_gear(p_house uuid)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
    inputs jsonb := public.gear_game_inputs();
BEGIN
    RETURN (public.apply_gear_game_targets(
        p_house,
        (SELECT (h->>'revision')::bigint FROM jsonb_array_elements(inputs->'houses') h
         WHERE (h->>'house_id')::uuid = p_house),
        inputs->'config',
        pg_temp.wordle_targets(p_house, inputs)
    )->>'changed')::integer;
END;
$$;

CREATE FUNCTION pg_temp.wordle_gear(p_house uuid)
RETURNS bigint[] LANGUAGE sql AS $$
    SELECT array_agg(public.gear_source_total(p_house, 'wordle_daily', 'day-' || d) ORDER BY d)
    FROM generate_series(1, 3) AS d;
$$;

CREATE FUNCTION pg_temp.gear_checks()
RETURNS SETOF text LANGUAGE plpgsql AS $$
DECLARE
    a uuid := '11111111-1111-4111-8111-11111111212a';
    b uuid := '11111111-1111-4111-8111-11111111212b';
    c uuid := '11111111-1111-4111-8111-11111111212c';
    config public.gear_config;
BEGIN
    IF to_regprocedure('public.apply_gear_game_targets(uuid, bigint, jsonb, jsonb)') IS NULL
       OR to_regprocedure('public.gear_game_inputs()') IS NULL THEN
        RETURN NEXT skip('IT-204 Gear recalculation is not installed in this database', 10);
        RETURN;
    END IF;

    -- Pin the camp rules from IT-204 (Days 1-3, 10,000 a day, nearest 100).
    UPDATE public.gear_config SET wordle_daily_cap = 10000, rounding_step = 100,
        mini_game_total_cap = 135000, gear_days = ARRAY[1, 2, 3] WHERE singleton;
    SELECT * INTO config FROM public.gear_config WHERE singleton;

    RETURN NEXT ok(
        EXISTS (SELECT 1 FROM jsonb_array_elements(public.gear_game_inputs()->'wordle') r
                WHERE (r->>'house_id')::uuid = b AND (r->>'day')::integer = 3
                  AND (r->>'correct_campers')::integer = 3),
        'gear_game_inputs() picks up the Wordle source, Day 3 included'
    );

    RETURN NEXT is(pg_temp.run_wordle_gear(a), 2, 'house A: first run posts Day 1 and Day 2');
    RETURN NEXT is(pg_temp.wordle_gear(a), ARRAY[7500, 2500, 0]::bigint[],
        'house A Gear = 10,000 x 3/4, 1/4, 0/4');
    RETURN NEXT is(pg_temp.run_wordle_gear(b), 3, 'house B: first run posts Days 1-3');
    RETURN NEXT is(pg_temp.wordle_gear(b), ARRAY[3300, 6700, 10000]::bigint[],
        'house B Gear = 10,000 x 1/3, 2/3, 3/3 (Day 3 awards Gear)');
    RETURN NEXT is(pg_temp.run_wordle_gear(c), 0, 'house C with no answers posts nothing');

    RETURN NEXT is(pg_temp.run_wordle_gear(a) + pg_temp.run_wordle_gear(b), 0,
        're-running the job posts nothing');
    RETURN NEXT is(
        (SELECT sum(t) FROM unnest(pg_temp.wordle_gear(a) || pg_temp.wordle_gear(b)) t),
        30000::numeric, 're-running the job does not change the totals'
    );

    -- Correction: A4's Day 1 answer is regraded to correct (4/4).
    UPDATE public.wordle_submissions SET is_correct = true
    WHERE camper_id = '33333333-3333-4333-8333-3333333321a4'
      AND word_id = '44444444-4444-4444-8444-4444444421d1';
    RETURN NEXT is(pg_temp.run_wordle_gear(a), 1, 'after a correction only the changed day is posted');
    RETURN NEXT is(pg_temp.wordle_gear(a), ARRAY[10000, 2500, 0]::bigint[],
        'the re-run posts the difference (+2,500) and leaves other days alone');
END;
$$;

SELECT * FROM pg_temp.gear_checks();

SELECT * FROM finish();
ROLLBACK;
