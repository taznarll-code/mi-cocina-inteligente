-- REVIEW ONLY. No production installation or caller changes authorized.
BEGIN;
CREATE SCHEMA kitchen_session_private;
REVOKE ALL ON SCHEMA kitchen_session_private FROM PUBLIC, anon, authenticated;
CREATE FUNCTION kitchen_session_private.validated_uid()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE u uuid := auth.uid(); sid text := auth.jwt()->>'session_id';
BEGIN
 IF u IS NULL OR coalesce(auth.jwt()->>'role','') <> 'authenticated'
 OR coalesce(auth.jwt()->>'aal','') NOT IN ('aal1','aal2')
 OR sid IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false') <> 'false'
 OR NOT EXISTS (
   SELECT 1 FROM auth.users a JOIN auth.sessions s ON s.user_id=a.id
   WHERE a.id=u AND s.id::text=sid AND a.deleted_at IS NULL
     AND a.is_anonymous IS NOT TRUE AND a.email_confirmed_at IS NOT NULL
     AND (a.banned_until IS NULL OR a.banned_until<=now())
     AND (s.not_after IS NULL OR s.not_after>now())
 ) THEN RAISE EXCEPTION 'Verified active session required' USING ERRCODE='42501'; END IF;
 RETURN u;
END $$;
REVOKE ALL ON FUNCTION kitchen_session_private.validated_uid() FROM PUBLIC, anon, authenticated;
COMMIT;
-- Future SECURITY DEFINER callers must have narrowly scoped execution rights.
-- Session presence is not a substitute for JWT signature/expiry validation by the API,
-- nor for application-specific authorization, MFA or configured inactivity limits.
