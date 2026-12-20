-- Wordle words, daily submissions, and bonus guesses ([12] IT-12-BE-01 / IT-209)
--
-- Campers authenticate with the opaque `lg_passport_session` cookie, so all
-- reads and writes go through Next.js API routes as `service_role`. Base tables
-- are RLS-enabled with no policies (deny-by-default) and client Data API
-- privileges are revoked, so `anon` can never read the answers. Camper-facing
-- policies, if any, belong to IT-12-BE-05.

-- Sum of a pattern's word lengths (CHECK constraints cannot use subqueries).
CREATE FUNCTION public.wordle_pattern_total(p_pattern smallint[])
RETURNS integer
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
    SELECT coalesce(sum(n), 0)::integer FROM unnest(p_pattern) AS n;
$$;

-- ---------------------------------------------------------------------------
-- wordle_words: the 3 daily words and the single bonus word
-- ---------------------------------------------------------------------------
CREATE TABLE public.wordle_words (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('daily', 'bonus')),
    day smallint,
    -- Letters only, spaces removed: "SEE YOU AT CU" is stored as SEEYOUATCU.
    answer text NOT NULL CHECK (answer ~ '^[A-Z]+$' AND char_length(answer) <= 32),
    -- Word lengths in order, e.g. {3,3,2,2} for "SEE YOU AT CU".
    pattern smallint[] NOT NULL,
    hint text CHECK (
        hint IS NULL
        OR (btrim(hint, E' \t\n\r') <> '' AND char_length(hint) <= 300)
    ),
    opens_at timestamptz NOT NULL,
    closes_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),

    -- Daily words have a day 1-4; the bonus word has none.
    CONSTRAINT ck_wordle_words_kind_day CHECK (
        (kind = 'daily' AND day BETWEEN 1 AND 4)
        OR (kind = 'bonus' AND day IS NULL)
    ),
    -- A non-empty list of positive lengths that adds up to the answer length.
    CONSTRAINT ck_wordle_words_pattern CHECK (
        cardinality(pattern) BETWEEN 1 AND 8
        AND array_position(pattern, NULL) IS NULL
        AND 0 < ALL (pattern)
        AND public.wordle_pattern_total(pattern) = char_length(answer)
    ),
    CONSTRAINT ck_wordle_words_window CHECK (opens_at < closes_at),
    -- One word per day and exactly one bonus word (the bonus's NULL day counts as equal).
    CONSTRAINT uq_wordle_words_kind_day UNIQUE NULLS NOT DISTINCT (kind, day)
);

CREATE TRIGGER trg_wordle_words_updated_at
    BEFORE UPDATE ON public.wordle_words
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- wordle_submissions: one answer per camper per daily word
-- ---------------------------------------------------------------------------
CREATE TABLE public.wordle_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE CASCADE,
    -- The camper's house when they submitted, kept for house totals.
    house_id uuid NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
    word_id uuid NOT NULL REFERENCES public.wordle_words(id) ON DELETE RESTRICT,
    guess text NOT NULL CHECK (guess ~ '^[A-Z]+$' AND char_length(guess) <= 32),
    is_correct boolean NOT NULL,
    submitted_at timestamptz NOT NULL DEFAULT now(),

    -- A second submission for the same word is rejected (23505).
    CONSTRAINT uq_wordle_submissions_camper_word UNIQUE (camper_id, word_id)
);

-- House totals per word. (house_id) alone is covered by the leftmost prefix.
CREATE INDEX idx_wordle_submissions_house_word
    ON public.wordle_submissions (house_id, word_id);

CREATE INDEX idx_wordle_submissions_word
    ON public.wordle_submissions (word_id);

-- Only daily words take submissions; the bonus word uses wordle_bonus_guesses.
CREATE FUNCTION public.wordle_submissions_require_daily()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.wordle_words w
        WHERE w.id = NEW.word_id AND w.kind = 'daily'
    ) THEN
        RAISE EXCEPTION 'wordle_submissions.word_id must reference a daily word'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_wordle_submissions_require_daily
    BEFORE INSERT OR UPDATE OF word_id ON public.wordle_submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.wordle_submissions_require_daily();

-- ---------------------------------------------------------------------------
-- wordle_bonus_guesses: every bonus attempt (unlimited)
-- ---------------------------------------------------------------------------
CREATE TABLE public.wordle_bonus_guesses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE CASCADE,
    house_id uuid NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
    guess text NOT NULL CHECK (guess ~ '^[A-Z]+$' AND char_length(guess) <= 32),
    is_correct boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),

    -- Lets wordle_bonus_solves check that a guess belongs to its camper.
    CONSTRAINT uq_wordle_bonus_guesses_id_camper UNIQUE (id, camper_id)
);

CREATE INDEX idx_wordle_bonus_guesses_camper_created
    ON public.wordle_bonus_guesses (camper_id, created_at);

-- ---------------------------------------------------------------------------
-- wordle_bonus_solves: a camper's first correct bonus guess
-- ---------------------------------------------------------------------------
CREATE TABLE public.wordle_bonus_solves (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE CASCADE,
    house_id uuid NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
    guess_id uuid NOT NULL,
    solved_at timestamptz NOT NULL DEFAULT now(),

    -- The solving guess must belong to the same camper
    CONSTRAINT fk_wordle_bonus_solves_guess FOREIGN KEY (guess_id, camper_id)
        REFERENCES public.wordle_bonus_guesses (id, camper_id) ON DELETE CASCADE,
    -- Only the first correct solve counts.
    CONSTRAINT uq_wordle_bonus_solves_camper UNIQUE (camper_id),
    CONSTRAINT uq_wordle_bonus_solves_guess UNIQUE (guess_id)
);

CREATE INDEX idx_wordle_bonus_solves_house
    ON public.wordle_bonus_solves (house_id);

-- ---------------------------------------------------------------------------
-- Access: deny-by-default for clients; the server uses service_role.
-- ---------------------------------------------------------------------------
ALTER TABLE public.wordle_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_bonus_guesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_bonus_solves ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
    public.wordle_words,
    public.wordle_submissions,
    public.wordle_bonus_guesses,
    public.wordle_bonus_solves
FROM PUBLIC, anon, authenticated;

GRANT ALL ON
    public.wordle_words,
    public.wordle_submissions,
    public.wordle_bonus_guesses,
    public.wordle_bonus_solves
TO service_role;

-- wordle_pattern_total stays executable: CHECK constraints call it as the inserting role.
REVOKE ALL ON FUNCTION public.wordle_submissions_require_daily() FROM PUBLIC, anon, authenticated;
