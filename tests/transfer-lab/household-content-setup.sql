-- Disposable fixture extending invitation laboratory.
ALTER TABLE public.kitchen_households ADD COLUMN name text, ADD COLUMN pantry jsonb NOT NULL DEFAULT '[]', ADD COLUMN shopping jsonb NOT NULL DEFAULT '[]', ADD COLUMN version bigint NOT NULL DEFAULT 0, ADD COLUMN created_at timestamptz DEFAULT now(), ADD COLUMN budget_cents integer NOT NULL DEFAULT 0, ADD COLUMN expenses jsonb NOT NULL DEFAULT '[]', ADD COLUMN food_usage jsonb NOT NULL DEFAULT '[]';
CREATE ROLE kitchen_account_deletion_executor NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA kitchen_household_private TO kitchen_account_deletion_executor;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_auth_uid() TO kitchen_account_deletion_executor;
GRANT SELECT,INSERT ON public.kitchen_households TO authenticated;
GRANT UPDATE(pantry,shopping,version,budget_cents,expenses,food_usage) ON public.kitchen_households TO authenticated;
GRANT SELECT ON public.kitchen_households TO kitchen_account_deletion_executor;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.kitchen_households TO kitchen_transfer_executor;
ALTER TABLE public.kitchen_households ENABLE ROW LEVEL SECURITY;
CREATE POLICY household_create ON public.kitchen_households FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (COALESCE(( SELECT (auth.jwt() ->> 'is_anonymous'::text)), 'false'::text) = 'false'::text)));
CREATE POLICY household_edit ON public.kitchen_households FOR UPDATE TO authenticated USING (((COALESCE(( SELECT (auth.jwt() ->> 'is_anonymous'::text)), 'false'::text) = 'false'::text) AND ((owner_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM kitchen_household_invites i
  WHERE ((i.household_id = kitchen_households.id) AND (i.invitee_id = ( SELECT auth.uid() AS uid)) AND i.accepted)))))) WITH CHECK (((COALESCE(( SELECT (auth.jwt() ->> 'is_anonymous'::text)), 'false'::text) = 'false'::text) AND ((owner_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM kitchen_household_invites i
  WHERE ((i.household_id = kitchen_households.id) AND (i.invitee_id = ( SELECT auth.uid() AS uid)) AND i.accepted))))));
CREATE POLICY household_read ON public.kitchen_households FOR SELECT TO authenticated USING (((COALESCE(( SELECT (auth.jwt() ->> 'is_anonymous'::text)), 'false'::text) = 'false'::text) AND ((( SELECT auth.uid() AS uid) = owner_id) OR (EXISTS ( SELECT 1
   FROM kitchen_household_invites i
  WHERE ((i.household_id = kitchen_households.id) AND (i.invitee_id = ( SELECT auth.uid() AS uid)) AND i.accepted))))));
CREATE POLICY kitchen_account_deletion_owner_preflight ON public.kitchen_households FOR SELECT TO kitchen_account_deletion_executor USING ((owner_id = ( SELECT kitchen_household_private.transfer_auth_uid() AS transfer_auth_uid)));
CREATE POLICY transfer_executor_households ON public.kitchen_households FOR ALL TO kitchen_transfer_executor USING (true) WITH CHECK (true);
CREATE OR REPLACE FUNCTION kitchen_household_private.guard_household_permissions()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m public.kitchen_household_invites%rowtype;
begin
if kitchen_household_private.transfer_auth_uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
if kitchen_household_private.transfer_auth_uid()=old.owner_id then return new; end if;
select * into m from public.kitchen_household_invites where household_id=old.id and invitee_id=kitchen_household_private.transfer_auth_uid() and accepted;
if not found then raise exception 'Membership required' using errcode='42501'; end if;
if (new.pantry is distinct from old.pantry and not m.can_pantry) or (new.shopping is distinct from old.shopping and not m.can_shopping) or (new.budget_cents is distinct from old.budget_cents and not m.can_budget) or (new.expenses is distinct from old.expenses and not m.can_expenses) or (new.food_usage is distinct from old.food_usage and not m.can_usage) then raise exception 'Household permission denied' using errcode='42501'; end if;
return new;
end $function$;
CREATE TRIGGER guard_household_permissions BEFORE UPDATE ON public.kitchen_households FOR EACH ROW EXECUTE FUNCTION kitchen_household_private.guard_household_permissions();
CREATE TRIGGER kitchen_activity_household AFTER UPDATE ON public.kitchen_households FOR EACH ROW EXECUTE FUNCTION kitchen_private.capture_family_activity();
INSERT INTO public.kitchen_household_invites(id,household_id,owner_id,invitee_id,accepted) VALUES(1,'00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',true);
