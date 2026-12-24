'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { ACTIVE_STATUSES, waitBookingLock } from '@/lib/availability';
import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { createCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar';
import { morningReminderMinutes, parseDublinLocal } from '@/lib/time';
import { bookingContactConfigured, decryptBookingContact } from '@/lib/appointment-contact';
import { normalizeWhatsAppNumber } from '@/lib/whatsapp-contact';
import { bookingLaunchReady } from '@/lib/booking-consent';

export type AdminFormState = { ok?: boolean; error?: 'validation' | 'price' };

// "65", "65.5", "65,50" -> cents. Empty -> null (price on request). Anything else -> 'invalid'.
function parsePrice(raw: FormDataEntryValue | null): number | null | 'invalid' {
  if (typeof raw !== 'string') return 'invalid';
  const v = raw.trim().replace(',', '.');
  if (v === '') return null;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(v)) return 'invalid';
  return Math.round(parseFloat(v) * 100);
}

const serviceSchema = z.object({
  id: z.string().uuid(),
  nameEn: z.string().trim().min(2).max(120),
  namePt: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().min(2).max(600),
  descriptionPt: z.string().trim().min(2).max(600),
  durationMin: z.coerce.number().int().min(5).max(480),
});

export async function updateServiceAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  // Authorisation is re-checked here: server actions are public HTTP endpoints.
  const admin = await requireAdmin(await getLocale());

  const parsed = serviceSchema.safeParse({
    id: formData.get('id'),
    nameEn: formData.get('nameEn'),
    namePt: formData.get('namePt'),
    descriptionEn: formData.get('descriptionEn'),
    descriptionPt: formData.get('descriptionPt'),
    durationMin: formData.get('durationMin'),
  });
  if (!parsed.success) return { error: 'validation' };

  const priceCents = parsePrice(formData.get('price'));
  if (priceCents === 'invalid') return { error: 'price' };
  const isActive = formData.get('isActive') === 'on';
  const { id, ...fields } = parsed.data;

  return db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const current = await tx.service.findUnique({ where: { id } });
    if (!current) return { error: 'validation' };

    await tx.service.update({ where: { id }, data: { ...fields, priceCents, isActive } });
    if (current.priceCents !== priceCents) {
      await tx.servicePriceHistory.create({ data: { serviceId: id, oldPriceCents: current.priceCents, newPriceCents: priceCents, changedBy: admin.id } });
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: 'service.update', entity: 'Service', entityId: id } });
    return { ok: true };
  });
}

// ---------- Weekly hours and blocked times ----------
const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
const ruleSchema = z
  .object({ weekday: z.coerce.number().int().min(0).max(6), startTime: z.string().regex(hhmm), endTime: z.string().regex(hhmm) })
  .refine((r) => r.startTime < r.endTime);

export async function addAvailabilityRuleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin(await getLocale());
  const parsed = ruleSchema.safeParse({ weekday: formData.get('weekday'), startTime: formData.get('startTime'), endTime: formData.get('endTime') });
  if (!parsed.success) return;
  await db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const rule = await tx.availabilityRule.create({ data: parsed.data });
    await tx.auditLog.create({ data: { actorId: admin.id, action: 'availability.add', entity: 'AvailabilityRule', entityId: rule.id } });
  });
  revalidatePath('/', 'layout');
}

export async function deleteAvailabilityRuleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin(await getLocale());
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;
  await db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const changed = await tx.availabilityRule.deleteMany({ where: { id: id.data } });
    if (changed.count) await tx.auditLog.create({ data: { actorId: admin.id, action: 'availability.delete', entity: 'AvailabilityRule', entityId: id.data } });
  });
  revalidatePath('/', 'layout');
}

export async function addAvailabilityBlockAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin(await getLocale());
  const start = parseDublinLocal(String(formData.get('startsAt') ?? ''));
  const end = parseDublinLocal(String(formData.get('endsAt') ?? ''));
  const reason = z.string().trim().max(120).safeParse(formData.get('reason') ?? '');
  if (!start || !end || end <= start || !reason.success) return;
  await db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const block = await tx.availabilityBlock.create({ data: { startsAt: start, endsAt: end, reason: reason.data || null } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: 'block.add', entity: 'AvailabilityBlock', entityId: block.id } });
  });
  revalidatePath('/', 'layout');
}

export async function deleteAvailabilityBlockAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin(await getLocale());
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;
  await db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const changed = await tx.availabilityBlock.deleteMany({ where: { id: id.data } });
    if (changed.count) await tx.auditLog.create({ data: { actorId: admin.id, action: 'block.delete', entity: 'AvailabilityBlock', entityId: id.data } });
  });
  revalidatePath('/', 'layout');
}


