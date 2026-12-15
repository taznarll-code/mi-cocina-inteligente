BEGIN;
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES
('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000030','00000000-0000-0000-0000-000000000020',true,'{"budget":true}'),
('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000040','00000000-0000-0000-0000-000000000020',true,'{"budget":false}'),
('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000050','00000000-0000-0000-0000-000000000020',false,'{}');
INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at) VALUES
('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000030',now()+interval '24 hours');
DO $$ BEGIN
 BEGIN
 PERFORM transfer_lab.accept_request('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000040');
 RAISE EXCEPTION 'wrong recipient accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
-- Force a failure at the final write, proving earlier writes roll back.
ALTER TABLE transfer_lab.requests ADD CONSTRAINT lab_force_failure CHECK(status<>'accepted');
DO $$ BEGIN
 BEGIN
 PERFORM transfer_lab.accept_request('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000030');
 RAISE EXCEPTION 'forced failure did not occur';
 EXCEPTION WHEN check_violation THEN NULL; END;
 IF (SELECT version FROM transfer_lab.households)<>7 OR (SELECT count(*) FROM transfer_lab.members)<>3 OR (SELECT status FROM transfer_lab.requests)<>'pending' THEN
 RAISE EXCEPTION 'rollback failed'; END IF;
END $$;
ALTER TABLE transfer_lab.requests DROP CONSTRAINT lab_force_failure;
SELECT transfer_lab.accept_request('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000030');
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE owner_id='00000000-0000-0000-0000-000000000030' AND version=8 AND pantry='["rice"]'::jsonb AND shopping='["milk"]'::jsonb AND expenses='[12]'::jsonb) THEN RAISE EXCEPTION 'household preservation failed'; END IF;
 IF (SELECT count(*) FROM transfer_lab.members)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE member_id='00000000-0000-0000-0000-000000000040' AND owner_id='00000000-0000-0000-0000-000000000030' AND permissions='{"budget":false}'::jsonb) THEN RAISE EXCEPTION 'member preservation failed'; END IF;
 IF (SELECT status FROM transfer_lab.requests)<>'accepted' THEN RAISE EXCEPTION 'request status failed'; END IF;
 BEGIN
 PERFORM transfer_lab.accept_request('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000030');
 RAISE EXCEPTION 'replay accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
