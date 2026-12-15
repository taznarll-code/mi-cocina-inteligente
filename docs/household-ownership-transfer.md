# Household ownership transfer — implementation design

Status: design only. No database migration or production endpoint.

## Existing constraints verified on 2026-12-15
- kitchen_households.owner_id references auth.users with ON DELETE CASCADE.
- Household deletion cascades to invitations and family activity.
- Authenticated clients have no direct UPDATE grant on owner_id.
- Invites also reference the owner and invitee; changing just the household owner is insufficient.
- Existing guard_household_permissions and guard_invite_permissions triggers must remain effective.

## Proposed protocol
1. Authenticated non-anonymous current owner proposes a transfer to an accepted member of that same household. Require recent authentication; bind the request to household, current owner and intended recipient.
2. Persist one pending proposal per household in a private schema, with expiration, cancellation, and replay protection. Revalidate session and membership for every action.
3. Only the named recipient can accept. Show explicitly that ownership includes access to all shared household data.
4. Acceptance must lock the household and relevant invitations, recheck current ownership and membership and perform changes atomically. Preserve household ID, inventory, shopping, expenses, activity, and permissions for other accepted members. Preserve former owner's membership only if explicitly agreed; otherwise remove access. Invalidate pending invitations issued by the former owner rather than silently granting them under the new owner.
5. Update ownership references in surviving invitations, remove recipient's redundant invitation, increment the household version, and invalidate the proposal. Roll back on any failure.
6. Do not expose a generic privileged update endpoint. No service credentials in browser. Review trigger interactions and session revocation behavior before deployment.
7. Account deletion must not proceed while the user owns a shared household without an explicitly resolved disposition. Administrative owner accounts require separate handling.

## Required tests on isolated database
- Non-owner, anonymous, unrelated user, expired or revoked session, and wrong recipient denied.
- Recipient no longer member; owner changed; expired or cancelled proposal denied.
- Replay and concurrent acceptance/cancellation fail safely.
- All existing household data and third-party member permissions preserved.
- Former owner access follows explicit disposition.
- Failed update rolls back ownership and all invitations.
- Existing normal household and invitation actions remain unaffected.
- Account removal after transfer does not cascade-delete transferred household.
- No direct owner_id updates available to ordinary authenticated clients.

Open questions: exact session freshness verification, invitation uniqueness constraints, audit retention, former-owner membership choice, pending invitation UX, and isolated integration test environment. Do not ship until resolved.
