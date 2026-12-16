-- Synthetic database only; no production auth manipulation.
BEGIN;
CREATE SCHEMA revocation_lab;
CREATE TABLE revocation_lab.users(id uuid PRIMARY KEY);
CREATE TABLE revocation_lab.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES revocation_lab.users ON DELETE CASCADE);
CREATE TABLE revocation_lab.refresh_tokens(id integer PRIMARY KEY,session_id uuid NOT NULL REFERENCES revocation_lab.sessions ON DELETE CASCADE);
CREATE TABLE revocation_lab.personal(user_id uuid PRIMARY KEY REFERENCES revocation_lab.users ON DELETE CASCADE, payload text NOT NULL);
CREATE FUNCTION revocation_lab.session_live(actor uuid,sid uuid,expires timestamptz) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(expires>statement_timestamp() AND EXISTS(SELECT 1 FROM revocation_lab.sessions s JOIN revocation_lab.users u ON u.id=s.user_id WHERE s.id=sid AND s.user_id=actor),false)
$$;
REVOKE ALL ON FUNCTION revocation_lab.session_live(uuid,uuid,timestamptz) FROM PUBLIC;
INSERT INTO revocation_lab.users VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
INSERT INTO revocation_lab.sessions VALUES ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000021','00000000-0000-0000-0000-000000000002');
INSERT INTO revocation_lab.refresh_tokens VALUES (1,'00000000-0000-0000-0000-000000000011'),(2,'00000000-0000-0000-0000-000000000012'),(3,'00000000-0000-0000-0000-000000000021');
INSERT INTO revocation_lab.personal VALUES ('00000000-0000-0000-0000-000000000001','own'),('00000000-0000-0000-0000-000000000002','other');
DO $$
DECLARE a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002'; s uuid:='00000000-0000-0000-0000-000000000011'; t uuid:='00000000-0000-0000-0000-000000000012'; other uuid:='00000000-0000-0000-0000-000000000021'; expiry timestamptz:=now()+interval '1 hour';
BEGIN
 IF NOT revocation_lab.session_live(a,s,expiry) OR NOT revocation_lab.session_live(a,t,expiry) THEN RAISE EXCEPTION 'valid session rejected'; END IF;
 IF revocation_lab.session_live(a,other,expiry) OR revocation_lab.session_live(a,NULL,expiry) OR revocation_lab.session_live(a,s,now()-interval '1 second') OR revocation_lab.session_live(a,s,NULL) THEN RAISE EXCEPTION 'invalid session accepted'; END IF;
 -- Model successful global logout only; production must use supported Auth API.
 DELETE FROM revocation_lab.sessions WHERE user_id=a;
 IF revocation_lab.session_live(a,s,expiry) OR revocation_lab.session_live(a,t,expiry) THEN RAISE EXCEPTION 'unexpired revoked access token accepted'; END IF;
 IF EXISTS(SELECT 1 FROM revocation_lab.refresh_tokens WHERE id IN (1,2)) THEN RAISE EXCEPTION 'refresh token retained'; END IF;
 IF NOT revocation_lab.session_live(b,other,expiry) OR NOT EXISTS(SELECT 1 FROM revocation_lab.refresh_tokens WHERE id=3) THEN RAISE EXCEPTION 'other user affected'; END IF;
 IF (SELECT count(*) FROM revocation_lab.personal)<>2 OR (SELECT count(*) FROM revocation_lab.users)<>2 THEN RAISE EXCEPTION 'revocation unexpectedly deleted data'; END IF;
END $$;
ROLLBACK;
