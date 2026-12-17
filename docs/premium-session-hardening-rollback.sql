-- REVIEW ONLY. Exact pre-hardening function definition from production catalog.
-- Restore only following approved deployment; preserve ownership and ACL.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_premium_private.my_entitlement()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); t timestamptz:=now(); active boolean;
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=t)) then
 raise exception 'Verified account required' using errcode='42501';end if;
 select exists(select 1 from kitchen_premium_private.entitlements where user_id=u and granted_at<=t and revoked_at is null) into active;
 return jsonb_build_object('premium',active,'server_time',t);
end; $function$;
COMMIT;
