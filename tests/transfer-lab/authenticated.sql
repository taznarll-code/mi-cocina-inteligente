-- Laboratory only. Identity/session must originate from a verified server-side
-- token in production; these functions do not verify JWT signatures.
CREATE FUNCTION transfer_lab.accept_authenticated(p_request uuid,p_user uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 PERFORM transfer_lab.accept_request(p_request,transfer_lab.require_session(p_user,p_session));
 -- Revalidate after all write locks have been acquired; failure rolls back the mutation.
 PERFORM transfer_lab.require_session(p_user,p_session);
END $$;
CREATE FUNCTION transfer_lab.cancel_authenticated(p_request uuid,p_user uuid,p_session uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 PERFORM transfer_lab.cancel_request(p_request,transfer_lab.require_session(p_user,p_session));
 -- Revalidate after all write locks have been acquired; failure rolls back the mutation.
 PERFORM transfer_lab.require_session(p_user,p_session);
END $$;
REVOKE ALL ON FUNCTION transfer_lab.accept_authenticated(uuid,uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION transfer_lab.cancel_authenticated(uuid,uuid,uuid) FROM PUBLIC;
