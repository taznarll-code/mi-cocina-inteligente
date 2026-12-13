# Premium — Stripe Checkout release gate

Candidate: Stripe-hosted Checkout for the web PWA, one-time payment, provisional EUR 499 minor units. No subscriptions, no live payments enabled.

Server requirements:
- Authenticate and verify account; derive user ID from verified session, never request body.
- Server-owned price configuration, environment and redirect allowlist.
- Create checkout session in payment mode, attach internal order ID and use idempotency key.
- Verify webhook signature over raw request body; retrieve canonical session/payment from Stripe; compare order, amount, currency, mode and paid status.
- Deduplicate events and transactions; fulfill atomically; test environment never grants live entitlement.
- Reconcile refunds/disputes against all valid purchases, not blindly revoke another valid purchase.
- Never grant entitlement on browser success redirect alone.
- Secrets only in server environment; no card data stored.
- Test cancellation, delayed payment, replay, invalid signatures, mismatched amounts, simultaneous events and refunds.
- Keep existing purchase button disabled until integration and legal/tax review are complete. Native app store distribution would require separate billing-policy review.

TODO(V14.27-M17-STRIPE): provider account, sandbox credentials, checkout endpoint and webhook implementation remain pending.
Official references: https://stripe.com/es/payments/pricing ; https://docs.stripe.com/checkout/fulfillment
