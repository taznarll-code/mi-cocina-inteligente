BEGIN;
INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,created_at,expires_at)
VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000030',now(),now()+interval '24 hours');
DO $$
BEGIN
 BEGIN
 INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at)
 VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000030',now()+interval '24 hours');
 RAISE EXCEPTION 'duplicate pending request allowed';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 BEGIN
 UPDATE transfer_lab.requests SET recipient_id=owner_id;
 RAISE EXCEPTION 'self-transfer allowed';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
 UPDATE transfer_lab.requests SET expires_at=created_at;
 RAISE EXCEPTION 'invalid expiry allowed';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
 UPDATE transfer_lab.requests SET status='unknown';
 RAISE EXCEPTION 'invalid status allowed';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;
UPDATE transfer_lab.requests SET status='cancelled' WHERE status='pending';
INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at)
VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000030',now()+interval '24 hours');
DO $$ BEGIN
 IF (SELECT count(*) FROM transfer_lab.requests WHERE status='pending') <> 1 THEN RAISE EXCEPTION 'wrong pending count'; END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='transfer_lab.requests'::regclass) THEN RAISE EXCEPTION 'RLS missing'; END IF;
END $$;
ROLLBACK;
