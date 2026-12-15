-- Isolated parity fixture using production column names. Never run on production.
BEGIN;
CREATE SCHEMA transfer_parity;
REVOKE ALL ON SCHEMA transfer_parity FROM PUBLIC;
CREATE TABLE transfer_parity.kitchen_households (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 name text NOT NULL, pantry jsonb NOT NULL, shopping jsonb NOT NULL, version bigint NOT NULL CHECK(version>=0),
 created_at timestamptz NOT NULL DEFAULT now(), budget_cents integer NOT NULL CHECK(budget_cents BETWEEN 0 AND 100000000),
 expenses jsonb NOT NULL, food_usage jsonb NOT NULL
);
CREATE TABLE transfer_parity.kitchen_household_invites (
 household_id uuid NOT NULL REFERENCES transfer_parity.kitchen_households(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 invitee_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 accepted boolean NOT NULL, expires_at timestamptz NOT NULL,
 can_pantry boolean NOT NULL, can_shopping boolean NOT NULL, can_budget boolean NOT NULL,
 can_expenses boolean NOT NULL, can_usage boolean NOT NULL, member_name text NOT NULL,
 PRIMARY KEY(household_id,invitee_id), CHECK(owner_id<>invitee_id)
);
-- Activity fixture: synthetic identity generator; production identity metadata still to verify.
CREATE TABLE transfer_parity.kitchen_family_activity (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 household_id uuid NOT NULL REFERENCES transfer_parity.kitchen_households(id) ON DELETE CASCADE,
 actor_label text NOT NULL, action text NOT NULL CHECK(action IN ('pantry','shopping','budget','expenses','usage','invite','accept','remove','permissions','name','transfer')),
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE transfer_parity.requests (
 id uuid PRIMARY KEY, household_id uuid NOT NULL REFERENCES transfer_parity.kitchen_households(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('pending','accepted','cancelled','expired')),
 expires_at timestamptz NOT NULL, CHECK(owner_id<>recipient_id)
);
CREATE UNIQUE INDEX one_pending ON transfer_parity.requests(household_id) WHERE status='pending';
-- Reproduce the observed production guards with a synthetic auth.uid() equivalent.
CREATE FUNCTION transfer_parity.actor() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT nullif(current_setting('transfer_parity.actor',true),'')::uuid
$$;
CREATE FUNCTION transfer_parity.is_owner(hid uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM transfer_parity.kitchen_households WHERE id=hid AND owner_id=transfer_parity.actor())
$$;
CREATE FUNCTION transfer_parity.guard_household_permissions() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE m transfer_parity.kitchen_household_invites%ROWTYPE;
BEGIN
 IF transfer_parity.actor() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF transfer_parity.actor()=old.owner_id THEN RETURN new; END IF;
 SELECT * INTO m FROM transfer_parity.kitchen_household_invites WHERE household_id=old.id AND invitee_id=transfer_parity.actor() AND accepted;
 IF NOT FOUND THEN RAISE EXCEPTION 'Membership required' USING ERRCODE='42501'; END IF;
 IF (new.pantry IS DISTINCT FROM old.pantry AND NOT m.can_pantry) OR (new.shopping IS DISTINCT FROM old.shopping AND NOT m.can_shopping) OR (new.budget_cents IS DISTINCT FROM old.budget_cents AND NOT m.can_budget) OR (new.expenses IS DISTINCT FROM old.expenses AND NOT m.can_expenses) OR (new.food_usage IS DISTINCT FROM old.food_usage AND NOT m.can_usage) THEN RAISE EXCEPTION 'Household permission denied' USING ERRCODE='42501'; END IF;
 RETURN new;
END $$;
CREATE FUNCTION transfer_parity.guard_invite_permissions() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF transfer_parity.actor() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF new.accepted IS DISTINCT FROM old.accepted AND (transfer_parity.actor()<>old.invitee_id OR old.accepted OR NOT new.accepted OR old.expires_at<=now()) THEN RAISE EXCEPTION 'Only recipient may accept invitation' USING ERRCODE='42501'; END IF;
 IF row(new.can_pantry,new.can_shopping,new.can_budget,new.can_expenses,new.can_usage) IS DISTINCT FROM row(old.can_pantry,old.can_shopping,old.can_budget,old.can_expenses,old.can_usage) AND NOT transfer_parity.is_owner(old.household_id) THEN RAISE EXCEPTION 'Only owner may change permissions' USING ERRCODE='42501'; END IF;
 RETURN new;
END $$;
CREATE FUNCTION transfer_parity.guard_member_name() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF new.member_name IS DISTINCT FROM old.member_name AND NOT transfer_parity.is_owner(old.household_id) THEN RAISE EXCEPTION 'Only owner may change member name' USING ERRCODE='42501'; END IF;
 RETURN new;
END $$;
CREATE TRIGGER guard_household_permissions BEFORE UPDATE ON transfer_parity.kitchen_households FOR EACH ROW EXECUTE FUNCTION transfer_parity.guard_household_permissions();
CREATE TRIGGER guard_invite_permissions BEFORE UPDATE ON transfer_parity.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION transfer_parity.guard_invite_permissions();
CREATE TRIGGER guard_member_name BEFORE UPDATE ON transfer_parity.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION transfer_parity.guard_member_name();
-- Mirror activity semantics, adding a dedicated ownership event. No actor UUID stored.
CREATE FUNCTION transfer_parity.capture_activity() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE home uuid; actor uuid:=transfer_parity.actor(); label text; actions text[]:=array[]::text[]; a text;
BEGIN
 IF actor IS NULL THEN RETURN NULL; END IF;
 IF tg_table_name='kitchen_households' THEN
 home:=new.id;
 IF new.owner_id IS DISTINCT FROM old.owner_id THEN actions:=array_append(actions,'transfer'); END IF;
 IF new.pantry IS DISTINCT FROM old.pantry THEN actions:=array_append(actions,'pantry'); END IF;
 IF new.shopping IS DISTINCT FROM old.shopping THEN actions:=array_append(actions,'shopping'); END IF;
 IF new.budget_cents IS DISTINCT FROM old.budget_cents THEN actions:=array_append(actions,'budget'); END IF;
 IF new.expenses IS DISTINCT FROM old.expenses THEN actions:=array_append(actions,'expenses'); END IF;
 IF new.food_usage IS DISTINCT FROM old.food_usage THEN actions:=array_append(actions,'usage'); END IF;
 ELSE
 IF tg_op='DELETE' THEN home:=old.household_id; actions:=array_append(actions,'remove');
 ELSIF tg_op='INSERT' THEN home:=new.household_id; actions:=array_append(actions,'invite');
 ELSE
 home:=new.household_id;
 IF new.accepted IS DISTINCT FROM old.accepted THEN actions:=array_append(actions,'accept'); END IF;
 IF row(new.can_pantry,new.can_shopping,new.can_budget,new.can_expenses,new.can_usage) IS DISTINCT FROM row(old.can_pantry,old.can_shopping,old.can_budget,old.can_expenses,old.can_usage) THEN actions:=array_append(actions,'permissions'); END IF;
 IF new.member_name IS DISTINCT FROM old.member_name THEN actions:=array_append(actions,'name'); END IF;
 END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_households WHERE id=home) THEN RETURN NULL; END IF;
 SELECT CASE WHEN h.owner_id=actor THEN 'Administrador' ELSE coalesce(nullif(btrim(i.member_name),''),'Familiar') END INTO label FROM transfer_parity.kitchen_households h LEFT JOIN transfer_parity.kitchen_household_invites i ON i.household_id=h.id AND i.invitee_id=actor WHERE h.id=home;
 -- Separate table/operation checks before dereferencing table-specific OLD fields.
 IF tg_table_name='kitchen_household_invites' AND tg_op='DELETE' THEN
  IF old.invitee_id=actor THEN label:=coalesce(nullif(btrim(old.member_name),''),'Familiar'); END IF;
 END IF;
 FOREACH a IN ARRAY actions LOOP
 INSERT INTO transfer_parity.kitchen_family_activity(household_id,actor_label,action) VALUES(home,left(coalesce(label,'Familiar'),60),a);
 END LOOP;
 RETURN NULL;
END $$;
CREATE TRIGGER activity_household AFTER UPDATE ON transfer_parity.kitchen_households FOR EACH ROW EXECUTE FUNCTION transfer_parity.capture_activity();
CREATE TRIGGER activity_invites AFTER INSERT OR UPDATE OR DELETE ON transfer_parity.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION transfer_parity.capture_activity();
CREATE FUNCTION transfer_parity.propose_transfer(p_household uuid,p_recipient uuid,p_actor uuid,p_session uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_parity.kitchen_households%ROWTYPE; t timestamptz; q uuid;
BEGIN
 IF transfer_parity.actor() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 SELECT * INTO h FROM transfer_parity.kitchen_households WHERE id=p_household FOR UPDATE;
 IF NOT FOUND OR h.owner_id IS DISTINCT FROM p_actor OR p_recipient IS NULL OR p_recipient=p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM transfer_parity.kitchen_household_invites WHERE household_id=h.id ORDER BY invitee_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_household_invites WHERE household_id=h.id AND invitee_id=p_recipient AND owner_id=p_actor AND accepted) THEN RAISE EXCEPTION 'membership required' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 t:=clock_timestamp();
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.users WHERE id=p_recipient AND NOT is_anonymous AND deleted_at IS NULL AND (banned_until IS NULL OR banned_until<=t)) THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 UPDATE transfer_parity.requests SET status='expired' WHERE household_id=h.id AND status='pending' AND expires_at<=t;
 IF EXISTS(SELECT 1 FROM transfer_parity.requests WHERE household_id=h.id AND status='pending') THEN RAISE EXCEPTION 'pending request exists' USING ERRCODE='23505'; END IF;
 q:=gen_random_uuid();
 INSERT INTO transfer_parity.requests(id,household_id,owner_id,recipient_id,status,expires_at) VALUES(q,h.id,p_actor,p_recipient,'pending',t+interval '24 hours');
 PERFORM transfer_lab.require_session(p_actor,p_session);
 RETURN q;
