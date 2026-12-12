-- Apply once, after the first migration, to forbid overlapping active appointments
-- (Prisma cannot express exclusion constraints). Run with: psql "$DATABASE_URL" -f this-file.sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT appointment_no_overlap
  EXCLUDE USING gist (
    tstzrange("startsAt", "endsAt") WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));
