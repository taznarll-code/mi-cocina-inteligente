-- LOCAL disposable Supabase only.
CREATE SCHEMA kitchen_household_private;
CREATE TABLE public.kitchen_households(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT);
ALTER TABLE public.kitchen_households ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION kitchen_household_private.require_transfer_session(p_actor uuid, p_session uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u auth.users%ROWTYPE; s auth.sessions%ROWTYPE; t timestamptz;
BEGIN
 IF p_actor IS NULL OR p_session IS NULL OR auth.uid() IS DISTINCT FROM p_actor
 OR nullif(auth.jwt()->>'session_id','') IS DISTINCT FROM p_session::text
 OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' THEN
 RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 SELECT id,is_anonymous,deleted_at,banned_until INTO u.id,u.is_anonymous,u.deleted_at,u.banned_until FROM auth.users WHERE id=p_actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 SELECT id,user_id,created_at,not_after INTO s.id,s.user_id,s.created_at,s.not_after FROM auth.sessions WHERE id=p_session AND user_id=p_actor FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 t:=clock_timestamp();
 IF u.is_anonymous IS DISTINCT FROM false OR u.deleted_at IS NOT NULL OR u.banned_until>t
 OR s.not_after<=t OR s.created_at IS NULL OR s.created_at>t OR s.created_at<t-interval '10 minutes'
 OR coalesce((auth.jwt()->>'exp')::numeric,0)<=extract(epoch FROM t) THEN
 RAISE EXCEPTION 'authentication required' USING ERRCODE='42501'; END IF;
 RETURN p_actor;
END $function$
;
CREATE OR REPLACE FUNCTION kitchen_household_private.transfer_auth_jwt()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT auth.jwt() $function$
;
CREATE OR REPLACE FUNCTION kitchen_household_private.transfer_auth_uid()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT auth.uid() $function$
;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kitchen_household_private FROM PUBLIC,anon,authenticated,service_role;
