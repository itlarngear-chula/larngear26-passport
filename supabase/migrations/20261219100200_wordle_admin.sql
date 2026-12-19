-- Admin management of Wordle words ([12] IT-12-BE-03 / IT-211)
--
-- The Next.js Admin routes resolve the acting Admin from the session cookie and
-- call these as service_role. Nothing here is reachable by anon/authenticated.

-- Last Admin to edit the word (the full history is in admin_audit_log).
ALTER TABLE public.wordle_words
    ADD COLUMN updated_by uuid REFERENCES public.admins(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- admin_wordle_words: Days 1-3 and the bonus word, with how many answers each has
-- ---------------------------------------------------------------------------
-- answer_count is what the edit rule checks: submissions for a daily word, all
-- bonus guesses for the bonus word. A Day 4 row is left out, as in the Camper API.
CREATE VIEW public.admin_wordle_words WITH (security_invoker = true) AS
SELECT
    w.id,
    w.kind,
    w.day::integer AS day,
    w.answer,
    w.pattern,
    w.hint,
    w.opens_at,
    w.closes_at,
    w.updated_at,
    w.updated_by,
    CASE
        WHEN w.kind = 'daily' THEN (
            SELECT count(*) FROM public.wordle_submissions s WHERE s.word_id = w.id
        )
        ELSE (SELECT count(*) FROM public.wordle_bonus_guesses)
    END::integer AS answer_count
FROM public.wordle_words w
WHERE w.kind = 'bonus' OR w.day BETWEEN 1 AND 3;

-- ---------------------------------------------------------------------------
-- admin_wordle_house_summary: per-house totals, no camper identities
-- ---------------------------------------------------------------------------
-- Counted by each camper's current house among active campers, the same roster
-- as members and as wordle_gear_stats, so correct never exceeds members.
CREATE VIEW public.admin_wordle_house_summary WITH (security_invoker = true) AS
WITH members AS (
    SELECT c.id, c.house_id
    FROM public.campers c
    WHERE c.house_id IS NOT NULL AND c.deactivated_at IS NULL
),
daily AS (
    SELECT
        m.house_id,
        w.day::integer AS day,
        count(*) AS answered,
        count(*) FILTER (WHERE s.is_correct) AS correct
    FROM public.wordle_submissions s
    JOIN public.wordle_words w ON w.id = s.word_id
    JOIN members m ON m.id = s.camper_id
    WHERE w.kind = 'daily' AND w.day BETWEEN 1 AND 3
    GROUP BY m.house_id, w.day
)
SELECT
    h.id AS house_id,
    h.name AS house_name,
    h.color AS house_color,
    (SELECT count(*) FROM members m WHERE m.house_id = h.id)::integer AS members,
    (
        SELECT jsonb_agg(
            jsonb_build_object(
                'day', d.day,
                'answered', coalesce(x.answered, 0),
                'correct', coalesce(x.correct, 0)
            )
            ORDER BY d.day
        )
        FROM generate_series(1, 3) AS d(day)
        LEFT JOIN daily x ON x.house_id = h.id AND x.day = d.day
    ) AS days,
    (
        SELECT count(*)
        FROM public.wordle_bonus_solves b
        JOIN members m ON m.id = b.camper_id
        WHERE m.house_id = h.id
    )::integer AS bonus_solves
FROM public.houses h;

-- ---------------------------------------------------------------------------
-- admin_update_wordle_word: edit + optional regrade + audit, in one transaction
-- ---------------------------------------------------------------------------
-- Replaces answer, pattern, hint, opens_at and closes_at (the API validates and
-- normalizes them; the table's CHECKs still apply). Returns jsonb:
--   {"status":"not_found"}
--   {"status":"needs_confirmation","answerCount":n}   letters change, answers exist, no confirm
--   {"status":"unchanged","word":{...}}
--   {"status":"updated","word":{...},"changedFields":[...],"regradedCount":n}
--
-- Changing the answer's letters after campers have answered requires
-- p_confirm_regrade. Then every stored answer is regraded against the new
-- answer: daily submissions' is_correct, or for the bonus every guess's
-- is_correct with wordle_bonus_solves rebuilt from each camper's first correct
-- guess. A pattern-only change (same letters, different spacing) needs no
-- confirmation, because no answer's correctness changes.
CREATE FUNCTION public.admin_update_wordle_word(
    p_admin uuid,
    p_word uuid,
    p_answer text,
    p_pattern smallint[],
    p_hint text,
    p_opens_at timestamptz,
    p_closes_at timestamptz,
    p_confirm_regrade boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    previous public.wordle_words;
    answer_count integer;
    letters_changed boolean;
    changed_fields text[] := ARRAY[]::text[];
    before_meta jsonb := '{}'::jsonb;
    after_meta jsonb := '{}'::jsonb;
    regraded integer := 0;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE id = p_admin) THEN
        RAISE insufficient_privilege;
    END IF;

    -- FOR UPDATE conflicts with the KEY SHARE lock a submission's FK check takes,
    -- so in-flight daily submissions finish first and new ones wait for commit:
    -- the count below cannot miss one.
    SELECT * INTO previous
    FROM public.wordle_words
    WHERE id = p_word AND (kind = 'bonus' OR day BETWEEN 1 AND 3)
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;

    IF previous.kind = 'bonus' THEN
        -- Bonus guesses have no FK to the word; block concurrent inserts instead.
        LOCK TABLE public.wordle_bonus_guesses IN SHARE MODE;
        SELECT count(*) INTO answer_count FROM public.wordle_bonus_guesses;
    ELSE
        SELECT count(*) INTO answer_count
        FROM public.wordle_submissions WHERE word_id = p_word;
    END IF;

    letters_changed := previous.answer IS DISTINCT FROM p_answer;
    IF letters_changed AND answer_count > 0 AND NOT coalesce(p_confirm_regrade, false) THEN
        RETURN jsonb_build_object('status', 'needs_confirmation', 'answerCount', answer_count);
    END IF;

    -- The answer is not free text and Admins already read it from the list, so
    -- it is audited. The hint is free text: only the fact that it changed is.
    IF letters_changed THEN
        changed_fields := array_append(changed_fields, 'answer');
        before_meta := before_meta || jsonb_build_object('answer', previous.answer);
        after_meta := after_meta || jsonb_build_object('answer', p_answer);
    END IF;
    IF previous.pattern IS DISTINCT FROM p_pattern THEN
        changed_fields := array_append(changed_fields, 'pattern');
        before_meta := before_meta || jsonb_build_object('pattern', to_jsonb(previous.pattern));
        after_meta := after_meta || jsonb_build_object('pattern', to_jsonb(p_pattern));
    END IF;
    IF previous.hint IS DISTINCT FROM p_hint THEN
        changed_fields := array_append(changed_fields, 'hint');
    END IF;
    IF previous.opens_at IS DISTINCT FROM p_opens_at THEN
        changed_fields := array_append(changed_fields, 'opensAt');
        before_meta := before_meta || jsonb_build_object('opensAt', previous.opens_at);
        after_meta := after_meta || jsonb_build_object('opensAt', p_opens_at);
    END IF;
    IF previous.closes_at IS DISTINCT FROM p_closes_at THEN
        changed_fields := array_append(changed_fields, 'closesAt');
        before_meta := before_meta || jsonb_build_object('closesAt', previous.closes_at);
        after_meta := after_meta || jsonb_build_object('closesAt', p_closes_at);
    END IF;

    IF cardinality(changed_fields) = 0 THEN
        RETURN jsonb_build_object(
            'status', 'unchanged',
            'word', (SELECT to_jsonb(v) FROM public.admin_wordle_words v WHERE v.id = p_word)
        );
    END IF;

    UPDATE public.wordle_words SET
        answer = p_answer,
        pattern = p_pattern,
        hint = p_hint,
        opens_at = p_opens_at,
        closes_at = p_closes_at,
        updated_by = p_admin
    WHERE id = p_word;

    IF letters_changed AND answer_count > 0 THEN
        IF previous.kind = 'daily' THEN
            UPDATE public.wordle_submissions
            SET is_correct = (guess = p_answer)
            WHERE word_id = p_word AND is_correct IS DISTINCT FROM (guess = p_answer);
            GET DIAGNOSTICS regraded = ROW_COUNT;
        ELSE
            UPDATE public.wordle_bonus_guesses
            SET is_correct = (guess = p_answer)
            WHERE is_correct IS DISTINCT FROM (guess = p_answer);
            GET DIAGNOSTICS regraded = ROW_COUNT;

            IF regraded > 0 THEN
                -- A solve is a camper's first correct guess; rebuild them all.
                DELETE FROM public.wordle_bonus_solves WHERE true;
                INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id, solved_at)
                SELECT DISTINCT ON (g.camper_id) g.camper_id, g.house_id, g.id, g.created_at
                FROM public.wordle_bonus_guesses g
                WHERE g.is_correct
                ORDER BY g.camper_id, g.created_at, g.id;
            END IF;
        END IF;
    END IF;

    INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, meta)
    VALUES (
        p_admin, 'wordle.words.update', 'wordle_word', p_word,
        jsonb_build_object(
            'changedFields', changed_fields,
            'before', before_meta,
            'after', after_meta,
            'answerCount', answer_count,
            'regradedCount', regraded
        )
    );

    RETURN jsonb_build_object(
        'status', 'updated',
        'word', (SELECT to_jsonb(v) FROM public.admin_wordle_words v WHERE v.id = p_word),
        'changedFields', to_jsonb(changed_fields),
        'regradedCount', regraded
    );
END;
$$;

-- ---------------------------------------------------------------------------
-- Access: service_role only
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.admin_wordle_words, public.admin_wordle_house_summary
    FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.admin_wordle_words, public.admin_wordle_house_summary
    TO service_role;

REVOKE ALL ON FUNCTION public.admin_update_wordle_word(
    uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_wordle_word(
    uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean
) TO service_role;
