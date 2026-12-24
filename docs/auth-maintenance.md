# Authentication maintenance (operator only)

The maintenance command affects only expired authentication sessions, expired one-time tokens and expired pseudonymous authentication-attempt buckets. It does not set retention policy for accounts, consultations, appointments, consents, audit records, payments or backups.

1. Verify the current environment and database, take a restorable backup, and apply the reviewed migration in isolated staging first. Use the expected restricted operator credential; never log the connection string. The expiry indexes are added by the migration `20261222230000_auth_expiry_indexes`.
2. In `web`, run `npm run maintenance:auth` (equivalent to `--dry-run`). The output contains only aggregate eligible-row counts, not identifiers. No records are changed.
3. Obtain operational approval for this limited deletion, including the approved authentication retention policy. Set `BIOMAMA_AUTH_CLEANUP_APPROVED=true` only in the intended job's environment, then run `npm run maintenance:auth -- --apply`. The operation uses the database clock, deletes at most 500 expired records per table per invocation, and skips locked rows. Each invocation is atomic. An exit error requires operator review rather than blind retries.
4. Verify current sessions/tokens still work, and record only aggregate counts, execution date and the operator's approval in private operational logs. Repeat only as needed for the remaining expired records.
5. When staging and approved production dry runs have been verified, schedule a daily operator task using a separately controlled job with only the needed database permissions. Do not put production credentials into GitHub Actions, previews or this repository. Alert an operator on job errors or persistent backlog; no automatic production job is installed by this PR.

Do not use this as a bulk account deletion routine or data-subject request handler. The remaining retention workflow requires approved Irish/EU legal and operational review.
