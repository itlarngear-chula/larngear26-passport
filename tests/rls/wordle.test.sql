-- RLS tests for the Wordle tables (IT-12-BE-05 / IT-213). Local database only:
--   pnpm supabase test db tests/rls/wordle.test.sql
--
-- Campers sign in with an opaque cookie, so the API (service_role) is the only
-- way in. Own-row scoping and hint timing are the API's job and are covered in
-- tests/wordle-api.test.ts; here every direct client is denied.
BEGIN;

SELECT plan(158);

-- Fixtures (rolled back) -----------------------------------------------------

INSERT INTO auth.users (id, email) VALUES
    ('22222222-2222-4222-8222-222222222501', 'rls-wordle-camper-a@example.com'),
    ('22222222-2222-4222-8222-222222222502', 'rls-wordle-camper-b@example.com'),
    ('22222222-2222-4222-8222-222222222503', 'rls-wordle-staff@example.com'),
    ('22222222-2222-4222-8222-222222222504', 'rls-wordle-super@example.com');

INSERT INTO public.houses (id, name)
VALUES ('11111111-1111-4111-8111-111111111213', 'RLS Wordle house');

INSERT INTO public.campers (id, lg_id, auth_user_id, house_id) VALUES
    ('33333333-3333-4333-8333-333333333501', 'RLS-WORDLE-A',
     '22222222-2222-4222-8222-222222222501', '11111111-1111-4111-8111-111111111213'),
    ('33333333-3333-4333-8333-333333333502', 'RLS-WORDLE-B',
     '22222222-2222-4222-8222-222222222502', '11111111-1111-4111-8111-111111111213');

INSERT INTO public.admins (id, auth_user_id, role) VALUES
    ('44444444-4444-4444-8444-444444444503', '22222222-2222-4222-8222-222222222503', 'staff'),
    ('44444444-4444-4444-8444-444444444504', '22222222-2222-4222-8222-222222222504', 'super_admin');

-- Reuse seeded words if the seed already ran.
INSERT INTO public.wordle_words (kind, day, answer, pattern, hint, opens_at, closes_at) VALUES
    ('daily', 1, 'LARNGEAR', '{8}', 'camp', '2026-12-22T18:00:00+07', '2026-12-22T23:59:00+07'),
    ('daily', 2, 'PASSPORT', '{8}', NULL, '2026-12-23T18:00:00+07', '2026-12-23T23:59:00+07'),
    ('bonus', NULL, 'SKIBIDI', '{7}', NULL, '2026-12-22T18:00:00+07', '2026-12-24T23:59:00+07')
ON CONFLICT (kind, day) DO NOTHING;

CREATE TEMP TABLE w AS
SELECT
    (SELECT id FROM public.wordle_words WHERE kind = 'daily' AND day = 1) AS day1,
    (SELECT id FROM public.wordle_words WHERE kind = 'daily' AND day = 2) AS day2,
    (SELECT id FROM public.wordle_words WHERE kind = 'bonus') AS bonus,
    (SELECT answer FROM public.wordle_words WHERE kind = 'daily' AND day = 1) AS day1_answer;

-- Camper A and camper B each answered Day 1 and solved the bonus.
INSERT INTO public.wordle_submissions (id, camper_id, house_id, word_id, guess, is_correct)
SELECT v.id, v.camper_id, '11111111-1111-4111-8111-111111111213', w.day1, 'WRONG', false
FROM w, (VALUES
    ('55555555-5555-4555-8555-555555555501'::uuid, '33333333-3333-4333-8333-333333333501'::uuid),
    ('55555555-5555-4555-8555-555555555502'::uuid, '33333333-3333-4333-8333-333333333502'::uuid)
) AS v(id, camper_id);

INSERT INTO public.wordle_bonus_guesses (id, camper_id, house_id, guess, is_correct) VALUES
    ('66666666-6666-4666-8666-666666666501', '33333333-3333-4333-8333-333333333501',
     '11111111-1111-4111-8111-111111111213', 'SKIBIDI', true),
    ('66666666-6666-4666-8666-666666666502', '33333333-3333-4333-8333-333333333502',
     '11111111-1111-4111-8111-111111111213', 'SKIBIDI', true);

INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id) VALUES
    ('33333333-3333-4333-8333-333333333501', '11111111-1111-4111-8111-111111111213',
     '66666666-6666-4666-8666-666666666501'),
    ('33333333-3333-4333-8333-333333333502', '11111111-1111-4111-8111-111111111213',
     '66666666-6666-4666-8666-666666666502');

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

-- Schema ---------------------------------------------------------------------

SELECT ok(
    (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
        'public.wordle_words'::regclass, 'public.wordle_submissions'::regclass,
        'public.wordle_bonus_guesses'::regclass, 'public.wordle_bonus_solves'::regclass)),
    'RLS is enabled on all four Wordle tables');

SELECT policies_are('public', 'wordle_words', ARRAY['wordle_words_deny_clients'],
    'wordle_words has only the client deny policy');
SELECT policies_are('public', 'wordle_submissions', ARRAY['wordle_submissions_deny_clients'],
    'wordle_submissions has only the client deny policy');
SELECT policies_are('public', 'wordle_bonus_guesses', ARRAY['wordle_bonus_guesses_deny_clients'],
    'wordle_bonus_guesses has only the client deny policy');
SELECT policies_are('public', 'wordle_bonus_solves', ARRAY['wordle_bonus_solves_deny_clients'],
    'wordle_bonus_solves has only the client deny policy');

SELECT is_empty($$
    SELECT polname FROM pg_policy
    WHERE polrelid IN (
        'public.wordle_words'::regclass, 'public.wordle_submissions'::regclass,
        'public.wordle_bonus_guesses'::regclass, 'public.wordle_bonus_solves'::regclass)
      AND (polpermissive
           OR polcmd <> '*'
           OR pg_get_expr(polqual, polrelid) <> 'false'
           OR pg_get_expr(polwithcheck, polrelid) <> 'false'
           OR NOT polroles @> ARRAY['anon'::regrole, 'authenticated'::regrole]::oid[])
$$, 'every Wordle policy is RESTRICTIVE, FOR ALL, false/false, for anon and authenticated');

SELECT is_empty($$
    SELECT grantee, table_name, privilege_type FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name IN ('wordle_words', 'wordle_submissions', 'wordle_bonus_guesses',
          'wordle_bonus_solves', 'admin_wordle_words', 'admin_wordle_house_summary',
          'wordle_gear_stats')
      AND grantee IN ('PUBLIC', 'anon', 'authenticated')
$$, 'no client role has a table privilege on a Wordle table or view');

SELECT is_empty($$
    SELECT grantee, table_name, column_name FROM information_schema.column_privileges
    WHERE table_schema = 'public' AND table_name LIKE '%wordle%'
      AND grantee IN ('PUBLIC', 'anon', 'authenticated')
$$, 'no client role has a column privilege (e.g. on answer) on a Wordle table or view');

SELECT is_empty($$
    SELECT r.rolname, p.proname
    FROM pg_proc p CROSS JOIN pg_roles r
    WHERE p.oid IN (
        'public.admin_update_wordle_word(uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean)'::regprocedure,
        'public.wordle_submissions_require_daily()'::regprocedure)
      AND r.rolname IN ('anon', 'authenticated')
      AND has_function_privilege(r.oid, p.oid, 'EXECUTE')
$$, 'no client role can execute the Wordle Admin or trigger functions');

SELECT is_empty($$
    SELECT pubname, tablename FROM pg_publication_tables
    WHERE schemaname = 'public' AND tablename LIKE 'wordle%'
$$, 'no Wordle table is published to Realtime');

