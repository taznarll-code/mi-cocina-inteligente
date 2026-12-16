-- Synthetic auth fixtures only. Not a Supabase migration or JWT verifier.
CREATE TABLE transfer_lab.users (
 id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false,
 banned_until timestamptz, deleted_at timestamptz
);
CREATE TABLE transfer_lab.sessions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES transfer_lab.users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL, not_after timestamptz
);
ALTER TABLE transfer_lab.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfer_lab.sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON transfer_lab.users,transfer_lab.sessions FROM PUBLIC;
-- Caller must supply identity/session from verified server-side authentication,
-- never from a browser request body. Freshness uses session creation, not refresh.
CREATE FUNCTION transfer_lab.require_session(p_user uuid,p_session uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE u transfer_lab.users%ROWTYPE; s transfer_lab.sessions%ROWTYPE; t timestamptz;
BEGIN
 IF p_user IS NULL OR p_session IS NULL THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 SELECT * INTO u FROM transfer_lab.users WHERE id=p_user FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM transfer_lab.sessions WHERE id=p_session AND user_id=p_user FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 t:=clock_timestamp();
 IF u.is_anonymous OR u.deleted_at IS NOT NULL OR (u.banned_until IS NOT NULL AND u.banned_until>t)
 OR (s.not_after IS NOT NULL AND s.not_after<=t)
 OR s.created_at>t OR s.created_at<t-interval '10 minutes' THEN
 RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 RETURN u.id;
END $$;
REVOKE ALL ON FUNCTION transfer_lab.require_session(uuid,uuid) FROM PUBLIC;
