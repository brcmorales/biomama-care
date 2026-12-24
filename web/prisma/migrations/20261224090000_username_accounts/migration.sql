-- Existing email accounts and administrators retain their original identities.
-- New client accounts have only an ASCII alias and hashed recovery code.
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "username" TEXT;
ALTER TABLE "User" ADD COLUMN "recoveryCodeHash" TEXT;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_recoveryCodeHash_key" ON "User"("recoveryCodeHash");

ALTER TABLE "User" ADD CONSTRAINT "user_account_identity_valid" CHECK (
  ("username" IS NULL AND "email" IS NOT NULL AND "recoveryCodeHash" IS NULL)
  OR (
    "role" = 'CLIENT'
    AND "email" IS NULL AND "emailVerifiedAt" IS NULL
    AND "username" IS NOT NULL AND "username" ~ '^[a-z0-9][a-z0-9_.-]{2,31}$'
    AND "fullName" = "username"
    AND "recoveryCodeHash" IS NOT NULL AND "recoveryCodeHash" ~ '^[a-f0-9]{64}$'
  )
);
