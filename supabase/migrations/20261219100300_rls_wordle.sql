-- RLS hardening for the Wordle tables ([12] IT-12-BE-05 / IT-213).
-- Requires 20261219100000_wordle.sql, 20261219100100_wordle_gear_stats.sql and
-- 20261219100200_wordle_admin.sql.
--
-- Campers authenticate with the opaque lg_passport_session cookie, not a
-- Supabase Auth JWT, so auth.uid() is NULL on camper requests and the database
-- cannot tell one camper from another. All access therefore goes through the
-- Next.js API as service_role:
--   - Camper routes (IT-210) read and write only the session camper's rows,
--     and return a word's hint only once it is open. Answers never leave the
--     server.
--   - Admin routes (IT-211) require the wordle.manage permission (staff and
--     super_admin).
-- Direct Data API access is denied to every client, Admins included.

ALTER TABLE public.wordle_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_bonus_guesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wordle_bonus_solves ENABLE ROW LEVEL SECURITY;

-- RESTRICTIVE policies are ANDed with every other policy, so a grant or a
-- permissive policy added by mistake still exposes no row and admits no write.
-- service_role bypasses RLS.
CREATE POLICY wordle_words_deny_clients ON public.wordle_words
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

CREATE POLICY wordle_submissions_deny_clients ON public.wordle_submissions
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

CREATE POLICY wordle_bonus_guesses_deny_clients ON public.wordle_bonus_guesses
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

CREATE POLICY wordle_bonus_solves_deny_clients ON public.wordle_bonus_solves
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

-- Privileges are the first layer. Restate them so this boundary holds even if
-- an earlier migration's grants drift.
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

-- The Admin views contain the answers; the Gear view is read only by the
-- SECURITY DEFINER gear_game_inputs().
REVOKE ALL ON
    public.admin_wordle_words,
    public.admin_wordle_house_summary,
    public.wordle_gear_stats
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_update_wordle_word(
    uuid, uuid, text, smallint[], text, timestamptz, timestamptz, boolean
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wordle_submissions_require_daily()
    FROM PUBLIC, anon, authenticated;
