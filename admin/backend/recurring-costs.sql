begin;
create table kitchen_admin_private.recurring_costs(
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique,
 category text not null check(category in ('hosting','domain','api','advertising','software','other')),
 description text not null check(char_length(btrim(description)) between 1 and 200),
 amount_cents integer not null check(amount_cents between 1 and 100000000),
 frequency text not null check(frequency in ('monthly','quarterly','annual')),
 created_at timestamptz not null default now(), ended_at timestamptz
);
alter table kitchen_admin_private.recurring_costs enable row level security;
revoke all on kitchen_admin_private.recurring_costs from public,anon,authenticated;
create function public.kitchen_admin_cost_add(p_request_id uuid,p_category text,p_description text,p_amount_cents integer,p_frequency text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform kitchen_admin_private.assert_owner();
 insert into kitchen_admin_private.recurring_costs(request_id,category,description,amount_cents,frequency) values(p_request_id,p_category,btrim(p_description),p_amount_cents,p_frequency) on conflict(request_id) do nothing returning id into result;
 if result is null then select id into result from kitchen_admin_private.recurring_costs where request_id=p_request_id and category=p_category and description=btrim(p_description) and amount_cents=p_amount_cents and frequency=p_frequency;end if;
 if result is null then raise exception 'Request identifier already used' using errcode='22023';end if;
 return result;
end $$;
create function public.kitchen_admin_cost_end(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 update kitchen_admin_private.recurring_costs set ended_at=now() where id=p_id and ended_at is null;
 return found;
end $$;
create function public.kitchen_admin_cost_plan() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare month_start date:=date_trunc('month',now() at time zone 'Europe/Madrid')::date; annual bigint;
begin
 perform kitchen_admin_private.assert_owner();
 select coalesce(sum(amount_cents::bigint*case frequency when 'monthly' then 12 when 'quarterly' then 4 else 1 end),0) into annual from kitchen_admin_private.recurring_costs where ended_at is null;
 return jsonb_build_object('annual_estimate_cents',annual,'monthly_average_cents',round(annual::numeric/12,0),'active_plans',(select count(*) from kitchen_admin_private.recurring_costs where ended_at is null),'records',(select count(*) from kitchen_admin_private.recurring_costs),'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (select id,category,description,amount_cents,frequency,created_at,ended_at from kitchen_admin_private.recurring_costs order by created_at desc,id limit 100) q),'[]'::jsonb),'recorded_this_month_cents',(select coalesce(sum(amount_cents::bigint),0) from kitchen_admin_private.expenses where voided_at is null and expense_date>=month_start and expense_date<month_start+interval '1 month'),'recorded_this_year_cents',(select coalesce(sum(amount_cents::bigint),0) from kitchen_admin_private.expenses where voided_at is null and expense_date>=date_trunc('year',month_start)::date and expense_date<date_trunc('year',month_start)+interval '1 year'),'complete',false);
end $$;
revoke all on function public.kitchen_admin_cost_add(uuid,text,text,integer,text),public.kitchen_admin_cost_end(uuid),public.kitchen_admin_cost_plan() from public,anon,authenticated;
grant execute on function public.kitchen_admin_cost_add(uuid,text,text,integer,text),public.kitchen_admin_cost_end(uuid),public.kitchen_admin_cost_plan() to authenticated;
commit;