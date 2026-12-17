# Production backup and recovery — pending activation

Verified 2026-12-16: Supabase Free; database 15,759,027 bytes; 21 public tables; zero Storage buckets and objects. Isolated PostgreSQL recovery PR #116 passed; not evidence of production recovery.

## Required configuration
- Use a trusted operator-controlled machine, Supabase CLI and TLS database connection. Keep credentials in a local secret manager; never in Git, chat, logs or command-line arguments.
- Follow current official Supabase backup/restore guide, including custom roles, schema, data and managed-schema limitations: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- Encrypt each export locally with an independently held age recipient key before transfer. Keep the private recovery key offline with a second secure copy. Do not retain plaintext exports or publish backups as CI artifacts.
- Private destination provisioned: Cloudflare R2 bucket mi-cocina-backups, EU jurisdiction. Synthetic upload/download/decryption/deletion and independent PostgreSQL restoration passed (#118, #120). Repository secrets are scoped S3 credentials. Internal capacity preflight (#119) reserves 100 MB under a proposed 1 GB logical occupancy limit; this is not an account billing cap. Recheck occupancy and credential validity before activation.
- Inventory Auth, private schemas, RLS, functions, grants, extensions, cron, Edge Functions, configuration and secrets separately; database export alone is not a complete service recovery. Recheck Storage usage each run.

## Acceptance and operation
1. First manual export: verify successful commands, encrypted file integrity and independent storage receipt. Never print data or credentials.
2. Restore into an isolated non-production environment under controlled access. Verify records, constraints, sequences, permissions, Auth and application smoke tests. Avoid contacting live services from restored data.
3. Only after acceptance, enable daily backups; proposed RPO 24 hours, retention 7 daily and 4 weekly copies subject to privacy review and available space. Verify backup age and failures daily. Do not delete the last known-good backup. Test restore periodically.
4. Recovery: stop writes, obtain explicit approval, preserve current state if possible, select verified backup, restore in isolation first, then plan production cutover and verify. No production restore authorized by this document.

## Blockers
Database export credentials and the permanent offline recovery key remain pending. Destination connectivity and synthetic recovery are verified. No production export, scheduled backup or production recovery drill has been executed. Account-level billing has not been independently audited. Supabase Free does not provide the paid-plan daily backup entitlement.
