begin;
create table kitchen_premium_private.orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete set null,
 request_id uuid not null,
 environment text not null default 'test' check(environment='test'),
 amount_minor integer not null default 499 check(amount_minor=499),
 currency text not null default 'EUR' check(currency='EUR'),
 created_at timestamptz not null default now(),
 unique(user_id,request_id)
);
alter table kitchen_premium_private.orders enable row level security;
revoke all on kitchen_premium_private.orders from public,anon,authenticated;
create function kitchen_premium_private.create_test_order(p_user uuid,p_request uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare o kitchen_premium_private.orders%rowtype;
begin
 if p_request is null or p_user is null or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=now())) then raise exception 'Verified account required' using errcode='42501';end if;
 insert into kitchen_premium_private.orders(user_id,request_id) values(p_user,p_request)
 on conflict(user_id,request_id) do update set request_id=excluded.request_id returning * into o;
 return jsonb_build_object('id',o.id,'user_id',o.user_id,'environment',o.environment,'amount_minor',o.amount_minor,'currency',o.currency);
end; $$;
revoke all on function kitchen_premium_private.create_test_order(uuid,uuid) from public,anon,authenticated;
-- Internal only: future trusted endpoint must derive p_user from a validated session.
-- No checkout, public RPC, live order or license issuance is enabled.
commit;