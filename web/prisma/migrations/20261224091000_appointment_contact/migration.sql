-- Additive: preserve every existing account and appointment.
ALTER TABLE "Appointment" ADD COLUMN "whatsappContactEncrypted" TEXT;
