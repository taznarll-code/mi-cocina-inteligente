-- Narrow authenticated RPCs. The private functions enforce immutable owner, AAL2 and active session.
begin;
create function public.kitchen_admin_overview() returns jsonb
language sql stable security definer set search_path='' as $$select kitchen_admin_private.overview()$$;
create function public.kitchen_admin_accounts(p_limit integer default 25,p_offset integer default 0) returns jsonb
language sql stable security definer set search_path='' as $$select kitchen_admin_private.accounts(p_limit,p_offset)$$;
revoke all on function public.kitchen_admin_overview() from public,anon,authenticated;
revoke all on function public.kitchen_admin_accounts(integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_overview() to authenticated;
grant execute on function public.kitchen_admin_accounts(integer,integer) to authenticated;
commit;
