\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values('11111111-1111-4111-8111-111111111111',now(),false);
insert into kitchen_premium_private.purchases(user_id,provider,provider_payment_id,environment,amount_minor,currency,status,verified_at) values('11111111-1111-4111-8111-111111111111','stripe','pi_livefixture','live',499,'EUR','paid',now());
set local role kitchen_premium_sandbox;
do $test$
declare u uuid:='11111111-1111-4111-8111-111111111111'; o uuid;
begin
 if exists(select 1 from kitchen_premium_private.purchases where environment='live') then raise exception 'Live data visible';end if;
 if has_table_privilege(current_user,'kitchen_premium_private.entitlements','INSERT,UPDATE,DELETE,SELECT') then raise exception 'Entitlement access';end if;
 if has_schema_privilege(current_user,'auth','USAGE') then raise exception 'Auth schema access';end if;
 begin
 perform id from auth.users where id=u;
 raise exception 'Auth read allowed';
 exception when insufficient_privilege then null;
 end;
 if has_table_privilege(current_user,'kitchen_premium_private.purchases','DELETE') then raise exception 'Delete access';end if;
 o:=(kitchen_premium_private.create_test_order(u,gen_random_uuid())->>'id')::uuid;
 perform kitchen_premium_private.record_test_payment('evt_role1',o,'pi_role1');
 perform kitchen_premium_private.record_test_refund('pi_role1',200);
 perform kitchen_premium_private.record_test_dispute('pi_role1','dp_role1','open');
 perform kitchen_premium_private.record_test_dispute('pi_role1','dp_role1','won');
 if not (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Sandbox flow failed';end if;
 begin
 update kitchen_premium_private.purchases set environment='live' where provider_payment_id='pi_role1';
 raise exception 'Live write allowed';
 exception when insufficient_privilege then null;
 end;
end $test$;
reset role;
rollback;
