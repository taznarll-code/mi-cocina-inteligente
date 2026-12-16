-- Disposable CI PostgreSQL only. No Supabase credentials or real accounts.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA kitchen_household_private;
CREATE TABLE auth.users(id uuid PRIMARY KEY,is_anonymous boolean NOT NULL DEFAULT false,deleted_at timestamptz,banned_until timestamptz,email text,encrypted_password text);
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES auth.users(id),created_at timestamptz NOT NULL,not_after timestamptz);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.kitchen_households(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES auth.users(id),version bigint NOT NULL,expenses jsonb NOT NULL);
CREATE TABLE public.kitchen_household_invites(household_id uuid NOT NULL REFERENCES public.kitchen_households(id),owner_id uuid NOT NULL REFERENCES auth.users(id),invitee_id uuid NOT NULL REFERENCES auth.users(id),accepted boolean NOT NULL,PRIMARY KEY(household_id,invitee_id),CHECK(owner_id<>invitee_id));
ALTER TABLE public.kitchen_households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_household_invites ENABLE ROW LEVEL SECURITY;
