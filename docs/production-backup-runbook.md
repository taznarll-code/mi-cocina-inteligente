# Production backup and recovery — pending activation

Verified 2026-12-16: Supabase Free; database 15,759,027 bytes; 21 public tables; zero Storage buckets and objects. Isolated PostgreSQL recovery PR #116 passed; not evidence of production recovery.

## Required configuration
- Use a trusted operator-controlled machine, Supabase CLI and TLS database connection. Keep credentials in a local secret manager; never in Git, chat, logs or command-line arguments.
- Follow current official Supabase backup/restore guide, including custom roles, schema, data and managed-schema limitations: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- Encrypt each export locally with an independently held age recipient key before transfer. Keep the private recovery key offline with a second secure copy. Do not retain plaintext exports or publish backups as CI artifacts.
- Choose an independently controlled private backup destination. No public links, repositories, or new paid services without owner approval. Verify access controls and available capacity before activation.
- Inventory Auth, private schemas, RLS, functions, grants, extensions, cron, Edge Functions, configuration and secrets separately; database export alone is not a complete service recovery. Recheck Storage usage each run.

## Acceptance and operation
1. First manual export: verify successful commands, encrypted file integrity and independent storage receipt. Never print data or credentials.
2. Restore into an isolated non-production environment under controlled access. Verify records, constraints, sequences, permissions, Auth and application smoke tests. Avoid contacting live services from restored data.
3. Only after acceptance, enable daily backups; proposed RPO 24 hours, retention 7 daily and 4 weekly copies subject to privacy review and available space. Verify backup age and failures daily. Do not delete the last known-good backup. Test restore periodically.
4. Recovery: stop writes, obtain explicit approval, preserve current state if possible, select verified backup, restore in isolation first, then plan production cutover and verify. No production restore authorized by this document.

## Blockers
Database connection credentials, encrypted destination and offline recovery key have not been provisioned or verified. No production export, scheduled backup or recovery drill has been executed. No cost incurred. Supabase Free does not provide the paid-plan daily backup entitlement.
