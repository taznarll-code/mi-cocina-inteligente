-- Synthetic PostgreSQL fixture; not a production migration.
CREATE ROLE kitchen_transfer_executor NOLOGIN NOBYPASSRLS;
CREATE SCHEMA kitchen_household_private;
CREATE TABLE public.kitchen_households(id uuid PRIMARY KEY,owner_id uuid);
CREATE TABLE public.kitchen_household_invites(id integer PRIMARY KEY,household_id uuid,owner_id uuid,invitee_id uuid,accepted boolean DEFAULT false,expires_at timestamptz NOT NULL DEFAULT now()+interval '1 day',can_pantry boolean DEFAULT false,can_shopping boolean DEFAULT false,can_budget boolean DEFAULT false,can_expenses boolean DEFAULT false,can_usage boolean DEFAULT false,member_name text);
GRANT USAGE ON SCHEMA auth,kitchen_household_private TO authenticated;
GRANT SELECT,INSERT,DELETE ON public.kitchen_household_invites TO authenticated;
GRANT UPDATE(accepted,can_pantry,can_shopping,can_budget,can_expenses,can_usage,member_name) ON public.kitchen_household_invites TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.kitchen_household_invites TO kitchen_transfer_executor;
ALTER TABLE public.kitchen_household_invites ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION kitchen_household_private.is_household_owner(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$ SELECT auth.uid() IS NOT NULL AND coalesce(auth.jwt()->>'is_anonymous','false')='false' AND EXISTS(SELECT 1 FROM public.kitchen_households h WHERE h.id=target AND h.owner_id=auth.uid()) $$;
REVOKE ALL ON FUNCTION kitchen_household_private.is_household_owner(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION kitchen_household_private.is_household_owner(uuid) TO authenticated;
CREATE POLICY invite_read ON public.kitchen_household_invites FOR SELECT TO authenticated USING(coalesce((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND ((SELECT auth.uid())=owner_id OR (SELECT auth.uid())=invitee_id));
CREATE POLICY invite_remove ON public.kitchen_household_invites FOR DELETE TO authenticated USING(coalesce((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND ((SELECT auth.uid())=owner_id OR (SELECT auth.uid())=invitee_id));
CREATE POLICY invite_accept ON public.kitchen_household_invites FOR UPDATE TO authenticated USING(invitee_id=(SELECT auth.uid()) AND NOT accepted AND expires_at>now() AND coalesce((SELECT auth.jwt()->>'is_anonymous'),'false')='false') WITH CHECK(invitee_id=(SELECT auth.uid()) AND accepted AND expires_at>now() AND coalesce((SELECT auth.jwt()->>'is_anonymous'),'false')='false');
CREATE POLICY invite_create ON public.kitchen_household_invites FOR INSERT TO authenticated WITH CHECK(owner_id=(SELECT auth.uid()) AND NOT accepted AND coalesce((SELECT auth.jwt()->>'is_anonymous'),'false')='false' AND kitchen_household_private.is_household_owner(household_id));
CREATE POLICY invite_owner_permissions ON public.kitchen_household_invites FOR UPDATE TO authenticated USING(owner_id=auth.uid() AND kitchen_household_private.is_household_owner(household_id)) WITH CHECK(owner_id=auth.uid() AND kitchen_household_private.is_household_owner(household_id));
CREATE POLICY transfer_executor_invites ON public.kitchen_household_invites FOR ALL TO kitchen_transfer_executor USING(true) WITH CHECK(true);
REVOKE ALL ON public.kitchen_household_invites FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,DELETE ON public.kitchen_household_invites TO authenticated;
GRANT UPDATE(accepted,can_pantry,can_shopping,can_budget,can_expenses,can_usage,member_name) ON public.kitchen_household_invites TO authenticated;
CREATE FUNCTION public.lab_invitation_seed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NEW.email='invitation-owner@example.com' THEN INSERT INTO public.kitchen_households VALUES('00000000-0000-0000-0000-000000000101',NEW.id); END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.lab_invitation_seed() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER lab_invitation_seed AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.lab_invitation_seed();
NOTIFY pgrst,'reload schema';
