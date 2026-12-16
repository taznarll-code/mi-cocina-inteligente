-- Test-only RPC, never deploy this file to hosted Supabase.
BEGIN;
GRANT kitchen_account_deletion_executor TO postgres;
GRANT CREATE ON SCHEMA public TO kitchen_account_deletion_executor;
CREATE FUNCTION public.lab_account_request(action text) RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT kitchen_account_deletion_private.request_action(action) $$;
ALTER FUNCTION public.lab_account_request(text) OWNER TO kitchen_account_deletion_executor;
REVOKE CREATE ON SCHEMA public FROM kitchen_account_deletion_executor;
REVOKE ALL ON FUNCTION public.lab_account_request(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.lab_account_request(text) TO authenticated;
REVOKE kitchen_account_deletion_executor FROM postgres;
COMMIT;
NOTIFY pgrst,'reload schema';
