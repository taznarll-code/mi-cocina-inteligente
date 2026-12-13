-- V14.27 Premium lifetime entitlement, no checkout or grants to clients.
begin;
create schema if not exists kitchen_premium_private;
revoke all on schema kitchen_premium_private from public,anon,authenticated;
create table kitchen_premium_private.entitlements (
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 check(revoked_at is null or revoked_at>=granted_at)
);
alter table kitchen_premium_private.entitlements enable row level security;
revoke all on kitchen_premium_private.entitlements from public,anon,authenticated;
create function kitchen_premium_private.my_entitlement() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); t timestamptz:=now(); active boolean;
begin
 if u is null or not exists(select 1 from auth.users where id=u and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=t)) then
 raise exception 'Verified account required' using errcode='42501';end if;
 select exists(select 1 from kitchen_premium_private.entitlements where user_id=u and granted_at<=t and revoked_at is null) into active;
 return jsonb_build_object('premium',active,'server_time',t);
end; $$;
revoke all on function kitchen_premium_private.my_entitlement() from public,anon,authenticated;
grant usage on schema kitchen_premium_private to authenticated;
grant execute on function kitchen_premium_private.my_entitlement() to authenticated;
create function public.kitchen_premium_my_entitlement() returns jsonb language sql stable security invoker set search_path='' as $$ select kitchen_premium_private.my_entitlement(); $$;
revoke all on function public.kitchen_premium_my_entitlement() from public,anon,authenticated;
grant execute on function public.kitchen_premium_my_entitlement() to authenticated;
-- TODO: server verified payment ledger and idempotent fulfillment/refunds before enabling sales.
commit;