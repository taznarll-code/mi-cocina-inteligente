-- Synthetic trigger compatibility test. Not a migration.
BEGIN;
CREATE FUNCTION transfer_lab.guard_household() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor uuid:=nullif(current_setting('transfer_lab.actor',true),'')::uuid; m transfer_lab.members%ROWTYPE;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF actor=old.owner_id THEN RETURN new; END IF;
 SELECT * INTO m FROM transfer_lab.members WHERE household_id=old.id AND member_id=actor AND accepted;
 IF NOT FOUND THEN RAISE EXCEPTION 'Membership required' USING ERRCODE='42501'; END IF;
 IF new.expenses IS DISTINCT FROM old.expenses AND NOT coalesce((m.permissions->>'expenses')::boolean,false) THEN RAISE EXCEPTION 'Household permission denied' USING ERRCODE='42501'; END IF;
 RETURN new;
END $$;
CREATE TRIGGER lab_household_guard BEFORE UPDATE ON transfer_lab.households FOR EACH ROW EXECUTE FUNCTION transfer_lab.guard_household();
INSERT INTO transfer_lab.users(id) VALUES ('00000000-0000-0000-0000-000000000920'),('00000000-0000-0000-0000-000000000930'),('00000000-0000-0000-0000-000000000940');
INSERT INTO transfer_lab.sessions VALUES ('00000000-0000-0000-0000-000000000921','00000000-0000-0000-0000-000000000920',now(),NULL),('00000000-0000-0000-0000-000000000931','00000000-0000-0000-0000-000000000930',now(),NULL);
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000000910','00000000-0000-0000-0000-000000000920',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES ('00000000-0000-0000-0000-000000000910','00000000-0000-0000-0000-000000000930','00000000-0000-0000-0000-000000000920',true,'{"expenses":false}'),('00000000-0000-0000-0000-000000000910','00000000-0000-0000-0000-000000000940','00000000-0000-0000-0000-000000000920',true,'{"expenses":false}');
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000000910'; o constant uuid:='00000000-0000-0000-0000-000000000920'; r constant uuid:='00000000-0000-0000-0000-000000000930'; os constant uuid:='00000000-0000-0000-0000-000000000921'; rs constant uuid:='00000000-0000-0000-0000-000000000931'; q uuid;
BEGIN
 q:=transfer_lab.propose_authenticated(h,r,o,os);
 PERFORM set_config('transfer_lab.actor',r::text,true);
 BEGIN
 UPDATE transfer_lab.households SET expenses='[99]' WHERE id=h;
 RAISE EXCEPTION 'ordinary member bypassed expenses guard';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- Transfer must succeed with recipient membership present during the guard.
 PERFORM transfer_lab.accept_authenticated(q,r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id=h AND owner_id=r AND version=8 AND expenses='[12]'::jsonb) OR NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id=q AND status='accepted') THEN RAISE EXCEPTION 'guard-compatible transfer failed'; END IF;
 IF (SELECT count(*) FROM transfer_lab.members WHERE household_id=h)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id=h AND member_id='00000000-0000-0000-0000-000000000940' AND owner_id=r AND permissions='{"expenses":false}'::jsonb) THEN RAISE EXCEPTION 'membership preservation failed'; END IF;
 -- The old owner must no longer pass the ordinary household guard.
 PERFORM set_config('transfer_lab.actor',o::text,true);
 BEGIN
 UPDATE transfer_lab.households SET expenses='[99]' WHERE id=h;
 RAISE EXCEPTION 'former owner retained access';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- Other members retain their original spending restrictions.
 PERFORM set_config('transfer_lab.actor','00000000-0000-0000-0000-000000000940',true);
 BEGIN
 UPDATE transfer_lab.households SET expenses='[99]' WHERE id=h;
 RAISE EXCEPTION 'member permission changed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
