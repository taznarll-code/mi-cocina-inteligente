-- REVIEW ONLY. Requires private validated_uid helper. No production deployment.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_household_private.is_household_owner(target uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE actor uuid;
BEGIN
 BEGIN actor:=kitchen_session_private.validated_uid();
 EXCEPTION WHEN insufficient_privilege THEN RETURN false; END;
 RETURN EXISTS(SELECT 1 FROM public.kitchen_households h WHERE h.id=target AND h.owner_id=actor);
END $$;
COMMIT;
-- Preserve transfer_auth_uid unchanged, including restricted executor dependencies.
