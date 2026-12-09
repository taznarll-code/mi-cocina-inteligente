begin;
create table public.kitchen_households (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 80),
 pantry jsonb not null default '[]'::jsonb check (jsonb_typeof(pantry)='array' and octet_length(pantry::text)<=1000000),
 shopping jsonb not null default '[]'::jsonb check (jsonb_typeof(shopping)='array' and octet_length(shopping::text)<=1000000),
 version bigint not null default 0 check(version>=0),
 created_at timestamptz not null default now()
);
create table public.kitchen_household_invites (
 household_id uuid not null references public.kitchen_households(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 invitee_id uuid not null references auth.users(id) on delete cascade,
 accepted boolean not null default false,
 expires_at timestamptz not null default (now()+interval '7 days'),
 primary key(household_id,invitee_id),
 check(owner_id<>invitee_id)
);
alter table public.kitchen_households enable row level security;
alter table public.kitchen_household_invites enable row level security;
revoke all on public.kitchen_households,public.kitchen_household_invites from public,anon,authenticated;
grant select on public.kitchen_households,public.kitchen_household_invites to authenticated;
grant insert(name) on public.kitchen_households to authenticated;
grant update(pantry,shopping,version) on public.kitchen_households to authenticated;
grant insert(household_id,owner_id,invitee_id) on public.kitchen_household_invites to authenticated;
grant update(accepted) on public.kitchen_household_invites to authenticated;
grant delete on public.kitchen_household_invites to authenticated;
create policy invite_read on public.kitchen_household_invites for select to authenticated using (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and ((select auth.uid())=owner_id or (select auth.uid())=invitee_id));
create policy household_read on public.kitchen_households for select to authenticated using (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and ((select auth.uid())=owner_id or exists(select 1 from public.kitchen_household_invites i where i.household_id=id and i.invitee_id=(select auth.uid()) and i.accepted)));
create policy household_create on public.kitchen_households for insert to authenticated with check (owner_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy household_edit on public.kitchen_households for update to authenticated using (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and (owner_id=(select auth.uid()) or exists(select 1 from public.kitchen_household_invites i where i.household_id=id and i.invitee_id=(select auth.uid()) and i.accepted))) with check (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and (owner_id=(select auth.uid()) or exists(select 1 from public.kitchen_household_invites i where i.household_id=id and i.invitee_id=(select auth.uid()) and i.accepted)));
create policy invite_create on public.kitchen_household_invites for insert to authenticated with check (owner_id=(select auth.uid()) and not accepted and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and exists(select 1 from public.kitchen_households h where h.id=household_id and h.owner_id=(select auth.uid())));
create policy invite_accept on public.kitchen_household_invites for update to authenticated using (invitee_id=(select auth.uid()) and not accepted and expires_at>now() and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false') with check (invitee_id=(select auth.uid()) and accepted and expires_at>now() and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy invite_remove on public.kitchen_household_invites for delete to authenticated using (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and ((select auth.uid())=owner_id or (select auth.uid())=invitee_id));
create index kitchen_invites_invitee_idx on public.kitchen_household_invites(invitee_id);
create index kitchen_invites_owner_idx on public.kitchen_household_invites(owner_id);
create index kitchen_households_owner_idx on public.kitchen_households(owner_id);
commit;