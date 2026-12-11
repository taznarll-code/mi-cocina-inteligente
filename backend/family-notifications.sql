begin;
create table public.kitchen_notification_reads (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 scope text not null check(length(scope) between 1 and 80),
 notice_id text not null check(length(notice_id) between 1 and 300),
 read_at timestamptz not null default now(),
 primary key(user_id,scope,notice_id)
);
create table public.kitchen_notification_preferences (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 muted text[] not null default '{}' check(muted <@ array['expiry','shopping','budget','invite','permissions']::text[])
);
alter table public.kitchen_notification_reads enable row level security;
alter table public.kitchen_notification_preferences enable row level security;
revoke all on public.kitchen_notification_reads,public.kitchen_notification_preferences from public,anon,authenticated;
grant select on public.kitchen_notification_reads,public.kitchen_notification_preferences to authenticated;
grant insert(scope,notice_id) on public.kitchen_notification_reads to authenticated;
grant insert(muted),update(muted) on public.kitchen_notification_preferences to authenticated;
create policy own_reads_select on public.kitchen_notification_reads for select to authenticated using (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy own_reads_insert on public.kitchen_notification_reads for insert to authenticated with check (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy own_prefs_select on public.kitchen_notification_preferences for select to authenticated using (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy own_prefs_insert on public.kitchen_notification_preferences for insert to authenticated with check (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy own_prefs_update on public.kitchen_notification_preferences for update to authenticated using (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check (user_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
commit;