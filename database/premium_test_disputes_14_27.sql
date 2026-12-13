begin;
create table kitchen_premium_private.test_disputes (
 dispute_id text primary key check(dispute_id ~ '^dp_[a-zA-Z0-9]+$'),
 purchase_id uuid not null references kitchen_premium_private.purchases(id),
 state text not null check(state in ('open','won','lost')),
 updated_at timestamptz not null default now()
);
alter table kitchen_premium_private.test_disputes enable row level security;
revoke all on kitchen_premium_private.test_disputes from public,anon,authenticated;
create function kitchen_premium_private.record_test_dispute(p_payment text,p_dispute text,p_state text) returns text
language plpgsql security invoker set search_path='' as $$
declare p kitchen_premium_private.purchases%rowtype; d kitchen_premium_private.test_disputes%rowtype;
begin
 if p_dispute is null or p_dispute !~ '^dp_[a-zA-Z0-9]+$' or p_state is null or p_state not in ('open','won','lost') then raise exception 'Invalid dispute';end if;
 select * into strict p from kitchen_premium_private.purchases where provider='stripe' and environment='test' and provider_payment_id=p_payment and order_id is not null for update;
 if p.status not in ('paid','refunded','disputed') then raise exception 'Payment not verified';end if;
 insert into kitchen_premium_private.test_disputes(dispute_id,purchase_id,state) values(p_dispute,p.id,p_state) on conflict(dispute_id) do nothing;
 select * into strict d from kitchen_premium_private.test_disputes where dispute_id=p_dispute for update;
 if d.purchase_id<>p.id then raise exception 'Dispute payment mismatch';end if;
 if d.state='open' and p_state in ('won','lost') then update kitchen_premium_private.test_disputes set state=p_state,updated_at=now() where dispute_id=p_dispute;
 elsif d.state in ('won','lost') and p_state in ('won','lost') and d.state<>p_state then raise exception 'Conflicting final dispute';end if;
 update kitchen_premium_private.purchases set status=case when status='refunded' or refunded_minor=amount_minor then 'refunded' when exists(select 1 from kitchen_premium_private.test_disputes where purchase_id=p.id and state in ('open','lost')) then 'disputed' else 'paid' end where id=p.id returning * into p;
 return p.status;
end;$$;
revoke all on function kitchen_premium_private.record_test_dispute(text,text,text) from public,anon,authenticated;
-- Internal canonical sandbox state only. No live entitlement changes.
commit;