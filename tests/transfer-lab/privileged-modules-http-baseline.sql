-- Disposable fixture: capture original function bodies and ACLs after applying local gateway's intended private ACLs.
REVOKE ALL ON SCHEMA kitchen_diagnostics_private,kitchen_premium_private,kitchen_referrals_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kitchen_diagnostics_private,kitchen_premium_private,kitchen_referrals_private FROM PUBLIC,anon,authenticated,service_role;
CREATE SCHEMA lab_module_audit;
REVOKE ALL ON SCHEMA lab_module_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE lab_module_audit.original AS
SELECT oid,proowner,proacl,pg_get_functiondef(oid) AS definition FROM pg_proc
WHERE pronamespace IN ('kitchen_diagnostics_private'::regnamespace,'kitchen_premium_private'::regnamespace,'kitchen_referrals_private'::regnamespace);
