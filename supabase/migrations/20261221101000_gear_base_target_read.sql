-- The Admin API needs the exact ledger total for the selected house and base.
GRANT EXECUTE ON FUNCTION public.gear_source_total(uuid, text, text) TO service_role;
