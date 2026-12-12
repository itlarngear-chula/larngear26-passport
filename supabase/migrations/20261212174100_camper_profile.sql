-- Camper profile columns ([02] IT-02-BE-01)
-- Extends public.campers without modifying [01] migrations.
ALTER TABLE public.campers
    ADD COLUMN display_name text
        CHECK (
            display_name IS NULL
            OR (btrim(display_name, E' \t\n\r') <> '' AND char_length(display_name) <= 50)
        ),
    ADD COLUMN avatar_key text
        CHECK (
            avatar_key IS NULL
            OR (btrim(avatar_key, E' \t\n\r') <> '' AND char_length(avatar_key) <= 128)
        ),
    ADD COLUMN department text
        CHECK (
            department IS NULL
            OR (btrim(department, E' \t\n\r') <> '' AND char_length(department) <= 100)
        ),
    ADD COLUMN onboarding_completed_at timestamptz;

-- Supports quickly flagging campers who have not been assigned to a house yet
CREATE INDEX idx_campers_unassigned_house
    ON public.campers (id)
    WHERE house_id IS NULL;
