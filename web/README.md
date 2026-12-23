# Biomama Care — web (phase 1)

Next.js 15 (App Router) + next-intl (EN default, PT) + PostgreSQL/Prisma.
Phase 1: Home, Services, Register/Login, Booking with live slots (logged-in clients only), EN/PT switch.

> Production readiness: see [the release checklist](../docs/production-readiness.md). The public site is bilingual (English at /en, Brazilian Portuguese at /pt). New production registration and booking require legal and operational approval.

## Run locally
```bash
cd web
npm install
cp .env.example .env        # fill DATABASE_URL (PostgreSQL, EU region)
npx prisma migrate dev --name init
psql "$DATABASE_URL" -f prisma/sql/appointments_no_overlap.sql   # overlap protection
npm run dev
```

## Admin panel (phase 2a)
Services and prices now live in the database and are edited at `/admin/services`.
```bash
npm run db:seed        # adds the 6 starter services (never overwrites existing ones)
npm run admin:create   # creates the first admin; password typed hidden, min 14 chars
```
Before production login, enroll administrator MFA following [the operator runbook](../docs/admin-mfa.md). Then log in at `/login`: admins land on `/admin`. Admin accounts cannot be created from the website.
Every admin page and server action re-checks the role on the server; non-admins get a 404.
Price changes are kept in `ServicePriceHistory` and every edit in `AuditLog`.

## Booking and Google Calendar (phase 2b)
Admin sets weekly hours and time off at `/admin/availability`. Clients pick service, then a Dublin-time slot.
Slots exclude manual blocks, existing appointments and busy events on the Google Calendar.
The server re-checks every slot, the database refuses overlaps, clients can only cancel their own bookings (24h notice), max 3 active bookings per client.
Calendar setup: Google OAuth (`npm run google:auth`, then `GOOGLE_*` variables in `.env` / Netlify). Without them the site works with weekly hours only.
If Google is unreachable, booking pauses instead of risking a double booking.

## Password reset and e-mail confirmation (phase 3)
`/forgot-password`, `/reset-password`, `/verify-email`. One-time tokens (random 32 bytes, only the SHA-256 hash is stored,
reset valid 1 h, confirmation 24 h, single use, 1 new link per minute). Resetting logs out every device.
Confirming needs a button press, so mail scanners cannot burn the link. Booking requires a confirmed e-mail
in production. Transactional email must be configured (`RESEND_API_KEY`, `EMAIL_FROM`, `SITE_URL`); new production registration and booking fail closed when launch requirements are incomplete. Development can use only synthetic test accounts.
After pulling this phase run: `npx prisma migrate deploy` (answer NO if it ever offers to reset the database).

## Security notes
- Passwords: Argon2id. Sessions: random token, only its SHA-256 stored; HttpOnly/Secure/SameSite=Lax cookie.
- Lockout after 5 failed logins (15 min); generic login error; redirect allowlist.
- Roles are set server-side only. Never commit `.env`. Card data is never stored (Stripe in phase 2).
- Registration uses generic account responses; timing resistance and rate limiting still require staging and ingress verification.
- Prices are `null` until confirmed, so the site shows "price on request".
- Legal pages are bilingual drafts and launch-gated. Review `docs/legal/README.md`.

Authentication maintenance: [operator-only dry-run and bounded expired-session cleanup](../docs/auth-maintenance.md). No customer records or audit history are deleted by this command.

## Deploy (Netlify)
`netlify.toml` at the repo root sets `base = "web"`. Set env vars from `.env.example` in Netlify.
Use a database in an EU region; confirm function region for GDPR.
