-- V14.27: personal referral codes. Additive, no reward activation.
begin;
create table public.kitchen_referral_codes (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 code text not null unique default upper(replace(gen_random_uuid()::text,'-','')),
 created_at timestamptz not null default now(),
 constraint kitchen_referral_code_format check (code ~ '^[0-9A-F]{32}$')
);
alter table public.kitchen_referral_codes enable row level security;
revoke all on public.kitchen_referral_codes from public, anon, authenticated;
grant select on public.kitchen_referral_codes to authenticated;
grant insert (user_id) on public.kitchen_referral_codes to authenticated;
create policy kitchen_referral_read_own on public.kitchen_referral_codes
 for select to authenticated using ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false');
create policy kitchen_referral_insert_own on public.kitchen_referral_codes
 for insert to authenticated with check ((select auth.uid()) = user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') = 'false');
create function public.kitchen_referral_my_code() returns text
 language plpgsql security invoker set search_path = '' as $$
 declare v_user uuid := auth.uid(); v_code text;
 begin
  if v_user is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' then
   raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.kitchen_referral_codes(user_id) values(v_user)
   on conflict (user_id) do nothing;
  select r.code into strict v_code from public.kitchen_referral_codes r where r.user_id=v_user;
  return v_code;
 end;
 $$;
revoke all on function public.kitchen_referral_my_code() from public, anon, authenticated;
grant execute on function public.kitchen_referral_my_code() to authenticated;
commit;
