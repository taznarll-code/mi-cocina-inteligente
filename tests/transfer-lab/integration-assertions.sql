-- Insert synthetic fixtures as the laboratory administrator before switching roles.
INSERT INTO auth.users(id,email,encrypted_password) VALUES ('00000000-0000-0000-0000-000000000001','lab-only@example.invalid','not-a-password'),('00000000-0000-0000-0000-000000000002',null,null);
INSERT INTO auth.sessions VALUES ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001',now(),NULL),('00000000-0000-0000-0000-000000000022','00000000-0000-0000-0000-000000000002',now(),NULL);
INSERT INTO public.kitchen_households VALUES ('00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000001',0,'[]');
INSERT INTO public.kitchen_household_invites VALUES ('00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',true);
SET LOCAL ROLE kitchen_transfer_executor;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000001','session_id','00000000-0000-0000-0000-000000000011','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
DO $$
DECLARE q uuid;
BEGIN
 IF has_column_privilege(current_user,'auth.users','email','SELECT') OR has_column_privilege(current_user,'auth.users','encrypted_password','SELECT') THEN RAISE EXCEPTION 'sensitive auth fields exposed'; END IF;
 IF (SELECT count(id) FROM auth.sessions)<>1 THEN RAISE EXCEPTION 'other session visible'; END IF;
 BEGIN
 UPDATE auth.users SET id=id WHERE id=auth.uid();
 RAISE EXCEPTION 'auth update allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 q:=kitchen_household_private.propose_transfer('00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000002',auth.uid(),'00000000-0000-0000-0000-000000000011');
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000002','session_id','00000000-0000-0000-0000-000000000022','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
 PERFORM kitchen_household_private.accept_transfer(q,auth.uid(),'00000000-0000-0000-0000-000000000022');
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_households WHERE owner_id=auth.uid() AND version=1) THEN RAISE EXCEPTION 'transfer failed'; END IF;
END $$;
RESET ROLE;
-- Browser-equivalent role may call only the validated dispatcher.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000002','session_id','00000000-0000-0000-0000-000000000022','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
DO $$
BEGIN
 IF NOT has_function_privilege(current_user,'public.kitchen_transfer(text,uuid,uuid)','EXECUTE') OR has_function_privilege(current_user,'kitchen_household_private.accept_transfer(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'incorrect RPC grants'; END IF;
 BEGIN
 PERFORM public.kitchen_transfer('unknown','00000000-0000-0000-0000-000000000033');
 RAISE EXCEPTION 'unknown action accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
 PERFORM public.kitchen_transfer('accept','00000000-0000-0000-0000-000000000033');
 RAISE EXCEPTION 'invalid request accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claims','{}',true);
 BEGIN
 PERFORM public.kitchen_transfer('accept','00000000-0000-0000-0000-000000000033');
 RAISE EXCEPTION 'missing identity accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
 IF has_function_privilege(current_user,'public.kitchen_transfer(text,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'anonymous RPC exposed'; END IF;
END $$;
RESET ROLE;
