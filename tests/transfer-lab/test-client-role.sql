-- Disposable CI laboratory: role and column grants, not production authentication.
BEGIN;
CREATE ROLE transfer_lab_client NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA transfer_lab TO transfer_lab_client;
GRANT SELECT ON transfer_lab.households TO transfer_lab_client;
GRANT UPDATE(pantry,shopping,expenses,version) ON transfer_lab.households TO transfer_lab_client;
CREATE POLICY lab_read ON transfer_lab.households FOR SELECT TO transfer_lab_client USING(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid);
CREATE POLICY lab_update ON transfer_lab.households FOR UPDATE TO transfer_lab_client USING(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid) WITH CHECK(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid);
INSERT INTO transfer_lab.households VALUES
('00000000-0000-0000-0000-000000001010','00000000-0000-0000-0000-000000001020',7,'["rice"]','["milk"]','[12]'),
('00000000-0000-0000-0000-000000001011','00000000-0000-0000-0000-000000001030',7,'[]','[]','[]');
SET LOCAL ROLE transfer_lab_client;
SELECT set_config('transfer_lab.actor','00000000-0000-0000-0000-000000001020',true);
DO $$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM transfer_lab.households)<>1 THEN RAISE EXCEPTION 'row isolation failed'; END IF;
 UPDATE transfer_lab.households SET pantry='["rice","beans"]' WHERE id='00000000-0000-0000-0000-000000001010';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'legitimate edit denied'; END IF;
 UPDATE transfer_lab.households SET pantry='["unauthorized"]' WHERE id='00000000-0000-0000-0000-000000001011';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'cross-household edit allowed'; END IF;
 BEGIN
 UPDATE transfer_lab.households SET owner_id='00000000-0000-0000-0000-000000001030';
 RAISE EXCEPTION 'ownership column writable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM transfer_lab.accept_request('00000000-0000-0000-0000-000000001001','00000000-0000-0000-0000-000000001020');
 RAISE EXCEPTION 'internal function callable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM transfer_lab.cancel_authenticated('00000000-0000-0000-0000-000000001001','00000000-0000-0000-0000-000000001020','00000000-0000-0000-0000-000000001021');
 RAISE EXCEPTION 'trusted wrapper callable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM 1 FROM transfer_lab.requests;
 RAISE EXCEPTION 'private requests readable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM 1 FROM transfer_lab.sessions;
 RAISE EXCEPTION 'private sessions readable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id='00000000-0000-0000-0000-000000001010' AND owner_id='00000000-0000-0000-0000-000000001020' AND pantry='["rice","beans"]'::jsonb) THEN RAISE EXCEPTION 'legitimate edit missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id='00000000-0000-0000-0000-000000001011' AND pantry='[]'::jsonb) THEN RAISE EXCEPTION 'other household changed'; END IF;
END $$;
ROLLBACK;
