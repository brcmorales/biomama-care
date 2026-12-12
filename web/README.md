# Biomama Care — web (phase 1)

Next.js 15 (App Router) + next-intl (EN default, PT) + PostgreSQL/Prisma.
Phase 1: Home, Services, Register/Login, Booking (logged-in clients only), EN/PT switch.

> **Status:** this code was written without being installed, type-checked or built
> (no package network in the authoring environment). Expect small fixes on first run.

## Run locally
```bash
cd web
npm install
cp .env.example .env        # fill DATABASE_URL (PostgreSQL, EU region)
npx prisma migrate dev --name init
psql "$DATABASE_URL" -f prisma/sql/appointments_no_overlap.sql   # overlap protection
npm run dev
```

## Security notes
- Passwords: Argon2id. Sessions: random token, only its SHA-256 stored; HttpOnly/Secure/SameSite=Lax cookie.
- Lockout after 5 failed logins (15 min); generic login error; redirect allowlist.
- Roles are set server-side only. Never commit `.env`. Card data is never stored (Stripe in phase 2).
- Trade-off: registration reveals whether an email exists (`emailTaken`). Replace with email verification in phase 2.
- Prices are `null` until confirmed, so the site shows "price on request".
- Legal pages (privacy, cookies, terms) are drafts in `docs/legal/` and are not yet on the site.

## Deploy (Netlify)
`netlify.toml` at the repo root sets `base = "web"`. Set env vars from `.env.example` in Netlify.
Use a database in an EU region; confirm function region for GDPR.
