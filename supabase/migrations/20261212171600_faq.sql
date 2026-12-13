-- FAQ schema: categories and questions/answers ([06] IT-06-BE-01)
CREATE TABLE public.faq_categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (btrim(name, E' \t\n\r') <> '' AND char_length(name) <= 100),
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

-- Category names must be unique among active (non-deleted) rows
CREATE UNIQUE INDEX uq_faq_categories_active_name
    ON public.faq_categories (lower(btrim(name, E' \t\n\r')))
    WHERE deleted_at IS NULL;

-- Read path for active categories ordered by sort_order
CREATE INDEX idx_faq_categories_active_sort
    ON public.faq_categories (sort_order, id)
    WHERE deleted_at IS NULL;

CREATE TRIGGER trg_faq_categories_updated_at
    BEFORE UPDATE ON public.faq_categories
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.faqs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id uuid NOT NULL REFERENCES public.faq_categories(id) ON DELETE RESTRICT,
    question text NOT NULL CHECK (btrim(question, E' \t\n\r') <> '' AND char_length(question) <= 300),
    answer text NOT NULL CHECK (btrim(answer, E' \t\n\r') <> '' AND char_length(answer) <= 5000),
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    is_published boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid REFERENCES public.admins(id) ON DELETE RESTRICT,
    deleted_at timestamptz,
    deleted_by uuid REFERENCES public.admins(id) ON DELETE RESTRICT,

    -- Prevent setting deleted_by on an active (non-deleted) row
    CONSTRAINT chk_faqs_deleted_by_requires_deleted_at
        CHECK (deleted_by IS NULL OR deleted_at IS NOT NULL)
);

-- Main read path: ordered FAQs per category
CREATE INDEX idx_faqs_category_sort
    ON public.faqs (category_id, sort_order, id);

-- Published / active filter path
CREATE INDEX idx_faqs_published_active
    ON public.faqs (is_published, deleted_at);

-- Supporting FK indexes for admin audit columns
CREATE INDEX idx_faqs_updated_by
    ON public.faqs (updated_by)
    WHERE updated_by IS NOT NULL;

CREATE INDEX idx_faqs_deleted_by
    ON public.faqs (deleted_by)
    WHERE deleted_by IS NOT NULL;

CREATE TRIGGER trg_faqs_updated_at
    BEFORE UPDATE ON public.faqs
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Block soft-deleting a category while any non-deleted FAQ still references it
CREATE OR REPLACE FUNCTION public.prevent_soft_delete_nonempty_faq_category()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
        IF EXISTS (
            SELECT 1
            FROM public.faqs
            WHERE category_id = OLD.id
              AND deleted_at IS NULL
        ) THEN
            RAISE EXCEPTION 'Cannot soft-delete FAQ category % while active FAQs exist', OLD.id
                USING ERRCODE = '23503';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_faq_categories_block_nonempty_soft_delete
    BEFORE UPDATE OF deleted_at ON public.faq_categories
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_soft_delete_nonempty_faq_category();

-- Service-role only by default; revoke client Data API grants and keep RLS enabled
ALTER TABLE public.faq_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.faq_categories FROM anon, authenticated;
REVOKE ALL ON public.faqs FROM anon, authenticated;
