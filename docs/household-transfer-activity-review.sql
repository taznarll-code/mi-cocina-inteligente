-- Review only. Derived from the passing schema-parity test.
-- Before installation, compare against the deployed trigger definition and preserve its ACL/owner.
-- Verify the exact deployed action check constraint name and definition.
-- This candidate intentionally rolls back.
BEGIN;
SET LOCAL lock_timeout='1s';
SET LOCAL statement_timeout='8s';
DO $$
BEGIN
 IF to_regprocedure('kitchen_private.capture_family_activity()') IS NULL THEN RAISE EXCEPTION 'missing existing trigger'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.kitchen_households'::regclass AND tgfoid='kitchen_private.capture_family_activity()'::regprocedure AND NOT tgisinternal) THEN RAISE EXCEPTION 'household trigger mismatch'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.kitchen_household_invites'::regclass AND tgfoid='kitchen_private.capture_family_activity()'::regprocedure AND NOT tgisinternal) THEN RAISE EXCEPTION 'invite trigger mismatch'; END IF;
END $$;
CREATE OR REPLACE FUNCTION kitchen_private.capture_family_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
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
END $$;

-- Review the existing constraint before replacing it. No guessed constraint names.
-- Required action set: pantry, shopping, budget, expenses, usage, invite,
-- accept, remove, permissions, name, transfer.
ROLLBACK;
