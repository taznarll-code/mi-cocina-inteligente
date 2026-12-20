
create schema kitchen_economy_private;
revoke all on schema kitchen_economy_private from public,anon,authenticated;
grant usage on schema kitchen_economy_private to authenticated;
create table kitchen_economy_private.tiers(
 tier integer primary key check(tier between 0 and 6), registered_min integer not null, online_min integer not null,
 referral_hours integer not null, group_hours integer not null, welcome_hours integer not null,
 point_mult numeric not null, time_mult numeric not null,
 check(group_hours>=3*referral_hours));
insert into kitchen_economy_private.tiers values
 (0,0,0,168,720,168,1,1),(1,100,10,120,504,120,1.25,0.75),
 (2,500,50,96,336,72,1.5,0.6),(3,1000,100,72,240,48,2,0.5),
 (4,5000,500,48,168,24,2.5,0.33),(5,10000,1000,24,96,12,3,0.25),
 (6,50000,5000,12,48,6,4,0.125);
create table kitchen_economy_private.state(singleton boolean primary key default true check(singleton),
 tier integer not null default 0 references kitchen_economy_private.tiers, reviewed_at timestamptz not null default now(), registered integer not null default 0, online_mean numeric not null default 0);
insert into kitchen_economy_private.state default values;
create table kitchen_economy_private.samples(bucket timestamptz primary key,online integer not null,registered integer not null);
create table kitchen_economy_private.activity(invitee_id uuid not null references auth.users(id) on delete cascade, day date not null, seen_at timestamptz not null,primary key(invitee_id,day));
create table kitchen_economy_private.qualified(invitee_id uuid primary key references auth.users(id) on delete cascade, grant_id uuid not null unique default gen_random_uuid(), inviter_id uuid not null references auth.users(id) on delete cascade, approved_at timestamptz not null default now(),tier integer not null references kitchen_economy_private.tiers);
create table kitchen_economy_private.used_fingerprints(fingerprint bytea primary key);
create table kitchen_economy_private.credits(user_id uuid not null references auth.users(id) on delete cascade, source_id uuid not null, kind text not null check(kind in ('referral','bonus','welcome','points')), hours integer not null check(hours>0),points integer not null default 0 check(points>=0), tier integer not null references kitchen_economy_private.tiers, created_at timestamptz not null default now(),primary key(user_id,kind,source_id));
create table kitchen_economy_private.cosmetic_base(code text primary key,base_cost integer not null check(base_cost>0));
insert into kitchen_economy_private.cosmetic_base select code,cost from public.kitchen_reward_catalog;
create table kitchen_economy_private.admin_log(id bigint generated always as identity primary key,owner_id uuid not null references auth.users(id) on delete cascade,old_tier integer not null,new_tier integer not null,created_at timestamptz not null default now());
do $$declare t record;begin for t in select tablename from pg_tables where schemaname='kitchen_economy_private' loop execute format('alter table kitchen_economy_private.%I enable row level security',t.tablename);end loop;end$$;
revoke all on all tables in schema kitchen_economy_private from public,anon,authenticated;
create function kitchen_economy_private.verified(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and u.is_anonymous is not true and (u.banned_until is null or u.banned_until<=now()))
$$;
create function kitchen_economy_private.current_user_id() returns uuid language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if u is null or sid is null or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' or not kitchen_economy_private.verified(u)
 or not exists(select 1 from auth.sessions s where s.user_id=u and s.id::text=sid and (s.not_after is null or s.not_after>now())) then raise exception 'Verified active account required' using errcode='42501';end if;return u;
end$$;
create function kitchen_economy_private.offers(p_tier integer) returns jsonb language sql stable set search_path='' as $$
 select jsonb_agg(jsonb_build_object('id',v.id,'points',ceil(v.points*t.point_mult)::integer,'hours',greatest(1,floor(v.hours*t.time_mult)::integer)) order by v.id)
 from kitchen_economy_private.tiers t cross join (values(1,100,24),(2,250,72),(3,500,168)) v(id,points,hours) where t.tier=p_tier
