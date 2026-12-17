-- REVIEW ONLY. No production installation or commercial activation authorized.
-- Requires the reviewed private session helper and existing caller ownership.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_premium_private.my_entitlement()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE u uuid; t timestamptz:=now(); active boolean;
BEGIN
 BEGIN
   u:=kitchen_session_private.validated_uid();
 EXCEPTION WHEN insufficient_privilege THEN
   RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501';
 END;
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL AND is_anonymous IS NOT TRUE AND deleted_at IS NULL AND (banned_until IS NULL OR banned_until<=t)) THEN
   RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501';
 END IF;
 SELECT EXISTS(SELECT 1 FROM kitchen_premium_private.entitlements WHERE user_id=u AND granted_at<=t AND revoked_at IS NULL) INTO active;
 RETURN jsonb_build_object('premium',active,'server_time',t);
END $$;
COMMIT;
-- Existing preview functions inherit the guard, retain their owner restriction
-- and commercialAccess=false. No changes to entitlements or ACLs.
