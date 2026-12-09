begin;
alter table public.kitchen_households add column budget_cents integer not null default 0 check(budget_cents between 0 and 100000000);
alter table public.kitchen_households add column expenses jsonb not null default '[]'::jsonb check(jsonb_typeof(expenses)='array' and octet_length(expenses::text)<=1000000);
grant update(budget_cents,expenses) on public.kitchen_households to authenticated;
commit;