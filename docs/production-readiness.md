# Production readiness — Biomama Care

This checklist is for the owner and deployer. It is not certification, legal advice, or authorisation to process real customer data in staging.

## Before production deployment

1. Review the pull request in an isolated preview with a separate, synthetic-data PostgreSQL database. Never connect previews or CI to production. Verify security headers and login, reset, verification, role/ownership checks, booking contention and cancellation, and both languages.
2. Back up production PostgreSQL and test a restore; verify encryption in transit/at rest, zone, roles and network rules, backup region and retention. Confirm existing exclusion-constraint definition, migration status and any historical overlaps. Do not delete bookings to force a migration. Run `npm run db:deploy` only after backup, staging migration/integration tests and owner approval. No schema migration runs automatically in the build.
3. Set a fresh random `AUTH_RATE_LIMIT_SECRET` on the hosting provider; verify edge/WAF limits on both browser server actions and mobile API. Set `AUTH_TRUSTED_IP_HEADER` only after documented verification that the ingress overwrites it and direct origin access is restricted. Schedule regular expiry cleanup of auth attempt buckets, sessions and expired tokens; follow approved retention and preserve required audit records. Do not print or commit credentials.
4. Confirm `SITE_URL` is the canonical HTTPS origin, verified Resend sending domain, provider settings, DNS/SPF/DKIM/DMARC and secure email account. Review production access logs for token-containing query redaction; never log credentials or client health details.
5. Use separate named administrator accounts; never promote public users. Enable MFA for GitHub, hosting, Neon, the business email and Google account. Application-level admin MFA (or independently verified identity-aware gateway) remains a production hardening requirement. Restrict production permissions and enable branch checks/review; protect main and prevent unreviewed deployments. Confirm historical secrets scans and rotate any exposed credentials, not just remove them from Git.
6. Confirm Google Calendar is a dedicated private business calendar; review OAuth scope, provider contracts, old event descriptions and sharing. New events are generic busy placeholders. Reconcile event ID/status against the booking table after provider timeouts. Do not enter client health data into calendars, analytics, social platforms or logs.
7. Complete `docs/legal/README.md`, processing inventory, lawful basis for any inferred health data, transfer assessment and provider contracts. Approve business contact information, retention, consumer terms, total prices, durable contract confirmation, cancellation/refund procedures, withdrawal and data-rights processes. Verify actual deployed cookies and external assets before enabling data collection. A European region alone does not resolve international processing.
8. Run `npm ci`, `npx prisma generate`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:smoke`, and `npm audit --audit-level=high`. Monitor advisory feeds; package overrides are intentional compatibility patches and require ongoing review. The tests do not replace a database integration test or a controlled security assessment.
9. Deploy through a reviewed release with a rollback and incident-response plan. Verify production CSP/nonces, HTTPS, redirect behavior, actual provider region, logs, cache rules, cookies and rate limits. Do not enable legal approval flags until actual obligations and approvals are satisfied.

## Acceptance / current controls

- Canonical `/en` (default) and `/pt` (Brazilian Portuguese); unprefixed paths redirect to English. No locale-tracking cookie. Instagram link opens the verified-by-owner brand URL without embedded feeds or Meta code.
- All personalised pages are private/no-store; browser sessions are HttpOnly and Secure in production. Nonced CSP restricts script sources, object/frame embedding and external connections. API JSON is bounded.
- Account and booking mutations use database locks/conditional writes. New booking preserves reviewed consent versions and quoted price/duration; the Google event omits client/service names. Existing user login, recovery and cancellation remain available when new collection is disabled.
- Legal documents are drafts until facts, review and operational approval are complete. The production gate fails closed for registration and new booking. Existing configurations are not proof of regulatory compliance.

Do not share database connection strings, OAuth tokens, API keys, real customer records or private configuration in GitHub issues.
