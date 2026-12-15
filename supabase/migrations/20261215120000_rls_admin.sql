-- The app uses opaque cookies. The Next.js server resolves the actor and calls
-- Supabase with service_role. Browser JWTs do not authorize Admin table access.

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camper_import_batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_audit_log_deny_clients ON public.admin_audit_log
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

CREATE POLICY camper_import_batches_deny_clients ON public.camper_import_batches
    AS RESTRICTIVE FOR ALL TO anon, authenticated
    USING (false) WITH CHECK (false);

REVOKE ALL ON public.admin_audit_log, public.camper_import_batches
    FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT ON public.admin_audit_log TO service_role;
GRANT SELECT, INSERT ON public.camper_import_batches TO service_role;
GRANT UPDATE (status, summary, rows, committed_at)
    ON public.camper_import_batches TO service_role;

-- A column-level REVOKE does not override table-level access. Follow IT-126's
-- server-only base table boundary, including when that migration is still pending.
REVOKE SELECT, INSERT, UPDATE ON public.campers FROM PUBLIC, anon, authenticated;
REVOKE SELECT (deactivated_at, deactivated_by, deactivation_reason),
       INSERT (deactivated_at, deactivated_by, deactivation_reason),
       UPDATE (deactivated_at, deactivated_by, deactivation_reason)
    ON public.campers FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.admin_house_overview, public.admin_summary_messages,
    public.admin_summary_letters, public.admin_summary_faq, public.admin_summary_wrap,
    public.admin_dashboard_summary FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_summary_source(text),
    public.admin_patch_house(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;

-- The server passes the actor from the verified session, never from a request
-- parameter. Recheck the current role before allowing cross-Admin audit reads.
CREATE FUNCTION public.admin_list_audit(
    p_requester uuid,
    p_admin_id uuid,
    p_action text,
    p_entity_type text,
    p_entity_id uuid,
    p_from timestamptz,
    p_to timestamptz,
    p_after_created_at timestamptz,
    p_after_id uuid,
    p_limit integer
) RETURNS SETOF public.admin_audit_log
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.admins AS a
        WHERE a.id = p_requester AND a.role = 'super_admin'
    ) THEN
        RAISE insufficient_privilege USING MESSAGE = 'Audit read requires Super Admin';
    END IF;

    IF (p_after_created_at IS NULL) <> (p_after_id IS NULL) THEN
        RAISE invalid_parameter_value USING MESSAGE = 'Invalid audit cursor';
    END IF;

    RETURN QUERY
    SELECT l.* FROM public.admin_audit_log AS l
    WHERE (p_admin_id IS NULL OR l.admin_id = p_admin_id)
      AND (p_action IS NULL OR l.action = p_action)
      AND (p_entity_type IS NULL OR l.entity_type = p_entity_type)
      AND (p_entity_id IS NULL OR l.entity_id = p_entity_id)
      AND (p_from IS NULL OR l.created_at >= p_from)
      AND (p_to IS NULL OR l.created_at <= p_to)
      AND (
          p_after_id IS NULL OR
          (l.created_at, l.id) < (p_after_created_at, p_after_id)
      )
    ORDER BY l.created_at DESC, l.id DESC
    LIMIT least(greatest(p_limit, 1), 101);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_audit(
    uuid, uuid, text, text, uuid, timestamptz, timestamptz, timestamptz, uuid, integer
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_list_audit(
    uuid, uuid, text, text, uuid, timestamptz, timestamptz, timestamptz, uuid, integer
) TO service_role;
