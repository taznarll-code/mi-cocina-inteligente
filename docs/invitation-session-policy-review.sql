-- REVIEW ONLY. Requires private validated_uid and separate installation approval.
BEGIN;
CREATE FUNCTION kitchen_household_private.invitation_session_uid()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 RETURN kitchen_session_private.validated_uid();
EXCEPTION WHEN insufficient_privilege THEN RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION kitchen_household_private.invitation_session_uid() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION kitchen_household_private.invitation_session_uid() TO authenticated;
ALTER POLICY invite_read ON public.kitchen_household_invites
 USING ((SELECT kitchen_household_private.invitation_session_uid()) IN (owner_id,invitee_id));
ALTER POLICY invite_remove ON public.kitchen_household_invites
 USING ((SELECT kitchen_household_private.invitation_session_uid()) IN (owner_id,invitee_id));
ALTER POLICY invite_accept ON public.kitchen_household_invites
 USING (invitee_id=(SELECT kitchen_household_private.invitation_session_uid()) AND NOT accepted AND expires_at>now())
 WITH CHECK (invitee_id=(SELECT kitchen_household_private.invitation_session_uid()) AND accepted AND expires_at>now());
COMMIT;
-- Preserve invite_create, invite_owner_permissions, transfer_executor_invites,
-- existing column grants and guard triggers. No modification of transfer_auth_uid.
