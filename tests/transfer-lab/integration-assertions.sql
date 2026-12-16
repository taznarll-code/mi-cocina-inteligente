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
 IF has_any_column_privilege(current_user,'auth.users','SELECT') OR has_any_column_privilege(current_user,'auth.sessions','SELECT') OR has_any_column_privilege(current_user,'auth.users','UPDATE') OR has_any_column_privilege(current_user,'auth.sessions','UPDATE') THEN RAISE EXCEPTION 'executor has direct auth access'; END IF;
 BEGIN
 PERFORM id FROM auth.sessions;
 RAISE EXCEPTION 'direct session read allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 UPDATE auth.users SET id=id WHERE id=auth.uid();
 RAISE EXCEPTION 'auth update allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
 PERFORM kitchen_household_private.require_transfer_session(auth.uid(),'00000000-0000-0000-0000-000000000022');
 RAISE EXCEPTION 'foreign session accepted';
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
-- Read API: valid owner and recipient see a pending request, unrelated actor cannot.
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000003');
INSERT INTO auth.sessions VALUES ('00000000-0000-0000-0000-000000000044','00000000-0000-0000-0000-000000000003',now(),NULL);
INSERT INTO public.kitchen_household_invites VALUES ('00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000002','session_id','00000000-0000-0000-0000-000000000022','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
DO $$
DECLARE q uuid; h constant uuid:='00000000-0000-0000-0000-000000000033';
BEGIN
 q:=public.kitchen_transfer('propose',h,'00000000-0000-0000-0000-000000000001');
 IF (SELECT count(*) FROM public.kitchen_transfer_pending(h) WHERE id=q)<>1 THEN RAISE EXCEPTION 'owner cannot read pending'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000003','session_id','00000000-0000-0000-0000-000000000044','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
 IF EXISTS(SELECT 1 FROM public.kitchen_transfer_pending(h)) THEN RAISE EXCEPTION 'third party can read pending'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-0000-0000-000000000001','session_id','00000000-0000-0000-0000-000000000011','role','authenticated','exp',extract(epoch from now())+3600)::text,true);
 IF (SELECT count(*) FROM public.kitchen_transfer_pending(h) WHERE id=q)<>1 THEN RAISE EXCEPTION 'recipient cannot read pending'; END IF;
 PERFORM public.kitchen_transfer('cancel',q);
 IF EXISTS(SELECT 1 FROM public.kitchen_transfer_pending(h)) THEN RAISE EXCEPTION 'cancelled request remains visible'; END IF;
END $$;
RESET ROLE;
