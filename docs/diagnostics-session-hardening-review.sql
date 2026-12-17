-- REVIEW ONLY. Requires private validated_uid helper and separate production approval.
-- Preserve boolean denial semantics, SECURITY DEFINER, existing ACL and owner.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_diagnostics_private.can_manage()
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE actor uuid;
BEGIN
 BEGIN
   actor := kitchen_session_private.validated_uid();
 EXCEPTION WHEN insufficient_privilege THEN
   RETURN false;
 END;
 RETURN EXISTS (SELECT 1 FROM kitchen_diagnostics_private.maintainers WHERE user_id=actor);
END $$;
COMMIT;
-- Rollback: restore exact prior definition, without changing existing grants.
-- Do not remove private helper while other callers depend on it.
