-- Review and apply only to the verified Mi Cocina Supabase project.
-- Personal state, separate from legacy household tables.
begin;
create table public.kitchen_personal_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{"pantry":[],"shopping":[],"catalog":[],"servings":3}'::jsonb,
  version bigint not null default 0 check (version >= 0),
  updated_at timestamptz not null default now(),
  constraint kitchen_state_object check (jsonb_typeof(data) = 'object'),
  constraint kitchen_state_size check (octet_length(data::text) <= 2000000)
);
alter table public.kitchen_personal_state enable row level security;
revoke all on public.kitchen_personal_state from public, anon, authenticated;
grant select, insert on public.kitchen_personal_state to authenticated;
grant update (data,version,updated_at) on public.kitchen_personal_state to authenticated;
create policy personal_read on public.kitchen_personal_state for select to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false');
create policy personal_insert on public.kitchen_personal_state for insert to authenticated
with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false');
create policy personal_update on public.kitchen_personal_state for update to authenticated
using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false')
with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false');
commit;
-- Clients should update using both user_id and expected version filters,
-- request returned rows, and treat zero affected rows as a conflict.
-- Do not automatically copy legacy local/household data into personal accounts.
