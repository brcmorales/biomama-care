# Mobile app plan (Expo / React Native)

Decisions (16 Dec 2026): native app with Expo; first version for clients **and** admin; tested on iPhone and Android with Expo Go.

## Architecture
- The app never talks to the database. It calls a versioned HTTPS API on the website: `/api/v1/...`.
- Login returns a random bearer token (same `Session` table, only the SHA-256 hash is stored). The app keeps it in the phone's secure storage (Keychain / Keystore), never in plain storage.
- Every endpoint re-checks the user and the role on the server. The role is never read from the request.
- Same rules as the website: Argon2id passwords, lockout after 5 failed logins, generic login error, slots re-validated on the server, overlap protection in the database.
- No card data in the app. Payments (Stripe) come later, hidden.

## Stages
1. **API foundation** (done): `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /me`, `GET /services`.
2. App skeleton: language EN/PT, login/register, services and prices.
3. Client booking: slots, book, my appointments, cancel (`/availability`, `/appointments`).
4. Admin in the app: appointments, cancel, prices, opening hours (`/admin/...`, role checked server-side).
5. Push notifications, store listings (Apple ~US$99/year, Google ~US$25 once), privacy labels.
