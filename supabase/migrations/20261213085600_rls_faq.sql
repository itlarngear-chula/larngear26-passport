-- RLS hardening and public projection view for FAQ tables ([06] IT-06-BE-04)
--
-- Campers authenticate via the opaque `lg_passport_session` cookie (IT-01-BE-02/04)
-- rather than a Supabase Auth JWT, so `auth.uid()` is NULL on camper requests.
-- Base tables remain RLS-enabled and service-role only (client Data API grants
-- revoked), while `public.faqs_public` enforces the camper-visible filter
-- (published, non-deleted FAQs in active non-deleted categories only) and omits
-- admin audit columns (`updated_by`, `deleted_by`, `deleted_at`, `created_at`).

ALTER TABLE public.faq_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.faq_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.faqs FROM PUBLIC, anon, authenticated;

-- Restricted public projection for camper FAQ reads:
-- only published, non-deleted FAQs belonging to active (non-deleted) categories.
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
FROM public.faqs AS f
INNER JOIN public.faq_categories AS c
    ON c.id = f.category_id
WHERE f.is_published = true
  AND f.deleted_at IS NULL
  AND c.deleted_at IS NULL;

REVOKE ALL ON public.faqs_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.faqs_public TO service_role;
