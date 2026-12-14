-- Apply once, after the first migration, to forbid overlapping active appointments
-- (Prisma cannot express exclusion constraints). Run with: psql "$DATABASE_URL" -f this-file.sql
-- Prisma DateTime columns are "timestamp" (UTC, no zone), so tsrange (not tstzrange) is required: tstzrange is not IMMUTABLE on them.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT appointment_no_overlap
  EXCLUDE USING gist (
    tsrange("startsAt", "endsAt") WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));
