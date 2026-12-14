# Owner dashboard — users, presence and finance

## Users
Owner-only paginated directory of real non-deleted accounts, with account creation, verification, last sign-in, plan and observed presence. Default to minimum necessary fields; no passwords, tokens, private pantry data or household contents. Search and filters server-side. Do not equate account count to unique people.

## Presence
Authenticated foreground heartbeat approximately every 60 seconds, server-generated timestamp, per-user minimum interval, no GPS/IP/device fingerprint or background tracking. Suggested online threshold 120 seconds; recent up to 5 minutes; offline after 5 minutes ONLY for accounts with recorded presence; otherwise unknown. Multiple tabs/devices deduplicated by account; approximate, not proof of connectivity. Expire presence records after 7 days, subject to privacy review. Separate from last_sign_in_at. No retroactive presence inference. Document purpose and retention before enabling.

## Finance
Separate test from live, EUR from other currencies, gross receipts, refunds, disputes, Stripe fees, tax collected, payout transfers, AdSense estimated vs finalized income, other revenue, and expenses. Manual expense categories: hosting, domain, services, marketing, other. Profit = recognized revenue excluding collected VAT minus recognized expenses and fees, with refunds and disputes accounted for once. Cash flow and bank payouts separate from profit. Unknown expenses or revenue feeds must be marked incomplete; never present unknown as zero. Monthly, annual and date-range views, reconciliation and CSV export. No bank or Stripe secrets in frontend. No payment/refund mutation in first release.

## Implementation gates
Owner immutable UUID, verified AAL2 and active session on server, explicit server-side permission checks on every read/write. Private schema, no public table grants, minimal RPC outputs, pagination and audit. Test unauthorized callers before deployment. Cloudflare Access outer gate. Admin UI currently disconnected; do not publish until gates pass. Presence client change requires separate review and deployment to public app. No production changes in this requirements commit.
