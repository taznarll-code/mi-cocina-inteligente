-- DRAFT ONLY. Test in disposable PostgreSQL first. Never publish admin/ as public application assets.
begin;
create schema kitchen_admin_private;
revoke all on schema kitchen_admin_private from public, anon, authenticated;
create table kitchen_admin_private.owner (
 singleton boolean primary key default true check(singleton),
 user_id uuid not null unique references auth.users(id) on delete cascade
);
alter table kitchen_admin_private.owner enable row level security;
revoke all on kitchen_admin_private.owner from public,anon,authenticated;
-- Intentionally empty: owner must be provisioned by trusted operator after identity verification.
create function kitchen_admin_private.assert_owner() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if u is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or sid is null
 or not exists(select 1 from kitchen_admin_private.owner o join auth.users a on a.id=o.user_id
 join auth.sessions s on s.user_id=a.id and s.id::text=sid
 where o.user_id=u and a.deleted_at is null and a.is_anonymous is not true
 and a.email_confirmed_at is not null and (a.banned_until is null or a.banned_until<=now())
 and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()))
 then raise exception 'Administrator authorization required' using errcode='42501'; end if;
 return u;
end $$;
create function kitchen_admin_private.overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 return jsonb_build_object(
 'registered_accounts',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true),
 'verified_accounts',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true and email_confirmed_at is not null),
 'signed_in_24h',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true and last_sign_in_at>=now()-interval '24 hours'),
 'online_accounts',null,'presence_connected',false,
 'active_grants',(select count(distinct user_id) from kitchen_premium_private.entitlements where granted_at<=now() and revoked_at is null),
 'test_purchases',(select count(*) from kitchen_premium_private.purchases where environment='test'),
 'live_purchase_records',(select count(*) from kitchen_premium_private.purchases where environment='live'),
 'verified_live_paid_net_cents',(select coalesce(sum(amount_minor::bigint-refunded_minor),0) from kitchen_premium_private.purchases where environment='live' and status='paid' and currency='EUR' and verified_at is not null),
 'profit_cents',null,'finance_complete',false,'server_time',now());
end $$;
create function kitchen_admin_private.accounts(p_limit integer default 25,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from
 (select a.id,a.created_at,a.email_confirmed_at is not null as verified,a.last_sign_in_at,
 exists(select 1 from kitchen_premium_private.entitlements e where e.user_id=a.id and e.granted_at<=now() and e.revoked_at is null) as premium_grant,
 'unknown'::text as presence
 from auth.users a where a.deleted_at is null and a.is_anonymous is not true
 order by a.created_at desc,a.id limit p_limit offset p_offset) q),'[]'::jsonb);
end $$;
revoke all on all functions in schema kitchen_admin_private from public,anon,authenticated;
-- No public wrappers or grants yet. Owner provisioning, MFA, audit and role tests required.
commit;
