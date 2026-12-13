\set ON_ERROR_STOP on
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); o uuid; o2 uuid;
begin
 insert into auth.users(id,email_confirmed_at,is_anonymous) values(u,now(),false),(v,now(),false);
 o:=(kitchen_premium_private.create_test_order(u,req)->>'id')::uuid;
 if (kitchen_premium_private.create_test_order(u,req)->>'id')::uuid<>o then raise exception 'Duplicate order';end if;
 if (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Unpaid entitlement';end if;
 perform kitchen_premium_private.record_test_payment('evt_cycle1',o,'pi_cycle1');
 perform kitchen_premium_private.record_test_payment('evt_cycle1',o,'pi_cycle1');
 if (kitchen_premium_private.test_entitlement_status(u)->>'valid_purchases')::int<>1 then raise exception 'Payment replay';end if;
 if (kitchen_premium_private.test_entitlement_status(v)->>'premium')::boolean then raise exception 'Cross account access';end if;
 perform kitchen_premium_private.record_test_refund('pi_cycle1',200);
 if not (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Partial refund';end if;
 perform kitchen_premium_private.record_test_dispute('pi_cycle1','dp_cycle1','open');
 if (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Open dispute';end if;
 perform kitchen_premium_private.record_test_dispute('pi_cycle1','dp_cycle1','won');
 perform kitchen_premium_private.record_test_dispute('pi_cycle1','dp_cycle1','open');
 if not (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Won dispute restoration';end if;
 o2:=(kitchen_premium_private.create_test_order(u,gen_random_uuid())->>'id')::uuid;
 perform kitchen_premium_private.record_test_payment('evt_cycle2',o2,'pi_cycle2');
 perform kitchen_premium_private.record_test_refund('pi_cycle1',499);
 perform kitchen_premium_private.record_test_refund('pi_cycle1',100);
 if (kitchen_premium_private.test_entitlement_status(u)->>'valid_purchases')::int<>1 then raise exception 'Other valid purchase lost';end if;
 perform kitchen_premium_private.record_test_dispute('pi_cycle2','dp_cycle2','lost');
 if (kitchen_premium_private.test_entitlement_status(u)->>'premium')::boolean then raise exception 'Lost dispute';end if;
 if exists(select 1 from kitchen_premium_private.entitlements where user_id in (u,v)) then raise exception 'Sandbox issued live entitlement';end if;
end $test$;
rollback;
