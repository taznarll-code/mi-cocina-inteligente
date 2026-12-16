CREATE SCHEMA concurrency_lab;
CREATE TABLE concurrency_lab.households(owner_id uuid NOT NULL);
CREATE TABLE concurrency_lab.requests(user_id uuid PRIMARY KEY,session_id uuid NOT NULL,expires_at timestamptz NOT NULL,state text NOT NULL CHECK(state IN ('pending','cancelled','confirmed')));
CREATE FUNCTION concurrency_lab.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT 'fdec0000-0000-4000-8000-000000000001'::uuid $$;
CREATE FUNCTION concurrency_lab.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('session_id',current_setting('lab.session_id')) $$;
-- Authentication is mocked; this lab tests actual request SQL locking, not Auth.
CREATE FUNCTION concurrency_lab.validate_session(uuid,uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN NULL; END $$;
CREATE FUNCTION concurrency_lab.request_action(action text) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE actor uuid; sid uuid; r concurrency_lab.requests%ROWTYPE; t timestamptz;
BEGIN
 IF action IS NULL OR action NOT IN ('request','cancel','confirm') THEN RAISE EXCEPTION 'invalid action' USING ERRCODE='22023'; END IF;
 actor:=concurrency_lab.uid();
 IF actor IS NULL OR coalesce(concurrency_lab.jwt()->>'session_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 sid:=(concurrency_lab.jwt()->>'session_id')::uuid;
 PERFORM concurrency_lab.validate_session(actor,sid);
 t:=clock_timestamp();
 IF action IN ('request','confirm') AND EXISTS(SELECT 1 FROM concurrency_lab.households WHERE owner_id=actor) THEN RETURN 'household_blocked'; END IF;
 IF action='request' THEN
 INSERT INTO concurrency_lab.requests VALUES(actor,sid,t+interval '15 minutes','pending') ON CONFLICT(user_id) DO UPDATE SET session_id=EXCLUDED.session_id,expires_at=EXCLUDED.expires_at,state='pending' WHERE concurrency_lab.requests.state<>'pending' OR concurrency_lab.requests.expires_at<=t;
 SELECT * INTO r FROM concurrency_lab.requests WHERE user_id=actor;
 IF r.session_id<>sid THEN RETURN 'different_session_pending'; END IF;
 RETURN 'pending';
 END IF;
 SELECT * INTO r FROM concurrency_lab.requests WHERE user_id=actor FOR UPDATE;
 IF NOT FOUND OR r.state<>'pending' OR r.expires_at<=t OR r.session_id<>sid THEN RETURN 'not_pending'; END IF;
 UPDATE concurrency_lab.requests SET state=CASE WHEN action='cancel' THEN 'cancelled' ELSE 'confirmed' END WHERE user_id=actor;
 RETURN CASE WHEN action='cancel' THEN 'cancelled' ELSE 'confirmed' END;
END $$;
