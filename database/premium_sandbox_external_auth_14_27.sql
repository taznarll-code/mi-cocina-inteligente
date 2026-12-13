begin;
-- Sandbox only: caller must verify account via Supabase Auth immediately before invoking.
-- Foreign key still requires an existing account. Never expose these functions publicly.
create or replace function kitchen_premium_private.create_test_order(p_user uuid,p_request uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare o kitchen_premium_private.orders%rowtype;
begin
 if p_request is null or p_user is null then raise exception 'Verified account identifier required' using errcode='42501';end if;
 insert into kitchen_premium_private.orders(user_id,request_id) values(p_user,p_request)
 on conflict(user_id,request_id) do update set request_id=excluded.request_id returning * into o;
 return jsonb_build_object('id',o.id,'user_id',o.user_id,'environment',o.environment,'amount_minor',o.amount_minor,'currency',o.currency);
end; $$;
revoke all on function kitchen_premium_private.create_test_order(uuid,uuid) from public,anon,authenticated;
create or replace function kitchen_premium_private.test_entitlement_status(p_user uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('environment','test','premium',count(*)>0,'valid_purchases',count(*))
 from kitchen_premium_private.purchases p join kitchen_premium_private.orders o on o.id=p.order_id
 where p.user_id=p_user and o.user_id=p_user and p.environment='test' and o.environment='test'
 and p.provider='stripe' and p.status='paid' and p.verified_at is not null
 and p.refunded_minor<p.amount_minor and p.amount_minor=o.amount_minor and p.currency=o.currency
 and not exists(select 1 from kitchen_premium_private.test_disputes d where d.purchase_id=p.id and d.state in ('open','lost'));
$$;
revoke all on function kitchen_premium_private.test_entitlement_status(uuid) from public,anon,authenticated;
commit;
