-- RLS hardening and camper projection for the FAQ tables ([06] IT-06-BE-04).
-- Requires 20261212171600_faq.sql (IT-06-BE-01).
--
-- Campers authenticate with the opaque lg_passport_session cookie, not a
-- Supabase Auth JWT, so the database cannot identify them. All access goes
-- through the API as service_role, where requireAuth() and requireAdmin() check
-- the role. Direct Data API access is denied to every client, Admins included.

-- RLS with no policies denies by default, even if a grant is added by mistake.
ALTER TABLE public.faq_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.faq_categories, public.faqs FROM PUBLIC, anon, authenticated;

-- Camper-visible FAQs, read by GET /api/faq (IT-06-BE-02). The filter lives here
-- because service_role bypasses RLS. Audit columns are left out.
CREATE OR REPLACE VIEW public.faqs_public
WITH (security_invoker = true)
AS
SELECT
    f.id,
    f.category_id,
    c.name AS category_name,
    c.sort_order AS category_sort_order,
    f.question,
    f.answer,
    f.sort_order,
    f.updated_at
FROM public.faqs f
JOIN public.faq_categories c ON c.id = f.category_id
WHERE f.is_published
  AND f.deleted_at IS NULL
  AND c.deleted_at IS NULL;

REVOKE ALL ON public.faqs_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.faqs_public TO service_role;
