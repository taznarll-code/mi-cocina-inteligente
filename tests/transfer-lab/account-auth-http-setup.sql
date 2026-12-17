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

-- LOCAL ONLY: owner fixture and exact audited administrator guard.
CREATE SCHEMA kitchen_admin_private;
REVOKE ALL ON SCHEMA kitchen_admin_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE kitchen_admin_private.owner(user_id uuid PRIMARY KEY REFERENCES auth.users(id));
CREATE OR REPLACE FUNCTION kitchen_admin_private.assert_owner()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if u is null or coalesce(auth.jwt()->>'aal','') not in ('aal1','aal2') or sid is null
 or not exists(select 1 from kitchen_admin_private.owner o join auth.users a on a.id=o.user_id join auth.sessions s on s.user_id=a.id and s.id::text=sid
 where o.user_id=u and a.deleted_at is null and a.is_anonymous is not true and a.email_confirmed_at is not null and (a.banned_until is null or a.banned_until<=now()) and (s.not_after is null or s.not_after>now()))
 then raise exception 'Administrator authorization required' using errcode='42501';end if;
 return u;
end $function$
;
REVOKE ALL ON FUNCTION kitchen_admin_private.assert_owner() FROM PUBLIC,anon,authenticated,service_role;
-- Test-only trigger registers a designated synthetic account in the private owner fixture.
CREATE FUNCTION kitchen_admin_private.lab_seed_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF NEW.email='admin-lab-owner@example.com' THEN INSERT INTO kitchen_admin_private.owner(user_id) VALUES(NEW.id); END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION kitchen_admin_private.lab_seed_owner() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER lab_seed_admin_owner AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION kitchen_admin_private.lab_seed_owner();
CREATE FUNCTION public.lab_admin_guard() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM kitchen_admin_private.assert_owner(); RETURN true; END $$;
REVOKE ALL ON FUNCTION public.lab_admin_guard() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.lab_admin_guard() TO authenticated;

-- LOCAL ONLY: exercise the exact review helper, installed separately before this fixture.
CREATE FUNCTION public.lab_verified_session() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT kitchen_session_private.validated_uid() $$;
REVOKE ALL ON FUNCTION public.lab_verified_session() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.lab_verified_session() TO authenticated;
