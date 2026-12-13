-- PR #23 tree entries coexist with historical rows from PR #3.
-- UTF-8 stores an astral character as one code point; JS string.length counts two.
CREATE FUNCTION public.tree_text_length(value text)
RETURNS integer
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
RETURN char_length(value) + char_length(
    regexp_replace(value COLLATE "C", '[^' || chr(65536) || '-' || chr(1114111) || ']', '', 'g')
);

-- Whitespace removed by ECMAScript String.prototype.trim().
CREATE FUNCTION public.tree_trim(value text)
RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
RETURN btrim(value,
    E' \t\n\r\f' || chr(11) || chr(160) || chr(5760) ||
    chr(8192) || chr(8193) || chr(8194) || chr(8195) || chr(8196) ||
    chr(8197) || chr(8198) || chr(8199) || chr(8200) || chr(8201) ||
    chr(8202) || chr(8232) || chr(8233) || chr(8239) || chr(8287) ||
    chr(12288) || chr(65279)
);

REVOKE EXECUTE ON FUNCTION public.tree_text_length(text), public.tree_trim(text)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tree_text_length(text), public.tree_trim(text)
    TO service_role;

ALTER TABLE public.messages
    ADD COLUMN decoration text,
    ADD COLUMN display_name text,
    ADD COLUMN tree_day date GENERATED ALWAYS AS (
        CASE WHEN decoration IS NOT NULL
            THEN (created_at AT TIME ZONE 'Asia/Bangkok')::date
        END
    ) STORED,
    DROP CONSTRAINT chk_messages_kind_and_author,
    ADD CONSTRAINT chk_messages_kind_and_author CHECK (
        (kind = 'message' AND author_camper_id IS NOT NULL
            AND ((decoration IS NULL AND house_id IS NOT NULL)
                 OR (decoration IS NOT NULL AND house_id IS NULL)))
        OR (kind = 'announcement' AND author_admin_id IS NOT NULL AND decoration IS NULL)
    ),
    ADD CONSTRAINT chk_messages_tree_fields CHECK (
        (decoration IS NULL AND display_name IS NULL)
        OR (
            decoration IS NOT NULL
            AND decoration IN ('sock', 'candy', 'letter', 'bell', 'snowman', 'cookie')
            AND display_name IS NOT NULL
            AND display_name = public.tree_trim(display_name)
            AND public.tree_text_length(display_name) BETWEEN 1 AND 10
            AND content = public.tree_trim(content)
            AND public.tree_text_length(content) BETWEEN 1 AND 120
        )
    );

-- A hidden decoration still consumes today's allowance.
CREATE UNIQUE INDEX uq_messages_tree_camper_day
    ON public.messages (author_camper_id, tree_day)
    WHERE decoration IS NOT NULL;

CREATE INDEX idx_messages_active_tree_day
    ON public.messages (tree_day)
    WHERE decoration IS NOT NULL AND deleted_at IS NULL;
