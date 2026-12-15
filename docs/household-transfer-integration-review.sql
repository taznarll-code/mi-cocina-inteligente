-- REVIEW CANDIDATE ONLY. Not an installable migration. Do not execute on production.
-- Requires restricted executor role, grants/RLS, verified PostgREST JWT context,
-- activity trigger fix, concurrency review and isolated integration tests.
BEGIN;
CREATE TABLE kitchen_household_private.transfer_requests (
 id uuid PRIMARY KEY,
 household_id uuid NOT NULL REFERENCES public.kitchen_households(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 status text NOT NULL CHECK(status IN ('pending','accepted','cancelled','expired')),
 expires_at timestamptz NOT NULL,
 CHECK(owner_id<>recipient_id)
);
ALTER TABLE kitchen_household_private.transfer_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON kitchen_household_private.transfer_requests FROM PUBLIC,anon,authenticated;
CREATE UNIQUE INDEX kitchen_transfer_one_pending ON kitchen_household_private.transfer_requests(household_id) WHERE status='pending';
CREATE FUNCTION kitchen_household_private.require_transfer_session(p_actor uuid,p_session uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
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
END $$;
REVOKE ALL ON FUNCTION kitchen_household_private.require_transfer_session(uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION kitchen_household_private.propose_transfer(p_household uuid,p_recipient uuid,p_actor uuid,p_session uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h public.kitchen_households%ROWTYPE; t timestamptz; q uuid;
BEGIN
 IF auth.uid() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 SELECT * INTO h FROM public.kitchen_households WHERE id=p_household FOR UPDATE;
 IF NOT FOUND OR h.owner_id IS DISTINCT FROM p_actor OR p_recipient IS NULL OR p_recipient=p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.kitchen_household_invites WHERE household_id=h.id ORDER BY invitee_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_household_invites WHERE household_id=h.id AND invitee_id=p_recipient AND owner_id=p_actor AND accepted) THEN RAISE EXCEPTION 'membership required' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 t:=clock_timestamp();
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_recipient AND NOT is_anonymous AND deleted_at IS NULL AND (banned_until IS NULL OR banned_until<=t)) THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 UPDATE kitchen_household_private.transfer_requests SET status='expired' WHERE household_id=h.id AND status='pending' AND expires_at<=t;
 IF EXISTS(SELECT 1 FROM kitchen_household_private.transfer_requests WHERE household_id=h.id AND status='pending') THEN RAISE EXCEPTION 'pending request exists' USING ERRCODE='23505'; END IF;
 q:=gen_random_uuid();
 INSERT INTO kitchen_household_private.transfer_requests(id,household_id,owner_id,recipient_id,status,expires_at) VALUES(q,h.id,p_actor,p_recipient,'pending',t+interval '24 hours');
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 RETURN q;
END $$;
CREATE FUNCTION kitchen_household_private.cancel_transfer(p_request uuid,p_actor uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h public.kitchen_households%ROWTYPE; q kitchen_household_private.transfer_requests%ROWTYPE; hid uuid;
BEGIN
 IF auth.uid() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 SELECT household_id INTO hid FROM kitchen_household_private.transfer_requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO h FROM public.kitchen_households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO q FROM kitchen_household_private.transfer_requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.owner_id<>h.owner_id OR q.status<>'pending' OR q.expires_at<=clock_timestamp() OR p_actor IS NULL OR p_actor NOT IN(q.owner_id,q.recipient_id) THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 UPDATE kitchen_household_private.transfer_requests SET status='cancelled' WHERE id=q.id;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
END $$;
REVOKE ALL ON FUNCTION kitchen_household_private.propose_transfer(uuid,uuid,uuid,uuid),kitchen_household_private.cancel_transfer(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION kitchen_household_private.accept_transfer(p_request uuid,p_actor uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE h public.kitchen_households%ROWTYPE; q kitchen_household_private.transfer_requests%ROWTYPE; hid uuid;
BEGIN
 IF auth.uid() IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 SELECT household_id INTO hid FROM kitchen_household_private.transfer_requests WHERE id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO h FROM public.kitchen_households WHERE id=hid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO q FROM kitchen_household_private.transfer_requests WHERE id=p_request FOR UPDATE;
 IF NOT FOUND OR q.household_id<>h.id OR q.owner_id<>h.owner_id OR q.recipient_id IS DISTINCT FROM p_actor OR q.status<>'pending' OR q.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'transfer denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.kitchen_household_invites WHERE household_id=h.id ORDER BY invitee_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_household_invites WHERE household_id=h.id AND invitee_id=p_actor AND owner_id=h.owner_id AND accepted) THEN RAISE EXCEPTION 'membership required' USING ERRCODE='42501'; END IF;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
 UPDATE public.kitchen_households SET owner_id=p_actor,version=version+1 WHERE id=h.id;
 DELETE FROM public.kitchen_household_invites WHERE household_id=h.id AND (NOT accepted OR invitee_id IN (p_actor,h.owner_id));
 UPDATE public.kitchen_household_invites SET owner_id=p_actor WHERE household_id=h.id;
 UPDATE kitchen_household_private.transfer_requests SET status='accepted' WHERE id=q.id;
 PERFORM kitchen_household_private.require_transfer_session(p_actor,p_session);
END $$;
REVOKE ALL ON FUNCTION kitchen_household_private.accept_transfer(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

-- Dedicated role, deliberately not granted to API roles. This is a review candidate.
CREATE ROLE kitchen_transfer_executor NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public,auth,kitchen_household_private TO kitchen_transfer_executor;
GRANT EXECUTE ON FUNCTION auth.uid(),auth.jwt() TO kitchen_transfer_executor;
GRANT SELECT(id,is_anonymous,deleted_at,banned_until) ON auth.users TO kitchen_transfer_executor;
GRANT SELECT(id,user_id,created_at,not_after) ON auth.sessions TO kitchen_transfer_executor;
-- Needed by FOR SHARE; deny actual writes using restrictive policies.
-- Auth schema policy installation requires managed-schema permission verification.
GRANT UPDATE(id) ON auth.users,auth.sessions TO kitchen_transfer_executor;
CREATE POLICY transfer_executor_auth_users ON auth.users FOR SELECT TO kitchen_transfer_executor USING(true);
CREATE POLICY transfer_executor_auth_sessions ON auth.sessions FOR SELECT TO kitchen_transfer_executor USING(user_id=auth.uid());
CREATE POLICY transfer_executor_users_lock ON auth.users FOR UPDATE TO kitchen_transfer_executor USING(id=auth.uid()) WITH CHECK(false);
CREATE POLICY transfer_executor_sessions_lock ON auth.sessions FOR UPDATE TO kitchen_transfer_executor USING(user_id=auth.uid()) WITH CHECK(false);
CREATE POLICY transfer_executor_users_no_write ON auth.users AS RESTRICTIVE FOR UPDATE TO kitchen_transfer_executor USING(true) WITH CHECK(false);
CREATE POLICY transfer_executor_sessions_no_write ON auth.sessions AS RESTRICTIVE FOR UPDATE TO kitchen_transfer_executor USING(true) WITH CHECK(false);
GRANT SELECT ON public.kitchen_households,public.kitchen_household_invites,kitchen_household_private.transfer_requests TO kitchen_transfer_executor;
GRANT UPDATE(owner_id,version) ON public.kitchen_households TO kitchen_transfer_executor;
GRANT UPDATE(owner_id),DELETE ON public.kitchen_household_invites TO kitchen_transfer_executor;
GRANT INSERT,UPDATE(status) ON kitchen_household_private.transfer_requests TO kitchen_transfer_executor;
CREATE POLICY transfer_executor_households ON public.kitchen_households TO kitchen_transfer_executor USING(true) WITH CHECK(true);
CREATE POLICY transfer_executor_invites ON public.kitchen_household_invites TO kitchen_transfer_executor USING(true) WITH CHECK(true);
CREATE POLICY transfer_executor_requests ON kitchen_household_private.transfer_requests TO kitchen_transfer_executor USING(true) WITH CHECK(true);
GRANT EXECUTE ON FUNCTION kitchen_household_private.require_transfer_session(uuid,uuid),kitchen_household_private.propose_transfer(uuid,uuid,uuid,uuid),kitchen_household_private.cancel_transfer(uuid,uuid,uuid),kitchen_household_private.accept_transfer(uuid,uuid,uuid) TO kitchen_transfer_executor;
-- No exposed RPC yet. Explicitly refuse browser role membership and direct invocation.
DO $$
BEGIN
 IF pg_has_role('authenticated','kitchen_transfer_executor','MEMBER') OR pg_has_role('anon','kitchen_transfer_executor','MEMBER') THEN RAISE EXCEPTION 'unsafe executor membership'; END IF;
 IF has_function_privilege('authenticated','kitchen_household_private.accept_transfer(uuid,uuid,uuid)','EXECUTE') OR has_function_privilege('anon','kitchen_household_private.accept_transfer(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'unsafe direct access'; END IF;
 IF has_column_privilege('kitchen_transfer_executor','public.kitchen_households','expenses','UPDATE') THEN RAISE EXCEPTION 'unsafe expense privilege'; END IF;
END $$;

-- Private definer owned by the restricted executor. Public RPC is invoker only.
-- Identity originates exclusively from PostgREST verified JWT claims.
CREATE FUNCTION kitchen_household_private.transfer_dispatch(p_action text,p_target uuid,p_recipient uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); sid uuid;
BEGIN
 sid:=nullif(auth.jwt()->>'session_id','')::uuid;
 PERFORM kitchen_household_private.require_transfer_session(actor,sid);
 IF p_target IS NULL OR p_action IS NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
 CASE p_action
 WHEN 'propose' THEN
  IF p_recipient IS NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
  RETURN kitchen_household_private.propose_transfer(p_target,p_recipient,actor,sid);
 WHEN 'accept' THEN
  IF p_recipient IS NOT NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
  PERFORM kitchen_household_private.accept_transfer(p_target,actor,sid); RETURN p_target;
 WHEN 'cancel' THEN
  IF p_recipient IS NOT NULL THEN RAISE EXCEPTION 'invalid input' USING ERRCODE='22023'; END IF;
  PERFORM kitchen_household_private.cancel_transfer(p_target,actor,sid); RETURN p_target;
 ELSE RAISE EXCEPTION 'invalid action' USING ERRCODE='22023';
 END CASE;
END $$;
ALTER FUNCTION kitchen_household_private.transfer_dispatch(text,uuid,uuid) OWNER TO kitchen_transfer_executor;
REVOKE ALL ON FUNCTION kitchen_household_private.transfer_dispatch(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA kitchen_household_private TO authenticated;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_dispatch(text,uuid,uuid) TO authenticated;
CREATE FUNCTION public.kitchen_transfer(p_action text,p_target uuid,p_recipient uuid DEFAULT NULL)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT kitchen_household_private.transfer_dispatch(p_action,p_target,p_recipient)
$$;
REVOKE ALL ON FUNCTION public.kitchen_transfer(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kitchen_transfer(text,uuid,uuid) TO authenticated;

-- Return only pending requests involving the current verified account.
CREATE FUNCTION kitchen_household_private.transfer_pending(p_household uuid)
RETURNS TABLE(id uuid,household_id uuid,owner_id uuid,recipient_id uuid,expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); sid uuid;
BEGIN
 sid:=nullif(auth.jwt()->>'session_id','')::uuid;
 PERFORM kitchen_household_private.require_transfer_session(actor,sid);
 RETURN QUERY SELECT q.id,q.household_id,q.owner_id,q.recipient_id,q.expires_at
 FROM kitchen_household_private.transfer_requests q
 JOIN public.kitchen_households h ON h.id=q.household_id AND h.owner_id=q.owner_id
 JOIN public.kitchen_household_invites i ON i.household_id=h.id AND i.invitee_id=q.recipient_id AND i.owner_id=q.owner_id AND i.accepted
 WHERE q.household_id=p_household AND q.status='pending' AND q.expires_at>clock_timestamp() AND actor IN(q.owner_id,q.recipient_id);
END $$;
ALTER FUNCTION kitchen_household_private.transfer_pending(uuid) OWNER TO kitchen_transfer_executor;
REVOKE ALL ON FUNCTION kitchen_household_private.transfer_pending(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_pending(uuid) TO authenticated;
CREATE FUNCTION public.kitchen_transfer_pending(p_household uuid)
RETURNS TABLE(id uuid,household_id uuid,owner_id uuid,recipient_id uuid,expires_at timestamptz)
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT * FROM kitchen_household_private.transfer_pending(p_household)
$$;
REVOKE ALL ON FUNCTION public.kitchen_transfer_pending(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.kitchen_transfer_pending(uuid) TO authenticated;

-- Intentional rollback: no changes persist if this draft is executed for syntax review.
ROLLBACK;