$$;
create function kitchen_economy_private.set_tier(p_tier integer) returns void language plpgsql set search_path='' as $$
begin
 update kitchen_economy_private.state set tier=greatest(tier,p_tier) where singleton;
 update public.kitchen_reward_catalog c set cost=ceil(b.base_cost*t.point_mult)::integer from kitchen_economy_private.cosmetic_base b,kitchen_economy_private.state s,kitchen_economy_private.tiers t where c.code=b.code and s.singleton and t.tier=s.tier and c.cost<>ceil(b.base_cost*t.point_mult)::integer;
end$$;
-- Legacy verification still performs the existing duplicate and domain checks; stop creating fixed 168-hour cycles.
create or replace function kitchen_referrals_private.process_verified(p_invitee uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_inviter uuid;
begin
 select inviter_id into v_inviter from kitchen_referrals_private.attributions where invitee_id=p_invitee and processed_at is null;
 if not found then return;end if;
 perform pg_advisory_xact_lock(hashtextextended(v_inviter::text,1427));
 if not kitchen_economy_private.verified(p_invitee) or not kitchen_economy_private.verified(v_inviter) then return;end if;
 update kitchen_referrals_private.attributions set processed_at=clock_timestamp(),counted=true where invitee_id=p_invitee and processed_at is null;
end$$;
-- Google OAuth: accept only newly created verified Google accounts, with existing first-seen email protections.
create function kitchen_economy_private.attach(p_code text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_economy_private.current_user_id(); inviter uuid; a auth.users%rowtype; canonical text;
begin
 if p_code is null or p_code !~ '^[0-9A-F]{32}$' then return false;end if;
 select * into a from auth.users where id=u;
 if a.created_at<now()-interval '20 minutes' or a.email is null or kitchen_referrals_private.email_domain_excluded(a.email) then return false;end if;
 if not exists(select 1 from auth.identities i where i.user_id=u and i.provider='google') then return false;end if;
 if not exists(select 1 from kitchen_referrals_private.email_guard g where g.fingerprint=kitchen_referrals_private.email_fingerprint(a.email) and g.first_seen>=a.created_at) then return false;end if;
 canonical:=kitchen_referrals_private.gmail_canonical(a.email);
 if canonical is not null and not exists(select 1 from kitchen_referrals_private.gmail_guard g where g.fingerprint=kitchen_referrals_private.email_fingerprint(canonical) and g.first_seen>=a.created_at) then return false;end if;
 select c.user_id into inviter from public.kitchen_referral_codes c where c.code=p_code and c.created_at<=a.created_at and c.user_id<>u and kitchen_economy_private.verified(c.user_id);
 if inviter is null then return false;end if;
 insert into kitchen_referrals_private.attributions(invitee_id,inviter_id,processed_at,counted) values(u,inviter,now(),true) on conflict(invitee_id) do nothing;
 return found;
end$$;
create function kitchen_economy_private.track_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from kitchen_referrals_private.attributions a where a.invitee_id=new.user_id and a.counted and a.attributed_at<=new.last_seen and new.last_seen<a.attributed_at+interval '7 days')
 and not exists(select 1 from kitchen_economy_private.qualified q where q.invitee_id=new.user_id)
 then insert into kitchen_economy_private.activity(invitee_id,day,seen_at) values(new.user_id,(new.last_seen at time zone 'UTC')::date,new.last_seen) on conflict do nothing;end if;
 return new;
end$$;
create trigger kitchen_economy_activity after insert or update of last_seen on kitchen_admin_private.presence for each row execute function kitchen_economy_private.track_activity();
create function kitchen_economy_private.qualify(p_invitee uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare a kitchen_referrals_private.attributions%rowtype; t kitchen_economy_private.tiers%rowtype; gid uuid; n bigint; em text; canonical text; f bytea; fc bytea;
begin
 select * into a from kitchen_referrals_private.attributions where invitee_id=p_invitee and counted;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(a.inviter_id::text,1427));
 if exists(select 1 from kitchen_economy_private.qualified where invitee_id=p_invitee) or not kitchen_economy_private.verified(p_invitee) or not kitchen_economy_private.verified(a.inviter_id) then return false;end if;
 if not exists(select 1 from kitchen_economy_private.activity where invitee_id=p_invitee group by invitee_id having count(*)>=2 and max(seen_at)-min(seen_at)>=interval '12 hours') then return false;end if;
 if exists(select 1 from kitchen_referrals_private.burst_signals where inviter_id=a.inviter_id and last_detected>now()-interval '24 hours') then return false;end if;
 select email into em from auth.users where id=p_invitee;
 if em is null or kitchen_referrals_private.email_domain_excluded(em) then return false;end if;
 f:=kitchen_referrals_private.email_fingerprint(em);canonical:=kitchen_referrals_private.gmail_canonical(em);
 fc:=case when canonical is null then f else kitchen_referrals_private.email_fingerprint(canonical) end;
 -- Check and reserve both aliases atomically; duplicate rolls back this block.
 begin
 insert into kitchen_economy_private.used_fingerprints values(f);
 if fc<>f then insert into kitchen_economy_private.used_fingerprints values(fc);end if;
 exception when unique_violation then return false;end;
 select t0.* into t from kitchen_economy_private.tiers t0 join kitchen_economy_private.state s on s.tier=t0.tier where s.singleton;
 insert into kitchen_economy_private.qualified(invitee_id,inviter_id,tier) values(p_invitee,a.inviter_id,t.tier) returning grant_id into gid;
 insert into kitchen_economy_private.credits(user_id,source_id,kind,hours,tier) values(a.inviter_id,gid,'referral',t.referral_hours,t.tier),(p_invitee,gid,'welcome',t.welcome_hours,t.tier);
 select count(*) into n from kitchen_economy_private.credits where user_id=a.inviter_id and kind='referral';
 if n%3=0 and t.group_hours>3*t.referral_hours then insert into kitchen_economy_private.credits(user_id,source_id,kind,hours,tier) values(a.inviter_id,gid,'bonus',t.group_hours-3*t.referral_hours,t.tier);end if;
 return true;
end$$;
create function kitchen_economy_private.tick() returns void language plpgsql security definer set search_path='' as $$
declare r integer; o integer; avg_o numeric; n bigint; tier_new integer; last_review timestamptz; candidate uuid;
begin
 perform pg_advisory_xact_lock(14271427);
 select count(*)::integer into r from auth.users u where u.email_confirmed_at is not null and u.deleted_at is null and u.is_anonymous is not true and (u.banned_until is null or u.banned_until<=now());
 select count(*)::integer into o from kitchen_admin_private.presence p join auth.users u on u.id=p.user_id where p.last_seen>=now()-interval '5 minutes' and u.email_confirmed_at is not null and u.deleted_at is null and u.is_anonymous is not true and (u.banned_until is null or u.banned_until<=now());
 insert into kitchen_economy_private.samples(bucket,online,registered) values(date_bin(interval '30 minutes',now(),timestamptz '2000-01-01'),o,r) on conflict do nothing;
 delete from kitchen_economy_private.samples where bucket<now()-interval '14 days';
 select avg(online),count(*) into avg_o,n from kitchen_economy_private.samples where bucket>=now()-interval '7 days';
 select reviewed_at into last_review from kitchen_economy_private.state where singleton;
 update kitchen_economy_private.state set registered=r,online_mean=coalesce(avg_o,0) where singleton;
 if last_review<=now()-interval '7 days' then
 select max(tier) into tier_new from kitchen_economy_private.tiers where registered_min<=r or (n>=300 and online_min<=avg_o);
 perform kitchen_economy_private.set_tier(coalesce(tier_new,0));
 update kitchen_economy_private.state set reviewed_at=now() where singleton;
 end if;
 for candidate in select a.invitee_id from kitchen_referrals_private.attributions a where a.counted and not exists(select 1 from kitchen_economy_private.qualified q where q.invitee_id=a.invitee_id) and exists(select 1 from kitchen_economy_private.activity x where x.invitee_id=a.invitee_id group by x.invitee_id having count(*)>=2 and max(x.seen_at)-min(x.seen_at)>=interval '12 hours') order by a.attributed_at limit 100 loop
 perform kitchen_economy_private.qualify(candidate);end loop;
 delete from kitchen_economy_private.activity where seen_at<now()-interval '14 days';
end$$;
create function kitchen_economy_private.my_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_economy_private.current_user_id(); t kitchen_economy_private.tiers%rowtype; own_code text; earned bigint; spent bigint; balance_hours bigint; valid bigint; pending bigint; blocked bigint;
begin
 insert into public.kitchen_referral_codes(user_id) values(u) on conflict(user_id) do nothing;
 select code into own_code from public.kitchen_referral_codes where user_id=u;
 select t0.* into t from kitchen_economy_private.tiers t0 join kitchen_economy_private.state s on s.tier=t0.tier where s.singleton;
 select coalesce(sum(hours),0) into balance_hours from kitchen_economy_private.credits where user_id=u;
 select count(*) into valid from kitchen_economy_private.credits where user_id=u and kind='referral';
 select count(*) filter(where a.processed_at is null or a.counted and a.attributed_at>=now()-interval '7 days'),count(*) filter(where a.processed_at is not null and (not a.counted or a.attributed_at<now()-interval '7 days')) into pending,blocked from kitchen_referrals_private.attributions a where a.inviter_id=u and not exists(select 1 from kitchen_economy_private.qualified q where q.invitee_id=a.invitee_id);
 select coalesce(sum(points),0) into earned from public.kitchen_photo_contributions where user_id=u and status='approved';
 select coalesce(sum(cost),0)+(select coalesce(sum(points),0) from kitchen_economy_private.credits where user_id=u) into spent from public.kitchen_reward_redemptions where user_id=u;
 return jsonb_build_object('code',own_code,'tier',t.tier,'valid',valid,'pending',pending,'not_qualified',blocked,'hours',balance_hours,'progress',valid%3,'referral_hours',t.referral_hours,'group_hours',t.group_hours,'welcome_hours',t.welcome_hours,'bonus_hours',t.group_hours-3*t.referral_hours,'points_balance',greatest(0,earned-spent),'points_spent_time',(select coalesce(sum(points),0) from kitchen_economy_private.credits where user_id=u),'offers',kitchen_economy_private.offers(t.tier),'ads_active',false,'clock_started',false,'is_admin',exists(select 1 from kitchen_admin_private.owner where user_id=u));
end$$;
create function kitchen_economy_private.redeem(p_offer integer,p_tier integer,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_economy_private.current_user_id(); t integer; offer jsonb; earned bigint; spent bigint; oldrow kitchen_economy_private.credits%rowtype;
begin
 if p_request is null then raise exception 'Request required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,3));
 select * into oldrow from kitchen_economy_private.credits where user_id=u and kind='points' and source_id=p_request;
 if found then return kitchen_economy_private.my_status();end if;
 select tier into t from kitchen_economy_private.state where singleton for share;
 if t<>p_tier then raise exception 'Offer updated; reload';end if;
 select x into offer from jsonb_array_elements(kitchen_economy_private.offers(t)) x where (x->>'id')::integer=p_offer;
 if offer is null then raise exception 'Invalid offer';end if;
 select coalesce(sum(points),0) into earned from public.kitchen_photo_contributions where user_id=u and status='approved';
 select coalesce(sum(cost),0)+(select coalesce(sum(points),0) from kitchen_economy_private.credits where user_id=u) into spent from public.kitchen_reward_redemptions where user_id=u;
 if earned-spent<(offer->>'points')::integer then raise exception 'Insufficient points';end if;
 insert into kitchen_economy_private.credits(user_id,source_id,kind,hours,points,tier) values(u,p_request,'points',(offer->>'hours')::integer,(offer->>'points')::integer,t);
 return kitchen_economy_private.my_status();
end$$;
-- Keep existing cosmetic redemptions and historical costs; shared lock prevents double spending.
create or replace function kitchen_mission_private.guard_reward_redemption() returns trigger language plpgsql security definer set search_path='' as $$
declare earned bigint; spent bigint; price integer; u uuid:=kitchen_economy_private.current_user_id();
begin
 if new.user_id<>u then raise exception 'Redemption denied';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,3));
 perform 1 from kitchen_economy_private.state where singleton for share;
 select cost into price from public.kitchen_reward_catalog where code=new.reward_code and active;
 if price is null then raise exception 'Reward unavailable';end if;
 if (new.cost is not null and new.cost<>price) or (new.cost is null and (select tier from kitchen_economy_private.state where singleton)>0) then raise exception 'Offer updated; reload';end if;
 select coalesce(sum(points),0) into earned from public.kitchen_photo_contributions where user_id=u and status='approved';
 select coalesce(sum(cost),0)+(select coalesce(sum(points),0) from kitchen_economy_private.credits where user_id=u) into spent from public.kitchen_reward_redemptions where user_id=u;
 if earned-spent<price then raise exception 'Insufficient points';end if;
 new.cost=price;return new;
