-- LOCAL ONLY: exact production trigger bodies, synthetic supporting tables.
CREATE SCHEMA kitchen_private;
CREATE TABLE public.kitchen_family_activity(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,household_id uuid,actor_label text,action text,occurred_at timestamptz DEFAULT clock_timestamp());
CREATE FUNCTION kitchen_household_private.transfer_auth_uid() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$ SELECT auth.uid() $$;
REVOKE ALL ON FUNCTION kitchen_household_private.transfer_auth_uid() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION kitchen_household_private.transfer_auth_uid() TO authenticated;
CREATE OR REPLACE FUNCTION kitchen_household_private.guard_invite_permissions()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
if kitchen_household_private.transfer_auth_uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
if new.accepted is distinct from old.accepted and (kitchen_household_private.transfer_auth_uid()<>old.invitee_id or old.accepted or not new.accepted or old.expires_at<=now()) then raise exception 'Only recipient may accept invitation' using errcode='42501'; end if;
if row(new.can_pantry,new.can_shopping,new.can_budget,new.can_expenses,new.can_usage) is distinct from row(old.can_pantry,old.can_shopping,old.can_budget,old.can_expenses,old.can_usage) and not kitchen_household_private.is_household_owner(old.household_id) then raise exception 'Only owner may change permissions' using errcode='42501'; end if;
return new;
end $function$;
CREATE TRIGGER guard_invite_permissions BEFORE UPDATE ON public.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION kitchen_household_private.guard_invite_permissions();
CREATE OR REPLACE FUNCTION kitchen_household_private.guard_member_name()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
if new.member_name is distinct from old.member_name and not kitchen_household_private.is_household_owner(old.household_id) then raise exception 'Only owner may change member name' using errcode='42501'; end if;
return new;
end $function$;
CREATE TRIGGER guard_member_name BEFORE UPDATE ON public.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION kitchen_household_private.guard_member_name();
CREATE OR REPLACE FUNCTION kitchen_private.capture_family_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE home uuid; actor uuid:=auth.uid(); label text; actions text[]:=array[]::text[]; a text;
BEGIN
 IF actor IS NULL THEN RETURN NULL; END IF;
 IF tg_table_name='kitchen_households' THEN
 home:=new.id;
 IF new.owner_id IS DISTINCT FROM old.owner_id THEN actions:=array_append(actions,'transfer'); END IF;
 IF new.pantry IS DISTINCT FROM old.pantry THEN actions:=array_append(actions,'pantry'); END IF;
 IF new.shopping IS DISTINCT FROM old.shopping THEN actions:=array_append(actions,'shopping'); END IF;
 IF new.budget_cents IS DISTINCT FROM old.budget_cents THEN actions:=array_append(actions,'budget'); END IF;
 IF new.expenses IS DISTINCT FROM old.expenses THEN actions:=array_append(actions,'expenses'); END IF;
 IF new.food_usage IS DISTINCT FROM old.food_usage THEN actions:=array_append(actions,'usage'); END IF;
 ELSE
 IF tg_op='DELETE' THEN home:=old.household_id; actions:=array_append(actions,'remove');
 ELSIF tg_op='INSERT' THEN home:=new.household_id; actions:=array_append(actions,'invite');
 ELSE
 home:=new.household_id;
 IF new.accepted IS DISTINCT FROM old.accepted THEN actions:=array_append(actions,'accept'); END IF;
 IF row(new.can_pantry,new.can_shopping,new.can_budget,new.can_expenses,new.can_usage) IS DISTINCT FROM row(old.can_pantry,old.can_shopping,old.can_budget,old.can_expenses,old.can_usage) THEN actions:=array_append(actions,'permissions'); END IF;
 IF new.member_name IS DISTINCT FROM old.member_name THEN actions:=array_append(actions,'name'); END IF;
 END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_households WHERE id=home) THEN RETURN NULL; END IF;
 SELECT CASE WHEN h.owner_id=actor THEN 'Administrador' ELSE coalesce(nullif(btrim(i.member_name),''),'Familiar') END INTO label FROM public.kitchen_households h LEFT JOIN public.kitchen_household_invites i ON i.household_id=h.id AND i.invitee_id=actor WHERE h.id=home;
 -- Separate table/operation checks before dereferencing table-specific OLD fields.
 IF tg_table_name='kitchen_household_invites' AND tg_op='DELETE' THEN
  IF old.invitee_id=actor THEN label:=coalesce(nullif(btrim(old.member_name),''),'Familiar'); END IF;
 END IF;
 FOREACH a IN ARRAY actions LOOP
 INSERT INTO public.kitchen_family_activity(household_id,actor_label,action) VALUES(home,left(coalesce(label,'Familiar'),60),a);
 END LOOP;
 RETURN NULL;
END $function$;
CREATE TRIGGER kitchen_activity_invites AFTER INSERT OR DELETE OR UPDATE ON public.kitchen_household_invites FOR EACH ROW EXECUTE FUNCTION kitchen_private.capture_family_activity();
REVOKE ALL ON FUNCTION kitchen_private.capture_family_activity() FROM PUBLIC,anon,authenticated;
