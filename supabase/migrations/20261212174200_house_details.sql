-- House details columns ([02] IT-02-BE-01)
-- Extends public.houses without modifying [01] migrations.
ALTER TABLE public.houses
    ADD COLUMN theme_key text
        CHECK (theme_key IS NULL OR theme_key ~ '^[a-z0-9][a-z0-9-]{0,31}$'),
    ADD COLUMN description text
        CHECK (
            description IS NULL
            OR (btrim(description, E' \t\n\r') <> '' AND char_length(description) <= 500)
        ),
    ADD COLUMN motto text
        CHECK (
            motto IS NULL
            OR (btrim(motto, E' \t\n\r') <> '' AND char_length(motto) <= 160)
        ),
    ADD COLUMN image_reference text
        CHECK (
            image_reference IS NULL
            OR (btrim(image_reference, E' \t\n\r') <> '' AND char_length(image_reference) <= 256)
        );

-- Each house theme key is unique when populated
CREATE UNIQUE INDEX uq_houses_theme_key
    ON public.houses (theme_key)
    WHERE theme_key IS NOT NULL;
