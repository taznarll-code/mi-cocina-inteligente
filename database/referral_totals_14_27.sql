-- V14.27: read-only referral totals, not a reward ledger.
begin;
create function kitchen_referrals_private.my_totals() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_valid bigint; v_pending bigint;
begin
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
$$;
revoke all on function kitchen_referrals_private.my_totals() from public, anon, authenticated;
grant usage on schema kitchen_referrals_private to authenticated;
grant execute on function kitchen_referrals_private.my_totals() to authenticated;
create function public.kitchen_referral_my_totals() returns jsonb
language sql stable security invoker set search_path = '' as $$
 select kitchen_referrals_private.my_totals();
$$;
revoke all on function public.kitchen_referral_my_totals() from public, anon, authenticated;
grant execute on function public.kitchen_referral_my_totals() to authenticated;
commit;
