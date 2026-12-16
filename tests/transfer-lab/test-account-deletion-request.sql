-- Isolated lifecycle model: no real account deletion or production grants.
BEGIN;
CREATE SCHEMA deletion_request_lab;
CREATE TABLE deletion_request_lab.users(id uuid PRIMARY KEY);
CREATE TABLE deletion_request_lab.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES deletion_request_lab.users,authenticated_at timestamptz NOT NULL,revoked boolean NOT NULL DEFAULT false);
CREATE TABLE deletion_request_lab.households(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES deletion_request_lab.users ON DELETE RESTRICT);
CREATE TABLE deletion_request_lab.requests(user_id uuid PRIMARY KEY REFERENCES deletion_request_lab.users,session_id uuid NOT NULL REFERENCES deletion_request_lab.sessions,requested_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,state text NOT NULL CHECK(state IN ('pending','cancelled','confirmed')));
-- Inputs represent already verified server context; never accept actor or session IDs from a browser.
CREATE FUNCTION deletion_request_lab.request_delete(actor uuid,sid uuid,action text,clock_at timestamptz) RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r deletion_request_lab.requests%ROWTYPE;
BEGIN
 IF action IS NULL OR action NOT IN ('request','cancel','confirm') OR clock_at IS NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM deletion_request_lab.sessions s WHERE s.id=sid AND s.user_id=actor AND NOT s.revoked AND s.authenticated_at BETWEEN clock_at-interval '10 minutes' AND clock_at) THEN RAISE EXCEPTION 'fresh session required' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM deletion_request_lab.users WHERE id=actor FOR UPDATE;
 IF action='request' THEN
  IF EXISTS(SELECT 1 FROM deletion_request_lab.households WHERE owner_id=actor) THEN RETURN 'household_blocked'; END IF;
  INSERT INTO deletion_request_lab.requests VALUES(actor,sid,clock_at,clock_at+interval '15 minutes','pending')
  ON CONFLICT(user_id) DO UPDATE SET session_id=EXCLUDED.session_id,requested_at=EXCLUDED.requested_at,expires_at=EXCLUDED.expires_at,state='pending' WHERE deletion_request_lab.requests.state<>'pending' OR deletion_request_lab.requests.expires_at<=clock_at;
  SELECT * INTO r FROM deletion_request_lab.requests WHERE user_id=actor;
  IF r.session_id<>sid THEN RETURN 'different_session_pending'; END IF;
  RETURN 'pending';
 END IF;
 SELECT * INTO r FROM deletion_request_lab.requests WHERE user_id=actor FOR UPDATE;
 IF NOT FOUND OR r.state<>'pending' OR r.expires_at<=clock_at OR r.session_id<>sid THEN RETURN 'not_pending'; END IF;
 IF action='cancel' THEN UPDATE deletion_request_lab.requests SET state='cancelled' WHERE user_id=actor; RETURN 'cancelled'; END IF;
 IF action='confirm' THEN
  IF EXISTS(SELECT 1 FROM deletion_request_lab.households WHERE owner_id=actor) THEN RETURN 'household_blocked'; END IF;
  UPDATE deletion_request_lab.requests SET state='confirmed' WHERE user_id=actor; RETURN 'confirmed';
 END IF;
 RAISE EXCEPTION 'unknown action' USING ERRCODE='22023';
END $$;
REVOKE ALL ON FUNCTION deletion_request_lab.request_delete(uuid,uuid,text,timestamptz) FROM PUBLIC;
INSERT INTO deletion_request_lab.users VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
INSERT INTO deletion_request_lab.sessions VALUES ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001',now(),false),('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000002',now(),false),('00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000001',now()-interval '11 minutes',false);
DO $$
DECLARE a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002'; s uuid:='00000000-0000-0000-0000-000000000011'; t uuid:='00000000-0000-0000-0000-000000000012'; old uuid:='00000000-0000-0000-0000-000000000013'; h uuid:='00000000-0000-0000-0000-000000000021';
BEGIN
 BEGIN PERFORM deletion_request_lab.request_delete(a,t,'request',now()); RAISE EXCEPTION 'cross-account session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM deletion_request_lab.request_delete(a,old,'request',now()); RAISE EXCEPTION 'stale session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 INSERT INTO deletion_request_lab.households VALUES(h,a);
 IF deletion_request_lab.request_delete(a,s,'request',now())<>'household_blocked' THEN RAISE EXCEPTION 'owner not blocked'; END IF;
 UPDATE deletion_request_lab.households SET owner_id=b WHERE id=h;
 IF deletion_request_lab.request_delete(a,s,'request',now())<>'pending' THEN RAISE EXCEPTION 'request failed'; END IF;
 IF deletion_request_lab.request_delete(b,t,'confirm',now())<>'not_pending' THEN RAISE EXCEPTION 'other account confirmation'; END IF;
 UPDATE deletion_request_lab.households SET owner_id=a WHERE id=h;
 IF deletion_request_lab.request_delete(a,s,'confirm',now())<>'household_blocked' THEN RAISE EXCEPTION 'ownership recheck failed'; END IF;
 UPDATE deletion_request_lab.households SET owner_id=b WHERE id=h;
 IF deletion_request_lab.request_delete(a,s,'cancel',now())<>'cancelled' THEN RAISE EXCEPTION 'cancel failed'; END IF;
 IF deletion_request_lab.request_delete(a,s,'confirm',now())<>'not_pending' THEN RAISE EXCEPTION 'cancel replay'; END IF;
 PERFORM deletion_request_lab.request_delete(a,s,'request',now());
 UPDATE deletion_request_lab.requests SET expires_at=now()-interval '1 second' WHERE user_id=a;
 IF deletion_request_lab.request_delete(a,s,'confirm',now())<>'not_pending' THEN RAISE EXCEPTION 'expired request accepted'; END IF;
 PERFORM deletion_request_lab.request_delete(a,s,'request',now());
 IF deletion_request_lab.request_delete(a,s,'confirm',now())<>'confirmed' THEN RAISE EXCEPTION 'confirmation failed'; END IF;
 IF deletion_request_lab.request_delete(a,s,'confirm',now())<>'not_pending' THEN RAISE EXCEPTION 'confirmation replay'; END IF;
 UPDATE deletion_request_lab.sessions SET revoked=true WHERE id=s;
 BEGIN PERFORM deletion_request_lab.request_delete(a,s,'request',now()); RAISE EXCEPTION 'revoked session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT count(*) FROM deletion_request_lab.users)<>2 OR (SELECT count(*) FROM deletion_request_lab.households)<>1 THEN RAISE EXCEPTION 'unexpected deletion'; END IF;
END $$;
ROLLBACK;
