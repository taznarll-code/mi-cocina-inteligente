-- Verify combined RLS policies and original guard/activity triggers.
SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-0000-0000-000000000011"}',false);
INSERT INTO public.kitchen_household_invites(id,household_id,owner_id,invitee_id) VALUES(1,'00000000-0000-0000-0000-000000000101',auth.uid(),'00000000-0000-0000-0000-000000000002'),(2,'00000000-0000-0000-0000-000000000101',auth.uid(),'00000000-0000-0000-0000-000000000002');
DO $$ BEGIN UPDATE public.kitchen_household_invites SET can_pantry=true,member_name='Fixture member' WHERE id=1; IF NOT FOUND THEN RAISE EXCEPTION 'Owner permission denied'; END IF; IF (SELECT count(*) FROM public.kitchen_household_invites)<>2 THEN RAISE EXCEPTION 'Owner read failed'; END IF; END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1","session_id":"00000000-0000-0000-0000-000000000033"}',false);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.kitchen_household_invites) THEN RAISE EXCEPTION 'Outsider read'; END IF; DELETE FROM public.kitchen_household_invites; IF FOUND THEN RAISE EXCEPTION 'Outsider delete'; END IF; UPDATE public.kitchen_household_invites SET accepted=true; IF FOUND THEN RAISE EXCEPTION 'Outsider update'; END IF; END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1","session_id":"00000000-0000-0000-0000-000000000022"}',false);
DO $$ BEGIN IF (SELECT count(*) FROM public.kitchen_household_invites)<>2 THEN RAISE EXCEPTION 'Invitee read failed'; END IF; BEGIN UPDATE public.kitchen_household_invites SET accepted=true,can_budget=true WHERE id=1; RAISE EXCEPTION 'Invitee escalated permissions'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; BEGIN UPDATE public.kitchen_household_invites SET accepted=true,member_name='Unauthorized rename' WHERE id=1; RAISE EXCEPTION 'Invitee renamed member'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; UPDATE public.kitchen_household_invites SET accepted=true WHERE id=1; IF NOT FOUND THEN RAISE EXCEPTION 'Invitee accept failed'; END IF; DELETE FROM public.kitchen_household_invites WHERE id=2; IF NOT FOUND THEN RAISE EXCEPTION 'Invitee remove failed'; END IF; END $$;
RESET ROLE;
INSERT INTO public.kitchen_household_invites(id,household_id,owner_id,invitee_id) VALUES(3,'00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
DELETE FROM auth.sessions WHERE user_id IN ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
SET ROLE authenticated;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.kitchen_household_invites) THEN RAISE EXCEPTION 'Revoked invitee read'; END IF; UPDATE public.kitchen_household_invites SET accepted=true; IF FOUND THEN RAISE EXCEPTION 'Revoked invitee accept'; END IF; DELETE FROM public.kitchen_household_invites; IF FOUND THEN RAISE EXCEPTION 'Revoked invitee delete'; END IF; END $$;
SELECT set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1","session_id":"00000000-0000-0000-0000-000000000011"}',false);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.kitchen_household_invites) THEN RAISE EXCEPTION 'Revoked owner read'; END IF; UPDATE public.kitchen_household_invites SET can_pantry=false; IF FOUND THEN RAISE EXCEPTION 'Revoked owner update'; END IF; DELETE FROM public.kitchen_household_invites; IF FOUND THEN RAISE EXCEPTION 'Revoked owner delete'; END IF; BEGIN INSERT INTO public.kitchen_household_invites(id,household_id,owner_id,invitee_id) VALUES(4,'00000000-0000-0000-0000-000000000101',auth.uid(),'00000000-0000-0000-0000-000000000002'); RAISE EXCEPTION 'Revoked owner insert'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SET ROLE kitchen_transfer_executor;
DO $$ BEGIN IF (SELECT count(*) FROM public.kitchen_household_invites)<>2 THEN RAISE EXCEPTION 'Executor access changed'; END IF; END $$;
RESET ROLE;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM public.kitchen_household_invites WHERE id=1 AND accepted AND can_pantry) OR NOT EXISTS(SELECT 1 FROM public.kitchen_household_invites WHERE id=3 AND NOT accepted) THEN RAISE EXCEPTION 'Fixture changed'; END IF; END $$;
SELECT 'PASS: five invitation lifecycle policies, outsider and revoked denial, transfer executor read preserved';

DO $$ BEGIN
 IF (SELECT count(*) FROM public.kitchen_family_activity WHERE action='accept')<>1 OR (SELECT count(*) FROM public.kitchen_family_activity WHERE action='permissions')<>1 OR (SELECT count(*) FROM public.kitchen_family_activity WHERE action='name')<>1 OR (SELECT count(*) FROM public.kitchen_family_activity WHERE action='remove')<>1 THEN RAISE EXCEPTION 'Activity integrity failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.kitchen_household_invites WHERE can_budget OR member_name='Unauthorized rename') THEN RAISE EXCEPTION 'Privilege escalation persisted'; END IF;
END $$;
SELECT 'PASS: original invitation guards reject mixed acceptance and permission/name changes; activity integrity preserved';
