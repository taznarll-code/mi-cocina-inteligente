begin;
create table kitchen_admin_private.recurring_costs(
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique,
 category text not null check(category in ('hosting','domain','api','advertising','software','other')),
 description text not null check(char_length(btrim(description)) between 1 and 200),
 amount_cents integer not null check(amount_cents between 1 and 100000000),
 frequency text not null check(frequency in ('monthly','quarterly','annual')),
 created_at timestamptz not null default now(), ended_at timestamptz,
 end_reason text check(end_reason is null or char_length(btrim(end_reason)) between 1 and 200),
 check((ended_at is null)=(end_reason is null))
);
alter table kitchen_admin_private.recurring_costs enable row level security;
revoke all on kitchen_admin_private.recurring_costs from public,anon,authenticated;
create function public.kitchen_admin_recurring_add(p_request_id uuid,p_category text,p_description text,p_amount_cents integer,p_frequency text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform kitchen_admin_private.assert_owner();
 insert into kitchen_admin_private.recurring_costs(request_id,category,description,amount_cents,frequency) values(p_request_id,p_category,btrim(p_description),p_amount_cents,p_frequency) on conflict(request_id) do nothing returning id into result;
 if result is null then select id into result from kitchen_admin_private.recurring_costs where request_id=p_request_id and category=p_category and description=btrim(p_description) and amount_cents=p_amount_cents and frequency=p_frequency;end if;
 if result is null then raise exception 'Request identifier already used' using errcode='22023';end if;
 return result;
end $$;
create function public.kitchen_admin_recurring_end(p_id uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then raise exception 'Invalid reason' using errcode='22023';end if;
 update kitchen_admin_private.recurring_costs set ended_at=now(),end_reason=btrim(p_reason) where id=p_id and ended_at is null;
 return found;
end $$;
create function public.kitchen_admin_planning(p_limit integer default 25,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Madrid')::date;
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return jsonb_build_object(
 'month_recorded_cents',(select coalesce(sum(amount_cents::bigint),0) from kitchen_admin_private.expenses where voided_at is null and expense_date>=date_trunc('month',today::timestamp)::date and expense_date<=today),
 'year_recorded_cents',(select coalesce(sum(amount_cents::bigint),0) from kitchen_admin_private.expenses where voided_at is null and expense_date>=date_trunc('year',today::timestamp)::date and expense_date<=today),
 'annual_forecast_cents',(select coalesce(sum(amount_cents::bigint*case frequency when 'monthly' then 12 when 'quarterly' then 4 else 1 end),0) from kitchen_admin_private.recurring_costs where ended_at is null),
 'active_count',(select count(*) from kitchen_admin_private.recurring_costs where ended_at is null),
 'total_count',(select count(*) from kitchen_admin_private.recurring_costs),
 'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (select id,category,description,amount_cents,frequency,created_at,ended_at,end_reason from kitchen_admin_private.recurring_costs order by created_at desc,id limit p_limit offset p_offset) q),'[]'::jsonb));
end $$;
revoke all on function public.kitchen_admin_recurring_add(uuid,text,text,integer,text),public.kitchen_admin_recurring_end(uuid,text),public.kitchen_admin_planning(integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_recurring_add(uuid,text,text,integer,text),public.kitchen_admin_recurring_end(uuid,text),public.kitchen_admin_planning(integer,integer) to authenticated;
commit;