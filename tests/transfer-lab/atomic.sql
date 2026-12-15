-- Synthetic fixtures only. Not a production migration or authentication API.
CREATE TABLE transfer_lab.households (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, version bigint NOT NULL DEFAULT 0,
 pantry jsonb NOT NULL, shopping jsonb NOT NULL, expenses jsonb NOT NULL
);
CREATE TABLE transfer_lab.members (
 household_id uuid NOT NULL REFERENCES transfer_lab.households(id) ON DELETE CASCADE,
 member_id uuid NOT NULL, owner_id uuid NOT NULL, accepted boolean NOT NULL,
 permissions jsonb NOT NULL, PRIMARY KEY(household_id,member_id)
);
ALTER TABLE transfer_lab.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfer_lab.members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON transfer_lab.households,transfer_lab.members FROM PUBLIC;
-- Actor is a synthetic trusted input for this laboratory only.
CREATE FUNCTION transfer_lab.accept_request(p_request uuid,p_actor uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_lab.households%ROWTYPE; q transfer_lab.requests%ROWTYPE; hid uuid;
BEGIN
 SELECT household_id INTO hid FROM transfer_lab.requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid request' USING ERRCODE='22023'; END IF;
 SELECT * INTO h FROM transfer_lab.households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid household' USING ERRCODE='22023'; END IF;
 SELECT * INTO q FROM transfer_lab.requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.status<>'pending' OR q.expires_at<=clock_timestamp()
 OR q.owner_id<>h.owner_id OR p_actor IS DISTINCT FROM q.recipient_id THEN
  RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501';
 END IF;
 PERFORM 1 FROM transfer_lab.members WHERE household_id=h.id ORDER BY member_id FOR UPDATE;
 IF NOT EXISTS (SELECT 1 FROM transfer_lab.members WHERE household_id=h.id AND member_id=p_actor AND owner_id=h.owner_id AND accepted) THEN
  RAISE EXCEPTION 'membership required' USING ERRCODE='42501';
 END IF;
 -- Preserve recipient membership until the household BEFORE UPDATE guard has run.
 UPDATE transfer_lab.households SET owner_id=p_actor,version=version+1 WHERE id=h.id;
 DELETE FROM transfer_lab.members WHERE household_id=h.id AND (NOT accepted OR member_id IN (p_actor,h.owner_id));
 UPDATE transfer_lab.members SET owner_id=p_actor WHERE household_id=h.id;
 UPDATE transfer_lab.requests SET status='accepted' WHERE id=q.id;
END $$;
REVOKE ALL ON FUNCTION transfer_lab.accept_request(uuid,uuid) FROM PUBLIC;

-- Laboratory cancellation uses the same lock order as acceptance.
CREATE FUNCTION transfer_lab.cancel_request(p_request uuid,p_actor uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_lab.households%ROWTYPE; q transfer_lab.requests%ROWTYPE; hid uuid;
BEGIN
 SELECT household_id INTO hid FROM transfer_lab.requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid request' USING ERRCODE='22023'; END IF;
 SELECT * INTO h FROM transfer_lab.households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid household' USING ERRCODE='22023'; END IF;
 SELECT * INTO q FROM transfer_lab.requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.owner_id<>h.owner_id OR q.status<>'pending'
 OR q.expires_at<=clock_timestamp() OR p_actor IS NULL OR p_actor NOT IN(q.owner_id,q.recipient_id) THEN
 RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 UPDATE transfer_lab.requests SET status='cancelled' WHERE id=q.id;
END $$;
REVOKE ALL ON FUNCTION transfer_lab.cancel_request(uuid,uuid) FROM PUBLIC;