-- Every direct operation a client could try. Each must raise permission denied;
-- an empty result would mean that a grant remains.
CREATE TEMP TABLE blocked (id int, operation text, statement text);
INSERT INTO blocked
SELECT v.id, v.operation, v.statement FROM w, LATERAL (VALUES
    (1, 'read words', 'SELECT * FROM public.wordle_words'),
    (2, 'read any answer', 'SELECT answer FROM public.wordle_words'),
    (3, 'read an open word''s answer',
        format('SELECT answer FROM public.wordle_words WHERE id = %L', w.day1)),
    (4, 'read hints directly', 'SELECT id, hint FROM public.wordle_words'),
    (5, 'insert a word', $$INSERT INTO public.wordle_words
        (kind, day, answer, pattern, opens_at, closes_at)
        VALUES ('daily', 3, 'X', '{1}', now(), now() + interval '1 day')$$),
    (6, 'change an answer', $$UPDATE public.wordle_words SET answer = 'X', pattern = '{1}'$$),
    (7, 'change a hint', $$UPDATE public.wordle_words SET hint = 'x'$$),
    (8, 'delete words', 'DELETE FROM public.wordle_words'),
    (9, 'truncate words', 'TRUNCATE public.wordle_words CASCADE'),
    (10, 'read submissions', 'SELECT * FROM public.wordle_submissions'),
    (11, 'read another camper''s submission', $$SELECT * FROM public.wordle_submissions
        WHERE camper_id = '33333333-3333-4333-8333-333333333502'$$),
    (12, 'read their own submission directly', $$SELECT * FROM public.wordle_submissions
        WHERE camper_id = '33333333-3333-4333-8333-333333333501'$$),
    (13, 'insert a submission', format($$INSERT INTO public.wordle_submissions
        (camper_id, house_id, word_id, guess, is_correct)
        VALUES ('33333333-3333-4333-8333-333333333501',
                '11111111-1111-4111-8111-111111111213', %L, 'X', true)$$, w.day2)),
    (14, 'mark a submission correct', 'UPDATE public.wordle_submissions SET is_correct = true'),
    (15, 'delete submissions', 'DELETE FROM public.wordle_submissions'),
    (16, 'truncate submissions', 'TRUNCATE public.wordle_submissions'),
    (17, 'read bonus guesses', 'SELECT * FROM public.wordle_bonus_guesses'),
    (18, 'read another camper''s bonus guesses', $$SELECT guess FROM public.wordle_bonus_guesses
        WHERE camper_id = '33333333-3333-4333-8333-333333333502'$$),
    (19, 'insert a bonus guess', $$INSERT INTO public.wordle_bonus_guesses
        (camper_id, house_id, guess, is_correct)
        VALUES ('33333333-3333-4333-8333-333333333501',
                '11111111-1111-4111-8111-111111111213', 'X', true)$$),
    (20, 'update bonus guesses', 'UPDATE public.wordle_bonus_guesses SET is_correct = true'),
    (21, 'delete bonus guesses', 'DELETE FROM public.wordle_bonus_guesses'),
    (22, 'truncate bonus guesses', 'TRUNCATE public.wordle_bonus_guesses CASCADE'),
    (23, 'read bonus solves', 'SELECT * FROM public.wordle_bonus_solves'),
    (24, 'insert a bonus solve', $$INSERT INTO public.wordle_bonus_solves
        (camper_id, house_id, guess_id)
        VALUES ('33333333-3333-4333-8333-333333333501',
                '11111111-1111-4111-8111-111111111213',
                '66666666-6666-4666-8666-666666666502')$$),
    (25, 'update bonus solves', 'UPDATE public.wordle_bonus_solves SET solved_at = now()'),
    (26, 'delete bonus solves', 'DELETE FROM public.wordle_bonus_solves'),
    (27, 'truncate bonus solves', 'TRUNCATE public.wordle_bonus_solves'),
    (28, 'read admin_wordle_words (answers)', 'SELECT * FROM public.admin_wordle_words'),
    (29, 'read admin_wordle_house_summary', 'SELECT * FROM public.admin_wordle_house_summary'),
    (30, 'read wordle_gear_stats', 'SELECT * FROM public.wordle_gear_stats'),
    (31, 'call admin_update_wordle_word', format($$SELECT public.admin_update_wordle_word(
        '44444444-4444-4444-8444-444444444504', %L, 'X', '{1}', NULL,
        now(), now() + interval '1 day', true)$$, w.day1))
) AS v(id, operation, statement);
GRANT SELECT ON blocked, w TO anon, authenticated, service_role;

-- Blocked clients ------------------------------------------------------------

SELECT pg_temp.sign_in('anon', NULL);
SELECT throws_ok(statement, '42501', NULL, 'anon cannot ' || operation) FROM blocked ORDER BY id;
RESET ROLE;

SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222501');
SELECT throws_ok(statement, '42501', NULL, 'camper cannot ' || operation) FROM blocked ORDER BY id;
RESET ROLE;

