begin;
create table kitchen_referrals_private.burst_signals (
 inviter_id uuid primary key references auth.users(id) on delete cascade,
 first_detected timestamptz not null,
 last_detected timestamptz not null,
 peak_hourly_count bigint not null check(peak_hourly_count>=10)
);
alter table kitchen_referrals_private.burst_signals enable row level security;
revoke all on kitchen_referrals_private.burst_signals from public,anon,authenticated;
create index kitchen_referral_burst_lookup on kitchen_referrals_private.attributions(inviter_id,attributed_at);
create function kitchen_referrals_private.detect_signup_burst() returns trigger language plpgsql security definer set search_path='' as $$
declare n bigint; t timestamptz:=clock_timestamp();
begin
 perform pg_advisory_xact_lock(hashtextextended(new.inviter_id::text,1427));
 select count(*) into n from kitchen_referrals_private.attributions where inviter_id=new.inviter_id and attributed_at>=t-interval '1 hour';
 if n>=10 then
 insert into kitchen_referrals_private.burst_signals(inviter_id,first_detected,last_detected,peak_hourly_count) values(new.inviter_id,t,t,n)
 on conflict(inviter_id) do update set last_detected=excluded.last_detected,peak_hourly_count=greatest(burst_signals.peak_hourly_count,excluded.peak_hourly_count);
 end if;
 return new;
end; $$;
revoke all on function kitchen_referrals_private.detect_signup_burst() from public,anon,authenticated;
create trigger kitchen_referral_detect_burst after insert on kitchen_referrals_private.attributions for each row execute function kitchen_referrals_private.detect_signup_burst();
commit;