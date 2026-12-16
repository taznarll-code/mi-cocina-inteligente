-- Reviewed 2026-12-16 against actual Supabase schema.
-- Transactional rehearsal only. No account or session mutation.
-- Not a migration, not an exposed RPC, not production-ready.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
CREATE SCHEMA kitchen_account_deletion_private;
REVOKE ALL ON SCHEMA kitchen_account_deletion_private FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION kitchen_account_deletion_private.preflight() RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor uuid; sid uuid;
BEGIN
 actor:=auth.uid();
 IF actor IS NULL OR coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 PERFORM kitchen_household_private.require_transfer_session(actor,sid);
 IF EXISTS(SELECT 1 FROM public.kitchen_households WHERE owner_id=actor) THEN RETURN 'household_blocked'; END IF;
 RETURN 'eligible_for_request';
END $$;
REVOKE ALL ON FUNCTION kitchen_account_deletion_private.preflight() FROM PUBLIC,anon,authenticated,service_role;
DO $$ BEGIN
 IF has_function_privilege('authenticated','kitchen_account_deletion_private.preflight()','EXECUTE') OR has_function_privilege('anon','kitchen_account_deletion_private.preflight()','EXECUTE') OR has_function_privilege('service_role','kitchen_account_deletion_private.preflight()','EXECUTE') THEN RAISE EXCEPTION 'unexpected access'; END IF;
 BEGIN
 PERFORM kitchen_account_deletion_private.preflight();
 RAISE EXCEPTION 'unauthenticated call accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
-- Separate follow-up query confirmed schema absent after rollback.
-- Outstanding: positive tests with real Auth sessions, least-privilege
-- execution role and visibility of all owned households, lifecycle integration,
-- global logout, final deletion and retention audit.
