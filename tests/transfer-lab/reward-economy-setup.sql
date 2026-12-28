
-- Synthetic fixture; never run against an application database.
CREATE ROLE authenticated NOLOGIN NOBYPASSRLS;
CREATE ROLE anon NOLOGIN NOBYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz,created_at timestamptz DEFAULT now());
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid,not_after timestamptz);
CREATE TABLE auth.identities(user_id uuid,provider text);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE SCHEMA kitchen_referrals_private;
CREATE TABLE kitchen_referrals_private.attributions(invitee_id uuid PRIMARY KEY,inviter_id uuid,processed_at timestamptz,counted boolean,attributed_at timestamptz DEFAULT now());
CREATE TABLE kitchen_referrals_private.burst_signals(inviter_id uuid,last_detected timestamptz);
CREATE TABLE kitchen_referrals_private.email_guard(fingerprint bytea,first_seen timestamptz);
CREATE TABLE kitchen_referrals_private.gmail_guard(fingerprint bytea,first_seen timestamptz);
-- Referral provider helpers are intentionally not exercised by this redemption lab.
CREATE FUNCTION kitchen_referrals_private.email_domain_excluded(text) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
CREATE FUNCTION kitchen_referrals_private.email_fingerprint(text) RETURNS bytea LANGUAGE sql AS $$SELECT convert_to($1,'UTF8')$$;
CREATE FUNCTION kitchen_referrals_private.gmail_canonical(text) RETURNS text LANGUAGE sql AS $$SELECT NULL::text$$;
CREATE SCHEMA kitchen_admin_private;
CREATE TABLE kitchen_admin_private.presence(user_id uuid PRIMARY KEY,last_seen timestamptz);
CREATE TABLE kitchen_admin_private.owner(user_id uuid PRIMARY KEY);
CREATE FUNCTION kitchen_admin_private.assert_owner() RETURNS uuid LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'No administrator in laboratory' USING ERRCODE='42501'; END;$$;
CREATE SCHEMA kitchen_mission_private;
CREATE TABLE public.kitchen_reward_catalog(code text PRIMARY KEY,cost integer,active boolean DEFAULT true);
INSERT INTO public.kitchen_reward_catalog VALUES ('lab-cosmetic',100,true);
CREATE TABLE public.kitchen_photo_contributions(user_id uuid,status text,points integer);
CREATE TABLE public.kitchen_reward_redemptions(user_id uuid DEFAULT auth.uid(),reward_code text,cost integer,PRIMARY KEY(user_id,reward_code));
ALTER TABLE public.kitchen_reward_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_insert ON public.kitchen_reward_redemptions FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
GRANT INSERT(reward_code) ON public.kitchen_reward_redemptions TO authenticated;
CREATE TABLE public.kitchen_referral_codes(user_id uuid PRIMARY KEY,code text DEFAULT upper(replace(gen_random_uuid()::text,'-','')),created_at timestamptz DEFAULT now());
CREATE SCHEMA cron;
CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE sql AS $$SELECT 1::bigint$$;
INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
 ('00000000-0000-0000-0000-000000000001','one@example.invalid',now(),false),
 ('00000000-0000-0000-0000-000000000002','two@example.invalid',now(),false);
INSERT INTO auth.sessions VALUES
 ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001',null),
 ('00000000-0000-0000-0000-000000000022','00000000-0000-0000-0000-000000000002',null);
INSERT INTO public.kitchen_photo_contributions VALUES
 ('00000000-0000-0000-0000-000000000001','approved',150),
 ('00000000-0000-0000-0000-000000000002','approved',150),
 ('00000000-0000-0000-0000-000000000001','pending',999);
