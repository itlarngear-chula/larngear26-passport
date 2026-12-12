-- Column exposure rules and RLS hardening for profile & house data ([02] IT-02-BE-04)
--
-- Campers authenticate via the opaque `lg_passport_session` cookie (IT-01-BE-02/04)
-- rather than a Supabase Auth JWT, so `auth.uid()` is NULL on camper requests.
-- Base tables remain RLS-enabled and service-role only (client Data API grants
-- revoked), while `public.house_members_public` enforces the approved public
-- member projection (D5: id, house_id, display_name, avatar_key only).

ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.houses FROM anon, authenticated;
REVOKE ALL ON public.campers FROM anon, authenticated;

-- Restricted public projection for housemate listings (excludes lg_id, legal names,
-- department, auth_user_id, and unassigned campers).
CREATE OR REPLACE VIEW public.house_members_public
WITH (security_invoker = true)
AS
SELECT
    id,
    house_id,
    COALESCE(display_name, nickname) AS display_name,
    avatar_key
FROM public.campers
WHERE house_id IS NOT NULL;

REVOKE ALL ON public.house_members_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.house_members_public TO service_role;
