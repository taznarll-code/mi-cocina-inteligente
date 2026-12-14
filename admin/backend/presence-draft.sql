begin;
create table kitchen_admin_private.presence (
 user_id uuid primary key references auth.users(id) on delete cascade,
 last_seen timestamptz not null default now()
);
alter table kitchen_admin_private.presence enable row level security;
revoke all on kitchen_admin_private.presence from public,anon,authenticated;
create index on kitchen_admin_private.presence(last_seen);
create function kitchen_admin_private.record_presence() returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if u is null or sid is null or not exists(select 1 from auth.users a join auth.sessions s on s.user_id=a.id and s.id::text=sid where a.id=u and a.deleted_at is null and a.is_anonymous is not true and (a.banned_until is null or a.banned_until<=now()) and (s.not_after is null or s.not_after>now())) then raise exception 'Authentication required' using errcode='42501';end if;
 insert into kitchen_admin_private.presence(user_id,last_seen) values(u,now())
 on conflict(user_id) do update set last_seen=excluded.last_seen where kitchen_admin_private.presence.last_seen<now()-interval '30 seconds';
end $$;
revoke all on function kitchen_admin_private.record_presence() from public,anon,authenticated;
create function public.kitchen_presence_heartbeat() returns void language sql security definer set search_path='' as $$select kitchen_admin_private.record_presence()$$;
revoke all on function public.kitchen_presence_heartbeat() from public,anon,authenticated;
grant execute on function public.kitchen_presence_heartbeat() to authenticated;
commit;
