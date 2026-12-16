-- Admin FAQ API support ([06] IT-06-BE-03). Requires 20261212171600_faq.sql.

-- Explicit application grants, independent of project default privileges.
GRANT SELECT, INSERT, UPDATE ON public.faq_categories, public.faqs TO service_role;

-- A non-deleted FAQ must belong to a non-deleted category. FOR SHARE waits for
-- a concurrent category delete, which the BE-01 trigger alone cannot see.
-- AFTER, so rows skipped by the seed's ON CONFLICT DO NOTHING are not checked.
CREATE FUNCTION public.require_active_faq_category()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.deleted_at IS NULL THEN
        PERFORM 1
        FROM public.faq_categories c
        WHERE c.id = NEW.category_id AND c.deleted_at IS NULL
        FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'faqs_active_category: category % is missing or deleted', NEW.category_id
                USING ERRCODE = '23503';
        END IF;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_faqs_require_active_category
    AFTER INSERT OR UPDATE OF category_id, deleted_at ON public.faqs
    FOR EACH ROW
    EXECUTE FUNCTION public.require_active_faq_category();

-- Reordering takes the complete set of non-deleted ids and writes 0..n-1 in one
-- transaction. Returns false, changing nothing, when the ids are not that set.
CREATE FUNCTION public.reorder_faq_categories(p_ids uuid[])
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    PERFORM 1 FROM public.faq_categories c
    WHERE c.deleted_at IS NULL
    ORDER BY c.id
    FOR UPDATE;

    IF (SELECT array_agg(c.id ORDER BY c.id) FROM public.faq_categories c
        WHERE c.deleted_at IS NULL)
       IS DISTINCT FROM (SELECT array_agg(i ORDER BY i) FROM unnest(p_ids) AS i)
    THEN
        RETURN false;
    END IF;

    UPDATE public.faq_categories c
    SET sort_order = o.position - 1
    FROM unnest(p_ids) WITH ORDINALITY AS o(id, position)
    WHERE c.id = o.id AND c.sort_order <> o.position - 1;
    RETURN true;
END;
$$;

CREATE FUNCTION public.reorder_faqs(p_category_id uuid, p_ids uuid[], p_admin_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    PERFORM 1 FROM public.faqs f
    WHERE f.category_id = p_category_id AND f.deleted_at IS NULL
    ORDER BY f.id
    FOR UPDATE;

    IF (SELECT array_agg(f.id ORDER BY f.id) FROM public.faqs f
        WHERE f.category_id = p_category_id AND f.deleted_at IS NULL)
       IS DISTINCT FROM (SELECT array_agg(i ORDER BY i) FROM unnest(p_ids) AS i)
    THEN
        RETURN false;
    END IF;

    UPDATE public.faqs f
    SET sort_order = o.position - 1, updated_by = p_admin_id
    FROM unnest(p_ids) WITH ORDINALITY AS o(id, position)
    WHERE f.id = o.id AND f.sort_order <> o.position - 1;
    RETURN true;
END;
$$;

-- Keyset page in the order campers see. The keyword is matched literally.
CREATE FUNCTION public.list_admin_faqs(
    p_limit integer,
    p_category_id uuid DEFAULT NULL,
    p_is_published boolean DEFAULT NULL,
    p_keyword text DEFAULT NULL,
    p_include_deleted boolean DEFAULT false,
    p_after_category_order integer DEFAULT NULL,
    p_after_category_id uuid DEFAULT NULL,
    p_after_order integer DEFAULT NULL,
    p_after_id uuid DEFAULT NULL
)
RETURNS TABLE (
    id uuid,
    category_id uuid,
    category_sort_order integer,
    question text,
    answer text,
    sort_order integer,
    is_published boolean,
    created_at timestamptz,
    updated_at timestamptz,
    updated_by uuid,
    deleted_at timestamptz,
    deleted_by uuid
)
LANGUAGE sql STABLE
SET search_path = ''
AS $$
    SELECT f.id, f.category_id, c.sort_order, f.question, f.answer, f.sort_order,
           f.is_published, f.created_at, f.updated_at, f.updated_by, f.deleted_at, f.deleted_by
    FROM public.faqs f
    JOIN public.faq_categories c ON c.id = f.category_id
    WHERE (p_include_deleted OR f.deleted_at IS NULL)
      AND (p_category_id IS NULL OR f.category_id = p_category_id)
      AND (p_is_published IS NULL OR f.is_published = p_is_published)
      AND (p_keyword IS NULL
           OR strpos(lower(f.question), lower(p_keyword)) > 0
           OR strpos(lower(f.answer), lower(p_keyword)) > 0)
      AND (p_after_id IS NULL
           OR (c.sort_order, c.id, f.sort_order, f.id)
              > (p_after_category_order, p_after_category_id, p_after_order, p_after_id))
    ORDER BY c.sort_order, c.id, f.sort_order, f.id
    LIMIT p_limit;
$$;

REVOKE EXECUTE ON FUNCTION public.require_active_faq_category(),
    public.reorder_faq_categories(uuid[]),
    public.reorder_faqs(uuid, uuid[], uuid),
    public.list_admin_faqs(integer, uuid, boolean, text, boolean, integer, uuid, integer, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_faq_categories(uuid[]),
    public.reorder_faqs(uuid, uuid[], uuid),
    public.list_admin_faqs(integer, uuid, boolean, text, boolean, integer, uuid, integer, uuid)
    TO service_role;