// ---------- Appointments ----------
// The professional cancels any active appointment (no 24h rule: she decides). Always redirects back to the list.
export async function adminCancelAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const admin = await requireAdmin(locale); // server actions are public HTTP endpoints: re-check the role here
  const back = (query: Record<string, string>): never => redirect({ href: { pathname: '/admin/appointments', query }, locale });

  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return back({ error: 'invalid' });

  // updateMany, state and audit are atomic: concurrent cancellations are harmless.
  const appointment = await db.$transaction(async (tx) => {
    const changed = await tx.appointment.updateMany({ where: { id: id.data, status: { in: ACTIVE_STATUSES } }, data: { status: 'CANCELLED' } });
    if (changed.count === 0) return null;
    await tx.auditLog.create({ data: { actorId: admin.id, action: 'appointment.cancel.admin', entity: 'Appointment', entityId: id.data } });
    return tx.appointment.findUnique({ where: { id: id.data }, select: { calendarEventId: true } });
  });
  if (!appointment) return back({ error: 'notFound' });
  revalidatePath('/', 'layout'); // before any redirect: redirect() ends the function

  if (appointment.calendarEventId) {
    try {
      await deleteCalendarEvent(appointment.calendarEventId);
    } catch {
      console.error('calendar event deletion failed');
      return back({ cancelled: '1', calendar: 'failed' });
    }
  }
  return back({ cancelled: '1' });
}

// Dayse must compare the inbound WhatsApp sender to the stored booking number.
// Matching pasted fields is a helper, not a claim of automated phone verification.
export async function adminConfirmAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const back = (query: Record<string, string>): never => redirect({ href: { pathname: '/admin/appointments', query }, locale });
  const id = z.string().uuid().safeParse(formData.get('id'));
  const reference = z.string().trim().uuid().safeParse(formData.get('reference'));
  const raw = formData.get('phone');
  const phone = typeof raw === 'string' ? normalizeWhatsAppNumber(raw) : null;
  if (!id.success || !reference.success || id.data !== reference.data.toLowerCase() || !phone
    || formData.get('customerInitiated') !== 'on' || !bookingContactConfigured()) return back({ error: 'contactInvalid' });
  if (!bookingLaunchReady()) return back({ error: 'confirmationPaused' });
  // Persist/reuse the calendar ID first, without holding a DB transaction open
  // during external network requests. No phone or reference is sent to Google.
  const appointment = await db.$transaction(async (tx) => {
    await waitBookingLock(tx);
    const pending = await tx.appointment.findFirst({
      where: { id: id.data, status: 'PENDING', startsAt: { gt: new Date() } },
      select: { id: true, startsAt: true, endsAt: true, calendarEventId: true, whatsappContactEncrypted: true },
    });
    if (!pending || decryptBookingContact(pending.id, pending.whatsappContactEncrypted) !== phone) return null;
    const calendarEventId = pending.calendarEventId ?? randomUUID().replaceAll('-', '');
    await tx.appointment.update({ where: { id: pending.id }, data: { calendarEventId } });
    return { ...pending, calendarEventId };
  });
  if (!appointment) return back({ error: 'contactInvalid' });

  try {
    await createCalendarEvent({ eventId: appointment.calendarEventId, start: appointment.startsAt, end: appointment.endsAt });
  } catch {
    console.error('calendar confirmation failed');
    // Pending stays pending; retry reconciles the same provider event ID.
    return back({ error: 'confirmationCalendar' });
  }
  const confirmed = await db.$transaction(async (tx) => {
    const changed = await tx.appointment.updateMany({
      where: { id: appointment.id, status: 'PENDING', calendarEventId: appointment.calendarEventId,
        whatsappContactEncrypted: appointment.whatsappContactEncrypted, startsAt: { gt: new Date() } },
      data: { status: 'CONFIRMED' },
    });
    if (changed.count) {
      await tx.auditLog.create({ data: { actorId: admin.id, action: 'appointment.confirmed.whatsapp', entity: 'Appointment', entityId: appointment.id } });
      return true;
    }
    // Concurrent retries are safe. If cancelled or contact removed during the
    // request, remove the orphaned Calendar event, never resurrect the booking.
    const current = await tx.appointment.findUnique({ where: { id: appointment.id }, select: { status: true, calendarEventId: true } });
    return current?.status === 'CONFIRMED' && current.calendarEventId === appointment.calendarEventId;
  });
  if (!confirmed) {
    try { await deleteCalendarEvent(appointment.calendarEventId); }
    catch { console.error('calendar confirmation reconciliation failed'); }
    return back({ error: 'notFound' });
  }
  revalidatePath('/', 'layout');
  return back({ confirmed: '1', ...(morningReminderMinutes(appointment.startsAt, new Date()) === null ? { reminder: 'late' } : {}) });
}

// Contact removal remains accessible even when new bookings are disabled.
export async function adminRemoveAppointmentContactAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const back = (query: Record<string, string>): never => redirect({ href: { pathname: '/admin/appointments', query }, locale });
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return back({ error: 'invalid' });
  const changed = await db.$transaction(async (tx) => {
    const updated = await tx.appointment.updateMany({ where: { id: id.data }, data: { whatsappContactEncrypted: null } });
    if (updated.count) await tx.auditLog.create({ data: { actorId: admin.id, action: 'appointment.contact.removed', entity: 'Appointment', entityId: id.data } });
    return updated.count;
  });
  if (!changed) return back({ error: 'notFound' });
  revalidatePath('/', 'layout');
  return back({ contact: 'updated' });
}
