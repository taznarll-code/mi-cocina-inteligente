# Privileged session guard integration acceptance plan

Review only. No production deployment authorized.

## Preserve caller contracts
- Diagnostics can_manage: return false for unauthorized callers, not an uncaught exception; require active verified session and existing maintainer membership.
- Diagnostics read_incidents/change_incident: retain current denied response shapes and state validation; inherit hardened can_manage.
- Premium my_entitlement: validate active session before existing entitlement lookup, preserve own-account scope and 42501 denial.
- Premium shopping_preview/shopping_basket_preview: retain preview-owner restriction and commercialAccess=false; inherit hardened my_entitlement.
- Referrals admin_summary: preserve authorized:false for denial; require active session and existing maintainer membership.
- Referrals my_cycle/my_totals: require active session; retain own-account filters, reward rules and return contracts.

## Acceptance matrix
For each entry point test ordinary verified account, authorized account where applicable, anonymous account, invalid token, revoked session, expired session, banned and unverified account. Check cross-account data isolation, absence of writes on denial, original response shape, and no new grants.
Use disposable Supabase Auth HTTP tests; synthetic PostgreSQL alone is insufficient. Verify exact current function definitions before preparing changes. Test production acceptance separately using designated controlled accounts only.

## Deployment gate
Require verified real encrypted backup and recovery acceptance, separate approval, reviewed rollback SQL and post-install authorization smoke tests. Never expose private validated_uid directly, weaken existing checks, enable commercial Premium or account deletion, or change advertising status.
