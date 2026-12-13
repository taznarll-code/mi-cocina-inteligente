begin;
create table kitchen_referrals_private.excluded_email_domains (
 domain text primary key check(domain=lower(btrim(domain)) and domain ~ '^[a-z0-9][a-z0-9.-]*[.][a-z]{2,}$'),
 added_at timestamptz not null default now()
);
alter table kitchen_referrals_private.excluded_email_domains enable row level security;
revoke all on kitchen_referrals_private.excluded_email_domains from public,anon,authenticated;
insert into kitchen_referrals_private.excluded_email_domains(domain) values ('mailinator.com'),('guerrillamail.com'),('10minutemail.com'),('yopmail.com');
create function kitchen_referrals_private.email_domain_excluded(p_email text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from kitchen_referrals_private.excluded_email_domains d where lower(split_part(btrim(p_email),'@',2))=d.domain or right(lower(split_part(btrim(p_email),'@',2)),length(d.domain)+1)='.'||d.domain);
$$;
revoke all on function kitchen_referrals_private.email_domain_excluded(text) from public,anon,authenticated;
create or replace function kitchen_referrals_private.on_verified() returns trigger language plpgsql security definer set search_path='' as $$
declare v_new boolean;
begin
 if new.email_confirmed_at is null or new.email is null or new.is_anonymous is true then return new; end if;
 insert into kitchen_referrals_private.email_guard(fingerprint) values(kitchen_referrals_private.email_fingerprint(new.email)) on conflict do nothing;
 v_new:=found;
 if v_new and not kitchen_referrals_private.email_domain_excluded(new.email) then
 perform kitchen_referrals_private.process_verified(new.id);
 else
 update kitchen_referrals_private.attributions set processed_at=clock_timestamp(),counted=false where invitee_id=new.id and processed_at is null;
 end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.on_verified() from public,anon,authenticated;
commit;