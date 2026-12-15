-- Isolated laboratory only; actor/session inputs must be derived from verified authentication in production.
CREATE FUNCTION transfer_lab.propose_authenticated(p_household uuid,p_recipient uuid,p_user uuid,p_session uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h transfer_lab.households%ROWTYPE; actor uuid; t timestamptz; request_id uuid;
BEGIN
 actor:=transfer_lab.require_session(p_user,p_session);
 SELECT * INTO h FROM transfer_lab.households WHERE id=p_household FOR UPDATE;
 IF NOT FOUND OR h.owner_id IS DISTINCT FROM actor OR p_recipient IS NULL OR p_recipient=actor THEN
 RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM transfer_lab.members WHERE household_id=h.id ORDER BY member_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id=h.id AND member_id=p_recipient AND owner_id=actor AND accepted) THEN
 RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM transfer_lab.require_session(p_user,p_session);
 t:=clock_timestamp();
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.users WHERE id=p_recipient AND NOT is_anonymous AND deleted_at IS NULL AND (banned_until IS NULL OR banned_until<=t)) THEN
 RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 UPDATE transfer_lab.requests SET status='expired' WHERE household_id=h.id AND status='pending' AND expires_at<=t;
 IF EXISTS(SELECT 1 FROM transfer_lab.requests WHERE household_id=h.id AND status='pending') THEN
 RAISE EXCEPTION 'pending request exists' USING ERRCODE='23505'; END IF;
 request_id:=gen_random_uuid();
 INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,created_at,expires_at)
 VALUES(request_id,h.id,actor,p_recipient,t,t+interval '24 hours');
 RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION transfer_lab.propose_authenticated(uuid,uuid,uuid,uuid) FROM PUBLIC;
