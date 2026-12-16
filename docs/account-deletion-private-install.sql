-- Applied 2026-12-16. Private staging only; no public endpoint or deletion.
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
CREATE SCHEMA kitchen_account_deletion_private;
REVOKE ALL ON SCHEMA kitchen_account_deletion_private FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA kitchen_account_deletion_private TO kitchen_account_deletion_executor;
CREATE TABLE kitchen_account_deletion_private.requests(user_id uuid PRIMARY KEY,session_id uuid NOT NULL,expires_at timestamptz NOT NULL,state text NOT NULL CHECK(state IN ('pending','cancelled','confirmed')));
ALTER TABLE kitchen_account_deletion_private.requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON kitchen_account_deletion_private.requests FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON kitchen_account_deletion_private.requests TO kitchen_account_deletion_executor;
CREATE POLICY own_request ON kitchen_account_deletion_private.requests FOR ALL TO kitchen_account_deletion_executor USING(user_id=(SELECT kitchen_household_private.transfer_auth_uid())) WITH CHECK(user_id=(SELECT kitchen_household_private.transfer_auth_uid()));
CREATE FUNCTION kitchen_account_deletion_private.request_action(action text) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor uuid; sid uuid; r kitchen_account_deletion_private.requests%ROWTYPE; t timestamptz;
BEGIN
 IF action IS NULL OR action NOT IN ('request','cancel','confirm') THEN RAISE EXCEPTION 'invalid action' USING ERRCODE='22023'; END IF;
 actor:=kitchen_household_private.transfer_auth_uid();
 IF actor IS NULL OR coalesce(kitchen_household_private.transfer_auth_jwt()->>'session_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 sid:=(kitchen_household_private.transfer_auth_jwt()->>'session_id')::uuid;
 PERFORM kitchen_household_private.require_transfer_session(actor,sid);
 t:=clock_timestamp();
 IF action IN ('request','confirm') AND EXISTS(SELECT 1 FROM public.kitchen_households WHERE owner_id=actor) THEN RETURN 'household_blocked'; END IF;
 IF action='request' THEN
 INSERT INTO kitchen_account_deletion_private.requests VALUES(actor,sid,t+interval '15 minutes','pending') ON CONFLICT(user_id) DO UPDATE SET session_id=EXCLUDED.session_id,expires_at=EXCLUDED.expires_at,state='pending' WHERE kitchen_account_deletion_private.requests.state<>'pending' OR kitchen_account_deletion_private.requests.expires_at<=t;
 SELECT * INTO r FROM kitchen_account_deletion_private.requests WHERE user_id=actor;
 IF r.session_id<>sid THEN RETURN 'different_session_pending'; END IF;
 RETURN 'pending';
 END IF;
 SELECT * INTO r FROM kitchen_account_deletion_private.requests WHERE user_id=actor FOR UPDATE;
 IF NOT FOUND OR r.state<>'pending' OR r.expires_at<=t OR r.session_id<>sid THEN RETURN 'not_pending'; END IF;
 UPDATE kitchen_account_deletion_private.requests SET state=CASE WHEN action='cancel' THEN 'cancelled' ELSE 'confirmed' END WHERE user_id=actor;
 RETURN CASE WHEN action='cancel' THEN 'cancelled' ELSE 'confirmed' END;
END $$;
REVOKE ALL ON FUNCTION kitchen_account_deletion_private.request_action(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION kitchen_account_deletion_private.request_action(text) TO kitchen_account_deletion_executor;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM kitchen_account_deletion_private.requests) THEN RAISE EXCEPTION 'nonempty requests'; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kitchen_account_deletion_executor' AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolreplication)) THEN RAISE EXCEPTION 'unsafe role'; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname IN ('anon','authenticated','service_role','authenticator') AND (has_schema_privilege(r.oid,'kitchen_account_deletion_private','USAGE') OR has_function_privilege(r.oid,'kitchen_account_deletion_private.request_action(text)','EXECUTE') OR pg_has_role(r.oid,'kitchen_account_deletion_executor','MEMBER'))) THEN RAISE EXCEPTION 'unexpected access'; END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='kitchen_account_deletion_private.requests'::regclass) THEN RAISE EXCEPTION 'RLS missing'; END IF;
 IF has_table_privilege('kitchen_account_deletion_executor','auth.users','DELETE') OR has_table_privilege('kitchen_account_deletion_executor','auth.sessions','DELETE') OR has_table_privilege('kitchen_account_deletion_executor','public.kitchen_households','DELETE') THEN RAISE EXCEPTION 'unsafe delete grant'; END IF;
END $$;
COMMIT;