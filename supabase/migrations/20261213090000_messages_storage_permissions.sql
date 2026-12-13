-- Explicit application grants, independent of project default privileges.
-- Per-house authorization remains in BE-02/03; BE-04 owns policy follow-up.
GRANT SELECT, INSERT, UPDATE ON public.messages TO service_role;
REVOKE DELETE, TRUNCATE ON public.messages FROM service_role;

-- House FK checks also need to find soft-deleted rows.
CREATE INDEX idx_messages_house_id
    ON public.messages (house_id)
    WHERE house_id IS NOT NULL;
