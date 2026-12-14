begin;
create table kitchen_admin_private.expenses(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 expense_date date not null,
 category text not null check(category in ('hosting','domain','api','advertising','software','other')),
 description text not null check(char_length(btrim(description)) between 1 and 200),
 amount_cents integer not null check(amount_cents between 1 and 100000000),
 created_at timestamptz not null default now(),
 voided_at timestamptz,
 void_reason text check(void_reason is null or char_length(btrim(void_reason)) between 1 and 200),
 check((voided_at is null)=(void_reason is null))
);
alter table kitchen_admin_private.expenses enable row level security;
revoke all on kitchen_admin_private.expenses from public,anon,authenticated;
create index expenses_date_idx on kitchen_admin_private.expenses(expense_date desc);
create function public.kitchen_admin_expense_add(p_request_id uuid,p_date date,p_category text,p_description text,p_amount_cents integer) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform kitchen_admin_private.assert_owner();
 if p_request_id is null or p_date is null or p_date>(now() at time zone 'Europe/Madrid')::date or p_date<date '2000-01-01' then raise exception 'Invalid expense' using errcode='22023';end if;
 insert into kitchen_admin_private.expenses(request_id,expense_date,category,description,amount_cents) values(p_request_id,p_date,p_category,btrim(p_description),p_amount_cents) on conflict(request_id) do nothing returning id into result;
 if result is null then select id into result from kitchen_admin_private.expenses where request_id=p_request_id and expense_date=p_date and category=p_category and description=btrim(p_description) and amount_cents=p_amount_cents;
 if result is null then raise exception 'Request identifier already used' using errcode='22023';end if;end if;
 return result;
end $$;
create function public.kitchen_admin_expense_void(p_id uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then raise exception 'Invalid reason' using errcode='22023';end if;
 update kitchen_admin_private.expenses set voided_at=now(),void_reason=btrim(p_reason) where id=p_id and voided_at is null;
 return found;
end $$;
create function public.kitchen_admin_expenses(p_limit integer default 25,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return jsonb_build_object('total_records',(select count(*) from kitchen_admin_private.expenses),'active_records',(select count(*) from kitchen_admin_private.expenses where voided_at is null),'recorded_costs_cents',(select coalesce(sum(amount_cents::bigint),0) from kitchen_admin_private.expenses where voided_at is null),'complete',false,'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.expense_date desc,q.id) from (select id,expense_date,category,description,amount_cents,created_at,voided_at,void_reason from kitchen_admin_private.expenses order by expense_date desc,id limit p_limit offset p_offset) q),'[]'::jsonb));
end $$;
revoke all on function public.kitchen_admin_expense_add(uuid,date,text,text,integer),public.kitchen_admin_expense_void(uuid,text),public.kitchen_admin_expenses(integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_expense_add(uuid,date,text,text,integer),public.kitchen_admin_expense_void(uuid,text),public.kitchen_admin_expenses(integer,integer) to authenticated;
commit;