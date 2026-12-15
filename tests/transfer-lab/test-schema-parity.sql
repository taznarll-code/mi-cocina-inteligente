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
CREATE TABLE transfer_parity.requests (
 id uuid PRIMARY KEY, household_id uuid NOT NULL REFERENCES transfer_parity.kitchen_households(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('pending','accepted','cancelled','expired')),
 expires_at timestamptz NOT NULL, CHECK(owner_id<>recipient_id)
);
CREATE UNIQUE INDEX one_pending ON transfer_parity.requests(household_id) WHERE status='pending';
CREATE FUNCTION transfer_parity.accept_transfer(p_request uuid,p_actor uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_parity.kitchen_households%ROWTYPE; q transfer_parity.requests%ROWTYPE; hid uuid;
BEGIN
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
INSERT INTO transfer_parity.requests VALUES ('00000000-0000-0000-0000-000000001401','00000000-0000-0000-0000-000000001410','00000000-0000-0000-0000-000000001420','00000000-0000-0000-0000-000000001430','pending',now()+interval '1 day');
DO $$
DECLARE h constant uuid:='00000000-0000-0000-0000-000000001410'; r constant uuid:='00000000-0000-0000-0000-000000001430'; original jsonb; member_original jsonb;
BEGIN
 SELECT to_jsonb(x)-'owner_id'-'version' INTO original FROM transfer_parity.kitchen_households x WHERE id=h;
 SELECT to_jsonb(x)-'owner_id' INTO member_original FROM transfer_parity.kitchen_household_invites x WHERE household_id=h AND invitee_id='00000000-0000-0000-0000-000000001440';
 PERFORM transfer_parity.accept_transfer('00000000-0000-0000-0000-000000001401',r,'00000000-0000-0000-0000-000000001431');
 DELETE FROM transfer_lab.users WHERE id='00000000-0000-0000-0000-000000001420';
 IF NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_households x WHERE id=h AND owner_id=r AND version=8 AND to_jsonb(x)-'owner_id'-'version'=original) THEN RAISE EXCEPTION 'household payload changed'; END IF;
 IF (SELECT count(*) FROM transfer_parity.kitchen_household_invites WHERE household_id=h)<>1 OR NOT EXISTS(SELECT 1 FROM transfer_parity.kitchen_household_invites x WHERE household_id=h AND owner_id=r AND to_jsonb(x)-'owner_id'=member_original) THEN RAISE EXCEPTION 'membership payload changed'; END IF;
END $$;
ROLLBACK;
