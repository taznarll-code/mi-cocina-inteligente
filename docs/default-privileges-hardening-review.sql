-- REVIEW ONLY. No production application authorized.
-- Restrict future public objects created by postgres. Do not modify supabase_admin defaults.
BEGIN;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
COMMIT;
-- PUBLIC's implicit function EXECUTE remains. Every new app function must explicitly
-- revoke EXECUTE FROM PUBLIC, anon, authenticated in its creation transaction,
-- then grant only intended roles. A global default revoke is a separate review.
-- service_role and managed creator defaults intentionally unchanged.
