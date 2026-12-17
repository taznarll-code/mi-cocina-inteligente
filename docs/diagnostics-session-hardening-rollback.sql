-- REVIEW ONLY. Exact pre-hardening function definition from production catalog.
-- Restore only following approved deployment; preserve ownership and ACL.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_diagnostics_private.can_manage()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from kitchen_diagnostics_private.maintainers where user_id=auth.uid())$function$;
COMMIT;
