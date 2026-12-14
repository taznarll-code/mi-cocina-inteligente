begin;
create function kitchen_admin_private.finance() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 return (select jsonb_build_object(
 'currency','EUR',
 'live_records',count(*) filter(where environment='live'),
 'live_verified_paid_records',count(*) filter(where environment='live' and currency='EUR' and status='paid' and verified_at is not null),
 'live_verified_paid_gross_cents',coalesce(sum(amount_minor::bigint) filter(where environment='live' and currency='EUR' and status='paid' and verified_at is not null),0),
 'live_verified_paid_net_cents',coalesce(sum(amount_minor::bigint-refunded_minor) filter(where environment='live' and currency='EUR' and status='paid' and verified_at is not null),0),
 'live_verified_refunds_cents',coalesce(sum(refunded_minor::bigint) filter(where environment='live' and currency='EUR' and verified_at is not null),0),
 'live_disputed_records',count(*) filter(where environment='live' and status='disputed'),
 'live_unverified_records',count(*) filter(where environment='live' and verified_at is null),
 'live_other_currency_records',count(*) filter(where environment='live' and currency<>'EUR'),
 'test_records',count(*) filter(where environment='test'),
 'test_gross_cents',coalesce(sum(amount_minor::bigint) filter(where environment='test' and currency='EUR'),0),
 'test_paid_records',count(*) filter(where environment='test' and status='paid'),
 'test_disputed_records',count(*) filter(where environment='test' and status='disputed'),
 'test_refunded_records',count(*) filter(where environment='test' and status='refunded'),
 'stripe_fees_cents',null,'adsense_income_cents',null,'operating_costs_cents',null,'payouts_cents',null,'taxes_cents',null,'profit_cents',null,'finance_complete',false,'server_time',now()
 ) from kitchen_premium_private.purchases);
end $$;
revoke all on function kitchen_admin_private.finance() from public,anon,authenticated;
create function public.kitchen_admin_finance() returns jsonb language sql stable security definer set search_path='' as $$select kitchen_admin_private.finance()$$;
revoke all on function public.kitchen_admin_finance() from public,anon,authenticated;
grant execute on function public.kitchen_admin_finance() to authenticated;
commit;