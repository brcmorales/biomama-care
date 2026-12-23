-- Additive, reversible columns; no existing account or session data is overwritten.
-- Old administrative sessions have NULL mfaVerifiedAt and will be refused after
-- deploying the MFA-enforcing application. Enrol at least one owner admin first.
ALTER TABLE "User"
  ADD COLUMN "mfaSecretEncrypted" TEXT,
  ADD COLUMN "mfaLastCounter" BIGINT;
ALTER TABLE "Session"
  ADD COLUMN "mfaVerifiedAt" TIMESTAMP(3);
