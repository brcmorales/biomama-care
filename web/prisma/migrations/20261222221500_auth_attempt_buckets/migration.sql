-- Additive: does not change existing account, session or booking rows.
CREATE TABLE "AuthAttemptBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AuthAttemptBucket_pkey" PRIMARY KEY ("key"),
    CONSTRAINT "AuthAttemptBucket_count_check" CHECK ("count" > 0)
);
CREATE INDEX "AuthAttemptBucket_expiresAt_idx" ON "AuthAttemptBucket"("expiresAt");
