begin;
create function kitchen_admin_private.growth(p_days integer default 30) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Madrid')::date; first_day date;
begin
 perform kitchen_admin_private.assert_owner();
 if p_days is null or p_days not in (7,30,90) then raise exception 'Invalid period' using errcode='22023';end if;
 first_day:=today-(p_days-1);
 return (with accounts as (select (created_at at time zone 'Europe/Madrid')::date as registered_on from auth.users where deleted_at is null and is_anonymous is not true),
 daily as (select d::date as day from generate_series(first_day::timestamp,today::timestamp,interval '1 day') d),
 counts as (select registered_on,count(*) as n from accounts group by 1),
 baseline as (select count(*) as n from accounts where registered_on<first_day),
 series as (select daily.day,coalesce(counts.n,0) as registrations,(select n from baseline)+sum(coalesce(counts.n,0)) over(order by daily.day) as cumulative from daily left join counts on counts.registered_on=daily.day)
 select jsonb_build_object('timezone','Europe/Madrid','days',p_days,'total',(select count(*) from accounts),'today',(select count(*) from accounts where registered_on=today),'period',(select count(*) from accounts where registered_on between first_day and today),'previous_period',(select count(*) from accounts where registered_on>=first_day-p_days and registered_on<first_day),'series',(select jsonb_agg(to_jsonb(series) order by day) from series)));
end $$;
revoke all on function kitchen_admin_private.growth(integer) from public,anon,authenticated;
create function public.kitchen_admin_growth(p_days integer default 30) returns jsonb language sql stable security definer set search_path='' as $$select kitchen_admin_private.growth(p_days)$$;
revoke all on function public.kitchen_admin_growth(integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_growth(integer) to authenticated;
commit;