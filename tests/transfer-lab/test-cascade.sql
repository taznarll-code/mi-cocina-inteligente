-- Disposable CI database only. Reproduce relevant production FK and CHECK constraints.
-- Earlier fixtures do not use auth foreign keys, so isolate these in a transaction.
BEGIN;
DELETE FROM transfer_lab.members;
DELETE FROM transfer_lab.requests;
DELETE FROM transfer_lab.households;
ALTER TABLE transfer_lab.households ADD FOREIGN KEY(owner_id) REFERENCES transfer_lab.users(id) ON DELETE CASCADE;
ALTER TABLE transfer_lab.members ADD FOREIGN KEY(owner_id) REFERENCES transfer_lab.users(id) ON DELETE CASCADE;
ALTER TABLE transfer_lab.members ADD FOREIGN KEY(member_id) REFERENCES transfer_lab.users(id) ON DELETE CASCADE;
ALTER TABLE transfer_lab.members ADD CHECK(owner_id<>member_id);
-- Proposed request privacy disposition: remove requests linked to a deleted account.
ALTER TABLE transfer_lab.requests ADD FOREIGN KEY(owner_id) REFERENCES transfer_lab.users(id) ON DELETE CASCADE;
ALTER TABLE transfer_lab.requests ADD FOREIGN KEY(recipient_id) REFERENCES transfer_lab.users(id) ON DELETE CASCADE;
ALTER TABLE transfer_lab.requests ADD FOREIGN KEY(household_id) REFERENCES transfer_lab.households(id) ON DELETE CASCADE;
CREATE TABLE transfer_lab.activity(id bigint PRIMARY KEY,household_id uuid NOT NULL REFERENCES transfer_lab.households(id) ON DELETE CASCADE,actor_label text NOT NULL,action text NOT NULL);
INSERT INTO transfer_lab.users(id) VALUES
('00000000-0000-0000-0000-000000000820'),('00000000-0000-0000-0000-000000000830'),('00000000-0000-0000-0000-000000000840');
INSERT INTO transfer_lab.sessions VALUES
('00000000-0000-0000-0000-000000000821','00000000-0000-0000-0000-000000000820',now(),NULL),
('00000000-0000-0000-0000-000000000831','00000000-0000-0000-0000-000000000830',now(),NULL);
INSERT INTO transfer_lab.households VALUES
('00000000-0000-0000-0000-000000000810','00000000-0000-0000-0000-000000000820',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES
('00000000-0000-0000-0000-000000000810','00000000-0000-0000-0000-000000000830','00000000-0000-0000-0000-000000000820',true,'{"budget":true}'),
('00000000-0000-0000-0000-000000000810','00000000-0000-0000-0000-000000000840','00000000-0000-0000-0000-000000000820',true,'{"budget":false}');
INSERT INTO transfer_lab.activity VALUES(801,'00000000-0000-0000-0000-000000000810','member','pantry');
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000000810'; o constant uuid:='00000000-0000-0000-0000-000000000820'; r constant uuid:='00000000-0000-0000-0000-000000000830'; m constant uuid:='00000000-0000-0000-0000-000000000840'; os constant uuid:='00000000-0000-0000-0000-000000000821'; rs constant uuid:='00000000-0000-0000-0000-000000000831'; q uuid;
BEGIN
 -- Negative control: deleting before transfer cascades to household and activity.
 BEGIN
 DELETE FROM transfer_lab.users WHERE id=o;
 IF EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h) OR EXISTS(SELECT 1 FROM transfer_lab.activity WHERE household_id=h) THEN RAISE EXCEPTION 'expected cascade absent'; END IF;
 RAISE EXCEPTION 'restore negative control' USING ERRCODE='P1234';
 EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL; END;
 q:=transfer_lab.propose_authenticated(h,r,o,os);
 PERFORM transfer_lab.accept_authenticated(q,r,rs);
 DELETE FROM transfer_lab.users WHERE id=o;
 IF EXISTS(SELECT 1 FROM transfer_lab.users WHERE id=o) OR EXISTS(SELECT 1 FROM transfer_lab.sessions WHERE user_id=o) OR EXISTS(SELECT 1 FROM transfer_lab.requests WHERE owner_id=o OR recipient_id=o) THEN RAISE EXCEPTION 'old account references remain'; END IF;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=r AND version=8 AND pantry='["rice"]'::jsonb AND shopping='["milk"]'::jsonb AND expenses='[12]'::jsonb) THEN RAISE EXCEPTION 'transferred household lost'; END IF;
 IF (SELECT count(*) FROM transfer_lab.members WHERE household_id=h)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id=h AND member_id=m AND owner_id=r AND permissions='{"budget":false}'::jsonb) THEN RAISE EXCEPTION 'third-party membership lost'; END IF;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.activity WHERE id=801 AND household_id=h AND action='pantry') THEN RAISE EXCEPTION 'activity lost'; END IF;
END $$;
ROLLBACK;