-- Admins use the API (wordle.manage); their own JWT gives no direct access.
SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222503');
SELECT throws_ok(statement, '42501', NULL, 'staff cannot directly ' || operation)
FROM blocked ORDER BY id;
RESET ROLE;

SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222504');
SELECT throws_ok(statement, '42501', NULL, 'super_admin cannot directly ' || operation)
FROM blocked ORDER BY id;
RESET ROLE;

-- RLS as the second layer: an accidental grant, or an accidental permissive
-- policy, still exposes nothing and admits no write ---------------------------

GRANT ALL ON public.wordle_words, public.wordle_submissions,
    public.wordle_bonus_guesses, public.wordle_bonus_solves TO anon, authenticated;
CREATE POLICY oops_words ON public.wordle_words FOR ALL TO anon, authenticated
    USING (true) WITH CHECK (true);
CREATE POLICY oops_submissions ON public.wordle_submissions FOR ALL TO anon, authenticated
    USING (true) WITH CHECK (true);
CREATE POLICY oops_guesses ON public.wordle_bonus_guesses FOR ALL TO anon, authenticated
    USING (true) WITH CHECK (true);
CREATE POLICY oops_solves ON public.wordle_bonus_solves FOR ALL TO anon, authenticated
    USING (true) WITH CHECK (true);

-- The daily-word trigger would otherwise reject the insert first (the camper
-- cannot see wordle_words); disable it so the RLS check itself is what fails.
ALTER TABLE public.wordle_submissions DISABLE TRIGGER trg_wordle_submissions_require_daily;

SELECT pg_temp.sign_in('authenticated', '22222222-2222-4222-8222-222222222501');
SELECT is_empty('SELECT answer FROM public.wordle_words',
    'RLS hides every answer despite a grant and a permissive policy');
SELECT is_empty('SELECT 1 FROM public.wordle_submissions',
    'RLS hides all submissions despite a grant and a permissive policy');
SELECT is_empty('SELECT 1 FROM public.wordle_bonus_guesses',
    'RLS hides all bonus guesses despite a grant and a permissive policy');
SELECT is_empty('SELECT 1 FROM public.wordle_bonus_solves',
    'RLS hides all bonus solves despite a grant and a permissive policy');
SELECT throws_ok(
    (SELECT format($$INSERT INTO public.wordle_submissions
        (camper_id, house_id, word_id, guess, is_correct)
        VALUES ('33333333-3333-4333-8333-333333333501',
                '11111111-1111-4111-8111-111111111213', %L, 'X', true)$$, day2) FROM w),
    '42501', 'new row violates row-level security policy "wordle_submissions_deny_clients" for table "wordle_submissions"',
    'RLS blocks a camper inserting their own submission despite a grant');
SELECT throws_ok(
    $$INSERT INTO public.wordle_bonus_guesses (camper_id, house_id, guess, is_correct)
      VALUES ('33333333-3333-4333-8333-333333333501',
              '11111111-1111-4111-8111-111111111213', 'X', true)$$,
    '42501', 'new row violates row-level security policy "wordle_bonus_guesses_deny_clients" for table "wordle_bonus_guesses"',
    'RLS blocks a camper inserting a bonus guess despite a grant');
SELECT throws_ok(
    $$INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
      VALUES ('daily', 3, 'X', '{1}', now(), now() + interval '1 day')$$,
    '42501', 'new row violates row-level security policy "wordle_words_deny_clients" for table "wordle_words"',
    'RLS blocks a camper inserting a word despite a grant');
SELECT is_empty($$UPDATE public.wordle_submissions SET is_correct = true RETURNING id$$,
    'RLS lets a camper change no submission despite a grant');
SELECT is_empty($$UPDATE public.wordle_words SET hint = 'x' RETURNING id$$,
    'RLS lets a camper change no word despite a grant');
SELECT is_empty($$DELETE FROM public.wordle_submissions RETURNING id$$,
    'RLS lets a camper delete no submission despite a grant');
SELECT is_empty($$DELETE FROM public.wordle_bonus_solves RETURNING id$$,
    'RLS lets a camper delete no bonus solve despite a grant');
RESET ROLE;

SELECT pg_temp.sign_in('anon', NULL);
SELECT is_empty('SELECT answer FROM public.wordle_words',
    'RLS hides every answer from anon despite a grant and a permissive policy');
