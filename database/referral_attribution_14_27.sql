-- V14.27: capture referral at account creation only. No rewards yet.
begin;
create schema if not exists kitchen_referrals_private;
revoke all on schema kitchen_referrals_private from public, anon, authenticated;
create table kitchen_referrals_private.attributions (
 invitee_id uuid primary key references auth.users(id) on delete cascade,
 inviter_id uuid not null references auth.users(id) on delete cascade,
 attributed_at timestamptz not null default now(),
 constraint referral_not_self check(invitee_id <> inviter_id)
);
create index kitchen_referral_inviter_idx on kitchen_referrals_private.attributions(inviter_id);
alter table kitchen_referrals_private.attributions enable row level security;
revoke all on kitchen_referrals_private.attributions from public, anon, authenticated;
create function kitchen_referrals_private.capture_signup() returns trigger
 language plpgsql security definer set search_path = '' as $$
 declare candidate text; inviter uuid;
 begin
  if new.is_anonymous is true or new.email is null then return new; end if;
  candidate := upper(btrim(coalesce(new.raw_user_meta_data->>'kitchen_referral_code','')));
  if candidate !~ '^[0-9A-F]{32}$' then return new; end if;
  select c.user_id into inviter from public.kitchen_referral_codes c
   join auth.users u on u.id=c.user_id
   where c.code=candidate and c.created_at<=new.created_at
     and u.email_confirmed_at is not null and u.is_anonymous is not true;
  if inviter is not null and inviter<>new.id then
   insert into kitchen_referrals_private.attributions(invitee_id,inviter_id)
    values(new.id,inviter) on conflict(invitee_id) do nothing;
  end if;
  return new;
 end;
 $$;
revoke all on function kitchen_referrals_private.capture_signup() from public, anon, authenticated;
create trigger kitchen_capture_referral_signup after insert on auth.users
 for each row execute function kitchen_referrals_private.capture_signup();
commit;
