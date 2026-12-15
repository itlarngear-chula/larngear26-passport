-- D1 maps the existing identity roles to Admin (staff) and Super Admin (super_admin).
ALTER TABLE public.admins
    DROP CONSTRAINT admins_role_check,
    ADD CONSTRAINT admins_role_check CHECK (role IN ('staff', 'super_admin'));

ALTER TABLE public.campers
    ADD COLUMN deactivated_at timestamptz,
    ADD COLUMN deactivated_by uuid REFERENCES public.admins(id) ON DELETE SET NULL,
    ADD COLUMN deactivation_reason text;

CREATE INDEX idx_campers_deactivated_at ON public.campers (deactivated_at);

CREATE TABLE public.admin_audit_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id uuid NOT NULL REFERENCES public.admins(id),
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    meta jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(meta) = 'object'),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_admin_audit_log_created_at ON public.admin_audit_log (created_at DESC);
CREATE INDEX idx_admin_audit_log_entity ON public.admin_audit_log (entity_type, entity_id);

CREATE TABLE public.camper_import_batches (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id uuid NOT NULL REFERENCES public.admins(id),
    file_name text NOT NULL,
    status text NOT NULL DEFAULT 'previewed'
        CHECK (status IN ('previewed', 'committed', 'failed')),
    summary jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(summary) = 'object'),
    rows jsonb CHECK (jsonb_typeof(rows) = 'array'),
    created_at timestamptz NOT NULL DEFAULT now(),
    committed_at timestamptz,
    CONSTRAINT camper_import_batches_status_payload_check CHECK (
        (status = 'previewed' AND rows IS NOT NULL AND committed_at IS NULL)
        OR (status = 'committed' AND rows IS NULL AND committed_at IS NOT NULL)
        OR (status = 'failed' AND rows IS NULL AND committed_at IS NULL)
    )
);

-- Use the backend service role until the policies from IT-186 are implemented.
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camper_import_batches ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_audit_log, public.camper_import_batches
    FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.admin_audit_log TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.camper_import_batches TO service_role;
