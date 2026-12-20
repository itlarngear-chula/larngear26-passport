BEGIN;

DO $$
DECLARE
    house_a uuid := gen_random_uuid();
    house_b uuid := gen_random_uuid();
    camper_a uuid := gen_random_uuid();
    nonplayer uuid := gen_random_uuid();
    teammate uuid := gen_random_uuid();
    daily_word uuid;
    bonus_guess uuid;
    expected_wordle bigint;
    staff_user uuid := gen_random_uuid();
    publisher uuid := gen_random_uuid();
    published uuid;
    first_draft uuid;
    drafts jsonb;
    camp_start date;
BEGIN
    SELECT camp_start_date INTO STRICT camp_start FROM public.gear_config WHERE singleton;

    INSERT INTO public.houses (id, name) VALUES
        (house_a, 'Wrap fixture ' || house_a), (house_b, 'Wrap fixture ' || house_b);
    INSERT INTO public.campers (id, lg_id, house_id) VALUES
        (camper_a, camper_a::text, house_a), (nonplayer, nonplayer::text, house_b),
        (teammate, teammate::text, house_a);
    WITH attempts AS (
        INSERT INTO public.waste_sorting_attempts (camper_id, attempt_number, started_at)
        VALUES
            (camper_a, 1, (camp_start + time '10:00') AT TIME ZONE 'Asia/Bangkok'),
            (camper_a, 2, (camp_start + time '11:00') AT TIME ZONE 'Asia/Bangkok'),
            (camper_a, 3, (camp_start + 1 + time '10:00') AT TIME ZONE 'Asia/Bangkok'),
            (teammate, 1, (camp_start - 1 + time '10:00') AT TIME ZONE 'Asia/Bangkok'),
            (teammate, 2, (camp_start + 2 + time '23:59:45') AT TIME ZONE 'Asia/Bangkok')
        RETURNING id, camper_id, attempt_number
    )
    INSERT INTO public.waste_sorting_results (attempt_id, final_score)
    SELECT id, CASE WHEN camper_id = camper_a THEN (ARRAY[20, 50, 40])[attempt_number]
                    WHEN attempt_number = 1 THEN 900 ELSE 10 END
    FROM attempts;

    INSERT INTO public.messages (kind, author_camper_id, content, decoration, display_name, deleted_at)
    VALUES ('message', camper_a, 'Visible', 'letter', 'Camper A', NULL),
           ('message', nonplayer, 'Deleted', 'letter', 'Camper B', now());
    ASSERT (SELECT game_points = 100 AND message_count = 1 AND camp_days = 4 FROM public.read_wrap_house_stats(house_a));
    ASSERT (SELECT game_points = 0 AND message_count = 0 FROM public.read_wrap_house_stats(house_b));

    INSERT INTO public.wordle_words (kind, day, answer, pattern, opens_at, closes_at)
    VALUES ('daily', 1, 'TEST', ARRAY[4]::smallint[], now(), now() + interval '1 day')
    ON CONFLICT (kind, day) DO NOTHING;
    SELECT id INTO STRICT daily_word FROM public.wordle_words WHERE kind = 'daily' AND day = 1;
    INSERT INTO public.wordle_submissions (camper_id, house_id, word_id, guess, is_correct)
    VALUES (camper_a, house_a, daily_word, 'TEST', true);
    INSERT INTO public.wordle_bonus_guesses (camper_id, house_id, guess, is_correct)
    VALUES (camper_a, house_a, 'TEST', true) RETURNING id INTO bonus_guess;
    INSERT INTO public.wordle_bonus_solves (camper_id, house_id, guess_id)
    VALUES (camper_a, house_a, bonus_guess);
    SELECT least(wordle_daily_cap, round(
        wordle_daily_cap::numeric / 2 / rounding_step
    ) * rounding_step) * (1 + (1 = ANY (gear_days))::integer)
    INTO STRICT expected_wordle FROM public.gear_config WHERE singleton;
    ASSERT (SELECT game_points = 100 + expected_wordle FROM public.read_wrap_house_stats(house_a));

    INSERT INTO auth.users (id) VALUES (staff_user);
    INSERT INTO public.admins (id, auth_user_id) VALUES (publisher, staff_user);
    INSERT INTO public.wrap_snapshots (house_id, version, status, published_at, published_by)
    VALUES (house_a, 1, 'published', now(), publisher) RETURNING id INTO published;
    drafts := jsonb_build_array(
        jsonb_build_object('house_id', house_a, 'slides', jsonb_build_array()),
        jsonb_build_object('house_id', house_b, 'slides', jsonb_build_array())
    );
    ASSERT (SELECT count(*) = 2 FROM public.save_wrap_drafts(drafts));
    SELECT id INTO STRICT first_draft FROM public.wrap_snapshots
    WHERE house_id = house_a AND status = 'draft' AND version = 2;
    ASSERT (SELECT count(*) = 2 FROM public.save_wrap_drafts(drafts));
    ASSERT (SELECT status = 'archived' FROM public.wrap_snapshots WHERE id = first_draft);
    ASSERT (SELECT status = 'published' FROM public.wrap_snapshots WHERE id = published);
    ASSERT (SELECT version = 3 FROM public.wrap_snapshots WHERE house_id = house_a AND status = 'draft');
END $$;

ROLLBACK;
