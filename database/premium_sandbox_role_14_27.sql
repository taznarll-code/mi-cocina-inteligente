begin;
-- NOLOGIN capability role. Provisioning a dedicated login and reviewing inherited PUBLIC grants are separate release gates.
create role kitchen_premium_sandbox nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema kitchen_premium_private,auth to kitchen_premium_sandbox;
grant select(id,email_confirmed_at,is_anonymous,deleted_at,banned_until) on auth.users to kitchen_premium_sandbox;
grant select,insert,update on kitchen_premium_private.orders,kitchen_premium_private.test_payment_events,kitchen_premium_private.test_disputes to kitchen_premium_sandbox;
grant select,insert,update on kitchen_premium_private.purchases to kitchen_premium_sandbox;
create policy sandbox_orders on kitchen_premium_private.orders for all to kitchen_premium_sandbox using(environment='test') with check(environment='test');
create policy sandbox_purchases on kitchen_premium_private.purchases for all to kitchen_premium_sandbox using(environment='test' and provider='stripe' and order_id is not null) with check(environment='test' and provider='stripe' and order_id is not null);
create policy sandbox_events on kitchen_premium_private.test_payment_events for all to kitchen_premium_sandbox using(true) with check(true);
create policy sandbox_disputes on kitchen_premium_private.test_disputes for all to kitchen_premium_sandbox using(exists(select 1 from kitchen_premium_private.purchases p where p.id=purchase_id and p.environment='test')) with check(exists(select 1 from kitchen_premium_private.purchases p where p.id=purchase_id and p.environment='test'));
grant execute on function kitchen_premium_private.create_test_order(uuid,uuid),kitchen_premium_private.record_test_payment(text,uuid,text),kitchen_premium_private.record_test_refund(text,integer),kitchen_premium_private.record_test_dispute(text,text,text),kitchen_premium_private.test_entitlement_status(uuid) to kitchen_premium_sandbox;
-- No entitlement grants, DELETE privileges, or login credentials.
commit;
