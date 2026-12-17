-- REVIEW ONLY. No production installation or reward activation authorized.
BEGIN;
CREATE OR REPLACE FUNCTION kitchen_referrals_private.admin_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid; v_now timestamptz:=now(); v_counts jsonb; v_cycles jsonb; v_signals jsonb;
begin
 BEGIN v_user:=kitchen_session_private.validated_uid(); EXCEPTION WHEN insufficient_privilege THEN RETURN jsonb_build_object('authorized',false); END;

 if v_user is null or not exists(select 1 from kitchen_diagnostics_private.maintainers m join auth.users u on u.id=m.user_id where m.user_id=v_user and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=v_now)) then
 return jsonb_build_object('authorized',false);
 end if;
 select jsonb_build_object('attributed_accounts',count(*),'verified_accounts',count(*) filter(where u.email_confirmed_at is not null),'pending_accounts',count(*) filter(where u.email_confirmed_at is null),'credited_accounts',count(*) filter(where a.counted),'not_credited_accounts',count(*) filter(where a.processed_at is not null and not a.counted)) into v_counts
 from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id where u.deleted_at is null and u.is_anonymous is not true;
 select jsonb_build_object('active_cycles',count(*) filter(where ends_at>v_now),'expired_cycles',count(*) filter(where ends_at<=v_now),'total_cycles',count(*)) into v_cycles from kitchen_referrals_private.reward_cycles;
 select jsonb_build_object('flagged_inviters',count(*),'recent_flags',count(*) filter(where last_detected>=v_now-interval '24 hours'),'peak_hourly_count',coalesce(max(peak_hourly_count),0)) into v_signals from kitchen_referrals_private.burst_signals;
 return jsonb_build_object('authorized',true,'server_time',v_now,'referrals',v_counts,'rewards',v_cycles,'risk_signals',v_signals,'ads_measured',false,'revenue_measured',false);
end; $function$;

CREATE OR REPLACE FUNCTION kitchen_referrals_private.my_cycle()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid; v_end timestamptz; v_count bigint; v_now timestamptz:=now();
begin
 BEGIN v_user:=kitchen_session_private.validated_uid(); EXCEPTION WHEN insufficient_privilege THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END;

 if v_user is null or not exists(select 1 from auth.users where id=v_user and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=v_now)) then raise exception 'Verified account required' using errcode='42501'; end if;
 select max(ends_at) into v_end from kitchen_referrals_private.reward_cycles where inviter_id=v_user;
 select count(*) into v_count from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id
 where a.inviter_id=v_user and a.counted and (v_end is null or a.processed_at>=v_end)
 and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=v_now);
 return jsonb_build_object('active',coalesce(v_end>v_now,false),'expires_at',case when v_end>v_now then v_end else null end,'server_time',v_now,'progress',case when v_end>v_now then 0 else least(v_count,3) end,'target',3);
end; $function$;

CREATE OR REPLACE FUNCTION kitchen_referrals_private.my_totals()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid; v_valid bigint; v_pending bigint;
begin
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 BEGIN v_user:=kitchen_session_private.validated_uid(); EXCEPTION WHEN insufficient_privilege THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END;

 if v_user is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' then
  raise exception 'Authentication required' using errcode='42501';
 end if;
 if not exists(select 1 from auth.users u where u.id=v_user and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then
  raise exception 'Verified account required' using errcode='42501';
 end if;
 select count(*) filter(where u.email_confirmed_at is not null),
        count(*) filter(where u.email_confirmed_at is null)
 into v_valid,v_pending
 from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id
 where a.inviter_id=v_user and u.is_anonymous is not true and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now());
 return jsonb_build_object('verified_total',v_valid,'pending_total',v_pending,'reward_enabled',false);
end;
$function$;

COMMIT;
