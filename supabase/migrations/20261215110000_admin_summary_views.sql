-- House/profile columns come from IT-123. Feature counts only read aggregates.

CREATE VIEW public.admin_house_overview WITH (security_invoker = true) AS
SELECT h.id, h.name, h.color, h.theme_key, h.description, h.motto, h.image_reference,
       h.created_at, h.updated_at,
       count(c.id) FILTER (WHERE c.deactivated_at IS NULL) AS member_count,
       count(c.id) FILTER (WHERE c.deactivated_at IS NULL AND c.onboarding_completed_at IS NOT NULL)
           AS onboarding_completed
FROM public.houses h
LEFT JOIN public.campers c ON c.house_id = h.id
GROUP BY h.id;

-- Defer references to optional sources until called. A missing table yields a
-- zero count and an explicit availability flag, while other DB errors surface.
CREATE FUNCTION public.admin_summary_source(p_source text) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
    source_count bigint;
    house_statuses jsonb;
BEGIN
    CASE p_source
        WHEN 'messages' THEN
            IF to_regclass('public.messages') IS NULL THEN
                RETURN '{"available":false,"count":0}'::jsonb;
            END IF;
            SELECT count(*) INTO source_count FROM public.messages
            WHERE deleted_at IS NULL
              AND created_at >= now() - interval '24 hours'
              AND created_at <= now();
        WHEN 'letters' THEN
            IF to_regclass('public.letters') IS NULL OR to_regclass('public.letter_reports') IS NULL THEN
                RETURN '{"available":false,"count":0}'::jsonb;
            END IF;
            SELECT count(*) INTO source_count FROM public.letters l
            WHERE l.status <> 'removed' AND (
                l.status = 'held' OR EXISTS (
                    SELECT 1 FROM public.letter_reports r WHERE r.letter_id = l.id AND r.status = 'open'
                )
            );
        WHEN 'faq' THEN
            IF to_regclass('public.faqs') IS NULL OR to_regclass('public.faq_categories') IS NULL THEN
                RETURN '{"available":false,"count":0}'::jsonb;
            END IF;
            SELECT count(*) INTO source_count FROM public.faqs f
            JOIN public.faq_categories c ON c.id = f.category_id
            WHERE f.is_published AND f.deleted_at IS NULL AND c.deleted_at IS NULL;
        WHEN 'wrap' THEN
            IF to_regclass('public.wrap_snapshots') IS NULL THEN
                RETURN '{"available":false,"statuses":{}}'::jsonb;
            END IF;
            SELECT coalesce(jsonb_object_agg(s.house_id, s.status), '{}'::jsonb) INTO house_statuses
            FROM (
                SELECT DISTINCT ON (house_id) house_id, status
                FROM public.wrap_snapshots
                ORDER BY house_id, (status = 'published') DESC, version DESC
            ) s;
            RETURN jsonb_build_object('available', true, 'statuses', house_statuses);
        ELSE RAISE invalid_parameter_value;
    END CASE;
    RETURN jsonb_build_object('available', true, 'count', source_count);
END;
$$;

CREATE VIEW public.admin_summary_messages WITH (security_invoker = true) AS
SELECT public.admin_summary_source('messages') AS summary;
CREATE VIEW public.admin_summary_letters WITH (security_invoker = true) AS
SELECT public.admin_summary_source('letters') AS summary;
CREATE VIEW public.admin_summary_faq WITH (security_invoker = true) AS
SELECT public.admin_summary_source('faq') AS summary;
CREATE VIEW public.admin_summary_wrap WITH (security_invoker = true) AS
SELECT public.admin_summary_source('wrap') AS summary;

