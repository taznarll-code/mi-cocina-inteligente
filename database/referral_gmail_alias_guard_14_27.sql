begin;
create table kitchen_referrals_private.gmail_guard (
 fingerprint bytea primary key, first_seen timestamptz not null default now()
);
alter table kitchen_referrals_private.gmail_guard enable row level security;
revoke all on kitchen_referrals_private.gmail_guard from public,anon,authenticated;
create function kitchen_referrals_private.gmail_canonical(p_email text) returns text language sql immutable set search_path='' as $$
 select case when lower(split_part(btrim(p_email),'@',2)) in ('gmail.com','googlemail.com')
 then replace(split_part(lower(split_part(btrim(p_email),'@',1)),'+',1),'.','')||'@gmail.com' else null end
$$;
revoke all on function kitchen_referrals_private.gmail_canonical(text) from public,anon,authenticated;
insert into kitchen_referrals_private.gmail_guard(fingerprint)
select distinct kitchen_referrals_private.email_fingerprint(kitchen_referrals_private.gmail_canonical(email)) from auth.users
where email_confirmed_at is not null and is_anonymous is not true and kitchen_referrals_private.gmail_canonical(email) is not null on conflict do nothing;
create or replace function kitchen_referrals_private.on_verified() returns trigger language plpgsql security definer set search_path='' as $$
declare v_new boolean; v_alias_new boolean:=true; v_canonical text;
begin
 if new.email_confirmed_at is null or new.email is null or new.is_anonymous is true then return new; end if;
 insert into kitchen_referrals_private.email_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(new.email)) on conflict do nothing;
 v_new:=found;
 v_canonical:=kitchen_referrals_private.gmail_canonical(new.email);
 if v_canonical is not null then
 insert into kitchen_referrals_private.gmail_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(v_canonical)) on conflict do nothing;
 v_alias_new:=found;
 end if;
 if v_new and v_alias_new and not kitchen_referrals_private.email_domain_excluded(new.email) then
 perform kitchen_referrals_private.process_verified(new.id);
 else
 update kitchen_referrals_private.attributions set processed_at=clock_timestamp(),counted=false where invitee_id=new.id and processed_at is null;
 end if;
 return new;
end; $$;
create or replace function kitchen_referrals_private.remember_email_change() returns trigger language plpgsql security definer set search_path='' as $$
declare c text;
begin
 if new.email is not null and new.email_confirmed_at is not null and new.is_anonymous is not true and new.email is distinct from old.email and old.email_confirmed_at is not null then
 insert into kitchen_referrals_private.email_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(new.email)) on conflict do nothing;
 c:=kitchen_referrals_private.gmail_canonical(new.email);
 if c is not null then insert into kitchen_referrals_private.gmail_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(c)) on conflict do nothing; end if;
 end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.on_verified(),kitchen_referrals_private.remember_email_change() from public,anon,authenticated;
commit;