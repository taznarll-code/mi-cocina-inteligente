-- REVIEW ONLY. Requires reviewed invitation_session_uid helper and invitation policies.
-- Preserve accepted-member semantics and field-specific guard trigger.
BEGIN;
ALTER POLICY household_create ON public.kitchen_households
 WITH CHECK (owner_id=(SELECT kitchen_household_private.invitation_session_uid()));
ALTER POLICY household_read ON public.kitchen_households
 USING ((SELECT kitchen_household_private.invitation_session_uid()) IS NOT NULL AND
 (owner_id=(SELECT kitchen_household_private.invitation_session_uid()) OR EXISTS(
 SELECT 1 FROM public.kitchen_household_invites i WHERE i.household_id=kitchen_households.id
 AND i.invitee_id=(SELECT kitchen_household_private.invitation_session_uid()) AND i.accepted)));
ALTER POLICY household_edit ON public.kitchen_households
 USING ((SELECT kitchen_household_private.invitation_session_uid()) IS NOT NULL AND
 (owner_id=(SELECT kitchen_household_private.invitation_session_uid()) OR EXISTS(
 SELECT 1 FROM public.kitchen_household_invites i WHERE i.household_id=kitchen_households.id
 AND i.invitee_id=(SELECT kitchen_household_private.invitation_session_uid()) AND i.accepted)))
 WITH CHECK ((SELECT kitchen_household_private.invitation_session_uid()) IS NOT NULL AND
 (owner_id=(SELECT kitchen_household_private.invitation_session_uid()) OR EXISTS(
 SELECT 1 FROM public.kitchen_household_invites i WHERE i.household_id=kitchen_households.id
 AND i.invitee_id=(SELECT kitchen_household_private.invitation_session_uid()) AND i.accepted)));
COMMIT;
-- Preserve transfer_executor_households and account-deletion preflight policies.
-- Existing guard_household_permissions, column ACLs and activity trigger unchanged.
-- No deployment authorized; requires joint tests with existing invitation policies.
