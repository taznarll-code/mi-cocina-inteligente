begin;
create or replace function kitchen_referrals_private.admin_summary() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_now timestamptz:=now(); v_counts jsonb; v_cycles jsonb; v_signals jsonb;
begin
 if v_user is null or not exists(select 1 from kitchen_diagnostics_private.maintainers m join auth.users u on u.id=m.user_id where m.user_id=v_user and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=v_now)) then
 return jsonb_build_object('authorized',false);
 end if;
 select jsonb_build_object('attributed_accounts',count(*),'verified_accounts',count(*) filter(where u.email_confirmed_at is not null),'pending_accounts',count(*) filter(where u.email_confirmed_at is null),'credited_accounts',count(*) filter(where a.counted),'not_credited_accounts',count(*) filter(where a.processed_at is not null and not a.counted)) into v_counts
 from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id where u.deleted_at is null and u.is_anonymous is not true;
 select jsonb_build_object('active_cycles',count(*) filter(where ends_at>v_now),'expired_cycles',count(*) filter(where ends_at<=v_now),'total_cycles',count(*)) into v_cycles from kitchen_referrals_private.reward_cycles;
 select jsonb_build_object('flagged_inviters',count(*),'recent_flags',count(*) filter(where last_detected>=v_now-interval '24 hours'),'peak_hourly_count',coalesce(max(peak_hourly_count),0)) into v_signals from kitchen_referrals_private.burst_signals;
 return jsonb_build_object('authorized',true,'server_time',v_now,'referrals',v_counts,'rewards',v_cycles,'risk_signals',v_signals,'ads_measured',false,'revenue_measured',false);
end; $$;
revoke all on function kitchen_referrals_private.admin_summary() from public,anon,authenticated;
grant execute on function kitchen_referrals_private.admin_summary() to authenticated;
commit;