END $$;
CREATE FUNCTION transfer_parity.cancel_transfer(p_request uuid,p_actor uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_parity.kitchen_households%ROWTYPE; q transfer_parity.requests%ROWTYPE; hid uuid;
BEGIN
 IF transfer_parity.actor() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 SELECT household_id INTO hid FROM transfer_parity.requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO h FROM transfer_parity.kitchen_households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO q FROM transfer_parity.requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.owner_id<>h.owner_id OR q.status<>'pending' OR q.expires_at<=clock_timestamp() OR p_actor IS NULL OR p_actor NOT IN(q.owner_id,q.recipient_id) THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 UPDATE transfer_parity.requests SET status='cancelled' WHERE id=q.id;
 PERFORM transfer_lab.require_session(p_actor,p_session);
END $$;
REVOKE ALL ON FUNCTION transfer_parity.propose_transfer(uuid,uuid,uuid,uuid),transfer_parity.cancel_transfer(uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION transfer_parity.accept_transfer(p_request uuid,p_actor uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_parity.kitchen_households%ROWTYPE; q transfer_parity.requests%ROWTYPE; hid uuid;
BEGIN
 IF transfer_parity.actor() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 SELECT household_id INTO hid FROM transfer_parity.requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO h FROM transfer_parity.kitchen_households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO q FROM transfer_parity.requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.owner_id<>h.owner_id OR q.recipient_id IS DISTINCT FROM p_actor OR q.status<>'pending' OR q.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM transfer_parity.kitchen_household_invites WHERE household_id=h.id ORDER BY invitee_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_household_invites WHERE household_id=h.id AND invitee_id=p_actor AND owner_id=h.owner_id AND accepted) THEN RAISE EXCEPTION 'membership required' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_actor,p_session);
 UPDATE transfer_parity.kitchen_households SET owner_id=p_actor,version=version+1 WHERE id=h.id;
 DELETE FROM transfer_parity.kitchen_household_invites WHERE household_id=h.id AND (NOT accepted OR invitee_id IN (p_actor,h.owner_id));
 UPDATE transfer_parity.kitchen_household_invites SET owner_id=p_actor WHERE household_id=h.id;
 UPDATE transfer_parity.requests SET status='accepted' WHERE id=q.id;
 PERFORM transfer_lab.require_session(p_actor,p_session);
END $$;
REVOKE ALL ON FUNCTION transfer_parity.accept_transfer(uuid,uuid,uuid) FROM PUBLIC;
INSERT INTO transfer_lab.users(id) VALUES ('00000000-0000-0000-0000-000000001420'),('00000000-0000-0000-0000-000000001430'),('00000000-0000-0000-0000-000000001440'),('00000000-0000-0000-0000-000000001450');
INSERT INTO transfer_lab.sessions VALUES ('00000000-0000-0000-0000-000000001431','00000000-0000-0000-0000-000000001430',now(),NULL);
INSERT INTO transfer_parity.kitchen_households VALUES ('00000000-0000-0000-0000-000000001410','00000000-0000-0000-0000-000000001420','Casa','["rice"]','["milk"]',7,now(),12345,'[12]','[{"food":"rice"}]');
INSERT INTO transfer_parity.kitchen_household_invites VALUES
('00000000-0000-0000-0000-000000001410','00000000-0000-0000-0000-000000001420','00000000-0000-0000-0000-000000001430',true,now(),true,true,true,true,true,'Recipient'),
('00000000-0000-0000-0000-000000001410','00000000-0000-0000-0000-000000001420','00000000-0000-0000-0000-000000001440',true,now(),true,false,true,false,true,'Member'),
('00000000-0000-0000-0000-000000001410','00000000-0000-0000-0000-000000001420','00000000-0000-0000-0000-000000001450',false,now()+interval '1 day',true,true,true,true,true,'Pending');
INSERT INTO transfer_parity.kitchen_family_activity(household_id,actor_label,action) VALUES ('00000000-0000-0000-0000-000000001410','Familiar','pantry');
INSERT INTO transfer_lab.sessions VALUES ('00000000-0000-0000-0000-000000001421','00000000-0000-0000-0000-000000001420',now(),NULL),('00000000-0000-0000-0000-000000001441','00000000-0000-0000-0000-000000001440',now(),NULL);
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000001410'; r constant uuid:='00000000-0000-0000-0000-000000001430'; original jsonb; member_original jsonb; q uuid; expired_q uuid; o constant uuid:='00000000-0000-0000-0000-000000001420'; os constant uuid:='00000000-0000-0000-0000-000000001421'; rs constant uuid:='00000000-0000-0000-0000-000000001431';
BEGIN
 SELECT to_jsonb(x)-'owner_id'-'version' INTO original FROM transfer_parity.kitchen_households x WHERE id=h;
 SELECT to_jsonb(x)-'owner_id' INTO member_original FROM transfer_parity.kitchen_household_invites x WHERE household_id=h AND invitee_id='00000000-0000-0000-0000-000000001440';
 PERFORM set_config('transfer_parity.actor','00000000-0000-0000-0000-000000001440',true);
 BEGIN
 UPDATE transfer_parity.kitchen_households SET expenses='[99]' WHERE id=h;
 RAISE EXCEPTION 'member changed restricted expenses';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE transfer_parity.kitchen_household_invites SET can_expenses=true WHERE household_id=h AND invitee_id=transfer_parity.actor();
 RAISE EXCEPTION 'member escalated permissions';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE transfer_parity.kitchen_household_invites SET member_name='Changed' WHERE household_id=h AND invitee_id=transfer_parity.actor();
 RAISE EXCEPTION 'member changed name';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('transfer_parity.actor',o::text,true);
 q:=transfer_parity.propose_transfer(h,r,o,os);
 BEGIN
 PERFORM transfer_parity.propose_transfer(h,r,o,os);
 RAISE EXCEPTION 'duplicate accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 PERFORM set_config('transfer_parity.actor','00000000-0000-0000-0000-000000001440',true);
 BEGIN
 PERFORM transfer_parity.cancel_transfer(q,'00000000-0000-0000-0000-000000001440','00000000-0000-0000-0000-000000001441');
 RAISE EXCEPTION 'third-party cancellation accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('transfer_parity.actor',r::text,true);
 PERFORM transfer_parity.cancel_transfer(q,r,rs);
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.requests WHERE id=q AND status='cancelled') THEN RAISE EXCEPTION 'cancellation failed'; END IF;
 PERFORM set_config('transfer_parity.actor',o::text,true);
 expired_q:=transfer_parity.propose_transfer(h,r,o,os);
 UPDATE transfer_parity.requests SET expires_at=clock_timestamp()-interval '1 second' WHERE id=expired_q;
 q:=transfer_parity.propose_transfer(h,r,o,os);
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.requests WHERE id=expired_q AND status='expired') THEN RAISE EXCEPTION 'expired request replacement failed'; END IF;
 PERFORM set_config('transfer_parity.actor',r::text,true);
 PERFORM transfer_parity.accept_transfer(q,r,rs);
 DELETE FROM transfer_lab.users WHERE id='00000000-0000-0000-0000-000000001420';
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_households x WHERE id=h AND owner_id=r AND version=8 AND to_jsonb(x)-'owner_id'-'version'=original) THEN RAISE EXCEPTION 'household payload changed'; END IF;
 IF (SELECT count(*) FROM transfer_parity.kitchen_household_invites WHERE household_id=h)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_household_invites x WHERE household_id=h AND owner_id=r AND to_jsonb(x)-'owner_id'=member_original) THEN RAISE EXCEPTION 'membership payload changed'; END IF;
 IF (SELECT count(*) FROM transfer_parity.kitchen_family_activity WHERE household_id=h AND action='transfer' AND actor_label='Administrador')<>1 THEN RAISE EXCEPTION 'transfer activity missing or duplicated'; END IF;
 IF (SELECT count(*) FROM transfer_parity.kitchen_family_activity WHERE household_id=h AND action='pantry')<>1 THEN RAISE EXCEPTION 'existing activity lost'; END IF;
 IF (SELECT count(*) FROM transfer_parity.kitchen_family_activity WHERE household_id=h AND action='remove')<>2 THEN RAISE EXCEPTION 'invitation removal activity mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM transfer_parity.kitchen_family_activity WHERE household_id=h AND action IN ('expenses','permissions','name','shopping','budget','usage')) THEN RAISE EXCEPTION 'spurious activity'; END IF;
END $$;
ROLLBACK;
