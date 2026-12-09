begin;
alter table public.kitchen_households add column food_usage jsonb not null default '[]'::jsonb check(jsonb_typeof(food_usage)='array' and octet_length(food_usage::text)<=1000000);
grant update(food_usage) on public.kitchen_households to authenticated;
commit;