end$$;
create function kitchen_economy_private.admin_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_admin_private.assert_owner(); s kitchen_economy_private.state%rowtype;
begin select * into s from kitchen_economy_private.state where singleton;
 return jsonb_build_object('tier',s.tier,'registered',s.registered,'online_mean',round(s.online_mean,2),'reviewed_at',s.reviewed_at,'next_review',s.reviewed_at+interval '7 days','qualified',(select count(*) from kitchen_economy_private.qualified),'hours_reserved',(select coalesce(sum(hours),0) from kitchen_economy_private.credits),'ads_active',false);
end$$;
create function kitchen_economy_private.admin_raise(p_tier integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_admin_private.assert_owner(); old integer;
begin
 if p_tier is null or p_tier not between 0 and 6 then raise exception 'Invalid tier';end if;
 perform pg_advisory_xact_lock(14271427);
 select tier into old from kitchen_economy_private.state where singleton for update;
 if p_tier<old then raise exception 'Tier cannot be reduced';end if;
 perform kitchen_economy_private.set_tier(p_tier);
 if p_tier>old then insert into kitchen_economy_private.admin_log(owner_id,old_tier,new_tier) values(u,old,p_tier);end if;
 return kitchen_economy_private.admin_status();
end$$;
create function public.kitchen_economy_status() returns jsonb language sql set search_path='' as $$select kitchen_economy_private.my_status()$$;
create function public.kitchen_economy_attach(p_code text) returns boolean language sql set search_path='' as $$select kitchen_economy_private.attach(p_code)$$;
create function public.kitchen_economy_redeem(p_offer integer,p_tier integer,p_request uuid) returns jsonb language sql set search_path='' as $$select kitchen_economy_private.redeem(p_offer,p_tier,p_request)$$;
create function public.kitchen_economy_admin_status() returns jsonb language sql set search_path='' as $$select kitchen_economy_private.admin_status()$$;
create function public.kitchen_economy_admin_raise(p_tier integer) returns jsonb language sql set search_path='' as $$select kitchen_economy_private.admin_raise(p_tier)$$;
revoke execute on all functions in schema kitchen_economy_private from public,anon,authenticated;
grant execute on function kitchen_economy_private.my_status(),kitchen_economy_private.attach(text),kitchen_economy_private.redeem(integer,integer,uuid),kitchen_economy_private.admin_status(),kitchen_economy_private.admin_raise(integer) to authenticated;
revoke execute on function public.kitchen_economy_status(),public.kitchen_economy_attach(text),public.kitchen_economy_redeem(integer,integer,uuid),public.kitchen_economy_admin_status(),public.kitchen_economy_admin_raise(integer) from public,anon,authenticated;
grant execute on function public.kitchen_economy_status(),public.kitchen_economy_attach(text),public.kitchen_economy_redeem(integer,integer,uuid),public.kitchen_economy_admin_status(),public.kitchen_economy_admin_raise(integer) to authenticated;
revoke execute on function kitchen_mission_private.guard_reward_redemption() from public,anon,authenticated;
grant insert(cost) on public.kitchen_reward_redemptions to authenticated;
select kitchen_economy_private.tick();
select cron.schedule('kitchen-dynamic-rewards','*/30 * * * *','select kitchen_economy_private.tick()');
