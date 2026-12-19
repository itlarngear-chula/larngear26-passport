-- Wordle input for the mini-game Gear recalculation ([12] IT-12-BE-04 / IT-212).
--
-- gear_game_inputs() (IT-204) reads (house_id, day, correct_campers) from this
-- view and turns each house/day into the `wordle_daily / day-N` Gear key:
-- 10,000 x correct_campers / members per day, Days 1-3 (at most 30,000 a house).
-- The bonus word awards no Gear; bonus_solvers is statistics only and the Gear
-- job does not read it.
--
-- Every house gets a row for each of Days 1-3, with 0 when nobody answered, so a
-- house without submissions is a zero, never a missing row or an error.
--
-- Campers are counted by their current house among active campers, the same
-- roster gear_game_inputs() uses for `members`, so correct_campers never
-- exceeds members. The view reads the stored answers directly, so after a
-- correction (e.g. an Admin regrade, IT-211) the next Gear run posts the
-- difference, and a re-run with no new answers posts nothing.
--
-- Read-only and aggregate-only: no camper ids, names or guesses. Nothing here
-- writes to or triggers on the Wordle tables, so a Gear failure cannot affect
-- answer storage.
CREATE VIEW public.wordle_gear_stats AS
WITH members AS (
    SELECT c.id, c.house_id
    FROM public.campers c
    WHERE c.house_id IS NOT NULL AND c.deactivated_at IS NULL
),
correct AS (
    SELECT m.house_id, w.day::integer AS day, count(*) AS n
    FROM public.wordle_submissions s
    JOIN public.wordle_words w ON w.id = s.word_id
    JOIN members m ON m.id = s.camper_id
    WHERE w.kind = 'daily' AND w.day BETWEEN 1 AND 3 AND s.is_correct
    GROUP BY m.house_id, w.day
),
bonus AS (
    SELECT m.house_id, count(*) AS n
    FROM public.wordle_bonus_solves b
    JOIN members m ON m.id = b.camper_id
    GROUP BY m.house_id
)
SELECT
    h.id AS house_id,
    d.day::integer AS day,
    coalesce(c.n, 0)::integer AS correct_campers,
    coalesce(b.n, 0)::integer AS bonus_solvers
FROM public.houses h
CROSS JOIN generate_series(1, 3) AS d(day)
LEFT JOIN correct c ON c.house_id = h.id AND c.day = d.day
LEFT JOIN bonus b ON b.house_id = h.id;

COMMENT ON VIEW public.wordle_gear_stats IS
    'Per house and Wordle day 1-3: active campers (current house) with a correct answer, and house bonus solvers (statistics only, no Gear). Read by gear_game_inputs() (IT-204).';

-- Read only by the SECURITY DEFINER gear_game_inputs(); no client or API role.
REVOKE ALL ON public.wordle_gear_stats FROM PUBLIC, anon, authenticated, service_role;
