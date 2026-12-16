-- Review only. Do not apply to production until backup and acceptance.
-- Preserve existing roles, commands, permissiveness and all predicates.
BEGIN;
ALTER POLICY invite_owner_permissions ON public.kitchen_household_invites
 USING ((owner_id = (SELECT auth.uid())) AND kitchen_household_private.is_household_owner(household_id))
 WITH CHECK ((owner_id = (SELECT auth.uid())) AND kitchen_household_private.is_household_owner(household_id));
ALTER POLICY leaderboard_own_insert ON public.kitchen_leaderboard_profiles
 WITH CHECK ((user_id = (SELECT auth.uid())) AND NOT COALESCE((SELECT (auth.jwt()->>'is_anonymous')::boolean),false));
ALTER POLICY reward_own_redeem ON public.kitchen_reward_redemptions
 WITH CHECK ((user_id = (SELECT auth.uid())) AND NOT COALESCE((SELECT (auth.jwt()->>'is_anonymous')::boolean),false));
COMMIT;
