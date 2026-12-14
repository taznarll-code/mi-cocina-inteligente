# Mi Cocina Admin 0.1
Prototype UI, intentionally disconnected. Do not publish until Cloudflare Access and backend authorization are configured. Separate deployment root admin/, never copy into public application dist.
Production gates:
- Bind owner to verified immutable Supabase user UUID, not browser email or localStorage.
- Require MFA for administrative requests; verify JWT and active owner on every operation.
- Prefer Cloudflare Access as outer gate, independent backend authorization as inner gate.
- No service-role key or privileged secrets in client or repository.
- Start with aggregate read-only metrics; individual personal data only when necessary.
- Separate privileged mutation endpoints, validation, audit records and explicit confirmation for destructive actions.
- Deny access by default; test anonymous, non-owner, revoked owner, missing MFA, expired session and cross-account requests.
- No advertising, no public registration, no offline cache of administrative data.
- Real metrics unavailable until backend is implemented. No mock customer or revenue numbers displayed.
