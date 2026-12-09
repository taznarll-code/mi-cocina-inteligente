begin;
create schema if not exists kitchen_private;
revoke all on schema kitchen_private from public,anon,authenticated;
create table public.kitchen_family_activity (
 id bigint generated always as identity primary key,
 household_id uuid not null references public.kitchen_households(id) on delete cascade,
 actor_label text not null,
 action text not null check(action in ('pantry','shopping','budget','expenses','usage','invite','accept','remove','permissions','name')),
 occurred_at timestamptz not null default clock_timestamp()
);
alter table public.kitchen_family_activity enable row level security;
revoke all on public.kitchen_family_activity from public,anon,authenticated;
grant select on public.kitchen_family_activity to authenticated;
create index kitchen_family_activity_home_time on public.kitchen_family_activity(household_id,occurred_at desc,id desc);
create policy activity_read on public.kitchen_family_activity for select to authenticated using (coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and exists(select 1 from public.kitchen_households h where h.id=household_id and h.owner_id=(select auth.uid())));
create function kitchen_private.capture_family_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare home uuid; actor uuid := auth.uid(); label text; actions text[] := array[]::text[]; a text;
begin
 if actor is null then return null; end if;
 if tg_table_name='kitchen_households' then
 home:=new.id;
 if new.pantry is distinct from old.pantry then actions:=array_append(actions,'pantry'); end if;
 if new.shopping is distinct from old.shopping then actions:=array_append(actions,'shopping'); end if;
 if new.budget_cents is distinct from old.budget_cents then actions:=array_append(actions,'budget'); end if;
 if new.expenses is distinct from old.expenses then actions:=array_append(actions,'expenses'); end if;
 if new.food_usage is distinct from old.food_usage then actions:=array_append(actions,'usage'); end if;
 else
 if tg_op='DELETE' then home:=old.household_id; actions:=array_append(actions,'remove');
 elsif tg_op='INSERT' then home:=new.household_id; actions:=array_append(actions,'invite');
 else home:=new.household_id;
 if new.accepted is distinct from old.accepted then actions:=array_append(actions,'accept'); end if;
 if row(new.can_pantry,new.can_shopping,new.can_budget,new.can_expenses,new.can_usage) is distinct from row(old.can_pantry,old.can_shopping,old.can_budget,old.can_expenses,old.can_usage) then actions:=array_append(actions,'permissions'); end if;
 if new.member_name is distinct from old.member_name then actions:=array_append(actions,'name'); end if;
 end if;
 end if;
 if not exists(select 1 from public.kitchen_households h where h.id=home) then return null; end if;
 select case when h.owner_id=actor then 'Administrador' else coalesce(nullif(btrim(i.member_name),''),'Familiar') end into label from public.kitchen_households h left join public.kitchen_household_invites i on i.household_id=h.id and i.invitee_id=actor where h.id=home;
 if tg_op='DELETE' and tg_table_name='kitchen_household_invites' and old.invitee_id=actor then label:=coalesce(nullif(btrim(old.member_name),''),'Familiar'); end if;
 foreach a in array actions loop insert into public.kitchen_family_activity(household_id,actor_label,action) values(home,left(coalesce(label,'Familiar'),60),a); end loop;
 return null;
end $$;
revoke all on function kitchen_private.capture_family_activity() from public,anon,authenticated;
create trigger kitchen_activity_household after update on public.kitchen_households for each row execute function kitchen_private.capture_family_activity();
create trigger kitchen_activity_invites after insert or update or delete on public.kitchen_household_invites for each row execute function kitchen_private.capture_family_activity();
commit;