CREATE TABLE public.wrap_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id uuid NOT NULL REFERENCES public.houses(id),
    version integer NOT NULL CHECK (version > 0),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    -- Validate individual slide types in the shared validator once D1/D2 are confirmed.
    slides jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(slides) = 'array'),
    generated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    published_by uuid REFERENCES public.admins(id),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (house_id, version),
    CHECK ((published_at IS NULL) = (published_by IS NULL)),
    CHECK (status <> 'published' OR published_at IS NOT NULL),
    CHECK (status <> 'draft' OR published_at IS NULL)
);

CREATE UNIQUE INDEX idx_wrap_snapshots_one_published_per_house
    ON public.wrap_snapshots (house_id) WHERE status = 'published';

CREATE INDEX idx_wrap_snapshots_house_status
    ON public.wrap_snapshots (house_id, status);

CREATE TABLE public.wrap_manual_inputs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id uuid NOT NULL REFERENCES public.houses(id),
    key text NOT NULL CHECK (btrim(key) <> ''),
    value jsonb NOT NULL,
    updated_by uuid NOT NULL REFERENCES public.admins(id),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (house_id, key)
);

CREATE TABLE public.wrap_settings (
    id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    is_open boolean NOT NULL DEFAULT false,
    opens_at timestamptz
);

INSERT INTO public.wrap_settings DEFAULT VALUES;

CREATE TRIGGER trg_wrap_snapshots_updated_at
    BEFORE UPDATE ON public.wrap_snapshots
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_wrap_manual_inputs_updated_at
    BEFORE UPDATE ON public.wrap_manual_inputs
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- Deny direct client access until IT-152 adds role-specific policies.
ALTER TABLE public.wrap_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wrap_manual_inputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wrap_settings ENABLE ROW LEVEL SECURITY;
