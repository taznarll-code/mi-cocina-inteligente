begin;
create function public.kitchen_admin_premium_monitor(p_limit integer default 25,p_offset integer default 0,p_environment text default 'live') returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 or p_environment is null or p_environment not in ('live','test') then raise exception 'Invalid filter' using errcode='22023';end if;
 return jsonb_build_object(
 'environment',p_environment,'recurring_connected',false,'active_subscriptions',null,'renewals',null,'cancellations',null,'mrr_cents',null,
 'active_grants',(select count(*) from kitchen_premium_private.entitlements where granted_at<=now() and revoked_at is null),
 'total_count',(select count(*) from kitchen_premium_private.purchases where environment=p_environment),
 'verified_paid_count',(select count(*) from kitchen_premium_private.purchases where environment=p_environment and status='paid' and verified_at is not null),
 'refunded_count',(select count(*) from kitchen_premium_private.purchases where environment=p_environment and status='refunded'),
 'disputed_count',(select count(*) from kitchen_premium_private.purchases where environment=p_environment and status='disputed'),
 'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (select id,provider,amount_minor,currency,status,created_at,verified_at,refunded_minor from kitchen_premium_private.purchases where environment=p_environment order by created_at desc,id limit p_limit offset p_offset) q),'[]'::jsonb));
end $$;
revoke all on function public.kitchen_admin_premium_monitor(integer,integer,text) from public,anon,authenticated;
grant execute on function public.kitchen_admin_premium_monitor(integer,integer,text) to authenticated;
commit;