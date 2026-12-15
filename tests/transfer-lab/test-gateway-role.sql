-- Isolated authorization gateway role test. No production endpoint.
BEGIN;
CREATE ROLE transfer_lab_gateway NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE transfer_lab_browser NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA transfer_lab TO transfer_lab_gateway,transfer_lab_browser;
-- Gateway is a trusted backend, never a browser role. Explicit allowlist.
-- Fixtures execute as the database owner; the restricted role tests the ACL boundary.
GRANT EXECUTE ON FUNCTION transfer_lab.propose_authenticated(uuid,uuid,uuid,uuid),transfer_lab.accept_authenticated(uuid,uuid,uuid),transfer_lab.cancel_authenticated(uuid,uuid,uuid) TO transfer_lab_gateway;
DO $$
BEGIN
 IF NOT has_function_privilege('transfer_lab_gateway','transfer_lab.propose_authenticated(uuid,uuid,uuid,uuid)','EXECUTE') OR NOT has_function_privilege('transfer_lab_gateway','transfer_lab.accept_authenticated(uuid,uuid,uuid)','EXECUTE') OR NOT has_function_privilege('transfer_lab_gateway','transfer_lab.cancel_authenticated(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'gateway allowlist incomplete'; END IF;
 IF has_function_privilege('transfer_lab_gateway','transfer_lab.accept_request(uuid,uuid)','EXECUTE') OR has_function_privilege('transfer_lab_gateway','transfer_lab.cancel_request(uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'gateway exposed internal mutation'; END IF;
 IF has_function_privilege('transfer_lab_browser','transfer_lab.propose_authenticated(uuid,uuid,uuid,uuid)','EXECUTE') OR has_function_privilege('transfer_lab_browser','transfer_lab.accept_authenticated(uuid,uuid,uuid)','EXECUTE') OR has_function_privilege('transfer_lab_browser','transfer_lab.cancel_authenticated(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'browser can call trusted operations'; END IF;
 IF has_table_privilege('transfer_lab_gateway','transfer_lab.sessions','SELECT') OR has_table_privilege('transfer_lab_gateway','transfer_lab.requests','UPDATE') THEN RAISE EXCEPTION 'gateway direct access'; END IF;
END $$;
-- Invoker functions currently need additional scoped privileges or a dedicated
-- non-exposed definer role. Fail closed until that architecture is implemented.
SET LOCAL ROLE transfer_lab_gateway;
DO $$ BEGIN
 BEGIN
 PERFORM transfer_lab.accept_authenticated('00000000-0000-0000-0000-000000001101','00000000-0000-0000-0000-000000001120','00000000-0000-0000-0000-000000001121');
 RAISE EXCEPTION 'gateway unexpectedly operational before scoped execution implementation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
