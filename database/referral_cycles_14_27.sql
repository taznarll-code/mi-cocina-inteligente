-- V14.27: automatic reward cycles; server time, serialized per inviter.
begin;
create table kitchen_referrals_private.reward_cycles (
 id bigint generated always as identity primary key,
 inviter_id uuid not null references auth.users(id) on delete cascade,
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 check (ends_at=starts_at+interval '168 hours')
);
create index kitchen_reward_cycles_inviter on kitchen_referrals_private.reward_cycles(inviter_id,ends_at desc);
alter table kitchen_referrals_private.reward_cycles enable row level security;
revoke all on kitchen_referrals_private.reward_cycles from public,anon,authenticated;
alter table kitchen_referrals_private.attributions add column processed_at timestamptz, add column counted boolean not null default false;
create function kitchen_referrals_private.process_verified(p_invitee uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_inviter uuid; v_now timestamptz; v_end timestamptz; v_count bigint;
begin
 select inviter_id into v_inviter from kitchen_referrals_private.attributions where invitee_id=p_invitee and processed_at is null;
 if not found then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_inviter::text,1427));
 if not exists(select 1 from auth.users where id=p_invitee and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=now())) then return; end if;
 v_now:=clock_timestamp();
 select max(ends_at) into v_end from kitchen_referrals_private.reward_cycles where inviter_id=v_inviter;
 update kitchen_referrals_private.attributions set processed_at=v_now,
 counted=(v_end is null or v_now>=v_end)
 where invitee_id=p_invitee and processed_at is null;
 if not found or (v_end is not null and v_now<v_end) then return; end if;
 select count(*) into v_count from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id
 where a.inviter_id=v_inviter and a.counted and (v_end is null or a.processed_at>=v_end)
 and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=v_now);
 if v_count>=3 then insert into kitchen_referrals_private.reward_cycles(inviter_id,starts_at,ends_at) values(v_inviter,v_now,v_now+interval '168 hours'); end if;
end; $$;
revoke all on function kitchen_referrals_private.process_verified(uuid) from public,anon,authenticated;
create function kitchen_referrals_private.on_verified() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null then perform kitchen_referrals_private.process_verified(new.id); end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.on_verified() from public,anon,authenticated;
create trigger kitchen_referral_verified after insert or update of email_confirmed_at on auth.users
 for each row execute function kitchen_referrals_private.on_verified();
create function kitchen_referrals_private.my_cycle() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_end timestamptz; v_count bigint; v_now timestamptz:=now();
begin
 if v_user is null or not exists(select 1 from auth.users where id=v_user and email_confirmed_at is not null and is_anonymous is not true and deleted_at is null and (banned_until is null or banned_until<=v_now)) then raise exception 'Verified account required' using errcode='42501'; end if;
 select max(ends_at) into v_end from kitchen_referrals_private.reward_cycles where inviter_id=v_user;
 select count(*) into v_count from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id
 where a.inviter_id=v_user and a.counted and (v_end is null or a.processed_at>=v_end)
 and u.email_confirmed_at is not null and u.is_anonymous is not true and u.deleted_at is null and (u.banned_until is null or u.banned_until<=v_now);
 return jsonb_build_object('active',coalesce(v_end>v_now,false),'expires_at',case when v_end>v_now then v_end else null end,'server_time',v_now,'progress',case when v_end>v_now then 0 else least(v_count,3) end,'target',3);
end; $$;
revoke all on function kitchen_referrals_private.my_cycle() from public,anon,authenticated;
grant execute on function kitchen_referrals_private.my_cycle() to authenticated;
create function public.kitchen_referral_my_cycle() returns jsonb language sql stable security invoker set search_path='' as $$ select kitchen_referrals_private.my_cycle(); $$;
revoke all on function public.kitchen_referral_my_cycle() from public,anon,authenticated;
grant execute on function public.kitchen_referral_my_cycle() to authenticated;
-- Process any previously verified attributions in confirmation order.
select kitchen_referrals_private.process_verified(a.invitee_id) from kitchen_referrals_private.attributions a join auth.users u on u.id=a.invitee_id where u.email_confirmed_at is not null order by u.email_confirmed_at,a.invitee_id;
commit;
