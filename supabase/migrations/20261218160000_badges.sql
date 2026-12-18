-- Academic Badge Collection schema, house totals view, and RLS ([10] IT-10-BE-01 / IT-220)
--
-- Campers authenticate with the opaque `lg_passport_session` cookie rather than
-- a Supabase Auth JWT, so direct client Data API access is revoked for `anon`
-- and `authenticated`, and base tables remain RLS-enabled (deny-by-default).
-- All application reads and writes go through Next.js API routes as `service_role`
-- after `requireAuth()` / `requireAdmin()`.

CREATE TABLE public.badge_booths (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    number integer NOT NULL UNIQUE CHECK (number BETWEEN 1 AND 18),
    name text NOT NULL CHECK (btrim(name, E' \t\n\r') <> '' AND char_length(name) <= 120),
    abbreviation text NOT NULL CHECK (
        btrim(abbreviation, E' \t\n\r') <> '' AND char_length(abbreviation) <= 32
    ),
    badge_image text CHECK (
        badge_image IS NULL
        OR (btrim(badge_image, E' \t\n\r') <> '' AND char_length(badge_image) <= 500)
    ),
    qr_token text NOT NULL UNIQUE CHECK (
        qr_token !~ '[[:space:]]' AND char_length(qr_token) BETWEEN 16 AND 128
    ),
    manual_code text NOT NULL UNIQUE CHECK (
        manual_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'
    ),
    is_active boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid REFERENCES public.admins(id) ON DELETE RESTRICT
);

CREATE INDEX idx_badge_booths_updated_by
    ON public.badge_booths (updated_by)
    WHERE updated_by IS NOT NULL;

CREATE TRIGGER trg_badge_booths_updated_at
    BEFORE UPDATE ON public.badge_booths
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.badge_scans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    camper_id uuid NOT NULL REFERENCES public.campers(id) ON DELETE CASCADE,
    house_id uuid NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
    booth_id uuid NOT NULL REFERENCES public.badge_booths(id) ON DELETE RESTRICT,
    scanned_at timestamptz NOT NULL DEFAULT now(),

    -- Each camper can earn each booth's badge at most once.
    CONSTRAINT uq_badge_scans_camper_booth UNIQUE (camper_id, booth_id)
);

-- Supporting indexes for per-booth counts, house totals, and admin summaries.
-- (house_id) is covered by the leftmost prefix of idx_badge_scans_house_booth.
CREATE INDEX idx_badge_scans_booth_id
    ON public.badge_scans (booth_id);

CREATE INDEX idx_badge_scans_house_booth
    ON public.badge_scans (house_id, booth_id);

-- Public booth projection for camper reads (never exposes qr_token, manual_code, or updated_by).
CREATE OR REPLACE VIEW public.badge_booths_public
WITH (security_invoker = true)
AS
SELECT
    id,
    number,
    name,
    abbreviation,
    badge_image,
    is_active,
    updated_at
FROM public.badge_booths;

-- Read-only per-house totals view (counts only, no camper PII; returns 0 for houses with no scans).
-- Consumed by LG Wrap ([04] IT-149) and Admin badge summaries ([10] IT-10-BE-03).
CREATE OR REPLACE VIEW public.badge_house_totals
WITH (security_invoker = true)
AS
SELECT
    h.id AS house_id,
    h.name AS house_name,
    COUNT(s.id)::integer AS unique_scans
FROM public.houses h
LEFT JOIN public.badge_scans s ON s.house_id = h.id
GROUP BY h.id, h.name;

-- RLS hardening: deny-by-default on base tables and revoke all client Data API privileges.
ALTER TABLE public.badge_booths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badge_scans ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.badge_booths, public.badge_scans FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.badge_booths, public.badge_scans TO service_role;

REVOKE ALL ON public.badge_booths_public, public.badge_house_totals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.badge_booths_public, public.badge_house_totals TO service_role;
