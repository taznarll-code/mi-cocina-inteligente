begin;
create function kitchen_premium_private.test_entitlement_status(p_user uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('environment','test','premium',count(*)>0,'valid_purchases',count(*))
 from kitchen_premium_private.purchases p join kitchen_premium_private.orders o on o.id=p.order_id
 where p.user_id=p_user and o.user_id=p_user and p.environment='test' and o.environment='test'
 and p.provider='stripe' and p.status='paid' and p.verified_at is not null
 and p.refunded_minor<p.amount_minor and p.amount_minor=o.amount_minor and p.currency=o.currency
 and not exists(select 1 from kitchen_premium_private.test_disputes d where d.purchase_id=p.id and d.state in ('open','lost'))
 and exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()));
$$;
revoke all on function kitchen_premium_private.test_entitlement_status(uuid) from public,anon,authenticated;
-- Derived on demand from all eligible sandbox purchases: no cached state or live entitlement writes.
-- Partial refunds retain eligibility; full refunds and open/lost disputes do not.
-- TODO: production fulfillment and provider-backed reconciliation, separate from this function.
commit;