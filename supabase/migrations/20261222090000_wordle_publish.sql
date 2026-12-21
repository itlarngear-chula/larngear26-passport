-- Wordle words get a publish step. Admins can save a word as a draft that
-- campers do not see, then publish it; a published word is shown to campers
-- in its opening and closing window, as before.
--
-- Words that already exist stay published, so a word that is live now does
-- not disappear. Words added later start as drafts.
ALTER TABLE public.wordle_words
    ADD COLUMN is_published boolean NOT NULL DEFAULT true;
ALTER TABLE public.wordle_words
    ALTER COLUMN is_published SET DEFAULT false;

-- Same view with is_published added at the end, so CREATE OR REPLACE keeps
-- its grants.
CREATE OR REPLACE VIEW public.admin_wordle_words WITH (security_invoker = true) AS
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
        ELSE (SELECT count(DISTINCT g.camper_id) FROM public.wordle_bonus_guesses g)
    END::integer AS answered_count,
    CASE
        WHEN w.kind = 'daily' THEN (
            SELECT count(*) FROM public.wordle_submissions s
            WHERE s.word_id = w.id AND s.is_correct
        )
        ELSE (SELECT count(*) FROM public.wordle_bonus_solves)
    END::integer AS correct_count,
    w.is_published
FROM public.wordle_words w
WHERE w.kind = 'bonus' OR w.day BETWEEN 1 AND 3;

-- ---------------------------------------------------------------------------
-- admin_set_wordle_published: publish or unpublish one word, with an audit row
-- ---------------------------------------------------------------------------
-- Returns jsonb:
--   {"status":"not_found"}
--   {"status":"unchanged","word":{...}}
--   {"status":"updated","word":{...}}
CREATE FUNCTION public.admin_set_wordle_published(
    p_admin uuid,
    p_word uuid,
    p_published boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    previous public.wordle_words;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE id = p_admin) THEN
        RAISE insufficient_privilege;
    END IF;
    IF p_published IS NULL THEN
        RAISE EXCEPTION 'p_published must not be null' USING ERRCODE = '22004';
    END IF;

    SELECT * INTO previous
    FROM public.wordle_words
    WHERE id = p_word AND (kind = 'bonus' OR day BETWEEN 1 AND 3)
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'not_found');
    END IF;

    IF previous.is_published = p_published THEN
        RETURN jsonb_build_object(
            'status', 'unchanged',
            'word', (SELECT to_jsonb(v) FROM public.admin_wordle_words v WHERE v.id = p_word)
        );
    END IF;

    UPDATE public.wordle_words
    SET is_published = p_published, updated_by = p_admin
    WHERE id = p_word;

    INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, meta)
    VALUES (
        p_admin,
        CASE WHEN p_published THEN 'wordle.words.publish' ELSE 'wordle.words.unpublish' END,
        'wordle_word', p_word,
        jsonb_build_object('before', previous.is_published, 'after', p_published)
    );

    RETURN jsonb_build_object(
        'status', 'updated',
        'word', (SELECT to_jsonb(v) FROM public.admin_wordle_words v WHERE v.id = p_word)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_wordle_published(uuid, uuid, boolean)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_wordle_published(uuid, uuid, boolean)
    TO service_role;
