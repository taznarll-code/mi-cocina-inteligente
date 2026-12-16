-- Reversible role privilege rehearsal, executed successfully 2026-12-16.
-- Not a migration. No production privileges persist.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
CREATE ROLE kitchen_account_deletion_executor NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
GRANT USAGE ON SCHEMA kitchen_household_private TO kitchen_account_deletion_executor;
GRANT EXECUTE ON FUNCTION kitchen_household_private.require_transfer_session(uuid,uuid) TO kitchen_account_deletion_executor;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_auth_uid() TO kitchen_account_deletion_executor;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_auth_jwt() TO kitchen_account_deletion_executor;
GRANT USAGE ON SCHEMA public TO kitchen_account_deletion_executor;
GRANT SELECT(owner_id) ON public.kitchen_households TO kitchen_account_deletion_executor;
CREATE POLICY kitchen_account_deletion_owner_preflight ON public.kitchen_households FOR SELECT TO kitchen_account_deletion_executor USING (owner_id=(SELECT kitchen_household_private.transfer_auth_uid()));
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kitchen_account_deletion_executor' AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolreplication)) THEN RAISE EXCEPTION 'unsafe role'; END IF;
 IF NOT has_column_privilege('kitchen_account_deletion_executor','public.kitchen_households','owner_id','SELECT') OR has_table_privilege('kitchen_account_deletion_executor','public.kitchen_households','SELECT') OR has_table_privilege('kitchen_account_deletion_executor','public.kitchen_households','DELETE') OR has_table_privilege('kitchen_account_deletion_executor','public.kitchen_households','UPDATE') OR has_table_privilege('kitchen_account_deletion_executor','public.kitchen_households','INSERT') THEN RAISE EXCEPTION 'unexpected household access'; END IF;
 IF has_table_privilege('kitchen_account_deletion_executor','auth.users','SELECT') OR has_table_privilege('kitchen_account_deletion_executor','auth.users','DELETE') OR has_table_privilege('kitchen_account_deletion_executor','auth.sessions','SELECT') OR has_table_privilege('kitchen_account_deletion_executor','auth.sessions','DELETE') THEN RAISE EXCEPTION 'unexpected auth access'; END IF;
 IF pg_has_role('authenticated','kitchen_account_deletion_executor','MEMBER') OR pg_has_role('anon','kitchen_account_deletion_executor','MEMBER') OR pg_has_role('service_role','kitchen_account_deletion_executor','MEMBER') THEN RAISE EXCEPTION 'unexpected membership'; END IF;
END $$;
DO $
DECLARE unexpected integer;
BEGIN
 SELECT count(*) INTO unexpected FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE a.attnum>0 AND NOT a.attisdropped AND c.relkind IN ('r','p','v','m') AND (n.nspname IN ('public','auth','storage') OR n.nspname LIKE 'kitchen_%') AND has_schema_privilege('kitchen_account_deletion_executor',n.oid,'USAGE') AND (has_column_privilege('kitchen_account_deletion_executor',c.oid,a.attnum,'INSERT') OR has_column_privilege('kitchen_account_deletion_executor',c.oid,a.attnum,'UPDATE') OR has_column_privilege('kitchen_account_deletion_executor',c.oid,a.attnum,'REFERENCES') OR (has_column_privilege('kitchen_account_deletion_executor',c.oid,a.attnum,'SELECT') AND NOT (n.nspname='public' AND c.relname='kitchen_households' AND a.attname='owner_id')));
 IF unexpected<>0 THEN RAISE EXCEPTION 'unexpected column privileges: %',unexpected; END IF;
 SELECT count(*) INTO unexpected FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p','v','m') AND (n.nspname IN ('public','auth','storage') OR n.nspname LIKE 'kitchen_%') AND has_schema_privilege('kitchen_account_deletion_executor',n.oid,'USAGE') AND (has_table_privilege('kitchen_account_deletion_executor',c.oid,'DELETE') OR has_table_privilege('kitchen_account_deletion_executor',c.oid,'TRUNCATE') OR has_table_privilege('kitchen_account_deletion_executor',c.oid,'TRIGGER'));
 IF unexpected<>0 THEN RAISE EXCEPTION 'unexpected table mutation privileges: %',unexpected; END IF;
 SELECT count(*) INTO unexpected FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname='public' OR n.nspname LIKE 'kitchen_%' OR n.nspname IN ('auth','storage')) AND p.prosecdef AND has_schema_privilege('kitchen_account_deletion_executor',n.oid,'USAGE') AND has_function_privilege('kitchen_account_deletion_executor',p.oid,'EXECUTE') AND NOT (n.nspname='kitchen_household_private' AND p.oid IN ('kitchen_household_private.require_transfer_session(uuid,uuid)'::regprocedure,'kitchen_household_private.transfer_auth_uid()'::regprocedure,'kitchen_household_private.transfer_auth_jwt()'::regprocedure));
 IF unexpected<>0 THEN RAISE EXCEPTION 'unexpected privileged functions: %',unexpected; END IF;
END $;
ROLLBACK;
-- Separate follow-up verified role and policy absent.
-- Before activation: audit inherited PUBLIC function/column privileges, existing RLS policies,
-- real authenticated positive/negative calls, concurrency, and separate revocation/deletion workflow.
