BEGIN;
INSERT INTO transfer_lab.users(id) VALUES
('00000000-0000-0000-0000-000000000620'),('00000000-0000-0000-0000-000000000630'),('00000000-0000-0000-0000-000000000640');
INSERT INTO transfer_lab.sessions VALUES
('00000000-0000-0000-0000-000000000621','00000000-0000-0000-0000-000000000620',now(),NULL),
('00000000-0000-0000-0000-000000000631','00000000-0000-0000-0000-000000000630',now(),NULL);
INSERT INTO transfer_lab.households VALUES
('00000000-0000-0000-0000-000000000610','00000000-0000-0000-0000-000000000620',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES
('00000000-0000-0000-0000-000000000610','00000000-0000-0000-0000-000000000630','00000000-0000-0000-0000-000000000620',true,'{"budget":true}'),
('00000000-0000-0000-0000-000000000610','00000000-0000-0000-0000-000000000640','00000000-0000-0000-0000-000000000620',false,'{}');
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000000610'; o constant uuid:='00000000-0000-0000-0000-000000000620'; r constant uuid:='00000000-0000-0000-0000-000000000630'; u constant uuid:='00000000-0000-0000-0000-000000000640'; os constant uuid:='00000000-0000-0000-0000-000000000621'; rs constant uuid:='00000000-0000-0000-0000-000000000631'; q uuid; replacement uuid; c record;
BEGIN
 FOR c IN SELECT * FROM (VALUES (r,o,rs),(o,r,rs),(o,o,os),(o,u,os)) AS cases(actor,recipient,sid) LOOP
 BEGIN
 PERFORM transfer_lab.propose_authenticated(h,c.recipient,c.actor,c.sid);
 RAISE EXCEPTION 'unauthorized proposal succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
 UPDATE transfer_lab.users SET banned_until=now()+interval '1 hour' WHERE id=r;
 BEGIN
 PERFORM transfer_lab.propose_authenticated(h,r,o,os);
 RAISE EXCEPTION 'banned recipient accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE transfer_lab.users SET banned_until=NULL WHERE id=r;
 q:=transfer_lab.propose_authenticated(h,r,o,os);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='pending' AND expires_at-created_at=interval '24 hours') THEN RAISE EXCEPTION 'proposal invalid'; END IF;
 BEGIN
 PERFORM transfer_lab.propose_authenticated(h,r,o,os);
 RAISE EXCEPTION 'duplicate proposal accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 UPDATE transfer_lab.requests SET created_at=now()-interval '25 hours',expires_at=now()-interval '1 hour' WHERE id=q;
 replacement:=transfer_lab.propose_authenticated(h,r,o,os);
 IF replacement=q OR NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='expired') THEN RAISE EXCEPTION 'expiry replacement failed'; END IF;
 PERFORM transfer_lab.cancel_authenticated(replacement,o,os);
 replacement:=transfer_lab.propose_authenticated(h,r,o,os);
 PERFORM transfer_lab.accept_authenticated(replacement,r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=r AND version=8 AND pantry='["rice"]'::jsonb) THEN RAISE EXCEPTION 'full lifecycle failed'; END IF;
 IF EXISTS(SELECT 1 FROM transfer_lab.requests WHERE household_id=h AND status='pending') THEN RAISE EXCEPTION 'unexpected pending request'; END IF;
END $$;
ROLLBACK;
