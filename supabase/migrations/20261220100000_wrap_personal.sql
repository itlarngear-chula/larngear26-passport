-- Wrap becomes personal: every camper gets their own snapshot. Admins still
-- work per house: generating a house creates one new version for each active
-- camper in it, and publishing or unpublishing acts on that whole version.

-- House-level rows (from the development seed) cannot be assigned to campers.
DELETE FROM public.wrap_snapshots;

ALTER TABLE public.wrap_snapshots
    ADD COLUMN camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE RESTRICT;

ALTER TABLE public.wrap_snapshots
    DROP CONSTRAINT wrap_snapshots_house_id_version_key;
DROP INDEX public.idx_wrap_snapshots_one_published_per_house;

ALTER TABLE public.wrap_snapshots
    ADD CONSTRAINT wrap_snapshots_house_camper_version_key
    UNIQUE (house_id, camper_id, version);

CREATE UNIQUE INDEX idx_wrap_snapshots_one_published_per_camper
    ON public.wrap_snapshots (house_id, camper_id) WHERE status = 'published';

CREATE INDEX idx_wrap_snapshots_house_version
    ON public.wrap_snapshots (house_id, version);

-- Staff-written content shown in every Wrap of a house: the letter from the
-- house staff and up to six photos ({"imageUrl": text|null, "caption": text}).
CREATE TABLE public.wrap_house_content (
    house_id uuid PRIMARY KEY REFERENCES public.houses(id) ON DELETE CASCADE,
    letter_text text NOT NULL DEFAULT '' CHECK (char_length(letter_text) <= 200),
    letter_signoff text NOT NULL DEFAULT '' CHECK (char_length(letter_signoff) <= 60),
    photos jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (
        jsonb_typeof(photos) = 'array' AND jsonb_array_length(photos) <= 6
    ),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_wrap_house_content_updated_at
    BEFORE UPDATE ON public.wrap_house_content
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.wrap_house_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY wrap_house_content_deny_clients ON public.wrap_house_content
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

REVOKE ALL ON public.wrap_house_content FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.wrap_house_content TO service_role;

-- Replaces a house's drafts with a new version: one row per camper.
-- p_rows: [{"camper_id": uuid, "slides": [...]}, ...]
CREATE FUNCTION public.create_wrap_drafts(p_house_id uuid, p_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    next_version integer;
BEGIN
    IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) = 0 THEN
        RAISE EXCEPTION 'WRAP_NO_CAMPERS' USING ERRCODE = 'P0001';
    END IF;

    -- Serialize generation per house so two admins cannot pick the same version.
    PERFORM 1 FROM public.houses WHERE id = p_house_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'WRAP_HOUSE_NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    SELECT COALESCE(MAX(version), 0) + 1 INTO next_version
    FROM public.wrap_snapshots
    WHERE house_id = p_house_id;

    UPDATE public.wrap_snapshots
    SET status = 'archived'
    WHERE house_id = p_house_id AND status = 'draft';

    INSERT INTO public.wrap_snapshots (house_id, camper_id, version, slides)
    SELECT p_house_id, (row ->> 'camper_id')::uuid, next_version, row -> 'slides'
    FROM jsonb_array_elements(p_rows) AS row;

    RETURN next_version;
END;
$$;

-- Publishes one draft version of a house; the previous publication is archived.
CREATE FUNCTION public.publish_wrap_version(
    p_house_id uuid,
    p_version integer,
    p_admin_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    published_count integer;
BEGIN
    UPDATE public.wrap_snapshots
    SET status = 'archived'
    WHERE house_id = p_house_id AND status = 'published';

    UPDATE public.wrap_snapshots
    SET status = 'published', published_at = now(), published_by = p_admin_id
    WHERE house_id = p_house_id AND version = p_version AND status = 'draft';

    GET DIAGNOSTICS published_count = ROW_COUNT;
    IF published_count = 0 THEN
        RAISE EXCEPTION 'WRAP_VERSION_NOT_DRAFT' USING ERRCODE = 'P0001';
    END IF;
    RETURN published_count;
END;
$$;

-- Takes a house's published version back to draft.
CREATE FUNCTION public.unpublish_wrap_version(p_house_id uuid, p_version integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    changed integer;
BEGIN
    -- A house keeps at most one draft version.
    UPDATE public.wrap_snapshots
    SET status = 'archived'
    WHERE house_id = p_house_id AND status = 'draft';

    UPDATE public.wrap_snapshots
    SET status = 'draft', published_at = NULL, published_by = NULL
    WHERE house_id = p_house_id AND version = p_version AND status = 'published';

    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed = 0 THEN
        RAISE EXCEPTION 'WRAP_VERSION_NOT_PUBLISHED' USING ERRCODE = 'P0001';
    END IF;
    RETURN changed;
END;
$$;

REVOKE EXECUTE ON FUNCTION
    public.create_wrap_drafts(uuid, jsonb),
    public.publish_wrap_version(uuid, integer, uuid),
    public.unpublish_wrap_version(uuid, integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    public.create_wrap_drafts(uuid, jsonb),
    public.publish_wrap_version(uuid, integer, uuid),
    public.unpublish_wrap_version(uuid, integer)
TO service_role;

-- Per-house numbers for Wrap generation, aggregated in the database so large
-- ledgers are never paged through the Data API.
CREATE FUNCTION public.wrap_house_facts()
RETURNS TABLE (
    house_id uuid,
    house_name text,
    mini_game_points bigint,
    total_gear bigint,
    badge_count integer,
    message_count integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        h.id,
        h.name,
        COALESCE((
            SELECT SUM(t.amount)
            FROM public.gear_transactions t
            WHERE t.house_id = h.id
              AND t.source IN ('wordle_daily', 'wordle_bonus', 'waste_sorting')
        ), 0)::bigint,
        -- Gear acquired: everything earned (base activities, mini-games,
        -- badges, with their corrections) plus bonuses an admin gave by hand.
        -- Manual deductions are penalties and do not lower it.
        COALESCE((
            SELECT SUM(t.amount)
            FROM public.gear_transactions t
            WHERE t.house_id = h.id
              AND (t.source <> 'manual' OR t.amount > 0)
        ), 0)::bigint,
        (SELECT COUNT(*) FROM public.badge_scans s WHERE s.house_id = h.id)::integer,
        (
            SELECT COUNT(*)
            FROM public.messages m
            WHERE m.house_id = h.id AND m.kind = 'message' AND m.deleted_at IS NULL
        )::integer
    FROM public.houses h
    ORDER BY h.name;
$$;

-- Active campers of one house with the booths each of them has scanned.
CREATE FUNCTION public.wrap_house_camper_booths(p_house_id uuid)
RETURNS TABLE (camper_id uuid, booth_ids uuid[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        c.id,
        COALESCE(
            ARRAY(SELECT s.booth_id FROM public.badge_scans s WHERE s.camper_id = c.id),
            '{}'::uuid[]
        )
    FROM public.campers c
    WHERE c.house_id = p_house_id AND c.deactivated_at IS NULL
    ORDER BY c.id;
$$;

REVOKE EXECUTE ON FUNCTION
    public.wrap_house_facts(),
    public.wrap_house_camper_booths(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    public.wrap_house_facts(),
    public.wrap_house_camper_booths(uuid)
TO service_role;

-- Saves an admin's house-wide edit to every camper draft of one version in a
-- single transaction. p_rows: [{"id": uuid, "slides": [...]}, ...]
CREATE FUNCTION public.update_wrap_drafts(
    p_house_id uuid,
    p_version integer,
    p_rows jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    expected integer;
    changed integer;
BEGIN
    SELECT COUNT(*) INTO expected
    FROM public.wrap_snapshots
    WHERE house_id = p_house_id AND version = p_version AND status = 'draft';

    UPDATE public.wrap_snapshots AS s
    SET slides = r.value -> 'slides'
    FROM jsonb_array_elements(p_rows) AS r
    WHERE s.id = (r.value ->> 'id')::uuid
      AND s.house_id = p_house_id
      AND s.version = p_version
      AND s.status = 'draft';

    GET DIAGNOSTICS changed = ROW_COUNT;
    IF expected = 0 OR changed <> expected THEN
        RAISE EXCEPTION 'WRAP_VERSION_NOT_DRAFT' USING ERRCODE = 'P0001';
    END IF;
    RETURN changed;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_wrap_drafts(uuid, integer, jsonb)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_wrap_drafts(uuid, integer, jsonb)
TO service_role;
