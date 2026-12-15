-- Synthetic role/policy integration test. Not a production migration or JWT verifier.
BEGIN;
CREATE ROLE transfer_lab_member_client NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA transfer_lab TO transfer_lab_member_client;
GRANT SELECT ON transfer_lab.households,transfer_lab.members TO transfer_lab_member_client;
GRANT UPDATE(pantry,shopping,expenses,version) ON transfer_lab.households TO transfer_lab_member_client;
CREATE POLICY lab_member_read ON transfer_lab.members FOR SELECT TO transfer_lab_member_client USING(member_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid OR owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid);
CREATE POLICY lab_household_read ON transfer_lab.households FOR SELECT TO transfer_lab_member_client USING(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid OR EXISTS(SELECT 1 FROM transfer_lab.members m WHERE m.household_id=households.id AND m.member_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid AND m.accepted));
CREATE POLICY lab_household_update ON transfer_lab.households FOR UPDATE TO transfer_lab_member_client USING(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid OR EXISTS(SELECT 1 FROM transfer_lab.members m WHERE m.household_id=households.id AND m.member_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid AND m.accepted)) WITH CHECK(owner_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid OR EXISTS(SELECT 1 FROM transfer_lab.members m WHERE m.household_id=households.id AND m.member_id=nullif(current_setting('transfer_lab.actor',true),'')::uuid AND m.accepted));
CREATE FUNCTION transfer_lab.member_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor uuid:=nullif(current_setting('transfer_lab.actor',true),'')::uuid; m transfer_lab.members%ROWTYPE;
BEGIN
 IF actor=old.owner_id THEN RETURN new; END IF;
 SELECT * INTO m FROM transfer_lab.members WHERE household_id=old.id AND member_id=actor AND accepted;
 IF NOT FOUND THEN RAISE EXCEPTION 'membership required' USING ERRCODE='42501'; END IF;
 IF (new.expenses IS DISTINCT FROM old.expenses AND NOT coalesce((m.permissions->>'expenses')::boolean,false)) OR (new.pantry IS DISTINCT FROM old.pantry AND NOT coalesce((m.permissions->>'pantry')::boolean,false)) OR (new.shopping IS DISTINCT FROM old.shopping AND NOT coalesce((m.permissions->>'shopping')::boolean,false)) THEN RAISE EXCEPTION 'permission denied' USING ERRCODE='42501'; END IF;
 RETURN new;
END $$;
CREATE TRIGGER member_guard BEFORE UPDATE ON transfer_lab.households FOR EACH ROW EXECUTE FUNCTION transfer_lab.member_guard();
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000001110','00000000-0000-0000-0000-000000001120',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES ('00000000-0000-0000-0000-000000001110','00000000-0000-0000-0000-000000001130','00000000-0000-0000-0000-000000001120',true,'{"pantry":true,"expenses":false,"shopping":false}'),('00000000-0000-0000-0000-000000001110','00000000-0000-0000-0000-000000001140','00000000-0000-0000-0000-000000001120',false,'{"pantry":true}');
SET LOCAL ROLE transfer_lab_member_client;
SELECT set_config('transfer_lab.actor','00000000-0000-0000-0000-000000001130',true);
DO $$ DECLARE n integer; BEGIN
 IF (SELECT count(*) FROM transfer_lab.households)<>1 THEN RAISE EXCEPTION 'accepted member cannot read'; END IF;
 UPDATE transfer_lab.households SET pantry='["rice","beans"]';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'allowed pantry edit failed'; END IF;
 BEGIN
 UPDATE transfer_lab.households SET expenses='[99]';
 RAISE EXCEPTION 'expense permission bypass';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE transfer_lab.households SET shopping='[]';
 RAISE EXCEPTION 'shopping permission bypass';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE transfer_lab.households SET owner_id='00000000-0000-0000-0000-000000001130';
 RAISE EXCEPTION 'owner privilege bypass';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('transfer_lab.actor','00000000-0000-0000-0000-000000001140',true);
DO $$ DECLARE n integer; BEGIN
 IF (SELECT count(*) FROM transfer_lab.households)<>0 THEN RAISE EXCEPTION 'pending member can read'; END IF;
 UPDATE transfer_lab.households SET pantry='[]';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'pending member can edit'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id='00000000-0000-0000-0000-000000001110' AND pantry='["rice","beans"]'::jsonb AND expenses='[12]'::jsonb AND shopping='["milk"]'::jsonb AND owner_id='00000000-0000-0000-0000-000000001120') THEN RAISE EXCEPTION 'unexpected household state'; END IF;
END $$;
ROLLBACK;
