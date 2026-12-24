-- Enforce booking invariants even for writers that do not participate in the
-- application's advisory lock. The older manual script may already be installed.
-- This migration deliberately fails (and must be reviewed) if legacy rows overlap
-- or contain invalid time ranges. It never deletes or rewrites customer bookings.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"Appointment"'::regclass AND conname = 'appointment_valid_time_range'
  ) THEN
    ALTER TABLE "Appointment"
      ADD CONSTRAINT appointment_valid_time_range CHECK ("startsAt" < "endsAt");
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"Appointment"'::regclass AND conname = 'appointment_no_overlap'
  ) THEN
    -- tsrange has a built-in GiST operator class, no extension grant required.
    ALTER TABLE "Appointment"
      ADD CONSTRAINT appointment_no_overlap
      EXCLUDE USING gist (
        tsrange("startsAt", "endsAt") WITH &&
      ) WHERE (status IN ('PENDING', 'CONFIRMED'));
  ELSIF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"Appointment"'::regclass AND conname = 'appointment_no_overlap'
      AND contype = 'x' AND convalidated
  ) THEN
    RAISE EXCEPTION 'Existing appointment_no_overlap constraint is unexpected';
  END IF;
END
$$;
