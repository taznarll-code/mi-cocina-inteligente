-- Disposable laboratory: force expiry during the mutation and verify rollback.
BEGIN;
INSERT INTO transfer_lab.users(id) VALUES ('00000000-0000-0000-0000-000000001320'),('00000000-0000-0000-0000-000000001330');
INSERT INTO transfer_lab.sessions VALUES ('00000000-0000-0000-0000-000000001321','00000000-0000-0000-0000-000000001320',now(),NULL),('00000000-0000-0000-0000-000000001331','00000000-0000-0000-0000-000000001330',now(),NULL);
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000001310','00000000-0000-0000-0000-000000001320',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES ('00000000-0000-0000-0000-000000001310','00000000-0000-0000-0000-000000001330','00000000-0000-0000-0000-000000001320',true,'{}');
CREATE FUNCTION transfer_lab.expiry_test_delay() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF new.status IN ('accepted','cancelled') THEN PERFORM pg_sleep(2); END IF;
 RETURN new;
END $$;
CREATE TRIGGER expiry_test_delay BEFORE UPDATE ON transfer_lab.requests FOR EACH ROW EXECUTE FUNCTION transfer_lab.expiry_test_delay();
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000001310'; o constant uuid:='00000000-0000-0000-0000-000000001320'; r constant uuid:='00000000-0000-0000-0000-000000001330'; os constant uuid:='00000000-0000-0000-0000-000000001321'; rs constant uuid:='00000000-0000-0000-0000-000000001331'; q uuid;
BEGIN
 q:=transfer_lab.propose_authenticated(h,r,o,os);
 UPDATE transfer_lab.sessions SET not_after=clock_timestamp()+interval '1 second' WHERE id=rs;
 BEGIN
 PERFORM transfer_lab.accept_authenticated(q,r,rs);
 RAISE EXCEPTION 'expired acceptance committed';
 EXCEPTION WHEN insufficient_privilege THEN
 IF SQLERRM<>'authentication required' THEN RAISE; END IF;
 END;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=o AND version=7) OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id=h AND member_id=r) OR NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='pending') THEN RAISE EXCEPTION 'acceptance rollback failed'; END IF;
 UPDATE transfer_lab.sessions SET not_after=clock_timestamp()+interval '1 second' WHERE id=os;
 BEGIN
 PERFORM transfer_lab.cancel_authenticated(q,o,os);
 RAISE EXCEPTION 'expired cancellation committed';
 EXCEPTION WHEN insufficient_privilege THEN
 IF SQLERRM<>'authentication required' THEN RAISE; END IF;
 END;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='pending') THEN RAISE EXCEPTION 'cancellation rollback failed'; END IF;
 UPDATE transfer_lab.sessions SET not_after=NULL WHERE id=rs;
 PERFORM transfer_lab.accept_authenticated(q,r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=r AND version=8) THEN RAISE EXCEPTION 'valid retry failed'; END IF;
END $$;
ROLLBACK;