CREATE VIEW public.admin_dashboard_summary WITH (security_invoker = true) AS
WITH camper_counts AS (
    SELECT count(*) AS total,
           count(*) FILTER (WHERE deactivated_at IS NULL) AS active,
           count(*) FILTER (WHERE deactivated_at IS NOT NULL) AS deactivated,
           count(*) FILTER (WHERE deactivated_at IS NULL AND onboarding_completed_at IS NOT NULL) AS onboarded,
           count(*) FILTER (WHERE deactivated_at IS NULL AND house_id IS NULL) AS unassigned
    FROM public.campers
)
SELECT jsonb_build_object(
    'campers', jsonb_build_object(
        'total', c.total, 'active', c.active, 'deactivated', c.deactivated,
        'onboardingCompleted', c.onboarded, 'unassigned', c.unassigned
    ),
    'houses', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
            'id', h.id, 'name', h.name, 'memberCount', h.member_count,
            'onboardingCompleted', h.onboarding_completed,
            'wrapStatus', coalesce(w.summary->'statuses'->>h.id::text, 'unavailable')
        ) ORDER BY h.name, h.id)
        FROM public.admin_house_overview h
    ), '[]'::jsonb),
    'messagesLast24Hours', m.summary->'count',
    'lettersAwaitingReview', l.summary->'count',
    'publishedFaqCount', f.summary->'count',
    'sources', jsonb_build_object(
        'messages', m.summary->'available', 'letters', l.summary->'available',
        'wrap', w.summary->'available', 'faq', f.summary->'available'
    ),
    'generatedAt', now()
) AS summary
FROM camper_counts c
CROSS JOIN public.admin_summary_messages m
CROSS JOIN public.admin_summary_letters l
CROSS JOIN public.admin_summary_faq f
CROSS JOIN public.admin_summary_wrap w;

CREATE FUNCTION public.admin_patch_house(p_admin uuid, p_house uuid, p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    previous public.houses;
    updated public.houses;
    changed_fields text[] := ARRAY[]::text[];
    before_meta jsonb := '{}'::jsonb;
    after_meta jsonb := '{}'::jsonb;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE id = p_admin AND role = 'super_admin') THEN
        RAISE insufficient_privilege;
    END IF;
    IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' OR p_patch = '{}'::jsonb
       OR p_patch - ARRAY['description', 'motto', 'image_reference'] <> '{}'::jsonb
       OR EXISTS (SELECT 1 FROM jsonb_each(p_patch) v WHERE jsonb_typeof(v.value) NOT IN ('null', 'string'))
       OR (
           p_patch->>'image_reference' IS NOT NULL
           AND p_patch->>'image_reference' !~ '^/images/houses/house-[1-8][.]png$'
       ) THEN
        RAISE check_violation;
    END IF;

    SELECT * INTO previous FROM public.houses WHERE id = p_house FOR UPDATE;
    IF NOT FOUND THEN RETURN NULL; END IF;

    IF p_patch ? 'description' AND previous.description IS DISTINCT FROM p_patch->>'description' THEN
        changed_fields := array_append(changed_fields, 'description');
    END IF;
    IF p_patch ? 'motto' AND previous.motto IS DISTINCT FROM p_patch->>'motto' THEN
        changed_fields := array_append(changed_fields, 'motto');
    END IF;
    IF p_patch ? 'image_reference' AND previous.image_reference IS DISTINCT FROM p_patch->>'image_reference' THEN
        changed_fields := array_append(changed_fields, 'imageReference');
    END IF;

    IF cardinality(changed_fields) > 0 THEN
        UPDATE public.houses SET
            description = CASE WHEN p_patch ? 'description' THEN p_patch->>'description' ELSE description END,
            motto = CASE WHEN p_patch ? 'motto' THEN p_patch->>'motto' ELSE motto END,
            image_reference = CASE WHEN p_patch ? 'image_reference' THEN p_patch->>'image_reference' ELSE image_reference END
        WHERE id = p_house RETURNING * INTO updated;

        IF 'imageReference' = ANY(changed_fields) THEN
            -- Existing references may predate the asset catalog.
            IF previous.image_reference IS NULL OR previous.image_reference ~ '^/images/houses/house-[1-8][.]png$' THEN
                before_meta := jsonb_build_object('imageReference', previous.image_reference);
            END IF;
            after_meta := jsonb_build_object('imageReference', updated.image_reference);
        END IF;

        INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, meta)
        VALUES (p_admin, 'houses.update', 'house', p_house,
            jsonb_build_object('changedFields', changed_fields, 'before', before_meta, 'after', after_meta));
    END IF;

    RETURN (SELECT to_jsonb(h) FROM public.admin_house_overview h WHERE h.id = p_house);
END;
$$;

REVOKE ALL ON public.admin_house_overview, public.admin_summary_messages,
    public.admin_summary_letters, public.admin_summary_faq, public.admin_summary_wrap,
    public.admin_dashboard_summary FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.admin_house_overview, public.admin_summary_messages,
    public.admin_summary_letters, public.admin_summary_faq, public.admin_summary_wrap,
    public.admin_dashboard_summary TO service_role;

REVOKE ALL ON FUNCTION public.admin_summary_source(text),
    public.admin_patch_house(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_summary_source(text),
    public.admin_patch_house(uuid, uuid, jsonb) TO service_role;
