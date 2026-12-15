-- Synthetic gateway boundary: only a trusted gateway role may supply verified context.
-- This does not verify tokens or expose an RPC in production.
BEGIN;
CREATE ROLE transfer_lab_gateway NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE transfer_lab_browser NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA transfer_lab TO transfer_lab_gateway,transfer_lab_browser;
CREATE ROLE transfer_lab_executor NOLOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
GRANT USAGE ON SCHEMA transfer_lab TO transfer_lab_executor;
GRANT SELECT ON transfer_lab.users,transfer_lab.sessions TO transfer_lab_executor;
-- Row locking requires UPDATE privilege; UPDATE policies reject writes with WITH CHECK(false).
GRANT UPDATE(id) ON transfer_lab.users,transfer_lab.sessions TO transfer_lab_executor;
CREATE POLICY executor_users ON transfer_lab.users FOR SELECT TO transfer_lab_executor USING(true);
CREATE POLICY executor_sessions ON transfer_lab.sessions FOR SELECT TO transfer_lab_executor USING(true);
CREATE POLICY executor_users_lock ON transfer_lab.users FOR UPDATE TO transfer_lab_executor USING(true) WITH CHECK(false);
CREATE POLICY executor_sessions_lock ON transfer_lab.sessions FOR UPDATE TO transfer_lab_executor USING(true) WITH CHECK(false);
GRANT SELECT ON transfer_lab.households,transfer_lab.members,transfer_lab.requests TO transfer_lab_executor;
GRANT UPDATE(owner_id,version) ON transfer_lab.households TO transfer_lab_executor;
GRANT UPDATE(owner_id),DELETE ON transfer_lab.members TO transfer_lab_executor;
GRANT INSERT,UPDATE(status) ON transfer_lab.requests TO transfer_lab_executor;
CREATE POLICY executor_households ON transfer_lab.households TO transfer_lab_executor USING(true) WITH CHECK(true);
CREATE POLICY executor_members ON transfer_lab.members TO transfer_lab_executor USING(true) WITH CHECK(true);
CREATE POLICY executor_requests ON transfer_lab.requests TO transfer_lab_executor USING(true) WITH CHECK(true);
GRANT EXECUTE ON FUNCTION transfer_lab.require_session(uuid,uuid),transfer_lab.accept_request(uuid,uuid),transfer_lab.cancel_request(uuid,uuid),transfer_lab.accept_authenticated(uuid,uuid,uuid),transfer_lab.cancel_authenticated(uuid,uuid,uuid),transfer_lab.propose_authenticated(uuid,uuid,uuid,uuid) TO transfer_lab_executor;
CREATE TABLE transfer_lab.unrelated_private(id integer);
REVOKE ALL ON transfer_lab.unrelated_private FROM PUBLIC;

CREATE FUNCTION transfer_lab.gateway_transfer(p_action text,p_target uuid,p_recipient uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid; sid uuid;
BEGIN
 actor:=nullif(current_setting('transfer_lab.verified_actor',true),'')::uuid;
 sid:=nullif(current_setting('transfer_lab.verified_session',true),'')::uuid;
 IF actor IS NULL OR sid IS NULL THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 CASE p_action
 WHEN 'propose' THEN RETURN transfer_lab.propose_authenticated(p_target,p_recipient,actor,sid);
 WHEN 'accept' THEN
 IF p_recipient IS NOT NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
 PERFORM transfer_lab.accept_authenticated(p_target,actor,sid); RETURN p_target;
 WHEN 'cancel' THEN
 IF p_recipient IS NOT NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
 PERFORM transfer_lab.cancel_authenticated(p_target,actor,sid); RETURN p_target;
 ELSE RAISE EXCEPTION 'invalid action' USING ERRCODE='22023';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION transfer_lab.gateway_transfer(text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION transfer_lab.gateway_transfer(text,uuid,uuid) TO transfer_lab_gateway;
ALTER FUNCTION transfer_lab.gateway_transfer(text,uuid,uuid) OWNER TO transfer_lab_executor;
SET LOCAL ROLE transfer_lab_executor;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolsuper OR rolbypassrls OR rolcanlogin)) THEN RAISE EXCEPTION 'executor privileges excessive'; END IF;
 IF has_table_privilege(current_user,'transfer_lab.unrelated_private','SELECT') OR has_table_privilege(current_user,'transfer_lab.users','DELETE') OR has_column_privilege(current_user,'transfer_lab.households','expenses','UPDATE') THEN RAISE EXCEPTION 'executor scope excessive'; END IF;
END $$;
RESET ROLE;
INSERT INTO transfer_lab.users(id) VALUES ('00000000-0000-0000-0000-000000001220'),('00000000-0000-0000-0000-000000001230'),('00000000-0000-0000-0000-000000001240');
INSERT INTO transfer_lab.sessions VALUES ('00000000-0000-0000-0000-000000001221','00000000-0000-0000-0000-000000001220',now(),NULL),('00000000-0000-0000-0000-000000001231','00000000-0000-0000-0000-000000001230',now(),NULL),('00000000-0000-0000-0000-000000001241','00000000-0000-0000-0000-000000001240',now(),NULL);
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000001210','00000000-0000-0000-0000-000000001220',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES ('00000000-0000-0000-0000-000000001210','00000000-0000-0000-0000-000000001230','00000000-0000-0000-0000-000000001220',true,'{}');
SET LOCAL ROLE transfer_lab_browser;
SELECT set_config('transfer_lab.verified_actor','00000000-0000-0000-0000-000000001220',true);
SELECT set_config('transfer_lab.verified_session','00000000-0000-0000-0000-000000001221',true);
DO $$ BEGIN
 BEGIN
 PERFORM transfer_lab.gateway_transfer('propose','00000000-0000-0000-0000-000000001210','00000000-0000-0000-0000-000000001230');
 RAISE EXCEPTION 'browser bypassed gateway';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE transfer_lab_gateway;
SELECT set_config('transfer_lab.verified_actor','',true);
SELECT set_config('transfer_lab.verified_session','',true);
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000001210'; r constant uuid:='00000000-0000-0000-0000-000000001230'; q uuid;
BEGIN
 BEGIN
 PERFORM transfer_lab.gateway_transfer('propose',h,r);
 RAISE EXCEPTION 'missing context accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('transfer_lab.verified_actor','00000000-0000-0000-0000-000000001220',true);
 PERFORM set_config('transfer_lab.verified_session','00000000-0000-0000-0000-000000001221',true);
 q:=transfer_lab.gateway_transfer('propose',h,r);
 PERFORM set_config('transfer_lab.verified_actor','00000000-0000-0000-0000-000000001240',true);
 PERFORM set_config('transfer_lab.verified_session','00000000-0000-0000-0000-000000001241',true);
 BEGIN
 PERFORM transfer_lab.gateway_transfer('accept',q);
 RAISE EXCEPTION 'third-party accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('transfer_lab.verified_actor',r::text,true);
 PERFORM set_config('transfer_lab.verified_session','00000000-0000-0000-0000-000000001231',true);
 PERFORM transfer_lab.gateway_transfer('accept',q);
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id='00000000-0000-0000-0000-000000001210' AND owner_id='00000000-0000-0000-0000-000000001230' AND version=8) THEN RAISE EXCEPTION 'gateway transfer failed'; END IF;
END $$;
ROLLBACK;
