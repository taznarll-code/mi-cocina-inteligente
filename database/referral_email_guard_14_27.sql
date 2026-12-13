-- V14.27: prevent repeated referral credit using the same verified email.
begin;
create table kitchen_referrals_private.email_guard_key (singleton boolean primary key default true check(singleton), secret bytea not null);
insert into kitchen_referrals_private.email_guard_key(secret) values(extensions.gen_random_bytes(32));
create table kitchen_referrals_private.email_guard (fingerprint bytea primary key, first_seen timestamptz not null default now());
alter table kitchen_referrals_private.email_guard_key enable row level security;
alter table kitchen_referrals_private.email_guard enable row level security;
revoke all on kitchen_referrals_private.email_guard_key,kitchen_referrals_private.email_guard from public,anon,authenticated;
create function kitchen_referrals_private.email_fingerprint(p_email text) returns bytea language sql stable security definer set search_path='' as $$
 select extensions.hmac(convert_to(lower(btrim(p_email)),'UTF8'),secret,'sha256') from kitchen_referrals_private.email_guard_key where singleton
$$;
revoke all on function kitchen_referrals_private.email_fingerprint(text) from public,anon,authenticated;
-- Preserve fingerprints of existing verified accounts, not their addresses.
insert into kitchen_referrals_private.email_guard(fingerprint)
select distinct kitchen_referrals_private.email_fingerprint(email) from auth.users
where email is not null and email_confirmed_at is not null and is_anonymous is not true
on conflict do nothing;
create or replace function kitchen_referrals_private.on_verified() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_new boolean;
begin
 if new.email_confirmed_at is null or new.email is null or new.is_anonymous is true then return new; end if;
 insert into kitchen_referrals_private.email_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(new.email)) on conflict do nothing;
 v_new:=found;
 if v_new then
  perform kitchen_referrals_private.process_verified(new.id);
 else
  update kitchen_referrals_private.attributions set processed_at=clock_timestamp(),counted=false where invitee_id=new.id and processed_at is null;
 end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.on_verified() from public,anon,authenticated;
-- Also remember verified email changes so that a former address cannot earn a referral.
create function kitchen_referrals_private.remember_email_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email is not null and new.email_confirmed_at is not null and new.is_anonymous is not true and new.email is distinct from old.email then
 insert into kitchen_referrals_private.email_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(new.email)) on conflict do nothing;
 end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.remember_email_change() from public,anon,authenticated;
create trigger kitchen_referral_remember_email after update of email on auth.users for each row execute function kitchen_referrals_private.remember_email_change();
commit;