RESET ROLE;

ALTER TABLE public.wordle_submissions ENABLE TRIGGER trg_wordle_submissions_require_daily;
DROP POLICY oops_words ON public.wordle_words;
DROP POLICY oops_submissions ON public.wordle_submissions;
DROP POLICY oops_guesses ON public.wordle_bonus_guesses;
DROP POLICY oops_solves ON public.wordle_bonus_solves;
REVOKE ALL ON public.wordle_words, public.wordle_submissions,
    public.wordle_bonus_guesses, public.wordle_bonus_solves FROM anon, authenticated;

SELECT results_eq(
    $$SELECT count(*) FILTER (WHERE is_correct) FROM public.wordle_submissions
      WHERE camper_id IN ('33333333-3333-4333-8333-333333333501',
                          '33333333-3333-4333-8333-333333333502')$$,
    ARRAY[0::bigint], 'the blocked writes left every submission unchanged');
SELECT results_eq(
    (SELECT format('SELECT answer FROM public.wordle_words WHERE id = %L', day1) FROM w),
    (SELECT format('VALUES (%L::text)', day1_answer) FROM w),
    'the blocked writes left the answer unchanged');

-- The API's service_role (camper and Admin routes) ----------------------------

SELECT pg_temp.sign_in('service_role', NULL);
SELECT results_eq(
    (SELECT format('SELECT answer FROM public.wordle_words WHERE id = %L', day1) FROM w),
    (SELECT format('VALUES (%L::text)', day1_answer) FROM w),
    'the server reads the answer to check a guess');
SELECT results_eq(
    $$SELECT count(*) FROM public.wordle_submissions
      WHERE camper_id IN ('33333333-3333-4333-8333-333333333501',
                          '33333333-3333-4333-8333-333333333502')$$,
    ARRAY[2::bigint], 'the server reads every camper''s submissions');
SELECT lives_ok(
    (SELECT format($$INSERT INTO public.wordle_submissions
        (camper_id, house_id, word_id, guess, is_correct)
        VALUES ('33333333-3333-4333-8333-333333333501',
                '11111111-1111-4111-8111-111111111213', %L, 'PASSPORT', true)$$, day2) FROM w),
    'the server records a camper''s submission');
SELECT lives_ok(
    $$INSERT INTO public.wordle_bonus_guesses (camper_id, house_id, guess, is_correct)
      VALUES ('33333333-3333-4333-8333-333333333501',
              '11111111-1111-4111-8111-111111111213', 'NOPE', false)$$,
    'the server records a bonus guess');
SELECT results_eq(
    $$SELECT count(*) FROM public.wordle_bonus_solves
      WHERE camper_id IN ('33333333-3333-4333-8333-333333333501',
                          '33333333-3333-4333-8333-333333333502')$$,
    ARRAY[2::bigint], 'the server reads bonus solves');
SELECT results_eq(
    (SELECT format('SELECT answer FROM public.admin_wordle_words WHERE id = %L', day1) FROM w),
    (SELECT format('VALUES (%L::text)', day1_answer) FROM w),
    'the Admin API reads answers through admin_wordle_words');
SELECT results_eq(
    $$SELECT members FROM public.admin_wordle_house_summary
      WHERE house_id = '11111111-1111-4111-8111-111111111213'$$,
    ARRAY[2], 'the Admin API reads the house summary');
SELECT is(
    (SELECT public.admin_update_wordle_word(
        '44444444-4444-4444-8444-444444444503', w.day1, w.day1_answer,
        ww.pattern, 'new hint', ww.opens_at, ww.closes_at, false) ->> 'status'
     FROM w JOIN public.wordle_words ww ON ww.id = w.day1),
    'updated', 'the Admin API edits a word as a staff Admin');
SELECT throws_ok(
    (SELECT format($$SELECT public.admin_update_wordle_word(
        '33333333-3333-4333-8333-333333333501', %L, 'X', '{1}', NULL,
        now(), now() + interval '1 day', true)$$, day1) FROM w),
    '42501', NULL, 'admin_update_wordle_word refuses an actor who is not an Admin');
SELECT throws_ok('SELECT * FROM public.wordle_gear_stats', '42501', NULL,
    'wordle_gear_stats is read only by gear_game_inputs(), not the API');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
