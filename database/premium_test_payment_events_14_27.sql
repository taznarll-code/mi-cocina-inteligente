begin;
create table kitchen_premium_private.test_payment_events (
 event_id text primary key check(event_id ~ '^evt_[a-zA-Z0-9]+$'),
 order_id uuid not null references kitchen_premium_private.orders(id),
 payment_id text not null check(payment_id ~ '^pi_[a-zA-Z0-9]+$'),
 received_at timestamptz not null default now()
);
alter table kitchen_premium_private.test_payment_events enable row level security;
revoke all on kitchen_premium_private.test_payment_events from public,anon,authenticated;
alter table kitchen_premium_private.purchases add column order_id uuid references kitchen_premium_private.orders(id);
create unique index kitchen_premium_test_one_payment_per_order on kitchen_premium_private.purchases(order_id) where environment='test' and order_id is not null;
create function kitchen_premium_private.record_test_payment(p_event text,p_order uuid,p_payment text) returns boolean language plpgsql security invoker set search_path='' as $$
declare o kitchen_premium_private.orders%rowtype; e kitchen_premium_private.test_payment_events%rowtype; p kitchen_premium_private.purchases%rowtype; fresh boolean;
begin
 if p_event is null or p_event !~ '^evt_[a-zA-Z0-9]+$' or p_payment is null or p_payment !~ '^pi_[a-zA-Z0-9]+$' then raise exception 'Invalid identifiers';end if;
 select * into strict o from kitchen_premium_private.orders where id=p_order and environment='test' and user_id is not null for update;
 insert into kitchen_premium_private.test_payment_events(event_id,order_id,payment_id) values(p_event,p_order,p_payment) on conflict(event_id) do nothing;
 fresh:=found;
 select * into strict e from kitchen_premium_private.test_payment_events where event_id=p_event;
 if e.order_id<>p_order or e.payment_id<>p_payment then raise exception 'Event mismatch';end if;
 insert into kitchen_premium_private.purchases(user_id,provider,provider_payment_id,environment,amount_minor,currency,status,verified_at,order_id) values(o.user_id,'stripe',p_payment,'test',o.amount_minor,o.currency,'paid',now(),o.id) on conflict(provider,environment,provider_payment_id) do nothing;
 select * into strict p from kitchen_premium_private.purchases where provider='stripe' and environment='test' and provider_payment_id=p_payment;
 if p.order_id is distinct from o.id or p.user_id is distinct from o.user_id or p.amount_minor<>o.amount_minor or p.currency<>o.currency then raise exception 'Payment mismatch';end if;
 return fresh;
end;$$;
revoke all on function kitchen_premium_private.record_test_payment(text,uuid,text) from public,anon,authenticated;
-- Internal trusted sandbox adapter only. No entitlement writes.
commit;