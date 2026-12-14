begin;
CREATE OR REPLACE FUNCTION kitchen_admin_private.overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform kitchen_admin_private.assert_owner();
 return jsonb_build_object(
 'registered_accounts',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true),
 'verified_accounts',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true and email_confirmed_at is not null),
 'signed_in_24h',(select count(*) from auth.users where deleted_at is null and is_anonymous is not true and last_sign_in_at>=now()-interval '24 hours'),
 'online_accounts',(select count(*) from kitchen_admin_private.presence p join auth.users u on u.id=p.user_id where u.deleted_at is null and u.is_anonymous is not true and p.last_seen>=now()-interval '2 minutes'),'presence_connected',exists(select 1 from kitchen_admin_private.presence),'presence_observed_accounts',(select count(*) from kitchen_admin_private.presence p join auth.users u on u.id=p.user_id where u.deleted_at is null and u.is_anonymous is not true),'recent_accounts',(select count(*) from kitchen_admin_private.presence p join auth.users u on u.id=p.user_id where u.deleted_at is null and u.is_anonymous is not true and p.last_seen<now()-interval '2 minutes' and p.last_seen>=now()-interval '5 minutes'),
 'active_grants',(select count(distinct user_id) from kitchen_premium_private.entitlements where granted_at<=now() and revoked_at is null),
 'test_purchases',(select count(*) from kitchen_premium_private.purchases where environment='test'),
 'live_purchase_records',(select count(*) from kitchen_premium_private.purchases where environment='live'),
 'verified_live_paid_net_cents',(select coalesce(sum(amount_minor::bigint-refunded_minor),0) from kitchen_premium_private.purchases where environment='live' and status='paid' and currency='EUR' and verified_at is not null),
 'profit_cents',null,'finance_complete',false,'server_time',now());
end $function$;
CREATE OR REPLACE FUNCTION kitchen_admin_private.accounts(p_limit integer DEFAULT 25, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from
 (select a.id,a.created_at,a.email_confirmed_at is not null as verified,a.last_sign_in_at,
 exists(select 1 from kitchen_premium_private.entitlements e where e.user_id=a.id and e.granted_at<=now() and e.revoked_at is null) as premium_grant,
 case when p.last_seen is null then 'unknown' when p.last_seen>=now()-interval '2 minutes' then 'online' when p.last_seen>=now()-interval '5 minutes' then 'recent' else 'offline' end as presence,p.last_seen
 from auth.users a left join kitchen_admin_private.presence p on p.user_id=a.id where a.deleted_at is null and a.is_anonymous is not true
 order by a.created_at desc,a.id limit p_limit offset p_offset) q),'[]'::jsonb);
end $function$;
commit;
