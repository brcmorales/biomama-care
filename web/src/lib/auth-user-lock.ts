import 'server-only';
import type { Prisma } from '@prisma/client';

// Serialize account mutations (login, reset, email token issuance and redemption)
// on the same row; callers must hold this transaction for the entire mutation.
export async function lockAuthUser(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "id" = CAST(${userId} AS uuid)
      AND "deletedAt" IS NULL FOR UPDATE
  `;
  return rows.length === 1;
}
