BEGIN;
INSERT INTO transfer_lab.users(id) VALUES
('00000000-0000-0000-0000-000000000520'),
('00000000-0000-0000-0000-000000000530'),
('00000000-0000-0000-0000-000000000540');
INSERT INTO transfer_lab.sessions VALUES
('00000000-0000-0000-0000-000000000521','00000000-0000-0000-0000-000000000520',now()-interval '1 minute',NULL),
('00000000-0000-0000-0000-000000000531','00000000-0000-0000-0000-000000000530',now()-interval '1 minute',NULL),
('00000000-0000-0000-0000-000000000541','00000000-0000-0000-0000-000000000540',now()-interval '1 minute',NULL);
INSERT INTO transfer_lab.households VALUES
('00000000-0000-0000-0000-000000000510','00000000-0000-0000-0000-000000000520',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES
('00000000-0000-0000-0000-000000000510','00000000-0000-0000-0000-000000000530','00000000-0000-0000-0000-000000000520',true,'{"budget":true}'),
('00000000-0000-0000-0000-000000000510','00000000-0000-0000-0000-000000000540','00000000-0000-0000-0000-000000000520',true,'{"budget":false}');
INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at) VALUES
('00000000-0000-0000-0000-000000000501','00000000-0000-0000-0000-000000000510','00000000-0000-0000-0000-000000000520','00000000-0000-0000-0000-000000000530',now()+interval '24 hours');
DO $$
DECLARE q constant uuid:='00000000-0000-0000-0000-000000000501'; h constant uuid:='00000000-0000-0000-0000-000000000510'; o constant uuid:='00000000-0000-0000-0000-000000000520'; r constant uuid:='00000000-0000-0000-0000-000000000530'; t constant uuid:='00000000-0000-0000-0000-000000000540'; os constant uuid:='00000000-0000-0000-0000-000000000521'; rs constant uuid:='00000000-0000-0000-0000-000000000531'; ts constant uuid:='00000000-0000-0000-0000-000000000541';
BEGIN
 BEGIN
 PERFORM transfer_lab.accept_authenticated(q,r,ts);
 RAISE EXCEPTION 'forged identity accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM transfer_lab.accept_authenticated(q,t,ts);
 RAISE EXCEPTION 'unintended member accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM transfer_lab.cancel_authenticated(q,t,ts);
 RAISE EXCEPTION 'third-party cancellation accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE transfer_lab.sessions SET not_after=clock_timestamp()-interval '1 second' WHERE id=rs;
 BEGIN
 PERFORM transfer_lab.accept_authenticated(q,r,rs);
 RAISE EXCEPTION 'expired session accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE transfer_lab.sessions SET not_after=NULL WHERE id=rs;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=o AND version=7) OR NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='pending') OR (SELECT count(*) FROM transfer_lab.members WHERE household_id=h)<>2 THEN RAISE EXCEPTION 'denied operation mutated data'; END IF;
 DELETE FROM transfer_lab.sessions WHERE id=os;
 BEGIN
 PERFORM transfer_lab.cancel_authenticated(q,o,os);
 RAISE EXCEPTION 'revoked session cancelled request';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- Valid recipient may cancel. A replacement request can subsequently be accepted.
 PERFORM transfer_lab.cancel_authenticated(q,r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='cancelled') THEN RAISE EXCEPTION 'valid cancellation failed'; END IF;
 INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at) VALUES
 ('00000000-0000-0000-0000-000000000502',h,o,r,clock_timestamp()+interval '24 hours');
 PERFORM transfer_lab.accept_authenticated('00000000-0000-0000-0000-000000000502',r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=r AND version=8 AND pantry='["rice"]'::jsonb AND shopping='["milk"]'::jsonb AND expenses='[12]'::jsonb) THEN RAISE EXCEPTION 'authenticated acceptance failed'; END IF;
 IF (SELECT count(*) FROM transfer_lab.members WHERE household_id=h)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id=h AND member_id=t AND owner_id=r AND permissions='{"budget":false}'::jsonb) THEN RAISE EXCEPTION 'third-party permissions changed'; END IF;
END $$;
ROLLBACK;
