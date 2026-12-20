-- Camper bio (IT-130 profile page)
-- A short text the camper writes about themself, shown on their own profile.
-- Same rules as the other profile text columns: NULL or non-blank, at most
-- 150 characters. The API trims it and turns a blank bio into NULL.
ALTER TABLE public.campers
    ADD COLUMN bio text
        CHECK (
            bio IS NULL
            OR (btrim(bio, E' \t\n\r') <> '' AND char_length(bio) <= 150)
        );
